import { ASSET_DIRECTORY_ORIGINS, findAssetOrigin } from "../config/assetOrigins";

const APP_BASE_URL = import.meta.env?.BASE_URL || "/";
const DIRECTORY_ORIGINS = ASSET_DIRECTORY_ORIGINS;

export type AssetUrlRuntimeConfig = {
  baseUrl?: string | null;
  version?: string | null;
};

export type AssetUrlResolver = (path: string) => string;

export function assetUrl(path: string, config: AssetUrlRuntimeConfig = {}) {
  const normalizedPath = /^(?:https?:)?\/\//i.test(path)
    ? getDistributedAssetPath(path)
    : path.replace(/^\/+/, "");
  if (normalizedPath === undefined) return path;

  const rawBase = findAssetOrigin(normalizedPath, DIRECTORY_ORIGINS) ?? config.baseUrl ?? APP_BASE_URL;
  const base = rawBase.endsWith("/") ? rawBase : `${rawBase}/`;
  const url = `${base}${normalizedPath}`;

  if (!config.version) {
    return url;
  }
  const fragmentIndex = url.indexOf("#");
  const requestUrl = fragmentIndex === -1 ? url : url.slice(0, fragmentIndex);
  const fragment = fragmentIndex === -1 ? "" : url.slice(fragmentIndex);
  const separator = requestUrl.includes("?") ? "&" : "?";
  return `${requestUrl}${separator}v=${encodeURIComponent(config.version)}${fragment}`;
}

export function createAssetUrlResolver(config: AssetUrlRuntimeConfig): AssetUrlResolver {
  return (path) => assetUrl(path, config);
}

function getDistributedAssetPath(url: string) {
  // 目录初始化生成的 CDN 路径仍需带上实例版本；保留已有查询参数的完整外部 URL。
  if (!/^https?:\/\//.test(url) || /[?#]/.test(url)) return undefined;
  const originEnd = url.indexOf("/", url.indexOf("://") + 3);
  if (originEnd === -1) return undefined;
  const path = url.slice(originEnd + 1);
  return findAssetOrigin(path, DIRECTORY_ORIGINS) === url.slice(0, originEnd) ? path : undefined;
}

export function resolveViewerAssetUrls<T>(value: T, resolve: AssetUrlResolver): T {
  if (typeof value === "string") {
    const rootRelative = value.startsWith("/") && !value.startsWith("//");
    const dotRelative = value.startsWith("./");
    const path = rootRelative ? value : dotRelative ? value.slice(1) : getDistributedAssetPath(value);
    return (path ? resolve(path) : value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => resolveViewerAssetUrls(entry, resolve)) as T;
  }
  if (value && typeof value === "object") {
    const prototype = Object.getPrototypeOf(value);
    if (prototype === Object.prototype || prototype === null) {
      return Object.fromEntries(
        Object.entries(value).map(([key, entry]) => [key, resolveViewerAssetUrls(entry, resolve)])
      ) as T;
    }
  }
  return value;
}
