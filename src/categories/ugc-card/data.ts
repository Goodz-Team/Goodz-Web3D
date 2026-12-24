import { fetchCardDetail } from "../../embed/cardDetailApi";
import { buildItemFromCardDetail } from "../../embed/cardDetailItem";
import { assetUrl } from "../assetUrl";
import type { UgcCardItem } from "./catalog";

/** 带 cardId 的条目读取普通卡牌正面数据，保留调用方的条目 id、材质和 UGC 卡背。 */
export async function loadUgcCardItem(item: UgcCardItem): Promise<UgcCardItem> {
  if (item.cardId === undefined) {
    return item;
  }

  const detail = await fetchCardDetail({
    cardId: item.cardId,
    apiEndpoint: assetUrl("api/card-detail")
  });
  return {
    ...item,
    ...buildItemFromCardDetail("card", detail),
    id: item.id,
    backTextureUrl: item.backTextureUrl,
    materialCollection: item.materialCollection
  } as UgcCardItem;
}
