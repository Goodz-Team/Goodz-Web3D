import { ITEM_MAIN_IMAGE_MAX_EDGE } from "../../platform/imageLimits";

/** 竖版印刷卡的固定规格。总帧数包含正视主图，由调用方提供的图片数量决定。 */
export const LENTICULAR_CONFIG = {
  lensLpi: 75,
  supportedFrameCounts: [2, 3, 4],
  maxImageEdge: ITEM_MAIN_IMAGE_MAX_EDGE,
  requireSameDimensions: true,
  sharedFrontAndBack: true
} as const;

export type PrintFrameCount = typeof LENTICULAR_CONFIG.supportedFrameCounts[number];
export type PrintFrames<T> = readonly T[] & { readonly length: PrintFrameCount };

/** 中心位置按输入顺序排列，单位为一个柱镜周期。每组列数按画质从高到低排列。 */
export const PRINT_LAYOUTS: {
  [N in PrintFrameCount]: {
    name: string;
    centers: readonly number[] & { length: N };
    columnTiers: readonly number[];
  }
} = {
  2: { name: "双变", centers: [0.5, 0], columnTiers: [8, 4] },
  3: { name: "三变", centers: [0.5, 5/6, 1/6], columnTiers: [12, 6, 3] },
  4: { name: "四变", centers: [0.5, 0.75, 0.25, 0], columnTiers: [8, 4] }
};

const { lensLpi, supportedFrameCounts } = LENTICULAR_CONFIG;
const minFrames = Math.min(...supportedFrameCounts);
const maxFrames = Math.max(...supportedFrameCounts) as PrintFrameCount;

export function assertPrintFrameCount(count: number): asserts count is PrintFrameCount {
  if (supportedFrameCounts.some(n => n === count)) return;
  const reason = count > maxFrames
    ? `最多${PRINT_LAYOUTS[maxFrames].name}，frame_textures 最多提供 ${maxFrames - 1} 张附加图`
    : "请提供 main_texture 和 frame_textures[0]";
  throw new RangeError(`${lensLpi} 线光栅卡需要 ${minFrames} 至 ${maxFrames} 帧，${reason}`);
}

export function frameField(index: number) {
  return index === 0 ? "main_texture" : `frame_textures[${index - 1}]`;
}

/** SDK 和本地目录共用。逐项检查空槽，避免后续帧错位。 */
export function normalizePrintFrameUrls(urls: readonly unknown[]): PrintFrames<string> {
  assertPrintFrameCount(Array.isArray(urls) ? urls.length : 0);
  return Array.from(urls, (url, i) => {
    if (typeof url !== "string" || !url.trim()) throw new Error(`${lensLpi} 线光栅卡缺少有效的 ${frameField(i)}`);
    return url.trim();
  }) as PrintFrames<string>;
}
