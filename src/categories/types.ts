import type { LoadingTimelineContext } from "../debug/loadingTimeline";
import type { DisplayRegion, ThumbnailRegion } from "../runtime/viewerTypes";
import type { AssetUrlResolver } from "./assetUrl";

/** 谷子类型直接使用服务器返回的 type 字段（小写）。 */
export type CategoryId =
  | "batchi"
  | "enamel_pin"
  | "clear_card"
  | "shikishi"
  | "instant_film"
  | "acrylic"
  | "acrylic_stand"
  | "layered_standee"
  | "acrylic_block"
  | "card"
  | "lenticular_card"
  | "physical"
  | "ugc-badge"
  | "ugc-card";

export type CatalogItemBase = {
  id: string;
  name: string;
  code: string;
  thumbnailUrl: string;
  thumbnailRegion?: ThumbnailRegion;
};

export type CatalogCategory<TItem extends CatalogItemBase, TSharedAssets> = {
  id: CategoryId;
  name: string;
  sharedAssets: TSharedAssets;
  items: TItem[];
};

export type CategoryViewerOptions = {
  renderDevicePixelRatio?: number;
  loadingTimeline?: LoadingTimelineContext;
  /**
   * Target square region in CSS pixels relative to the container top-left.
   * When provided, the 3D viewer frames the object so it fits inside this
   * region instead of filling the whole container.
   */
  displayRegion?: DisplayRegion;
  /** 3D 背景是否透明（透出页面底色）。默认 false，使用不透明清屏色 */
  transparentBackground?: boolean;
  assetUrl?: AssetUrlResolver;
  signal?: AbortSignal;
};
