import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import type { Engine } from "@babylonjs/core/Engines/engine";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Scene } from "@babylonjs/core/scene";

import type { DisplayRegion } from "../viewerTypes";

export type CaptureDisplayRegionAlphaMapOptions = {
  engine: Engine;
  scene: Scene;
  /** 参与剪影的谷子 mesh（通常是 ImportMeshAsync 返回的 loadedMeshes）。 */
  meshes: readonly AbstractMesh[];
  /** 谷子展示取景区域（CSS 像素）。传入时裁剪到该正方形区域，不传则输出完整画面。 */
  displayRegion?: DisplayRegion;
  /** 触发一帧渲染，保证 render loop 暂停时也能完成捕获。 */
  renderFrame?: () => void;
};

/**
 * 离屏渲染一帧谷子剪影：只画传入的 mesh，材质统一替换为不透明白色，
 * 清屏色全透明。输出 PNG dataURL，物理像素分辨率（与 3D 画面一致，DPR>1 时为
 * CSS 尺寸 × DPR）：传入 displayRegion 时裁剪到该正方形区域（坐标为 CSS 像素，
 * 输出边长 = region.width × DPR），与 getDisplayRegionScreenshot 的输出尺寸和
 * 区域完全一致；不传时输出完整 canvas 画面。物品区域非透明（白色），其余全透明。
 * 捕获失败时返回 null。
 */
export async function captureDisplayRegionAlphaMap({
  engine,
  scene,
  meshes,
  displayRegion,
  renderFrame
}: CaptureDisplayRegionAlphaMapOptions): Promise<string | null> {
  // 输出用物理像素尺寸（drawingBuffer），与截图接口一致——hardwareScalingLevel
  // = 1/DPR，canvas 实际按 CSS×DPR 渲染；用 CSS 尺寸在 DPR>1 设备上会糊。
  // displayRegion 坐标是 CSS 像素，裁剪时按同一比例放大即可对齐。
  const canvas = engine.getRenderingCanvas();
  const cssWidth = Math.round(canvas?.clientWidth ?? 0);
  const cssHeight = Math.round(canvas?.clientHeight ?? 0);
  if (cssWidth <= 0 || cssHeight <= 0) {
    return null;
  }
  const scaleX = engine.getRenderWidth() / cssWidth;
  const scaleY = engine.getRenderHeight() / cssHeight;
  const width = Math.max(1, Math.round(cssWidth * scaleX));
  const height = Math.max(1, Math.round(cssHeight * scaleY));

  const captureMeshes = meshes.filter(
    (mesh) => mesh.isVisible && mesh.isEnabled(false) && mesh.getTotalVertices() > 0
  );
  if (captureMeshes.length === 0) {
    return null;
  }

  const material = new StandardMaterial("display-region-alpha-map-material", scene);
  material.disableLighting = true;
  material.emissiveColor = Color3.White();
  material.specularColor = Color3.Black();

  const rtt = new RenderTargetTexture(
    "display-region-alpha-map",
    { width, height },
    scene,
    {
      generateMipMaps: false,
      generateDepthBuffer: true,
      doNotChangeAspectRatio: false
    }
  );
  rtt.clearColor = new Color4(0, 0, 0, 0);
  rtt.renderList = [...captureMeshes];
  // 剪影只关心覆盖范围，统一替换材质，避免玻璃/贴纸等透明材质不写 alpha 导致缺块。
  rtt.setMaterialForRendering(captureMeshes, material);
  rtt.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;

  // RTT 首帧渲染时替换材质若未编译完成，该帧 mesh 会被跳过（得到全透明图），
  // 所以先强制编译好再触发渲染。
  await Promise.all(
    captureMeshes.map((mesh) => material.forceCompilationAsync(mesh).catch(() => undefined))
  );

  try {
    const rendered = new Promise<void>((resolve) => {
      rtt.onAfterRenderObservable.addOnce(() => resolve());
    });
    scene.customRenderTargets.push(rtt);
    renderFrame?.();
    await rendered;

    const pixels = await rtt.readPixels();
    if (!pixels) {
      return null;
    }
    return pixelsToPngDataUrl(
      new Uint8ClampedArray(pixels.buffer, pixels.byteOffset, pixels.byteLength),
      width,
      height,
      displayRegion,
      scaleX,
      scaleY
    );
  } finally {
    const index = scene.customRenderTargets.indexOf(rtt);
    if (index >= 0) {
      scene.customRenderTargets.splice(index, 1);
    }
    rtt.dispose();
    material.dispose();
  }
}

/** readPixels 返回的数据以左下角为原点（自下而上），写入 ImageData 前需要按行翻转。 */
function pixelsToPngDataUrl(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  displayRegion?: DisplayRegion,
  scaleX = 1,
  scaleY = 1
): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    return null;
  }

  const imageData = context.createImageData(width, height);
  const rowBytes = width * 4;
  for (let y = 0; y < height; y += 1) {
    const sourceStart = (height - 1 - y) * rowBytes;
    imageData.data.set(pixels.subarray(sourceStart, sourceStart + rowBytes), y * rowBytes);
  }
  context.putImageData(imageData, 0, 0);

  if (!displayRegion) {
    return canvas.toDataURL("image/png");
  }

  // displayRegion 坐标是 CSS 像素，源图是物理像素，按比例放大后裁剪
  const cropSize = Math.max(1, Math.round(displayRegion.width * scaleX));
  const cropX = Math.round((displayRegion.center.x - displayRegion.width * 0.5) * scaleX);
  const cropY = Math.round((displayRegion.center.y - displayRegion.width * 0.5) * scaleY);
  const cropped = document.createElement("canvas");
  cropped.width = cropSize;
  cropped.height = cropSize;
  const cropContext = cropped.getContext("2d");
  if (!cropContext) {
    return null;
  }
  // drawImage 会自动处理裁剪区域超出画面边界的情况（越界部分保持透明）
  cropContext.drawImage(canvas, cropX, cropY, cropSize, cropSize, 0, 0, cropSize, cropSize);
  return cropped.toDataURL("image/png");
}
