import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Engine } from "@babylonjs/core/Engines/engine";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Scene } from "@babylonjs/core/scene";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { MOBILE_BADGE_MAX_SCREEN_HEIGHT, MOBILE_BADGE_MAX_SCREEN_WIDTH } from "../../config/unityScene";
import type { DebugLogLevel } from "../../debug/log";
import { getHierarchyBounds } from "../mesh/geometry";
import type { DisplayRegion, ThumbnailRegion } from "../viewerTypes";

type DebugLogger = (level: DebugLogLevel, ...args: unknown[]) => void;

type DisplayRegionRef = {
  current: DisplayRegion | undefined;
};

type MobileObjectFramingOptions = {
  canvas: HTMLCanvasElement;
  engine: Engine;
  scene: Scene;
  camera: FreeCamera;
  stageRoot: TransformNode;
  stageRootBasePosition: Vector3;
  stageRootBaseScaling: Vector3;
  objectRoot: TransformNode;
  importScale: number;
  mobileFramingCentering?: boolean;
  frameWithProjection?: boolean;
  displayRegionRef?: DisplayRegionRef;
  thumbnailRegion?: ThumbnailRegion;
  /** displayRegion 模式下物体占目标区域的比例，按品类传入 */
  displayRegionFitRatio?: number;
  /**
   * Re-sync the engine back buffer with the current canvas CSS dimensions.
   * Called before each framing pass to ensure renderScaleX/Y is accurate.
   */
  syncEngine?: () => void;
  writeDebugLog: DebugLogger;
  debugEventName: string;
};

const MOBILE_VIEWPORT_MAX_WIDTH = 768;

/** 与取景逻辑一致的"手机窄屏"判定：视口短边 ≤768px 或触屏设备。 */
export function isMobileNarrowViewport(width: number, height: number): boolean {
  return (
    Math.min(width, height) <= MOBILE_VIEWPORT_MAX_WIDTH ||
    window.matchMedia?.("(pointer: coarse)")?.matches === true
  );
}
const MOBILE_CENTERING_ITERATIONS = 4;
// 外部传入 displayRegion 时的默认占比，品类可通过 displayRegionFitRatio 覆盖
const DISPLAY_REGION_FIT_RATIO = 0.82;

export function createMobileObjectFramingController({
  canvas,
  engine,
  scene,
  camera,
  stageRoot,
  stageRootBasePosition,
  stageRootBaseScaling,
  objectRoot,
  importScale,
  mobileFramingCentering = true,
  frameWithProjection = false,
  displayRegionRef,
  thumbnailRegion,
  displayRegionFitRatio = DISPLAY_REGION_FIT_RATIO,
  syncEngine,
  writeDebugLog,
  debugEventName
}: MobileObjectFramingOptions) {
  function getActiveDisplayRegion(width: number, height: number): DisplayRegion | undefined {
    if (displayRegionRef?.current || !thumbnailRegion) {
      return displayRegionRef?.current;
    }
    // 将缩略图居中等比放入画布。只影响取景，不改变调用方的截图裁剪区域。
    const side = Math.min(width, height);
    return {
      width: thumbnailRegion.width * side,
      center: {
        x: width / 2 + (thumbnailRegion.center.x - 0.5) * side,
        y: height / 2 + (thumbnailRegion.center.y - 0.5) * side
      }
    };
  }

  function getViewportMetrics() {
    // Force a synchronous layout reflow so getBoundingClientRect returns
    // the current dimensions — not a stale snapshot from the previous frame.
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    canvas.offsetWidth;
    const canvasRect = canvas.getBoundingClientRect();
    const canvasWidth = Math.max(canvasRect.width || canvas.clientWidth, 1);
    const canvasHeight = Math.max(canvasRect.height || canvas.clientHeight, 1);
    const renderScaleX = engine.getRenderWidth() / canvasWidth;
    const renderScaleY = engine.getRenderHeight() / canvasHeight;

    const displayRegion = getActiveDisplayRegion(canvasWidth, canvasHeight);
    if (displayRegion) {
      // Target square region in CSS pixels relative to the container top-left.
      // The canvas fills the container, so the same coordinates apply to canvas space.
      const regionWidth = Math.max(1, displayRegion.width);
      const regionLeft = displayRegion.center.x - regionWidth * 0.5;
      const regionTop = displayRegion.center.y - regionWidth * 0.5;

      return {
        hasDisplayRegion: true,
        aspect: 1,
        width: regionWidth,
        height: regionWidth,
        targetX: (regionLeft + regionWidth * 0.5) * renderScaleX,
        targetY: (regionTop + regionWidth * 0.5) * renderScaleY,
        renderWidth: regionWidth * renderScaleX,
        renderHeight: regionWidth * renderScaleY,
        isMobileViewport: true,
        visibleViewport: {
          width: regionWidth,
          height: regionWidth
        }
      };
    }

    const visualViewport = window.visualViewport;
    const viewportLeft = visualViewport?.offsetLeft ?? canvasRect.left;
    const viewportTop = visualViewport?.offsetTop ?? canvasRect.top;
    const viewportRight = visualViewport ? viewportLeft + visualViewport.width : canvasRect.right;
    const viewportBottom = visualViewport ? viewportTop + visualViewport.height : canvasRect.bottom;
    const visibleLeft = Math.max(0, Math.min(canvasWidth, Math.max(canvasRect.left, viewportLeft) - canvasRect.left));
    const visibleTop = Math.max(0, Math.min(canvasHeight, Math.max(canvasRect.top, viewportTop) - canvasRect.top));
    const visibleRight = Math.max(visibleLeft, Math.min(canvasWidth, Math.min(canvasRect.right, viewportRight) - canvasRect.left));
    const visibleBottom = Math.max(visibleTop, Math.min(canvasHeight, Math.min(canvasRect.bottom, viewportBottom) - canvasRect.top));
    const visibleWidth = visibleRight - visibleLeft;
    const visibleHeight = visibleBottom - visibleTop;
    const width = Math.max(1, visibleWidth);
    const height = Math.max(1, visibleHeight);
    const aspect = Math.max(width / height, 0.01);

    return {
      hasDisplayRegion: false,
      aspect,
      width,
      height,
      targetX: (visibleLeft + width * 0.5) * renderScaleX,
      targetY: (visibleTop + height * 0.5) * renderScaleY,
      renderWidth: width * renderScaleX,
      renderHeight: height * renderScaleY,
      isMobileViewport:
        Math.min(width, height) <= MOBILE_VIEWPORT_MAX_WIDTH ||
        window.matchMedia?.("(pointer: coarse)")?.matches === true,
      visibleViewport: {
        width,
        height
      }
    };
  }

  function getProjectedBounds(meshes: AbstractMesh[]) {
    // Work in screen space so the fit is based on what the user actually sees after camera projection.
    const viewport = camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight());
    const transformMatrix = scene.getTransformMatrix();
    const worldIdentity = Matrix.Identity();
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;

    meshes
      .filter((mesh) => mesh.getTotalVertices() > 0)
      .forEach((mesh) => {
        mesh.computeWorldMatrix(true);
        mesh.getBoundingInfo().boundingBox.vectorsWorld.forEach((corner) => {
          const projected = Vector3.Project(corner, worldIdentity, transformMatrix, viewport);
          minX = Math.min(minX, projected.x);
          minY = Math.min(minY, projected.y);
          maxX = Math.max(maxX, projected.x);
          maxY = Math.max(maxY, projected.y);
        });
      });

    if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) {
      return null;
    }

    return {
      minX,
      minY,
      maxX,
      maxY,
      centerX: (minX + maxX) * 0.5,
      centerY: (minY + maxY) * 0.5
    };
  }

  function resetMobileStageFraming() {
    stageRoot.position.copyFrom(stageRootBasePosition);
    stageRoot.scaling.copyFrom(stageRootBaseScaling);
    objectRoot.scaling.setAll(importScale);
    stageRoot.computeWorldMatrix(true);
  }

  function calculateMobileStagePosition(meshes: AbstractMesh[]) {
    // Re-sync the engine back buffer with the current canvas CSS dimensions
    // before reading viewport metrics. This ensures renderScaleX/Y is accurate
    // even when the canvas resized since the last render frame.
    syncEngine?.();
    const viewportMetrics = getViewportMetrics();
    const framingMeshes = meshes;
    const { hasDisplayRegion } = viewportMetrics;

    resetMobileStageFraming();
    if (frameWithProjection) {
      camera.unfreezeProjectionMatrix();
    }
    // Force the camera and scene matrices to fully recompute with the current
    // engine dimensions.  Without this, the cached view / projection matrices
    // may still reflect the *previous* frame's canvas size — particularly on
    // iOS Safari where the viewport height changes as the URL bar shows/hides.
    camera.update();
    scene.updateTransformMatrix(true);
    // Access the matrix once so the lazy recompute actually fires.
    void scene.getTransformMatrix();

    if (!hasDisplayRegion && !viewportMetrics.isMobileViewport) {
      return null;
    }

    // First measure the imported Unity position, then scale the object to fit the target viewport.
    framingMeshes.forEach((mesh) => mesh.computeWorldMatrix(true));

    const baseBounds = getProjectedBounds(framingMeshes);

    if (!baseBounds) {
      return null;
    }

    const baseWidth = Math.max(baseBounds.maxX - baseBounds.minX, 1);
    const baseHeight = Math.max(baseBounds.maxY - baseBounds.minY, 1);
    // When a target display region is provided, fit exactly inside the square
    // and allow scaling up so the object always fills the region.
    // Otherwise keep the original mobile padding ratios and never enlarge.
    const maxWidthRatio = hasDisplayRegion ? displayRegionFitRatio : MOBILE_BADGE_MAX_SCREEN_WIDTH;
    const maxHeightRatio = hasDisplayRegion ? displayRegionFitRatio : MOBILE_BADGE_MAX_SCREEN_HEIGHT;
    const fitScale = hasDisplayRegion
      ? Math.min(
          (viewportMetrics.renderWidth * maxWidthRatio) / baseWidth,
          (viewportMetrics.renderHeight * maxHeightRatio) / baseHeight
        )
      : Math.min(
          1,
          (viewportMetrics.renderWidth * maxWidthRatio) / baseWidth,
          (viewportMetrics.renderHeight * maxHeightRatio) / baseHeight
        );
    if (frameWithProjection) {
      const viewport = camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight());
      const centerX = viewport.x + viewport.width * 0.5;
      const centerY = viewport.y + viewport.height * 0.5;
      const targetX = hasDisplayRegion || mobileFramingCentering ? viewportMetrics.targetX : baseBounds.centerX;
      const targetY = hasDisplayRegion || mobileFramingCentering ? viewportMetrics.targetY : baseBounds.centerY;
      // 在裁剪空间缩放和平移，保留 Unity 模型与相机间的视线方向。
      const framing = Matrix.Scaling(fitScale, fitScale, 1).setTranslationFromFloats(
        2 * (targetX - centerX - (baseBounds.centerX - centerX) * fitScale) / viewport.width,
        -2 * (targetY - centerY - (baseBounds.centerY - centerY) * fitScale) / viewport.height,
        0
      );
      camera.freezeProjectionMatrix(camera.getProjectionMatrix(true).multiply(framing));
      scene.updateTransformMatrix(true);
      return null;
    }

    const targetObjectScale = importScale * fitScale;
    objectRoot.scaling.setAll(targetObjectScale);
    stageRoot.computeWorldMatrix(true);
    framingMeshes.forEach((mesh) => mesh.computeWorldMatrix(true));
    scene.updateTransformMatrix(true);

    let bounds = getProjectedBounds(framingMeshes);

    if (!bounds) {
      return null;
    }

    // Skip centering iterations when disabled and no explicit target region is set.
    if (!hasDisplayRegion && !mobileFramingCentering) {
      return {
        aspect: viewportMetrics.aspect,
        target: { x: viewportMetrics.targetX, y: viewportMetrics.targetY },
        fitScale,
        baseBounds,
        before: bounds,
        visibleViewport: viewportMetrics.visibleViewport,
        deltaWorld: { x: 0, y: 0, z: 0 },
        objectScale: targetObjectScale,
        stagePosition: stageRootBasePosition.clone()
      };
    }

    const viewport = camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight());
    const worldIdentity = Matrix.Identity();
    let accumulatedDelta = Vector3.Zero();

    for (let iteration = 0; iteration < MOBILE_CENTERING_ITERATIONS; iteration += 1) {
      const worldBounds = getHierarchyBounds(framingMeshes);
      const worldCenter = worldBounds.min.add(worldBounds.max).scale(0.5);
      const projectedWorldCenter = Vector3.Project(worldCenter, worldIdentity, scene.getTransformMatrix(), viewport);
      const viewMatrix = scene.getViewMatrix();
      const projectionMatrix = scene.getProjectionMatrix();
      // Convert the screen-space offset back into world space at the badge depth, then move stageRoot directly.
      const sourceWorld = Vector3.Unproject(
        new Vector3(bounds.centerX, bounds.centerY, projectedWorldCenter.z),
        engine.getRenderWidth(),
        engine.getRenderHeight(),
        worldIdentity,
        viewMatrix,
        projectionMatrix
      );
      const targetWorld = Vector3.Unproject(
        new Vector3(viewportMetrics.targetX, viewportMetrics.targetY, projectedWorldCenter.z),
        engine.getRenderWidth(),
        engine.getRenderHeight(),
        worldIdentity,
        viewMatrix,
        projectionMatrix
      );
      const deltaWorldVector = targetWorld.subtract(sourceWorld);
      accumulatedDelta = accumulatedDelta.add(deltaWorldVector);
      stageRoot.position.addInPlace(deltaWorldVector);
      stageRoot.computeWorldMatrix(true);
      framingMeshes.forEach((mesh) => mesh.computeWorldMatrix(true));
      scene.updateTransformMatrix(true);
      bounds = getProjectedBounds(framingMeshes);

      if (!bounds) {
        return null;
      }
    }

    return {
      aspect: viewportMetrics.aspect,
      target: { x: viewportMetrics.targetX, y: viewportMetrics.targetY },
      fitScale,
      baseBounds,
      before: bounds,
      visibleViewport: viewportMetrics.visibleViewport,
      deltaWorld: {
        x: accumulatedDelta.x,
        y: accumulatedDelta.y,
        z: accumulatedDelta.z
      },
      objectScale: targetObjectScale,
      stagePosition: stageRoot.position.clone()
    };
  }

  function center(meshes: AbstractMesh[]) {
    const framing = calculateMobileStagePosition(meshes);

    if (!framing) {
      // console.log("[framing] center() → null (no framing)");
      return;
    }

    // console.log("[framing] center() result", {
    //   fitScale: framing.fitScale.toFixed(4),
    //   objectScale: framing.objectScale.toFixed(4),
    //   stagePos: {
    //     x: framing.stagePosition.x.toFixed(4),
    //     y: framing.stagePosition.y.toFixed(4),
    //     z: framing.stagePosition.z.toFixed(4)
    //   },
    //   target: { x: framing.target.x.toFixed(1), y: framing.target.y.toFixed(1) }
    // });

    stageRoot.position.copyFrom(framing.stagePosition);
    objectRoot.scaling.setAll(framing.objectScale);
    stageRoot.computeWorldMatrix(true);
    meshes.forEach((mesh) => mesh.computeWorldMatrix(true));
    const after = getProjectedBounds(meshes);

    writeDebugLog("info", debugEventName, {
      aspect: framing.aspect,
      target: framing.target,
      fitScale: framing.fitScale,
      visibleViewport: framing.visibleViewport,
      baseBounds: framing.baseBounds,
      afterIterations: framing.before,
      after,
      deltaWorld: framing.deltaWorld,
      objectScale: framing.objectScale,
      stagePosition: {
        x: framing.stagePosition.x,
        y: framing.stagePosition.y,
        z: framing.stagePosition.z
      }
    });
  }

  return { center };
}
