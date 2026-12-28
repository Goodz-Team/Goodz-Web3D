import { createAssetUrlResolver } from "../categories/assetUrl";
import type { GoodzCategory } from "../categories/catalog";
import { createLoadingTimelineContext } from "../debug/loadingTimeline";
import { releaseCanvasWebglContext } from "../platform/webglContextLifecycle";
import { removeWebglFallback } from "../platform/webgl";
import type {
  DisplayRegion,
  SetTurntableRotationOptions,
  TurntableRotation,
  ViewerRuntime
} from "../runtime/viewerTypes";
import { fetchCardDetail, fetchUgcDetail, type CardDetailResult } from "./cardDetailApi";
import {
  buildItemFromCardDetail,
  mapCardTypeToCategoryId,
  type GoodzCategoryId
} from "./cardDetailItem";
import { createEmbedDisposal } from "./embedDisposal";
import { createSerialTaskQueue } from "./serialTaskQueue";
import {
  createEmbedSurface,
  showEmbedError,
  showEmbedLoading,
  showEmbedReady,
  updateRegionDebugOverlay,
  updateSparkleToggle,
  ERROR_LABEL,
  LOADING_LABEL
} from "./embedSurface";

export type { GoodzCategoryId } from "./cardDetailItem";
export type { CardDetail, CardDetailResult } from "./cardDetailApi";
export type { SetTurntableRotationOptions, TurntableRotation } from "../runtime/viewerTypes";

/** @deprecated Use {@link DisplayRegion} from `../runtime/viewerTypes` instead. */
export type GoodzDisplayRegion = DisplayRegion;

/**
 * 卡片数据来源，三种方式三选一：
 * - cardId：由 viewer 从服务器 /api/card-detail 获取完整品类数据
 * - ugcId：由 viewer 从服务器 /api/ugc-detail 获取 UGC 数据（返回结构同 card-detail）
 * - cardDetail：外部直传的完整卡片数据（结构同 /api/card-detail 响应的 data 字段），不再请求服务器
 */
export type GoodzCardSource =
  | { cardId: number; ugcId?: never; cardDetail?: never }
  | { ugcId: string | number; cardId?: never; cardDetail?: never }
  | { cardDetail: CardDetailResult; cardId?: never; ugcId?: never };

export type MountGoodzViewerOptions = {
  container: HTMLElement;
  /** 卡片 ID，viewer 会从服务器获取完整品类数据。与 ugcId、cardDetail 三选一 */
  cardId?: number;
  /** UGC item ID（UUID 字符串），viewer 会从服务器 /api/ugc-detail 获取 UGC 数据。与 cardId、cardDetail 三选一 */
  ugcId?: string | number;
  /** 外部直传的完整卡片数据（结构同 /api/card-detail 响应的 data 字段），传入后不再请求服务器。与 cardId、ugcId 三选一 */
  cardDetail?: CardDetailResult;
  /**
   * API / 资源基地址，例如 "https://viewer.example.com"。
   * 优先级最高，会覆盖默认推导地址。
   */
  apiBaseUrl?: string;
  assetVersion?: string;
  pixelRatio?: number;
  className?: string;
  ariaLabel?: string;
  /**
   * Optional square target region for 3D content framing. The viewer will
   * scale and position the object so it fits inside this region instead of
   * filling the entire container. Omit it to frame against the full container.
   */
  displayRegion?: DisplayRegion;
  /** 3D 背景是否透明（透出页面底色）。默认 false，使用不透明清屏色 */
  transparentBackground?: boolean;
  /** Draw the target display region as a dashed overlay for debugging. */
  debugDrawRegion?: boolean;
  /** 仅在当前谷子支持细闪时显示开关。 */
  showSparkleToggle?: boolean;
};

export type MountedGoodzViewer = {
  /** 初始 canvas。轮播切换使用双 canvas 缓冲，实际渲染的 canvas 可能不是它 */
  canvas: HTMLCanvasElement;
  /**
   * 切换卡片。旧画面保持可见直到新 viewer ready，然后交叉淡入（约 240ms），
   * 不再闪 loading 遮罩；命中 preload() 预载的卡片时切换接近瞬时。
   * 传 number 等价于 { cardId }，也可传 { ugcId } 或 { cardDetail } 直传数据
   */
  update(source: number | GoodzCardSource): Promise<void>;
  /**
   * 预载下一个谷子：后台在隐藏 canvas 上完成详情获取、
   * 模型贴图下载和场景构建，之后 update() 同一卡片时立即交换。
   * 预载失败仅 console.warn，不抛错、不影响当前播放。适合轮播空闲时调用。
   */
  preload(source: number | GoodzCardSource): Promise<void>;
  /**
   * Update the target square region for 3D content framing.
   * Pass undefined to frame against the full container again.
   */
  setDisplayRegion(displayRegion?: DisplayRegion): void;
  /**
   * 设置谷子朝向，供外部（如轮播）控制旋转。
   * yaw：水平朝向（度，0=正面，180=背面，动画走最短路径）；
   * pitch：俯仰角（度，可选，省略时保持当前值，范围受品类限制，默认约 ±33°）。
   * options.animate 默认 true 平滑过渡，传 false 立即生效。
   * 加载中调用会暂存，等谷子 ready 后自动应用一次。
   */
  setRotation(yawDegrees: number, pitchDegrees?: number, options?: SetTurntableRotationOptions): void;
  /** 读取当前朝向（度）。加载中或已销毁时返回 null。可配合 update() 在轮播切换后恢复原角度。 */
  getRotation(): TurntableRotation | null;
  /**
   * 导出当前画面展示区域的 alpha map：PNG dataURL（data:image/png;base64,...），
   * 物品区域非透明、其余全透明。物理像素分辨率（DPR>1 时为 CSS 尺寸 × DPR，
   * 清晰度与 3D 画面一致）。设置了 displayRegion 时裁剪到该正方形区域（坐标为 CSS 像素），
   * 与 getDisplayRegionScreenshot 的输出尺寸和区域一致；未设置时为完整 canvas 画面。
   * 加载中、已销毁或捕获失败时返回 null。
   */
  getDisplayRegionAlphaMap?(): Promise<string | null>;
  /**
   * 导出当前画面截图（供 UI 显示用）：PNG dataURL（data:image/png;base64,...），
   * 内容为真实渲染画面（含完整后处理），物理像素分辨率（DPR>1 时为 CSS 尺寸 × DPR，
   * 清晰度与 3D 画面一致）。设置了 displayRegion 时裁剪到该正方形区域（坐标为 CSS 像素），
   * 未设置时为完整 canvas 画面。手机窄屏模式（视口短边 ≤768px 或触屏设备）下
   * 背景像素透明（不含背景，只截取谷子）。加载中、已销毁或捕获失败时返回 null。
   */
  getDisplayRegionScreenshot?(): Promise<string | null>;
  dispose(): void;
};

/** 双 canvas 缓冲槽位：轮播切换时旧 viewer 保持可见，新 viewer 在隐藏 canvas 上构建 */
type ViewerSlot = {
  canvas: HTMLCanvasElement;
  viewer: ViewerRuntime | null;
  sourceKey: string | null;
};

type PendingBuild = {
  key: string;
  slot: ViewerSlot;
  promise: Promise<ViewerRuntime>;
  controller: AbortController;
  /** 已被 update()/取消逻辑接管，preload 的后续回调不再触碰 */
  adopted: boolean;
};

/** 交叉淡入时长，需与样式里的 opacity transition 一致 */
const CROSSFADE_MS = 240;

let commonWarmupPromise: Promise<void> | null = null;

function inferAssetBaseUrl(explicitBaseUrl?: string) {
  if (explicitBaseUrl) {
    return explicitBaseUrl.endsWith("/") ? explicitBaseUrl : `${explicitBaseUrl}/`;
  }
  const configuredBase = import.meta.env.VITE_API_BASE;
  if (configuredBase) {
    return configuredBase.endsWith("/") ? configuredBase : `${configuredBase}/`;
  }
  if (import.meta.env.DEV && typeof window !== "undefined") {
    return `${window.location.origin}/`;
  }
  // 入口位于 embed/，分包和静态资源位于上一级部署根目录。
  return new URL("../", import.meta.url).href;
}

function resolveCardSource(options: MountGoodzViewerOptions): GoodzCardSource {
  const sourceCount = [options.cardId, options.ugcId, options.cardDetail].filter(
    (source) => source !== undefined
  ).length;
  if (sourceCount !== 1) {
    throw new Error("mountGoodzViewer requires exactly one of cardId, ugcId or cardDetail");
  }
  if (options.cardDetail !== undefined && !options.cardDetail.card) {
    throw new Error("mountGoodzViewer cardDetail must contain a card object");
  }
  if (options.cardId !== undefined) {
    return { cardId: options.cardId };
  }
  if (options.ugcId !== undefined) {
    return { ugcId: options.ugcId as string | number };
  }
  return { cardDetail: options.cardDetail as CardDetailResult };
}

function resolveRenderDevicePixelRatio(options: MountGoodzViewerOptions) {
  const requested = options.pixelRatio;
  if (requested === undefined) {
    return undefined;
  }

  if (!Number.isFinite(requested) || requested <= 0) {
    throw new Error("mountGoodzViewer pixelRatio must be a positive number");
  }

  return requested;
}

function resolveDisplayRegion(displayRegion?: DisplayRegion): DisplayRegion | undefined {
  if (displayRegion === undefined) {
    return undefined;
  }

  const { width, center } = displayRegion;
  if (!Number.isFinite(width) || width <= 0) {
    throw new Error("mountGoodzViewer displayRegion.width must be a positive number");
  }
  if (!center || !Number.isFinite(center.x) || !Number.isFinite(center.y)) {
    throw new Error("mountGoodzViewer displayRegion.center must contain finite x and y values");
  }

  return {
    width,
    center: { x: center.x, y: center.y }
  };
}

async function loadCategoryModule() {
  return import("../categories");
}

export function warmupGoodzViewerCommon(): Promise<void> {
  if (!commonWarmupPromise) {
    commonWarmupPromise = import("../runtime/cardBagViewer")
      .then(() => undefined)
      .catch((error: unknown) => {
        commonWarmupPromise = null;
        throw error;
      });
  }

  return commonWarmupPromise;
}

export function mountGoodzViewer(options: MountGoodzViewerOptions): Promise<MountedGoodzViewer> {
  return mountViewer(options, false);
}

/** 使用详情的 main_texture_sample 加载带水印的正面图。 */
export function mountGoodzViewerPreview(options: MountGoodzViewerOptions): Promise<MountedGoodzViewer> {
  return mountViewer(options, true);
}

async function mountViewer(options: MountGoodzViewerOptions, preview: boolean): Promise<MountedGoodzViewer> {
  if (!(options.container instanceof HTMLElement)) {
    throw new Error("mountGoodzViewer requires a valid HTMLElement container");
  }
  // console.log(
  //   "[goodz-viewer] mountGoodzViewer:",
  //   options.cardId !== undefined
  //     ? `cardId=${options.cardId}`
  //     : options.ugcId !== undefined
  //       ? `ugcId=${options.ugcId}`
  //       : "(cardDetail 直传)"
  // );
  const initialSource = resolveCardSource(options);
  const baseUrl = inferAssetBaseUrl(options.apiBaseUrl);
  const resolveAssetUrl = createAssetUrlResolver({
    baseUrl,
    version: options.assetVersion
  });

  const renderDevicePixelRatio = resolveRenderDevicePixelRatio(options);
  const debugDrawRegion = options.debugDrawRegion ?? false;
  const transparentBackground = options.transparentBackground ?? false;
  let currentDisplayRegion = resolveDisplayRegion(options.displayRegion);
  const surface = createEmbedSurface({ ...options, transparentBackground });
  updateRegionDebugOverlay(surface, currentDisplayRegion, debugDrawRegion);
  const { canvas } = surface;
  let disposed = false;
  let requestId = 0;
  // 轮播场景下暂存加载中的旋转请求，ready 后应用一次
  let pendingRotation: { yaw: number; pitch?: number; options?: SetTurntableRotationOptions } | null = null;
  // 轮播来回切换时避免重复请求卡片详情（LRU，上限 20 条）
  const detailCache = new Map<string, CardDetailResult>();
  const DETAIL_CACHE_LIMIT = 20;

  function cacheDetail(key: string, value: CardDetailResult) {
    detailCache.delete(key);
    detailCache.set(key, value);
    if (detailCache.size > DETAIL_CACHE_LIMIT) {
      const oldest = detailCache.keys().next().value;
      if (oldest !== undefined) {
        detailCache.delete(oldest);
      }
    }
  }

  const slots: ViewerSlot[] = [{ canvas, viewer: null, sourceKey: null }];
  let activeSlot: ViewerSlot | null = null;
  let pendingBuild: PendingBuild | null = null;
  /** 正在构建中的槽位，防止被 takeSpareSlot 复用 */
  const buildingSlots = new Set<ViewerSlot>();
  const buildControllers = new Map<ViewerSlot, AbortController>();
  const enqueueSceneBuild = createSerialTaskQueue();

  // cardDetail 直传没有稳定标识：按对象引用分配唯一 key。同一个对象 preload()/update()
  // 可以命中预载；改过数据的新对象（如 demo 页编辑 JSON 后切换）始终触发重新构建
  const directSourceKeys = new WeakMap<CardDetailResult, string>();
  let directSourceSeq = 0;

  function sourceKeyOf(cardSource: GoodzCardSource): string {
    if (cardSource.cardId !== undefined) {
      return `card:${cardSource.cardId}`;
    }
    if (cardSource.ugcId !== undefined) {
      return `ugc:${cardSource.ugcId}`;
    }
    let key = directSourceKeys.get(cardSource.cardDetail);
    if (!key) {
      key = `direct:${++directSourceSeq}`;
      directSourceKeys.set(cardSource.cardDetail, key);
    }
    return key;
  }

  function createSlotCanvas(): HTMLCanvasElement {
    const slotCanvas = document.createElement("canvas");
    slotCanvas.className = "goodz-viewer-canvas";
    slotCanvas.setAttribute("aria-hidden", "true");
    slotCanvas.style.visibility = "hidden";
    slotCanvas.style.opacity = "0";
    slotCanvas.style.pointerEvents = "none";
    surface.viewport.appendChild(slotCanvas);
    return slotCanvas;
  }

  const releaseTimers = new WeakMap<ViewerSlot, number>();

  function takeSpareSlot(): ViewerSlot {
    const spare = slots.find(
      (slot) => slot !== activeSlot && slot.viewer === null && !buildingSlots.has(slot)
    );
    if (spare) {
      return spare;
    }
    const inactive = slots.find((slot) => slot !== activeSlot && !buildingSlots.has(slot));
    if (inactive) {
      releaseSlotViewer(inactive);
      return inactive;
    }
    // 另一个槽位仍在构建时无法安全复用，允许临时第三个槽位，释放时会回收
    const slot: ViewerSlot = { canvas: createSlotCanvas(), viewer: null, sourceKey: null };
    slots.push(slot);
    return slot;
  }

  /** 销毁槽位 viewer 并隐藏 canvas；超过两个槽位时回收多余 canvas（释放 WebGL 上下文） */
  function releaseSlotViewer(slot: ViewerSlot) {
    const releaseTimer = releaseTimers.get(slot);
    if (releaseTimer !== undefined) {
      window.clearTimeout(releaseTimer);
      releaseTimers.delete(slot);
    }
    slot.viewer?.setActive?.(false);
    removeWebglFallback(slot.canvas);
    slot.viewer?.dispose();
    slot.viewer = null;
    slot.sourceKey = null;
    slot.canvas.style.opacity = "0";
    slot.canvas.style.pointerEvents = "none";
    slot.canvas.style.visibility = "hidden";
    slot.canvas.setAttribute("aria-hidden", "true");
    if (slots.length > 2 && slot !== activeSlot) {
      slots.splice(slots.indexOf(slot), 1);
      releaseCanvasWebglContext(slot.canvas);
      slot.canvas.remove();
    }
  }

  function activateSlot(slot: ViewerSlot) {
    const previous = activeSlot;
    activeSlot = slot;
    removeWebglFallback(slot.canvas);
    slot.canvas.style.visibility = "visible";
    slot.canvas.style.opacity = "1";
    slot.canvas.style.pointerEvents = "auto";
    slot.canvas.inert = false;
    slot.canvas.removeAttribute("aria-hidden");
    slot.canvas.setAttribute("aria-busy", "false");
    // 构建期间 displayRegion 可能变过，激活时以当前值为准
    slot.viewer?.setDisplayRegion(currentDisplayRegion);
    slot.viewer?.setActive?.(true);
    if (options.showSparkleToggle) {
      updateSparkleToggle(surface, slot.viewer?.setSparkleEnabled);
    }
    if (pendingRotation) {
      slot.viewer?.setRotation(pendingRotation.yaw, pendingRotation.pitch, pendingRotation.options);
      pendingRotation = null;
    }
    if (previous && previous !== slot) {
      previous.viewer?.setActive?.(false);
      previous.canvas.style.opacity = "0";
      previous.canvas.style.pointerEvents = "none";
      if (document.activeElement === previous.canvas) {
        slot.canvas.focus({ preventScroll: true });
      }
      previous.canvas.inert = true;
      previous.canvas.setAttribute("aria-hidden", "true");
      // 等交叉淡入结束后再销毁旧 viewer，淡出期间保留已渲染画面但暂停 GPU 工作
      releaseTimers.set(previous, window.setTimeout(() => {
        releaseTimers.delete(previous);
        releaseSlotViewer(previous);
      }, CROSSFADE_MS + 20));
    }
  }

  function cancelAllBuilds(exceptSlot?: ViewerSlot) {
    for (const [slot, controller] of buildControllers) {
      if (slot !== exceptSlot) {
        controller.abort();
      }
    }
  }

  function cancelPendingBuild() {
    const build = pendingBuild;
    pendingBuild = null;
    if (!build || build.adopted) {
      return;
    }
    build.adopted = true;
    build.controller.abort();
    build.promise
      .then((viewer) => {
        build.slot.viewer = viewer;
        releaseSlotViewer(build.slot);
      })
      .catch(() => {})
      .finally(() => buildingSlots.delete(build.slot));
  }

  const disposeSurface = createEmbedDisposal({
    disposeRuntime: () => {
      cancelPendingBuild();
      cancelAllBuilds();
      for (const slot of slots) {
        slot.viewer?.dispose();
        slot.viewer = null;
      }
      activeSlot = null;
    },
    releaseContext: () => {
      for (const slot of slots) {
        if (!buildingSlots.has(slot)) {
          releaseCanvasWebglContext(slot.canvas);
        }
      }
    },
    removeRoot: () => {
      surface.root.remove();
    },
    onCleanupError: (error, step) => {
      console.warn("[goodz-viewer] dispose step failed", { step, error });
    }
  });

  function selectFrontTexture(detail: CardDetailResult): CardDetailResult {
    if (!preview) {
      return detail;
    }
    const sample = detail.card.main_texture_sample;
    if (typeof sample !== "string" || !sample.trim()) {
      throw new Error("Goodz preview detail has no SAMPLE front texture");
    }
    return {
      ...detail,
      card: { ...detail.card, main_texture: sample, base_img_ui: sample }
    };
  }

  async function resolveDetailResult(cardSource: GoodzCardSource, signal: AbortSignal): Promise<CardDetailResult> {
    signal.throwIfAborted();
    // cardDetail 为外部直传，不请求服务器、不进详情缓存
    if (cardSource.cardDetail !== undefined) {
      if (!cardSource.cardDetail.card) {
        throw new Error("cardDetail must contain a card object");
      }
      return selectFrontTexture(cardSource.cardDetail);
    }
    const cacheKey = sourceKeyOf(cardSource);
    const cached = detailCache.get(cacheKey);
    if (cached) {
      return cached;
    }
    const detailResult = cardSource.cardId !== undefined
      ? await fetchCardDetail({
          cardId: cardSource.cardId, apiEndpoint: new URL("api/card-detail", baseUrl).href, signal
        })
      : await fetchUgcDetail({
          ugcId: cardSource.ugcId, apiEndpoint: new URL("api/ugc-detail", baseUrl).href, signal
        });
    const displayDetail = selectFrontTexture(detailResult);
    cacheDetail(cacheKey, displayDetail);
    return displayDetail;
  }

  async function buildViewer(
    slotCanvas: HTMLCanvasElement,
    cardSource: GoodzCardSource,
    signal: AbortSignal,
    onCategoryResolved?: (categoryId: GoodzCategoryId) => void
  ): Promise<ViewerRuntime> {
    signal.throwIfAborted();
    const detailResult = await resolveDetailResult(cardSource, signal);
    const categoryId = mapCardTypeToCategoryId(detailResult.card, detailResult.materials);
    onCategoryResolved?.(categoryId);

    const categoryModule = await loadCategoryModule();
    signal.throwIfAborted();
    const { getCategory } = await import("../categories/catalog");
    signal.throwIfAborted();
    const category = getCategory(categoryId);
    if (!category) {
      throw new Error(`Unknown goodz category: ${categoryId}`);
    }

    const item = buildItemFromCardDetail(categoryId, detailResult);
    const viewer = await enqueueSceneBuild(() => {
      signal.throwIfAborted();
      return categoryModule.createGoodzViewer(slotCanvas, category as GoodzCategory, item, {
        renderDevicePixelRatio,
        displayRegion: currentDisplayRegion,
        transparentBackground,
        assetUrl: resolveAssetUrl,
        signal,
        loadingTimeline: createLoadingTimelineContext({
          categoryId,
          itemId: String(detailResult.card.id)
        })
      });
    });
    if (signal.aborted) {
      viewer.dispose();
      signal.throwIfAborted();
    }
    return viewer;
  }

  async function load(source: number | GoodzCardSource) {
    const currentRequestId = ++requestId;
    const cardSource: GoodzCardSource = typeof source === "number" ? { cardId: source } : source;
    const key = sourceKeyOf(cardSource);

    // 只有首次挂载才显示 loading 遮罩；轮播切换时旧画面保持可见直到新 viewer ready
    const isFirstMount = activeSlot === null;
    if (isFirstMount) {
      surface.root.dataset.state = "loading";
      surface.label.textContent = LOADING_LABEL;
      surface.error.textContent = ERROR_LABEL;
    }

    // 命中预载（已建好或仍在建）就直接接管；否则取消无关预载，在空闲 canvas 上构建
    const prebuilt = pendingBuild?.key === key ? pendingBuild : null;
    if (prebuilt) {
      prebuilt.adopted = true;
      pendingBuild = null;
    } else {
      cancelPendingBuild();
    }

    const slot = prebuilt ? prebuilt.slot : takeSpareSlot();
    const controller = prebuilt?.controller ?? new AbortController();
    if (!prebuilt) {
      buildControllers.set(slot, controller);
    }
    cancelAllBuilds(slot);
    buildingSlots.add(slot);

    try {
      const viewer = prebuilt
        ? await prebuilt.promise
        : await buildViewer(slot.canvas, cardSource, controller.signal, (categoryId) => {
            if (isFirstMount && !disposed && currentRequestId === requestId) {
              showEmbedLoading(surface, categoryId);
            }
          });

      if (disposed || currentRequestId !== requestId) {
        slot.viewer = viewer;
        releaseSlotViewer(slot);
        return;
      }

      slot.viewer = viewer;
      slot.sourceKey = key;
      activateSlot(slot);
      showEmbedReady(surface);
    } catch (error) {
      releaseSlotViewer(slot);
      if (controller.signal.aborted || disposed || currentRequestId !== requestId) {
        return;
      }
      // 已有画面时切换失败保留旧谷子；只有首次挂载失败才进入错误态
      if (activeSlot === null) {
        showEmbedError(surface);
      }
      throw error;
    } finally {
      if (buildControllers.get(slot) === controller) {
        buildControllers.delete(slot);
      }
      buildingSlots.delete(slot);
      if (disposed) {
        releaseCanvasWebglContext(slot.canvas);
      }
    }
  }

  async function preload(source: number | GoodzCardSource): Promise<void> {
    if (disposed) {
      throw new Error("Cannot preload after the goodz viewer is disposed");
    }
    const cardSource: GoodzCardSource = typeof source === "number" ? { cardId: source } : source;
    const key = sourceKeyOf(cardSource);
    if (activeSlot?.sourceKey === key) {
      return;
    }
    if (pendingBuild?.key === key) {
      try {
        await pendingBuild.promise;
      } catch {
        // 构建失败的告警由发起方记录
      }
      return;
    }

    cancelPendingBuild();
    const slot = takeSpareSlot();
    const controller = new AbortController();
    buildControllers.set(slot, controller);
    buildingSlots.add(slot);
    const promise = buildViewer(slot.canvas, cardSource, controller.signal);
    const build: PendingBuild = { key, slot, promise, controller, adopted: false };
    pendingBuild = build;

    try {
      const viewer = await promise;
      if (disposed || build.adopted) {
        return;
      }
      slot.viewer = viewer;
      slot.viewer.setActive?.(false);
      slot.sourceKey = key;
    } catch (error) {
      // 预载失败不影响当前播放，仅告警；主动取消属于正常控制流
      if (pendingBuild === build) {
        pendingBuild = null;
      }
      releaseSlotViewer(slot);
      if (!controller.signal.aborted) {
        console.warn("[goodz-viewer] preload failed", error);
      }
    } finally {
      if (buildControllers.get(slot) === controller) {
        buildControllers.delete(slot);
      }
      buildingSlots.delete(slot);
      if (disposed) {
        releaseCanvasWebglContext(slot.canvas);
      }
    }
  }

  try {
    await load(initialSource);
  } catch (error) {
    disposed = true;
    requestId += 1;
    disposeSurface();
    throw error;
  }

  return {
    canvas,
    update: load,
    preload,
    setDisplayRegion(displayRegion) {
      if (disposed) {
        throw new Error("Cannot update displayRegion after the goodz viewer is disposed");
      }

      currentDisplayRegion = resolveDisplayRegion(displayRegion);
      updateRegionDebugOverlay(surface, currentDisplayRegion, debugDrawRegion);
      activeSlot?.viewer?.setDisplayRegion(currentDisplayRegion);
    },
    setRotation(yawDegrees, pitchDegrees, options) {
      if (disposed) {
        throw new Error("Cannot set rotation after the goodz viewer is disposed");
      }
      if (!Number.isFinite(yawDegrees)) {
        throw new Error("setRotation yawDegrees must be a finite number");
      }
      if (pitchDegrees !== undefined && !Number.isFinite(pitchDegrees)) {
        throw new Error("setRotation pitchDegrees must be a finite number");
      }

      if (activeSlot?.viewer) {
        activeSlot.viewer.setRotation(yawDegrees, pitchDegrees, options);
      } else {
        pendingRotation = { yaw: yawDegrees, pitch: pitchDegrees, options };
      }
    },
    getRotation() {
      return activeSlot?.viewer?.getRotation() ?? null;
    },
    async getDisplayRegionAlphaMap() {
      if (disposed) {
        return null;
      }
      return activeSlot?.viewer?.getDisplayRegionAlphaMap?.() ?? null;
    },
    async getDisplayRegionScreenshot() {
      if (disposed) {
        return null;
      }
      return activeSlot?.viewer?.getDisplayRegionScreenshot?.() ?? null;
    },
    dispose() {
      if (disposed) {
        return;
      }

      disposed = true;
      requestId += 1;
      disposeSurface();
    }
  };
}
