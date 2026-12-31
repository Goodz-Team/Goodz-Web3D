import type { Engine } from "@babylonjs/core/Engines/engine";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Scene } from "@babylonjs/core/scene";
import { getUnityHardwareScalingLevel } from "../../config/unityScene";
import { writeDebugLog } from "../../debug/log";
import { isMobileNarrowViewport } from "../framing/mobileFraming";
import { getCanvasBackBufferSize, syncEngineBackBufferSize } from "../../platform/webgl";
import { captureDisplayRegionAlphaMap } from "../capture/displayRegionAlphaMap";
import { captureDisplayRegionScreenshot } from "../capture/displayRegionScreenshot";
import type { DisplayRegion, SetTurntableRotationOptions, TurntableRotation } from "../viewerTypes";
import { disposeBabylonRuntimeResources } from "./viewerResourceLifecycle";

type DisposableGesture = {
  dispose(): void;
  setRotation(yawDegrees: number, pitchDegrees?: number, options?: SetTurntableRotationOptions): void;
  getRotation(): TurntableRotation;
};

type DisplayRegionRef = {
  current: DisplayRegion | undefined;
};

export type CardBagViewerLifecycleOptions = {
  canvas: HTMLCanvasElement;
  engine: Engine;
  scene: Scene;
  gesture: DisposableGesture;
  renderFrame: () => void;
  /** 谷子本体 mesh（loadedMeshes），用于导出展示区域 alpha map。 */
  loadedMeshes: readonly AbstractMesh[];
  cancelMobileFraming: () => void;
  scheduleMobileFraming: () => void;
  debugEventName: (name: string) => string;
  renderDevicePixelRatio?: number;
  displayRegionRef?: DisplayRegionRef;
  onResize?: () => void;
};

export function createCardBagViewerLifecycle({
  canvas,
  engine,
  scene,
  gesture,
  renderFrame,
  loadedMeshes,
  cancelMobileFraming,
  scheduleMobileFraming,
  debugEventName,
  renderDevicePixelRatio,
  displayRegionRef,
  onResize
}: CardBagViewerLifecycleOptions) {
  let runtimeDisposed = false;
  let renderLoopPaused = false;
  let active = true;
  let intersecting = true;
  let canvasResizeObserver: ResizeObserver | null = null;
  let intersectionObserver: IntersectionObserver | null = null;

  function disposeRuntime(reason: string) {
    if (runtimeDisposed) {
      return;
    }

    runtimeDisposed = true;
    writeDebugLog("info", debugEventName("babylon.engine.dispose"), { reason });
    cancelMobileFraming();
    disposeBabylonRuntimeResources({
      engine,
      scene,
      gesture,
      renderFrame,
      onCleanupError: (error, step) => {
        writeDebugLog("warn", debugEventName("babylon.engine.disposeStepFailed"), {
          step,
          error
        });
      }
    });
    canvas.removeEventListener("webglcontextlost", handleWebglContextLost);
    canvas.removeEventListener("webglcontextrestored", handleWebglContextRestored);
    window.removeEventListener("pagehide", handlePageHide);
    window.removeEventListener("pageshow", handlePageShow);
    window.removeEventListener("resize", handleResize);
    window.visualViewport?.removeEventListener("resize", scheduleMobileFraming);
    window.visualViewport?.removeEventListener("scroll", scheduleMobileFraming);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    intersectionObserver?.disconnect();
    intersectionObserver = null;
    canvasResizeObserver?.disconnect();
    canvasResizeObserver = null;
  }

  function pauseRuntime(reason: string) {
    if (runtimeDisposed || renderLoopPaused) {
      return;
    }

    renderLoopPaused = true;
    writeDebugLog("info", debugEventName("babylon.engine.pause"), { reason });
    engine.stopRenderLoop(renderFrame);
  }

  function resumeRuntime(reason: string) {
    if (runtimeDisposed || !renderLoopPaused) {
      return;
    }

    renderLoopPaused = false;
    writeDebugLog("info", debugEventName("babylon.engine.resume"), { reason });
    engine.runRenderLoop(renderFrame);
  }

  function syncRuntimeActivity(reason: string) {
    if (active && intersecting && !document.hidden) {
      resumeRuntime(reason);
    } else {
      pauseRuntime(reason);
    }
  }

  function setActive(nextActive: boolean) {
    active = nextActive;
    syncRuntimeActivity(nextActive ? "activate" : "deactivate");
  }

  function handleVisibilityChange() {
    syncRuntimeActivity(document.hidden ? "document-hidden" : "document-visible");
  }

  function handleIntersection(entries: IntersectionObserverEntry[]) {
    intersecting = entries[0]?.isIntersecting ?? true;
    syncRuntimeActivity(intersecting ? "viewport-enter" : "viewport-leave");
  }

  function handleWebglContextLost(event: Event) {
    event.preventDefault();
    writeDebugLog("error", debugEventName("canvas.webglcontextlost"), {
      type: event.type,
      target: event.target
    });
  }

  function handleWebglContextRestored(event: Event) {
    writeDebugLog("warn", debugEventName("canvas.webglcontextrestored"), {
      type: event.type,
      target: event.target
    });
  }

  function handlePageHide(event: PageTransitionEvent) {
    if (event.persisted) {
      pauseRuntime("pagehide-persisted");
      return;
    }

    disposeRuntime("pagehide");
  }

  function handlePageShow(event: PageTransitionEvent) {
    if (!event.persisted) {
      return;
    }

    syncRuntimeActivity("pageshow-persisted");
    syncBackBufferAndFraming();
  }

  function syncBackBufferAndFraming() {
    engine.setHardwareScalingLevel(getUnityHardwareScalingLevel(renderDevicePixelRatio));
    syncEngineBackBufferSize(engine, canvas, { renderDevicePixelRatio });
    scheduleMobileFraming();
  }

  function handleResize() {
    syncBackBufferAndFraming();
    onResize?.();
  }

  function setDisplayRegion(displayRegion?: DisplayRegion) {
    if (runtimeDisposed) {
      return;
    }

    // console.log("[lifecycle] setDisplayRegion()", {
    //   w: displayRegion?.width?.toFixed(1),
    //   cx: displayRegion?.center?.x?.toFixed(1),
    //   cy: displayRegion?.center?.y?.toFixed(1),
    //   canvasW: canvas.getBoundingClientRect().width.toFixed(1),
    //   canvasH: canvas.getBoundingClientRect().height.toFixed(1),
    //   engineW: engine.getRenderWidth(),
    //   engineH: engine.getRenderHeight()
    // });

    if (displayRegionRef) {
      displayRegionRef.current = displayRegion;
    }
    writeDebugLog("info", debugEventName("displayRegion.update"), {
      hasDisplayRegion: Boolean(displayRegion),
      width: displayRegion?.width ?? null,
      center: displayRegion?.center ?? null
    });

    const next = getCanvasBackBufferSize(canvas, { renderDevicePixelRatio });
    if (engine.getRenderWidth() === next.width && engine.getRenderHeight() === next.height) {
      scheduleMobileFraming();
    } else {
      syncBackBufferAndFraming();
      // Recalculate camera FOV for the new canvas dimensions (preserveHorizontalFov).
      onResize?.();
    }
    // Schedule a follow-up re-frame after layout settles. On iOS Safari the
    // viewport height may still be changing (URL bar animation) when the
    // first frame runs; the delayed pass catches the final dimensions.
    setTimeout(() => {
      if (!runtimeDisposed) {
        scheduleMobileFraming();
      }
    }, 200);
  }

  canvas.addEventListener("webglcontextlost", handleWebglContextLost);
  canvas.addEventListener("webglcontextrestored", handleWebglContextRestored);
  window.addEventListener("pagehide", handlePageHide);
  window.addEventListener("pageshow", handlePageShow);
  window.addEventListener("resize", handleResize);
  window.visualViewport?.addEventListener("resize", scheduleMobileFraming);
  window.visualViewport?.addEventListener("scroll", scheduleMobileFraming);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  if (typeof IntersectionObserver !== "undefined") {
    intersectionObserver = new IntersectionObserver(handleIntersection, { threshold: 0.01 });
    intersectionObserver.observe(canvas);
  }
  if (typeof ResizeObserver !== "undefined") {
    canvasResizeObserver = new ResizeObserver(() => handleResize());
    canvasResizeObserver.observe(canvas);
  }
  syncRuntimeActivity("initial");

  return {
    resize: handleResize,
    observeFps(update: (fps: number) => void) {
      let lastUpdate = 0;
      engine.onEndFrameObservable.add(() => {
        const now = performance.now();
        if (now - lastUpdate >= 500) {
          lastUpdate = now;
          update(engine.getFps());
        }
      });
    },
    setActive,
    setDisplayRegion,
    setRotation(yawDegrees: number, pitchDegrees?: number, options?: SetTurntableRotationOptions) {
      if (runtimeDisposed) {
        return;
      }
      gesture.setRotation(yawDegrees, pitchDegrees, options);
    },
    getRotation: () => gesture.getRotation(),
    async getDisplayRegionAlphaMap() {
      if (runtimeDisposed) {
        return null;
      }
      try {
        return await captureDisplayRegionAlphaMap({
          engine,
          scene,
          meshes: loadedMeshes,
          displayRegion: displayRegionRef?.current,
          renderFrame
        });
      } catch (error) {
        writeDebugLog("warn", debugEventName("displayRegion.alphaMap.failed"), { error });
        return null;
      }
    },
    async getDisplayRegionScreenshot() {
      if (runtimeDisposed) {
        return null;
      }
      try {
        return await captureDisplayRegionScreenshot({
          engine,
          scene,
          displayRegion: displayRegionRef?.current,
          // 手机窄屏模式下截图不带背景（背景像素透明），供调用方直接叠加到视频/页面上
          transparentBackground: isMobileNarrowViewport(canvas.clientWidth, canvas.clientHeight),
          renderFrame
        });
      } catch (error) {
        writeDebugLog("warn", debugEventName("displayRegion.screenshot.failed"), { error });
        return null;
      }
    },
    dispose: () => disposeRuntime("route-change")
  };
}
