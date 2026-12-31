import { isImageDimensionLimitError, loadImageElementWithLimit, waitForImages } from "../../platform/imageLimits";
import type { LenticularArtworkItem, LenticularPrintItem } from "./catalog";
import { frameField, LENTICULAR_CONFIG, normalizePrintFrameUrls, type PrintFrames } from "./config";

export type LoadedPrintFrames = {
  kind: "print";
  frames: PrintFrames<HTMLImageElement>;
  artworkCenterY?: number;
};

const { maxImageEdge, lensLpi, requireSameDimensions } = LENTICULAR_CONFIG;

function sameSize(a: HTMLImageElement, b: HTMLImageElement) {
  return (a.naturalWidth || a.width) === (b.naturalWidth || b.width)
    && (a.naturalHeight || a.height) === (b.naturalHeight || b.height);
}

async function loadPrintFrame(url: string, i: number) {
  const label = `光栅卡第 ${i + 1} 帧（${frameField(i)}）`;
  try {
    return await loadImageElementWithLimit({ url, label, maxEdge: maxImageEdge });
  } catch (error) {
    if (isImageDimensionLimitError(error) || (error instanceof Error && error.name === "AbortError")) throw error;
    throw new Error(`${label}加载失败 ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }
}

type PrintSources = Pick<LenticularPrintItem, "kind" | "frameTextureUrls" | "artworkCenterY">;
type ArtworkSources = Pick<LenticularArtworkItem, "kind" | "frontTextureUrl" | "secondTextureUrl" | "artworkCenterY">;

async function loadPrintFrames(item: PrintSources, signal?: AbortSignal): Promise<LoadedPrintFrames> {
  const urls = normalizePrintFrameUrls(item.frameTextureUrls);
  const frames = await waitForImages(Promise.all(urls.map(loadPrintFrame)), signal);
  signal?.throwIfAborted();
  for (let i = 1; i < frames.length; i++) {
    if (requireSameDimensions && !sameSize(frames[0], frames[i])) {
      throw new Error(`${lensLpi} 线光栅卡 ${frameField(i)} 必须与 main_texture 尺寸一致`);
    }
  }
  return { kind: "print", frames: frames as PrintFrames<HTMLImageElement>, artworkCenterY: item.artworkCenterY };
}

export async function loadLenticularFrames(
  item: PrintSources | ArtworkSources,
  signal?: AbortSignal
) {
  signal?.throwIfAborted();
  if (item.kind === "print") return loadPrintFrames(item, signal);
  if (!item.frontTextureUrl?.trim()) throw new Error("光栅卡缺少正面主图");

  const images = Promise.all([
    loadImageElementWithLimit({
      url: item.frontTextureUrl,
      label: "光栅卡正面主图",
      maxEdge: maxImageEdge
    }),
    item.secondTextureUrl
      ? loadImageElementWithLimit({
          url: item.secondTextureUrl,
          label: "光栅卡第二帧",
          maxEdge: maxImageEdge
        }).catch((error: unknown) => {
          if (error instanceof Error && error.name === "AbortError") throw error;
          return null;
        })
      : null
  ]);
  const [front, second] = await waitForImages(images, signal);
  signal?.throwIfAborted();

  // 横版两帧共用同一套 UV，尺寸不一致时回退为单帧。
  return {
    kind: "lenticular" as const, front, second: second && sameSize(front, second) ? second : null,
    artworkCenterY: item.artworkCenterY
  };
}
