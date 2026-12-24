import { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture";
import type { Engine } from "@babylonjs/core/Engines/engine";
import type { Scene } from "@babylonjs/core/scene";
import type { DisplayRegion } from "../viewerTypes";

export type CaptureDisplayRegionScreenshotOptions = {
  engine: Engine;
  scene: Scene;
  /** 谷子展示取景区域（CSS 像素）。传入时截图裁剪到该正方形区域，不传则输出完整画面。 */
  displayRegion?: DisplayRegion;
  /** 透明背景截图：捕获时临时将清屏色 alpha 置 0（渲完恢复），背景像素透明。 */
  transparentBackground?: boolean;
  /** 触发一帧渲染，保证 render loop 暂停时也能完成捕获。 */
  renderFrame?: () => void;
};

/**
 * 离屏渲染一帧完整场景作为截图：真实材质、当前相机、完整后处理链（bloom、
 * lift-gamma-gain 等），输出与屏幕所见一致。实现方式是临时把相机的
 * outputRenderTarget 指向一张 RTT，渲一帧后恢复——相机后处理链只在
 * camera 输出路径上执行，customRenderTargets 里挂 RTT 拿不到后处理结果。
 * transparentBackground 为 true 时捕获期间清屏色 alpha 临时置 0，背景像素透明。
 * 输出 PNG dataURL，物理像素分辨率（与 3D 画面一致，DPR>1 时为 CSS 尺寸 × DPR）；
 * 传入 displayRegion 时裁剪到该正方形区域（坐标为 CSS 像素，输出边长 = region.width × DPR），
 * 否则输出完整 canvas 画面。捕获失败时返回 null。
 */
export async function captureDisplayRegionScreenshot({
  engine,
  scene,
  displayRegion,
  transparentBackground,
  renderFrame
}: CaptureDisplayRegionScreenshotOptions): Promise<string | null> {
  // RTT 用物理像素尺寸（drawingBuffer），清晰度与 3D 画面一致——hardwareScalingLevel
  // = 1/DPR，canvas 实际按 CSS×DPR 渲染；用 CSS 尺寸截图在 DPR>1 设备上会比 3D 糊。
  // displayRegion 坐标是 CSS 像素，裁剪时按同一比例放大即可对齐。
  const canvas = engine.getRenderingCanvas();
  const cssWidth = Math.round(canvas?.clientWidth ?? 0);
  const cssHeight = Math.round(canvas?.clientHeight ?? 0);
  const camera = scene.activeCamera;
  if (cssWidth <= 0 || cssHeight <= 0 || !camera) {
    return null;
  }
  const scaleX = engine.getRenderWidth() / cssWidth;
  const scaleY = engine.getRenderHeight() / cssHeight;
  const width = Math.max(1, Math.round(cssWidth * scaleX));
  const height = Math.max(1, Math.round(cssHeight * scaleY));

  const rtt = new RenderTargetTexture(
    "display-region-screenshot",
    { width, height },
    scene,
    {
      generateMipMaps: false,
      generateDepthBuffer: true,
      doNotChangeAspectRatio: false
    }
  );

  // 同步完成整个重定向，render loop 的下一帧到来前恢复，屏幕不会闪空帧
  const previousOutput = camera.outputRenderTarget;
  const previousClearColor = scene.clearColor.clone();
  camera.outputRenderTarget = rtt;
  if (transparentBackground) {
    scene.clearColor.set(0, 0, 0, 0);
  }
  try {
    (renderFrame ?? (() => scene.render()))();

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
    camera.outputRenderTarget = previousOutput;
    scene.clearColor.copyFrom(previousClearColor);
    rtt.dispose();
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
