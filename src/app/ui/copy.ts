import type { GoodzCategory, GoodzItem } from "../../categories";

export type AppLocale = "en" | "zh";

const LOCALE_STORAGE_KEY = "goodz-web3d-locale";

const COPY_BY_LOCALE = {
  en: {
    brand: "Goodz-Web3D",
    title: "3D Collectibles Viewer",
    embedDemoLabel: "Embed SDK Playground →",
    emptyNotice:
      "No local demo items are configured yet. Add items to a category catalog or embed with mountGoodzViewer({ cardDetail }).",
    categoryEyebrow: "Category",
    categoriesLabel: "Categories",
    navLabel: "Page navigation",
    back: "Back",
    itemListSuffix: " items",
    loading: "Loading",
    loadError: "Failed to load",
    viewerControlsSuffix: " controls",
    viewerAriaSuffix: "3D Viewer",
    debugLabel: "Debug",
    layerLabel: "Effect Layer",
    effectTogglesLabel: "Effect Toggles",
    backlightLabel: "Backlight",
    backlightToggleAria: "Toggle Plique-à-jour backlight (L)",
    backlightIntensityLabel: "Intensity",
    backlightIntensityAria: "Adjust backlight intensity",
    switchLocaleLabel: "中文",
    switchLocaleAria: "Switch language to Chinese"
  },
  zh: {
    brand: "Goodz-Web3D",
    title: "3D 谷子展示",
    embedDemoLabel: "打开 Embed SDK 演练场 →",
    emptyNotice:
      "当前尚未配置本地演示条目。可在各品类 catalog 中添加示例，或使用 mountGoodzViewer({ cardDetail }) 直接嵌入。",
    categoryEyebrow: "品类",
    categoriesLabel: "品类列表",
    navLabel: "页面导航",
    back: "返回",
    itemListSuffix: "列表",
    loading: "加载中",
    loadError: "加载失败",
    viewerControlsSuffix: "操作栏",
    viewerAriaSuffix: "3D 展示",
    debugLabel: "调试",
    layerLabel: "效果分层",
    effectTogglesLabel: "效果开关",
    backlightLabel: "背光",
    backlightToggleAria: "开启或关闭空窗珐琅背光 (L)",
    backlightIntensityLabel: "光源强度",
    backlightIntensityAria: "调节背光强度",
    switchLocaleLabel: "EN",
    switchLocaleAria: "Switch language to English"
  }
} as const;

const CATEGORY_NAMES_EN: Record<GoodzCategory["id"], string> = {
  batchi: "Badges",
  enamel_pin: "Enamel Pins",
  clear_card: "Clear Cards",
  instant_film: "Instant Film",
  acrylic: "Acrylic Charms",
  acrylic_stand: "Acrylic Standees",
  acrylic_block: "Acrylic Blocks",
  card: "Collectible Cards",
  physical: "Foil Packs",
  "ugc-badge": "UGC Badges",
  "ugc-card": "UGC Cards"
};

const ITEM_NAMES_EN: Record<string, string> = {
  "pukd1-1": "Leopard Cat",
  "pukd1-7": "American Shorthair",
  "wts1-3": "Nine-Tailed Fox",
  "wts1-8": "Xingxing",
  "thbh1-59": "Jing",
  "thbh1-56": "Shoggoth",
  "demo-twilight-gold": "Twilight Observatory · Gold Foil",
  "demo-sakura-silver": "Sakura Terrarium · Silver Foil",
  "cube-001": "Twilight Observatory · Landscape",
  "cube-002": "Sakura Terrarium · Portrait",
  "demo-pukd-pack": "Purr Kingdom Foil Pack",
  "demo-ugc-badge-astrolabe": "Astrolabe Laser · Film 01",
  "demo-ugc-badge-terrarium": "Sakura Terrarium · Film 04",
  "demo-ugc-badge-observatory": "Twilight Observatory · Film 08",
  "demo-astrolabe-lit": "Astrolabe Refraction · Card_Lit",
  "demo-terrarium-holo": "Sakura Terrarium · Holo Card",
  "demo-standee-lumia": "Lumia · Starlight Standee",
  "demo-standee-hiyu": "Hiyu · Sakura Kitsune Standee",
  "demo-enamel-brooch-nmcn": "NMCN Licensed · Blue Enamel Brooch",
  "demo-enamel-badge-pegatron-5g": "PEGATRON 5G · Baked Enamel Badge",
  "demo-enamel-badge-plique-a-jour": "Plique-à-jour · Stained Glass Badge",
  "demo-clear-card-moontide": "Moontide · Gold-Rim Clear Card"
};

function normalizeLocale(value: string | null | undefined): AppLocale | null {
  if (!value) return null;
  const lower = value.trim().toLowerCase();
  if (lower.startsWith("zh")) return "zh";
  if (lower.startsWith("en")) return "en";
  return null;
}

function detectInitialLocale(): AppLocale {
  if (typeof window !== "undefined") {
    const queryLocale = normalizeLocale(new URLSearchParams(window.location.search).get("lang"));
    if (queryLocale) return queryLocale;
    try {
      const stored = normalizeLocale(window.localStorage.getItem(LOCALE_STORAGE_KEY));
      if (stored) return stored;
    } catch {
      // Ignore storage access errors in restricted environments.
    }
    const browserLocale = normalizeLocale(window.navigator?.language);
    if (browserLocale) return browserLocale;
  }
  return "en";
}

let currentLocale: AppLocale = detectInitialLocale();

export function getAppLocale(): AppLocale {
  return currentLocale;
}

export function setAppLocale(locale: AppLocale): void {
  currentLocale = locale;
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Ignore storage access errors.
    }
  }
}

export function toggleAppLocale(): AppLocale {
  const next: AppLocale = currentLocale === "zh" ? "en" : "zh";
  setAppLocale(next);
  return next;
}

export function getAppCopy(locale: AppLocale = currentLocale) {
  return COPY_BY_LOCALE[locale];
}

export function getCategoryDisplayName(
  category: Pick<GoodzCategory, "id" | "name">,
  locale: AppLocale = currentLocale
): string {
  return locale === "en" ? (CATEGORY_NAMES_EN[category.id] ?? category.name) : category.name;
}

export function getItemDisplayName(
  item: Pick<GoodzItem, "id" | "name">,
  locale: AppLocale = currentLocale
): string {
  return locale === "en" ? (ITEM_NAMES_EN[item.id] ?? item.name) : item.name;
}

export function renderLanguageToggle(locale: AppLocale = currentLocale): string {
  const copy = getAppCopy(locale);
  return `
    <button
      class="nav-button lang-button"
      type="button"
      data-action="toggle-locale"
      aria-label="${copy.switchLocaleAria}"
    >
      <span>${copy.switchLocaleLabel}</span>
    </button>
  `;
}

export const APP_COPY = COPY_BY_LOCALE.en;
