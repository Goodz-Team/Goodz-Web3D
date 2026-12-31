export const DEFAULT_IMAGE_MAX_EDGE = 1024;
export const ITEM_MAIN_IMAGE_MAX_EDGE = 2048;
export const CODE_CREATED_IMAGE_MAX_EDGE = 1024;

export type ImageSourceLimit = {
  url: string;
  maxEdge?: number;
  label?: string;
};

type ImageDimensionLimitDetails = {
  url: string;
  label: string;
  width: number;
  height: number;
  maxEdge: number;
};

const NON_BROWSER_IMAGE_TEXTURE_PATTERN = /\.(?:basis|dds|exr|glb|gltf|hdr|ktx2?|rgba)(?:[?#].*)?$/i;

export class ImageDimensionLimitError extends Error {
  readonly url: string;
  readonly label: string;
  readonly width: number;
  readonly height: number;
  readonly maxEdge: number;
  readonly userMessage: string;

  constructor(details: ImageDimensionLimitDetails) {
    const userMessage = `${details.label}尺寸过大：${details.width}x${details.height}，最大允许 ${details.maxEdge}x${details.maxEdge}`;
    super(`${userMessage} (${details.url})`);
    this.name = "ImageDimensionLimitError";
    this.url = details.url;
    this.label = details.label;
    this.width = details.width;
    this.height = details.height;
    this.maxEdge = details.maxEdge;
    this.userMessage = userMessage;
  }
}

function imageDimensionsFromElement(image: HTMLImageElement) {
  return {
    width: image.naturalWidth || image.width,
    height: image.naturalHeight || image.height
  };
}

function normalizeDimension(value: number) {
  return Math.max(0, Math.floor(value));
}

function normalizeSourceLimit(source: ImageSourceLimit) {
  return {
    url: source.url,
    maxEdge: source.maxEdge ?? DEFAULT_IMAGE_MAX_EDGE,
    label: source.label ?? "图片"
  };
}

function canProbeWithBrowserImage(url: string) {
  return !NON_BROWSER_IMAGE_TEXTURE_PATTERN.test(url);
}

function mergeImageSourceLimits(sources: ImageSourceLimit[]) {
  const limits = new Map<string, Required<ImageSourceLimit>>();

  sources.forEach((source) => {
    if (!source.url) {
      return;
    }

    const normalized = normalizeSourceLimit(source);
    const existing = limits.get(normalized.url);
    if (!existing || normalized.maxEdge > existing.maxEdge) {
      limits.set(normalized.url, normalized);
    }
  });

  return [...limits.values()];
}

export function assertImageDimensionsWithinLimit({
  url,
  label = "图片",
  width,
  height,
  maxEdge = DEFAULT_IMAGE_MAX_EDGE
}: ImageSourceLimit & {
  width: number;
  height: number;
}) {
  const safeWidth = normalizeDimension(width);
  const safeHeight = normalizeDimension(height);

  if (safeWidth > maxEdge || safeHeight > maxEdge) {
    throw new ImageDimensionLimitError({
      url,
      label,
      width: safeWidth,
      height: safeHeight,
      maxEdge
    });
  }
}

export function assertImageElementWithinLimit(image: HTMLImageElement, source: ImageSourceLimit) {
  const { width, height } = imageDimensionsFromElement(image);
  assertImageDimensionsWithinLimit({
    ...source,
    width,
    height
  });
}

export function assertCodeCreatedImageWithinLimit(label: string, width: number, height: number) {
  assertImageDimensionsWithinLimit({
    url: label,
    label,
    width,
    height,
    maxEdge: CODE_CREATED_IMAGE_MAX_EDGE
  });
}

export function constrainImageDimensions(width: number, height: number, maxEdge = CODE_CREATED_IMAGE_MAX_EDGE) {
  const safeWidth = Math.max(1, normalizeDimension(width));
  const safeHeight = Math.max(1, normalizeDimension(height));
  const largestEdge = Math.max(safeWidth, safeHeight);

  if (largestEdge <= maxEdge) {
    return {
      width: safeWidth,
      height: safeHeight
    };
  }

  const scale = maxEdge / largestEdge;
  return {
    width: Math.max(1, Math.floor(safeWidth * scale)),
    height: Math.max(1, Math.floor(safeHeight * scale))
  };
}

export function collectImageSourceLimits(value: unknown, maxEdge = DEFAULT_IMAGE_MAX_EDGE): ImageSourceLimit[] {
  const sources: ImageSourceLimit[] = [];

  function visit(candidate: unknown) {
    if (typeof candidate === "string") {
      if (candidate && canProbeWithBrowserImage(candidate)) {
        sources.push({ url: candidate, maxEdge });
      }
      return;
    }

    if (Array.isArray(candidate)) {
      candidate.forEach(visit);
      return;
    }

    if (candidate && typeof candidate === "object") {
      Object.values(candidate).forEach(visit);
    }
  }

  visit(value);
  return sources;
}

function loadImageElementWithCors(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Unable to load texture ${url}`));
    image.src = url;
  });
}

// vivo 等定制浏览器会把 no-cors 缓存的响应直接判给后续 CORS 请求失败(不发网络请求)。
// 实测 fetch(url, { cache: "reload" }) 可以绕过该缓存;转成 blob: 同源 URL 后既不触发缓存污染,
// 也不会污染 canvas,WebGL 贴图上传不受影响。
async function loadImageElementBypassingCache(url: string): Promise<HTMLImageElement> {
  const response = await fetch(url, { cache: "reload" });
  if (!response.ok) {
    throw new Error(`Unable to load texture ${url} (HTTP ${response.status})`);
  }
  const blobUrl = URL.createObjectURL(await response.blob());
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(blobUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(blobUrl);
      reject(new Error(`Unable to load texture ${url}`));
    };
    image.src = blobUrl;
  });
}

// 全局共享的图片加载缓存:尺寸校验和贴图打包(如 Card_Lit 正面阵列)会用到同一张图,
// 共享同一个 Promise,避免重复网络请求和重复解码。容量有限,先进先出。
const SHARED_IMAGE_CACHE_LIMIT = 64;
const sharedImageElements = new Map<string, Promise<HTMLImageElement>>();

export function loadSharedImageElement(url: string): Promise<HTMLImageElement> {
  const cached = sharedImageElements.get(url);
  if (cached) {
    return cached;
  }

  const promise = loadImageElementWithCors(url).catch(() => loadImageElementBypassingCache(url));
  // 失败不写缓存,允许后续重试
  promise.catch(() => sharedImageElements.delete(url));
  sharedImageElements.set(url, promise);
  if (sharedImageElements.size > SHARED_IMAGE_CACHE_LIMIT) {
    const oldest = sharedImageElements.keys().next().value;
    if (oldest) {
      sharedImageElements.delete(oldest);
    }
  }
  return promise;
}

export function loadImageElementWithLimit(source: ImageSourceLimit) {
  if (!source.url) {
    console.warn("loadImageElementWithLimit: no url provided")
    return Promise.resolve(new Image());
  }

  return loadSharedImageElement(source.url).then((image) => {
    assertImageElementWithinLimit(image, source);
    return image;
  });
}

// 图片缓存可被多个 viewer 共用。取消时只结束当前 viewer 的等待，及时让出场景构建队列。
export function waitForImages<T>(loading: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return loading;
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    if (signal.aborted) onAbort();
    else signal.addEventListener("abort", onAbort, { once: true });
    loading.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
  });
}

export async function validateImageSourceLimits(sources: ImageSourceLimit[], signal?: AbortSignal) {
  signal?.throwIfAborted();
  const loading = Promise.allSettled(
    mergeImageSourceLimits(sources).map((source) => loadImageElementWithLimit(source))
  );
  const results = await waitForImages(loading, signal);
  signal?.throwIfAborted();

  const dimensionErrors: ImageDimensionLimitError[] = [];
  for (const result of results) {
    if (result.status === "rejected") {
      if (isImageDimensionLimitError(result.reason)) {
        dimensionErrors.push(result.reason);
      } else {
        console.warn(`[imageLimits] 跳过无法加载的纹理:`, result.reason);
      }
    }
  }

  if (dimensionErrors.length > 0) {
    throw dimensionErrors[0];
  }
}

export function isImageDimensionLimitError(error: unknown): error is ImageDimensionLimitError {
  return (
    error instanceof ImageDimensionLimitError ||
    (
      error instanceof Error &&
      error.name === "ImageDimensionLimitError" &&
      typeof (error as { userMessage?: unknown }).userMessage === "string"
    )
  );
}

export function getImageDimensionLimitUserMessage(error: unknown) {
  return isImageDimensionLimitError(error) ? (error as ImageDimensionLimitError).userMessage : null;
}
