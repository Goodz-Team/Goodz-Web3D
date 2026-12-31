import { Engine } from "@babylonjs/core/Engines/engine";
import {
  IOS_RENDER_SKIP_REASON,
  USE_IOS_SAFARI_NATIVE_CONTEXT,
  USE_IOS_WEBKIT_SAFE_MODE,
  getUnityHardwareScalingLevel
} from "../config/unityScene";
import {
  loadingDurationSince,
  writeLoadingTimelineMark,
  type LoadingTimelineContext
} from "../debug/loadingTimeline";
import { writeDebugLog } from "../debug/log";
import { DEBUG_BUILD_ID } from "../debug/options";
import {
  createIosSafariNativeContext,
  getCanvasBackBufferState,
  getEngineBackBufferState,
  getRawWebglState,
  isDrawableWebglContext,
  showWebglFallback,
  syncCanvasBackBufferSize,
  syncEngineBackBufferSize,
  waitForAnimationFrame,
  waitForDrawableEngine
} from "../platform/webgl";
import { disableBabylonParallelShaderCompilation } from "../platform/babylonShaderCompileGuard";
import { assertViewerCanvasConnected } from "./lifecycle/viewerResourceLifecycle";

function debugEvent(prefix: string | undefined, name: string) {
  return `${prefix ?? ""}${name}`;
}

export async function createCardBagEngine({
  canvas,
  item,
  debugPrefix,
  renderDevicePixelRatio,
  loadingTimeline,
  engineAntialias: requestedEngineAntialias,
  postProcessingEnabled,
  signal
}: {
  canvas: HTMLCanvasElement;
  item: { id: string; thumbnailUrl: string };
  debugPrefix?: string;
  renderDevicePixelRatio?: number;
  loadingTimeline?: LoadingTimelineContext;
  engineAntialias?: boolean;
  postProcessingEnabled: boolean;
  signal?: AbortSignal;
}): Promise<Engine> {
  const engineAntialias = requestedEngineAntialias ?? false;
  let iosWebglContext: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  let iosWebglVersion: 1 | 2 | null = null;
  const engineStartedAt = performance.now();
  writeLoadingTimelineMark("loading.runtime.engine.start", loadingTimeline, {
    safeMode: USE_IOS_WEBKIT_SAFE_MODE
  });

  if (USE_IOS_WEBKIT_SAFE_MODE) {
    syncCanvasBackBufferSize(canvas, { renderDevicePixelRatio });
    await waitForAnimationFrame();
    await waitForAnimationFrame();
    syncCanvasBackBufferSize(canvas, { renderDevicePixelRatio });

    if (USE_IOS_SAFARI_NATIVE_CONTEXT) {
      const nativeContext = await createIosSafariNativeContext(canvas, writeDebugLog);
      iosWebglContext = nativeContext?.gl ?? null;
      iosWebglVersion = nativeContext?.version ?? null;

      if (!isDrawableWebglContext(iosWebglContext)) {
        showWebglFallback(
          canvas,
          "native-webgl-unavailable",
          getRawWebglState(iosWebglContext),
          writeDebugLog,
          "error",
          item.thumbnailUrl
        );
        throw new Error("WebGL is unavailable in this browser");
      }
    }
  }
  assertViewerCanvasConnected(canvas, signal);

  const engineOptions = {
    antialias: engineAntialias,
    alpha: true,
    stencil: true,
    preserveDrawingBuffer: USE_IOS_SAFARI_NATIVE_CONTEXT,
    premultipliedAlpha: false,
    disableWebGL2Support: false,
    doNotHandleContextLost: false
  };

  let engine!: Engine;
  try {
    engine = new Engine(iosWebglContext ?? canvas, engineAntialias, engineOptions);
    engine.canvasTabIndex = 0;
    canvas.tabIndex = 0;
    disableBabylonParallelShaderCompilation(engine);
  } catch (error) {
    writeLoadingTimelineMark("loading.runtime.engine.error", loadingTimeline, {
      durationMs: loadingDurationSince(engineStartedAt)
    });
    writeDebugLog("error", debugEvent(debugPrefix, "babylon.engine.create.failed"), error);
    showWebglFallback(
      canvas,
      "engine-create-failed",
      getCanvasBackBufferState(canvas),
      writeDebugLog,
      "error",
      item.thumbnailUrl
    );
    throw error;
  }

  if (USE_IOS_WEBKIT_SAFE_MODE && engine.webGLVersion < 2) {
    engine.disableUniformBuffers = true;
  }

  engine.setHardwareScalingLevel(getUnityHardwareScalingLevel(renderDevicePixelRatio));
  syncEngineBackBufferSize(engine, canvas, { renderDevicePixelRatio });

  if (
    USE_IOS_WEBKIT_SAFE_MODE &&
    !(await waitForDrawableEngine(engine, canvas, writeDebugLog, { renderDevicePixelRatio }))
  ) {
    showWebglFallback(
      canvas,
      "zero-drawing-buffer",
      getEngineBackBufferState(engine, canvas),
      writeDebugLog,
      "error",
      item.thumbnailUrl
    );
    engine.dispose();
    throw new Error("WebGL drawing buffer is unavailable");
  }

  const engineCaps = engine.getCaps();
  writeDebugLog("info", debugEvent(debugPrefix, "babylon.engine.ready"), {
    debugBuildId: DEBUG_BUILD_ID,
    safeMode: USE_IOS_WEBKIT_SAFE_MODE,
    iosRenderReason: IOS_RENDER_SKIP_REASON,
    nativeWebglVersion: iosWebglVersion,
    webGLVersion: engine.webGLVersion,
    glInfo: engine.getGlInfo(),
    driverInfo: engine.extractDriverInfo(),
    hardwareScalingLevel: getUnityHardwareScalingLevel(renderDevicePixelRatio),
    renderDevicePixelRatio,
    disableUniformBuffers: engine.disableUniformBuffers,
    supportsUniformBuffers: engine.supportsUniformBuffers,
    postProcessingEnabled,
    caps: {
      maxTextureSize: engineCaps.maxTextureSize,
      maxTexturesImageUnits: engineCaps.maxTexturesImageUnits,
      textureFloat: engineCaps.textureFloat,
      textureFloatLinearFiltering: engineCaps.textureFloatLinearFiltering,
      textureLOD: engineCaps.textureLOD,
      highPrecisionShaderSupported: engineCaps.highPrecisionShaderSupported
    },
    ...getEngineBackBufferState(engine, canvas)
  });
  writeLoadingTimelineMark("loading.runtime.engine.done", loadingTimeline, {
    durationMs: loadingDurationSince(engineStartedAt),
    webGLVersion: engine.webGLVersion,
    renderWidth: engine.getRenderWidth(),
    renderHeight: engine.getRenderHeight()
  });
  return engine;
}
