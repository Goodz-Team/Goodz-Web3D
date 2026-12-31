import { artworkWindow } from "./artwork";
import { assertPrintFrameCount, PRINT_LAYOUTS, type PrintFrameCount } from "./config";
import { PRINT_75 } from "./lenticular-lens/profile";

type Artwork = HTMLImageElement | HTMLCanvasElement;

/** 按 A、B、C、D 给出墨条中心在周期内的位置。制版与光线采样共用。 */
export function frameLayout(frameCount: PrintFrameCount, columnsPerPeriod: number) {
  const spec = PRINT_LAYOUTS[frameCount];
  if (!spec?.columnTiers.includes(columnsPerPeriod)) throw new RangeError("无效的光栅印版分区");
  // 正视 A 的左边界须落在整列。四列四变时所有墨条右移半列，采样同步补偿。
  const start = spec.centers[0] * columnsPerPeriod - columnsPerPeriod / frameCount / 2;
  const shift = (Math.ceil(start) - start) / columnsPerPeriod;
  return { centers: spec.centers.map(center => center + shift), shift };
}

/**
 * 正视时由柱顶向纸面追迹主光线。离轴柱顶的落点向外偏移，按近轴折射角
 * 将印版节距放大 1 + t / (n * D)，D 是眼睛到柱顶的距离。只在制版时计算一次。
 * 传入 Infinity 可得到平行光下的标称 75 LPI 印版。
 */
export function lensPlateLayout(maxTextureSize: number, eyeToPaperMm: number, frameCount: PrintFrameCount) {
  assertPrintFrameCount(frameCount);
  const { width, height, thickness, ior } = PRINT_75;
  if (!(eyeToPaperMm > thickness)) throw new RangeError("观察距离必须大于片材厚度");
  const pitch = PRINT_75.pitch * (1 + thickness / (ior * (eyeToPaperMm - thickness)));
  const periods = 2 * Math.ceil(width / (2 * pitch));
  const longEdge = Math.max(periods, height / pitch);
  const tiers = PRINT_LAYOUTS[frameCount].columnTiers;
  const columnsPerPeriod = tiers.find(columns => maxTextureSize >= Math.ceil(longEdge * columns));
  if (!columnsPerPeriod) throw new RangeError(`纹理尺寸上限不足以容纳 ${PRINT_75.lpi} 线 ${frameCount} 帧印版`);
  return {
    frameCount, periods, columnsPerPeriod, pitch,
    centers: frameLayout(frameCount, columnsPerPeriod).centers,
    width: periods * columnsPerPeriod,
    height: Math.ceil(height / pitch * columnsPerPeriod)
  };
}

/** 原画铺满含裁边的整个印版，按物理节距取景。 */
export async function createLensPlate(
  frames: readonly Artwork[], layout: ReturnType<typeof lensPlateLayout>, centerY?: number, signal?: AbortSignal
) {
  signal?.throwIfAborted();
  const { frameCount, columnsPerPeriod, periods, width, height, centers } = layout;
  if (frames.length !== frameCount) throw new RangeError("原图数量与光栅印版帧数不一致");
  const bandWidth = columnsPerPeriod / frameCount;
  const plate = document.createElement("canvas");
  plate.width = width;
  plate.height = height;
  const ctx = plate.getContext("2d");
  if (!ctx) throw new Error("无法创建光栅印版画布");

  // 原图已校验为等大。逐帧复用滤波画布，避免同时保留四张全尺寸副本。
  const source = frames[0];
  const work = document.createElement("canvas");
  const w = "naturalWidth" in source ? source.naturalWidth : source.width;
  const h = "naturalHeight" in source ? source.naturalHeight : source.height;
  work.width = w;
  work.height = h;
  const crop = artworkWindow(w, h, width / height, centerY);
  try {
    const filter = work.getContext("2d", { willReadFrequently: true });
    if (!filter) throw new Error("无法创建印版画布");
    for (const [index, image] of frames.entries()) {
      const startedAt = performance.now();
      filter.clearRect(0, 0, w, h);
      filter.drawImage(image, 0, 0);
      await filterFrameLines(filter, periods, startedAt, signal);
      signal?.throwIfAborted();

      // 只裁剪写入区，整幅图等比缩放。跨周期的墨条从负列开始，画布两端各留半条。
      const start = Math.round(centers[index] * columnsPerPeriod - bandWidth / 2);
      ctx.save();
      ctx.beginPath();
      for (let x = start; x < width; x += columnsPerPeriod) ctx.rect(x, 0, bandWidth, height);
      ctx.clip();
      ctx.drawImage(work, crop.x * w, crop.y * h, crop.width * w, crop.height * h, 0, 0, width, height);
      ctx.restore();
    }
    ctx.beginPath();
    return plate;
  } catch (error) {
    plate.width = 0;
    throw error;
  } finally {
    work.width = 0;
  }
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
