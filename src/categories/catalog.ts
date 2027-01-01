import { ACRYLIC_CATEGORY, type AcrylicCategory, type AcrylicItem } from "./acrylic/catalog";
import { BLOCK_CATEGORY, type BlockCategory, type BlockItem } from "./acrylic-block/catalog";
import { BATHI_CATEGORY, type BathiCategory, type BathiItem } from "./bathi/catalog";
import { CARD_CATEGORY, type CardCategory, type CardItem } from "./card/catalog";
import { CLEAR_CARD_CATEGORY, type ClearCardCategory, type ClearCardItem } from "./clear-card/catalog";
import { ENAMEL_PIN_CATEGORY, type EnamelPinCategory, type EnamelPinItem } from "./enamel-pin/catalog";
import { FILM_CATEGORY, type FilmCategory, type FilmItem } from "./film/catalog";
import { LAYERED_STANDEE_CATEGORY, type LayeredStandeeCategory, type LayeredStandeeItem } from "./layered-standee/catalog";
import {
  LENTICULAR_CARD_CATEGORY,
  type LenticularCardCategory,
  type LenticularCardItem
} from "./lenticular-card/catalog";
import {
  PHYSICAL_PACK_CATEGORY,
  type PhysicalPackCategory,
  type PhysicalPackItem
} from "./physical/pack/catalog";
import { SHIKISHI_CATEGORY, type ShikishiCategory, type ShikishiItem } from "./shikishi/catalog";
import { STANDEE_CATEGORY, type StandeeCategory, type StandeeItem } from "./standee/catalog";
import { UGC_BADGE_CATEGORY, type UgcBadgeCategory, type UgcBadgeItem } from "./ugc-badge/catalog";
import { UGC_CARD_CATEGORY, type UgcCardCategory, type UgcCardItem } from "./ugc-card/catalog";

export type GoodzCategory =
  | BathiCategory
  | EnamelPinCategory
  | ClearCardCategory
  | ShikishiCategory
  | FilmCategory
  | AcrylicCategory
  | StandeeCategory
  | LayeredStandeeCategory
  | BlockCategory
  | CardCategory
  | LenticularCardCategory
  | PhysicalPackCategory
  | UgcBadgeCategory
  | UgcCardCategory;
export type GoodzItem =
  | BathiItem
  | EnamelPinItem
  | ClearCardItem
  | ShikishiItem
  | FilmItem
  | AcrylicItem
  | StandeeItem
  | LayeredStandeeItem
  | BlockItem
  | CardItem
  | LenticularCardItem
  | PhysicalPackItem
  | UgcBadgeItem
  | UgcCardItem;

export const GOODZ_CATEGORIES = [
  BATHI_CATEGORY,
  ENAMEL_PIN_CATEGORY,
  CLEAR_CARD_CATEGORY,
  SHIKISHI_CATEGORY,
  FILM_CATEGORY,
  ACRYLIC_CATEGORY,
  STANDEE_CATEGORY,
  LAYERED_STANDEE_CATEGORY,
  BLOCK_CATEGORY,
  CARD_CATEGORY,
  LENTICULAR_CARD_CATEGORY,
  PHYSICAL_PACK_CATEGORY,
  UGC_BADGE_CATEGORY,
  UGC_CARD_CATEGORY
] as const satisfies readonly GoodzCategory[];

export const LOCAL_DEMO_CATEGORIES = GOODZ_CATEGORIES.filter((category) => category.items.length > 0);

export function getCategory(categoryId: string): GoodzCategory | null {
  return GOODZ_CATEGORIES.find((category) => category.id === categoryId) ?? null;
}

export function getCategoryItem(category: GoodzCategory, itemId: string): GoodzItem | null {
  return category.items.find((item) => item.id === itemId) ?? null;
}
