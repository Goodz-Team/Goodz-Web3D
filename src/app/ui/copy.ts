import type { GoodzCategory, GoodzItem } from "../../categories";

export type AppLocale = "en" | "zh" | "ja";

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
  },
  ja: {
    brand: "GoodZ Web3D",
    title: "グッズを3Dで見る",
    embedDemoLabel: "埋め込み用 SDK を試す →",
    emptyNotice: "デモがありません。カタログに追加するか、mountGoodzViewer({ cardDetail }) で埋め込んでください。",
    categoryEyebrow: "カテゴリ",
    categoriesLabel: "カテゴリ一覧",
    navLabel: "ページ内の移動",
    back: "戻る",
    itemListSuffix: "の一覧",
    loading: "読み込み中",
    loadError: "読み込めませんでした",
    viewerControlsSuffix: "の操作",
    viewerAriaSuffix: "の3D表示",
    debugLabel: "デバッグ",
    layerLabel: "効果のレイヤー",
    effectTogglesLabel: "効果の切り替え",
    backlightLabel: "バックライト",
    backlightToggleAria: "プリカジュール七宝のバックライトを切り替える (L)",
    backlightIntensityLabel: "光量",
    backlightIntensityAria: "バックライトの強さを調整",
    switchLocaleLabel: "EN",
    switchLocaleAria: "英語に切り替える"
  }
} as const;

const CATEGORY_NAMES_EN: Record<GoodzCategory["id"], string> = {
  batchi: "Badges",
  enamel_pin: "Enamel Pins",
  clear_card: "Clear Cards",
  shikishi: "Shikishi Boards",
  instant_film: "Instant Film",
  acrylic: "Acrylic Charms",
  acrylic_stand: "Acrylic Standees",
  layered_standee: "Layered acrylic stand",
  acrylic_block: "Acrylic Blocks",
  card: "Collectible Cards",
  lenticular_card: "Lenticular Cards",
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
  "lotus-rain": "Lotus Rain · Film Card",
  "demo-tidal-reverie": "Tidal Reverie",
  "demo-cats-four": "Four Cats · 4-Image Flip",
  "demo-apet-75-print": "75 LPI Flip Card",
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
  "demo-starry-sky": "Starry Sky",
  "demo-standee-hiyu": "Hiyu · Sakura Kitsune Standee",
  "demo-enamel-brooch-moon-tides": "Moon Tides · Blue Enamel Brooch",
  "demo-enamel-badge-yuzu-tanuki": "Yuzu Tanuki · Baked Enamel Badge",
  "demo-enamel-badge-plique-a-jour": "Plique-à-jour · Stained Glass Badge",
  "demo-enamel-keychain-ice-rabbit": "Ice-Blue Spirit Rabbit · Plique-à-jour Keychain",
  "demo-clear-card-moontide": "Moontide · Gold-Rim Clear Card",
  "demo-shikishi-sakura-long": "Sakura Blizzard · Copic Shikishi"
};

const CATEGORY_NAMES_JA: Record<GoodzCategory["id"], string> = {
  batchi: "缶バッジ",
  enamel_pin: "ピンバッジ",
  clear_card: "クリアカード",
  shikishi: "色紙",
  instant_film: "フォト風カード",
  acrylic: "アクリルチャーム",
  acrylic_stand: "アクリルスタンド",
  layered_standee: "ジオラマアクリルスタンド",
  acrylic_block: "アクリルブロック",
  card: "コレクションカード",
  lenticular_card: "レンチキュラーカード",
  physical: "ブラインドパック",
  "ugc-badge": "オリジナル缶バッジ",
  "ugc-card": "オリジナルカード"
};

const ITEM_NAMES_JA: Record<string, string> = {
  "pukd1-1": "ベンガルヤマネコ",
  "pukd1-7": "アメリカンショートヘア",
  "wts1-3": "九尾の狐",
  "wts1-8": "ショウジョウ",
  "thbh1-59": "静",
  "thbh1-56": "ショゴス",
  "lotus-rain": "蓮池に降る雨・フィルム風カード",
  "demo-tidal-reverie": "昼と夜を跳ぶクジラ",
  "demo-cats-four": "4匹の猫・4絵柄",
  "demo-apet-75-print": "75 LPI チェンジングカード",
  "demo-twilight-gold": "黄昏の天文台・金箔",
  "demo-sakura-silver": "桜のテラリウム・銀箔",
  "cube-001": "黄昏の天文台・横型",
  "cube-002": "桜のテラリウム・縦型",
  "demo-pukd-pack": "ゴロゴロ王国のブラインドパック",
  "demo-ugc-badge-astrolabe": "アストロラーベ・フィルム01",
  "demo-ugc-badge-terrarium": "桜のテラリウム・フィルム04",
  "demo-ugc-badge-observatory": "黄昏の天文台・フィルム08",
  "demo-astrolabe-lit": "アストロラーベ・Card_Lit",
  "demo-terrarium-holo": "桜のテラリウム・ホログラム",
  "demo-standee-lumia": "ルミア・星空の少女",
  "demo-starry-sky": "星空の旅",
  "demo-standee-hiyu": "ヒユ・桜の狐の少女",
  "demo-enamel-brooch-moon-tides": "星月の軌跡・青七宝ブローチ",
  "demo-enamel-badge-yuzu-tanuki": "ゆず湯のたぬき・エナメルピンバッジ",
  "demo-enamel-badge-plique-a-jour": "プリカジュール・ステンドグラス風バッジ",
  "demo-enamel-keychain-ice-rabbit": "氷藍の霊兎・プリカジュールキーホルダー",
  "demo-clear-card-moontide": "汐・Moontide 金縁クリアカード",
  "demo-shikishi-sakura-long": "桜吹雪・コピック色紙"
};

function normalizeLocale(value: string | null | undefined): AppLocale | null {
  if (!value) return null;
  const lower = value.trim().toLowerCase();
  if (lower.startsWith("ja")) return "ja";
  if (lower.startsWith("zh")) return "zh";
  if (lower.startsWith("en")) return "en";
  return null;
}

export function detectAppLocale(): AppLocale {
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

let currentLocale: AppLocale = detectAppLocale();

export function getAppLocale(): AppLocale {
  return currentLocale;
}

export function setAppLocale(locale: AppLocale): void {
  currentLocale = locale;
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale === "zh" ? "zh-CN" : locale;
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Ignore storage access errors.
    }
  }
}

export function toggleAppLocale(target: string | undefined) {
  const locale = normalizeLocale(target);
  if (!locale) return;
  setAppLocale(locale);
  const url = new URL(window.location.href);
  url.searchParams.set("lang", locale);
  window.history.replaceState(null, "", url);
}

export function getAppCopy(locale: AppLocale = currentLocale) {
  return COPY_BY_LOCALE[locale];
}

export function getCategoryDisplayName(
  category: Pick<GoodzCategory, "id" | "name">,
  locale: AppLocale = currentLocale
): string {
  if (locale === "ja") return CATEGORY_NAMES_JA[category.id];
  return locale === "en" ? (CATEGORY_NAMES_EN[category.id] ?? category.name) : category.name;
}

export function getItemDisplayName(
  item: Pick<GoodzItem, "id" | "name" | "code">,
  locale: AppLocale = currentLocale
): string {
  if (locale === "ja") return ITEM_NAMES_JA[item.id] ?? item.code;
  return locale === "en" ? (ITEM_NAMES_EN[item.id] ?? item.name) : item.name;
}

export function renderLanguageToggle(locale: AppLocale = currentLocale): string {
  const copy = getAppCopy(locale);
  return `
    <div class="languages">
      <button class="nav-button lang-button" type="button" data-action="toggle-locale"
        data-locale="${locale === "en" ? "zh" : "en"}" aria-label="${copy.switchLocaleAria}">
        <span>${copy.switchLocaleLabel}</span>
      </button>
      <button class="nav-button lang-button" type="button" data-action="toggle-locale"
        data-locale="${locale === "ja" ? "zh" : "ja"}">
        <span>${locale === "ja" ? "中文" : "日本語"}</span>
      </button>
    </div>
  `;
}

export const APP_COPY = COPY_BY_LOCALE.en;
