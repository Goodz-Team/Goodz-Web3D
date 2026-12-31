import { assetUrl } from "../assetUrl";
import type { CatalogCategory, CatalogItemBase } from "../types";
import { UGC_CARD_CATEGORY, type UgcCardSharedAssets } from "../ugc-card/catalog";
import { LENTICULAR_CONFIG, type PrintFrames } from "./config";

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

export type LenticularPrintItem = CatalogItemBase & {
  kind: "print";
  lensLpi: typeof LENTICULAR_CONFIG.lensLpi;
  /** 正视 A、右拖 B、左拖 C、外侧 D。双变时左右共用 B。 */
  frameTextureUrls: PrintFrames<string>;
  artworkCenterY?: number;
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
      id: "demo-cats-four",
      kind: "print",
      lensLpi: LENTICULAR_CONFIG.lensLpi,
      name: "四只猫 · 四变",
      code: "DEMO-LC08",
      thumbnailUrl: assetUrl("assets/demo/card/cats/orange.webp"),
      frameTextureUrls: [
        assetUrl("assets/demo/card/cats/orange.webp"),
        assetUrl("assets/demo/card/cats/gray.webp"),
        assetUrl("assets/demo/card/cats/white.webp"),
        assetUrl("assets/demo/card/cats/tuxedo.webp")
      ]
    },
    {
      id: "demo-tidal-reverie",
      kind: "print",
      lensLpi: LENTICULAR_CONFIG.lensLpi,
      name: "鲸跃日夜",
      code: "DEMO-LC07",
      thumbnailUrl: assetUrl("assets/demo/card/lenticular/tidal-reverie.webp"),
      frameTextureUrls: [
        assetUrl("assets/demo/card/tidal-reverie/moonrise.webp"),
        assetUrl("assets/demo/card/tidal-reverie/sunset.webp")
      ]
    },
    {
      id: "demo-apet-75-print",
      kind: "print",
      lensLpi: LENTICULAR_CONFIG.lensLpi,
      name: "75线双变光栅卡",
      code: "DEMO-LC06",
      thumbnailUrl: assetUrl("assets/demo/card/apet/print-75.webp"),
      frameTextureUrls: [
        assetUrl("assets/demo/card/moonwing/flight.webp"),
        assetUrl("assets/demo/card/moonwing/rest.webp")
      ]
    }
  ]
};
