import { artworkWindow } from "./artwork";
import { PRINT_75 } from "./lenticular-lens/profile";

// 每周期中央 1/2 印 A，左右各 1/4 印 B。
const PIXELS_PER_PERIOD = 8;
type Artwork = HTMLImageElement | HTMLCanvasElement;

/**
 * 正视时由柱顶向纸面追迹主光线。离轴柱顶的落点向外偏移，按近轴折射角
 * 将印版节距放大 1 + t / (n * D)，D 是眼睛到柱顶的距离。只在制版时计算一次。
 * 传入 Infinity 可得到平行光下的标称 75 LPI 印版。
 */
export function lensPlateLayout(maxTextureSize: number, eyeToPaperMm: number) {
  const { width, height, thickness, ior } = PRINT_75;
  if (!(eyeToPaperMm > thickness)) throw new RangeError("观察距离必须大于片材厚度");
  const pitch = PRINT_75.pitch * (1 + thickness / (ior * (eyeToPaperMm - thickness)));
  const periods = 2 * Math.ceil(width / (2 * pitch));
  const longEdge = Math.max(periods, height / pitch);
  const columnsPerPeriod = maxTextureSize >= Math.ceil(longEdge * PIXELS_PER_PERIOD) ? PIXELS_PER_PERIOD : 4;
  if (!(maxTextureSize >= Math.ceil(longEdge * columnsPerPeriod))) {
    throw new RangeError("纹理尺寸上限不足以容纳 75 线双变印版");
  }
  return {
    periods, columnsPerPeriod, pitch,
    width: periods * columnsPerPeriod,
    height: Math.ceil(height / pitch * columnsPerPeriod)
  };
}

/** 原画铺满含裁边的整个印版，按物理节距取景。 */
export async function createLensPlate(
  a: Artwork, b: Artwork, layout: ReturnType<typeof lensPlateLayout>, centerY?: number, signal?: AbortSignal
) {
  signal?.throwIfAborted();
  const first = await prepareFrame(a, layout.periods, signal);
  const second = await prepareFrame(b, layout.periods, signal);
  signal?.throwIfAborted();
  return drawPlate(first, second, layout, layout.width / layout.height, centerY);
}

// 保持原画和边框的竖向构图。
async function prepareFrame(image: Artwork, periods: number, signal?: AbortSignal) {
  const startedAt = performance.now();
  const w = "naturalWidth" in image ? image.naturalWidth : image.width;
  const h = "naturalHeight" in image ? image.naturalHeight : image.height;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("无法创建印版画布");
  ctx.drawImage(image, 0, 0);
  await filterFrameLines(ctx, periods, startedAt, signal);
  return canvas;
}

// 柱镜下水平方向只有 periods 个采样点。交错前分帧处理，避免整根细金线落在未采到的列。
// 用平方近似转到线性空间，再按覆盖率取均值。纵向和相邻帧不混色。
async function filterFrameLines(ctx: CanvasRenderingContext2D, periods: number, batchStart: number, signal?: AbortSignal) {
  const { width, height } = ctx.canvas;
  const radius = Math.floor(width / periods / 2);
  if (!radius) return;
  const pixels = ctx.getImageData(0, 0, width, height);
  const rgba = pixels.data;
  const row = new Uint8ClampedArray(width * 4);
  const windowSize = 2 * radius + 1;
  for (let start = 0; start < rgba.length; start += row.length) {
    // 与 UGC 贴图打包相同，按 16 ms 预算让出主线程。取消预载后不再处理剩余行。
    if (performance.now() - batchStart >= 16) {
      await new Promise(resolve => setTimeout(resolve, 0));
      signal?.throwIfAborted();
      batchStart = performance.now();
    }
    row.set(rgba.subarray(start, start + row.length));
    // 每行只扫一次。加入右端像素，窗口完整时写回中心，再移除左端像素。
    let r = 0, g = 0, b = 0, alpha = 0;
    for (let right = 0; right < row.length; right += 4) {
      const incoming = row[right + 3];
      r += incoming * row[right] ** 2;
      g += incoming * row[right + 1] ** 2;
      b += incoming * row[right + 2] ** 2;
      alpha += incoming;

      const left = right - 2 * radius * 4;
      if (left < 0) continue;
      if (alpha) {
        const i = start + left + radius * 4;
        rgba[i] = Math.sqrt(r / alpha);
        rgba[i + 1] = Math.sqrt(g / alpha);
        rgba[i + 2] = Math.sqrt(b / alpha);
        rgba[i + 3] = alpha / windowSize;
      }

      const outgoing = row[left + 3];
      r -= outgoing * row[left] ** 2;
      g -= outgoing * row[left + 1] ** 2;
      b -= outgoing * row[left + 2] ** 2;
      alpha -= outgoing;
    }
  }
  ctx.putImageData(pixels, 0, 0);
}

/** 按统一的取景区域和整数像素边界绘制两帧，半透明墨条保留原始透明度。 */
function drawPlate(
  a: Artwork, b: Artwork,
  { width, height, columnsPerPeriod }: { width: number; height: number; columnsPerPeriod: number },
  aspect: number, centerY?: number
): HTMLCanvasElement {
  const plate = document.createElement("canvas");
  plate.width = width;
  plate.height = height;
  const ctx = plate.getContext("2d");
  if (!ctx) throw new Error("无法创建光栅印版画布");

  // 两次都先等比取景，整数边界仅裁剪写入区域，避免逐条缩放串色。
  const draw = (image: Artwork) => {
    const w = "naturalWidth" in image ? image.naturalWidth : image.width;
    const h = "naturalHeight" in image ? image.naturalHeight : image.height;
    const crop = artworkWindow(w, h, aspect, centerY);
    ctx.drawImage(image, crop.x * w, crop.y * h, crop.width * w, crop.height * h, 0, 0, width, height);
  };
  draw(b);
  ctx.save();
  ctx.beginPath();
  for (let x = columnsPerPeriod / 4; x < width; x += columnsPerPeriod) {
    ctx.rect(x, 0, columnsPerPeriod / 2, height);
  }
  ctx.clip();
  ctx.clearRect(0, 0, width, height);
  draw(a);
  ctx.restore();
  ctx.beginPath();
  return plate;
}
