import { ITEM_MAIN_IMAGE_MAX_EDGE, loadImageElementWithLimit, waitForImages } from "../../platform/imageLimits";
import type { LenticularCardItem } from "./catalog";

export async function loadLenticularFrames(
  item: Pick<LenticularCardItem, "kind" | "frontTextureUrl" | "secondTextureUrl" | "artworkCenterY">,
  signal?: AbortSignal
) {
  signal?.throwIfAborted();
  if (!item.frontTextureUrl?.trim()) throw new Error("光栅卡缺少正面主图");
  const requiresSecond = item.kind === "print";
  if (requiresSecond && !item.secondTextureUrl?.trim()) throw new Error("75 线双变底图缺少第二帧");

  const images = Promise.all([
    loadImageElementWithLimit({
      url: item.frontTextureUrl,
      label: "光栅卡正面主图",
      maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE
    }),
    item.secondTextureUrl
      ? loadImageElementWithLimit({
          url: item.secondTextureUrl,
          label: "光栅卡第二帧",
          maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE
        }).catch((error: unknown) => {
          if (requiresSecond || (error instanceof Error && error.name === "AbortError")) throw error;
          return null;
        })
      : null
  ]);
  const [front, second] = await waitForImages(images, signal);
  signal?.throwIfAborted();

  // 两帧共用同一套 UV。印版要求尺寸一致，横版可回退为单帧。
  const sameSize = second
    && (front.naturalWidth || front.width) === (second.naturalWidth || second.width)
    && (front.naturalHeight || front.height) === (second.naturalHeight || second.height);
  if (requiresSecond && !sameSize) throw new Error("75 线双变底图需要两张尺寸一致的原图");
  return { front, second: sameSize ? second : null, artworkCenterY: item.artworkCenterY };
}
