import type { AcrylicItem, AcrylicSharedAssets } from "./acrylic/catalog";
import type { BlockItem } from "./acrylic-block/catalog";
import type { BathiItem, BathiSharedAssets } from "./bathi/catalog";
import type { CardItem, CardSharedAssets } from "./card/catalog";
import type { ClearCardItem, ClearCardSharedAssets } from "./clear-card/catalog";
import type { EnamelPinItem, EnamelPinSharedAssets } from "./enamel-pin/catalog";
import type { FilmItem, FilmSharedAssets } from "./film/catalog";
import type { LayeredStandeeItem } from "./layered-standee/catalog";
import type { LenticularCardItem } from "./lenticular-card/catalog";
import type { PhysicalPackItem, PhysicalPackSharedAssets } from "./physical/pack/catalog";
import type { ShikishiItem, ShikishiSharedAssets } from "./shikishi/catalog";
import type { StandeeItem, StandeeSharedAssets } from "./standee/catalog";
import type { UgcBadgeItem, UgcBadgeSharedAssets } from "./ugc-badge/catalog";
import type { UgcCardItem, UgcCardSharedAssets } from "./ugc-card/catalog";
import type { ViewerRuntime } from "../runtime/viewerTypes";
import { installBabylonRgbdTextureGuard } from "../platform/babylonRgbdTextureGuard";
import { loadingDurationSince, writeLoadingTimelineMark } from "../debug/loadingTimeline";
export {
  GOODZ_CATEGORIES,
  LOCAL_DEMO_CATEGORIES,
  getCategory,
  getCategoryItem,
  type GoodzCategory,
  type GoodzItem
} from "./catalog";
import type { GoodzCategory, GoodzItem } from "./catalog";
import type { CategoryViewerOptions } from "./types";
import { assetUrl, resolveViewerAssetUrls } from "./assetUrl";

installBabylonRgbdTextureGuard();

type LoadedViewerFactory<TItem extends GoodzItem, TSharedAssets> = (
  canvas: HTMLCanvasElement,
  item: TItem,
  sharedAssets: TSharedAssets,
  options?: CategoryViewerOptions
) => Promise<ViewerRuntime>;

async function createTimedCategoryViewer<TItem extends GoodzItem, TSharedAssets, TModule>(
  canvas: HTMLCanvasElement,
  categoryId: GoodzCategory["id"],
  item: TItem,
  sharedAssets: TSharedAssets,
  options: CategoryViewerOptions,
  importStartedAt: number,
  loadModule: () => Promise<TModule>,
  selectFactory: (viewerModule: TModule) => LoadedViewerFactory<TItem, TSharedAssets>
) {
  const loadingTimeline = options.loadingTimeline;
  const viewerModule = await loadModule();
  options.signal?.throwIfAborted();
  writeLoadingTimelineMark("loading.categories.moduleImport.done", loadingTimeline, {
    categoryId,
    durationMs: loadingDurationSince(importStartedAt)
  });

  const factoryStartedAt = performance.now();
  writeLoadingTimelineMark("loading.categories.factory.start", loadingTimeline);
  const runtime = await selectFactory(viewerModule)(canvas, item, sharedAssets, options);
  writeLoadingTimelineMark("loading.categories.factory.done", loadingTimeline, {
    durationMs: loadingDurationSince(factoryStartedAt)
  });
  return runtime;
}

export async function createGoodzViewer(
  canvas: HTMLCanvasElement,
  category: GoodzCategory,
  item: GoodzItem,
  options: CategoryViewerOptions = {}
): Promise<ViewerRuntime> {
  options.signal?.throwIfAborted();
  const resolveAssetUrl = options.assetUrl ?? assetUrl;
  category = resolveViewerAssetUrls(category, resolveAssetUrl);
  item = resolveViewerAssetUrls(item, resolveAssetUrl);
  if (!item.thumbnailUrl) {
    item.thumbnailUrl = resolveAssetUrl("assets/shared/textures/bases/Tex_Badge_002.webp");
  }
  options = { ...options, assetUrl: resolveAssetUrl };
  const loadingTimeline = options.loadingTimeline;
  const importStartedAt = performance.now();
  writeLoadingTimelineMark("loading.categories.moduleImport.start", loadingTimeline, {
    categoryId: category.id
  });

  try {
    switch (category.id) {
      case "layered_standee": {
        return createTimedCategoryViewer(
          canvas,
          category.id,
          item as LayeredStandeeItem,
          category.sharedAssets,
          options,
          importStartedAt,
          () => import("./layered-standee/viewer"),
          (viewerModule) => viewerModule.createLayeredStandeeViewer
        );
      }
      case "batchi": {
        return createTimedCategoryViewer(
          canvas,
          category.id,
          item as BathiItem,
          category.sharedAssets as BathiSharedAssets,
          options,
          importStartedAt,
          () => import("./bathi/viewer"),
          (viewerModule) => viewerModule.createBathiViewer
        );
      }
      case "enamel_pin": {
        return createTimedCategoryViewer(
          canvas,
          category.id,
          item as EnamelPinItem,
          category.sharedAssets as EnamelPinSharedAssets,
          options,
          importStartedAt,
          () => import("./enamel-pin/viewer"),
          (viewerModule) => viewerModule.createEnamelPinViewer
        );
      }
      case "clear_card": {
        return createTimedCategoryViewer(
          canvas,
          category.id,
          item as ClearCardItem,
          category.sharedAssets as ClearCardSharedAssets,
          options,
          importStartedAt,
          () => import("./clear-card/viewer"),
          (viewerModule) => viewerModule.createClearCardViewer
        );
      }
      case "shikishi": {
        return createTimedCategoryViewer(
          canvas,
          category.id,
          item as ShikishiItem,
          category.sharedAssets as ShikishiSharedAssets,
          options,
          importStartedAt,
          () => import("./shikishi/viewer"),
          (viewerModule) => viewerModule.createShikishiViewer
        );
      }
      case "instant_film": {
        return createTimedCategoryViewer(
          canvas,
          category.id,
          item as FilmItem,
          category.sharedAssets as FilmSharedAssets,
          options,
          importStartedAt,
          () => import("./film/viewer"),
          (viewerModule) => viewerModule.createFilmViewer
        );
      }
      case "acrylic": {
        return createTimedCategoryViewer(
          canvas,
          category.id,
          item as AcrylicItem,
          category.sharedAssets as AcrylicSharedAssets,
          options,
          importStartedAt,
          () => import("./acrylic/viewer"),
          (viewerModule) => viewerModule.createAcrylicViewer
        );
      }
      case "acrylic_stand": {
        return createTimedCategoryViewer(
          canvas,
          category.id,
          item as StandeeItem,
          category.sharedAssets as StandeeSharedAssets,
          options,
          importStartedAt,
          () => import("./standee/viewer"),
          (viewerModule) => viewerModule.createStandeeViewer
        );
      }
      case "acrylic_block": {
        return createTimedCategoryViewer(
          canvas,
          category.id,
          item as BlockItem,
          category.sharedAssets,
          options,
          importStartedAt,
          () => import("./acrylic-block/viewer"),
          (viewerModule) => viewerModule.createBlockViewer
        );
      }
      case "card": {
        return createTimedCategoryViewer(
          canvas,
          category.id,
          item as CardItem,
          category.sharedAssets as CardSharedAssets,
          options,
          importStartedAt,
          () => import("./card/viewer"),
          (viewerModule) => viewerModule.createCardViewer
        );
      }
      case "lenticular_card": {
        return createTimedCategoryViewer(
          canvas,
          category.id,
          item as LenticularCardItem,
          category.sharedAssets,
          options,
          importStartedAt,
          () => import("./lenticular-card/viewer"),
          (viewerModule) => viewerModule.createLenticularCardViewer
        );
      }
      case "physical": {
        return createTimedCategoryViewer(
          canvas,
          category.id,
          item as PhysicalPackItem,
          category.sharedAssets as PhysicalPackSharedAssets,
          options,
          importStartedAt,
          () => import("./physical/pack/viewer"),
          (viewerModule) => viewerModule.createPhysicalPackViewer
        );
      }
      case "ugc-badge": {
        return createTimedCategoryViewer(
          canvas,
          category.id,
          item as UgcBadgeItem,
          category.sharedAssets as UgcBadgeSharedAssets,
          options,
          importStartedAt,
          () => import("./ugc-badge/viewer"),
          (viewerModule) => viewerModule.createUgcBadgeViewer
        );
      }
      case "ugc-card": {
        return createTimedCategoryViewer(
          canvas,
          category.id,
          item as UgcCardItem,
          category.sharedAssets as UgcCardSharedAssets,
          options,
          importStartedAt,
          () => import("./ugc-card/viewer"),
          (viewerModule) => viewerModule.createUgcCardViewer
        );
      }
    }
  } catch (error) {
    writeLoadingTimelineMark("loading.categories.error", loadingTimeline, {
      durationMs: loadingDurationSince(importStartedAt)
    });
    throw error;
  }

  throw new Error("Unsupported category");
}
