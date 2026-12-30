import { assetUrl } from "../assetUrl";
import type { CatalogCategory, CatalogItemBase } from "../types";
import { UGC_CARD_CATEGORY, type UgcCardSharedAssets } from "../ugc-card/catalog";

export type LenticularArtworkItem = CatalogItemBase & {
  kind?: "lenticular";
  frontTextureUrl: string;
  secondTextureUrl?: string;
  backTextureUrl?: string;
  /** 75 线卡的单图 SAMPLE 预览沿用成品方向。 */
  portrait?: boolean;
  /** 竖版原画裁成横版时的纵向取景中心，0 为顶边，1 为底边。 */
  artworkCenterY?: number;
};

export type LenticularPrintItem = Omit<LenticularArtworkItem, "kind" | "backTextureUrl" | "portrait"> & {
  kind: "print";
  lensLpi: 75;
  secondTextureUrl: string;
};

export type LenticularCardItem = LenticularArtworkItem | LenticularPrintItem;

export type LenticularCardSharedAssets = UgcCardSharedAssets;

export type LenticularCardCategory = CatalogCategory<LenticularCardItem, LenticularCardSharedAssets> & {
  id: "lenticular_card";
};

export const LENTICULAR_CARD_CATEGORY: LenticularCardCategory = {
  id: "lenticular_card",
  name: "光栅卡",
  sharedAssets: UGC_CARD_CATEGORY.sharedAssets,
  items: [
    {
      id: "demo-tidal-reverie",
      kind: "print",
      lensLpi: 75,
      name: "鲸跃日夜",
      code: "DEMO-LC07",
      thumbnailUrl: assetUrl("assets/demo/card/lenticular/tidal-reverie.webp"),
      frontTextureUrl: assetUrl("assets/demo/card/tidal-reverie/moonrise.webp"),
      secondTextureUrl: assetUrl("assets/demo/card/tidal-reverie/sunset.webp")
    },
    {
      id: "demo-apet-75-print",
      kind: "print",
      lensLpi: 75,
      name: "75线双变光栅卡",
      code: "DEMO-LC06",
      thumbnailUrl: assetUrl("assets/demo/card/apet/print-75.webp"),
      frontTextureUrl: assetUrl("assets/demo/card/moonwing/flight.webp"),
      secondTextureUrl: assetUrl("assets/demo/card/moonwing/rest.webp")
    }
  ]
};
