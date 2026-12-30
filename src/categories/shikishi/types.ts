import type { CatalogCategory, CatalogItemBase } from "../types";

export type ShikishiSharedAssets = {
  models: {
    boardModelUrl: string;
  };
  textures: {
    reflectionProbeUrl: string;
    goldFlakesUrl: string;
  };
};

export type ShikishiRgb = readonly [number, number, number];

export type ShikishiArtMode = "auto" | "lineart" | "color";

export type ShikishiArtFit = "cover" | "contain";

export type ShikishiSignatureFinish = "gold" | "silver" | "vermilion";

export type ShikishiFoilFinish = "gold" | "silver";

export type ShikishiBackdropPreset = "solid-pink" | "transparent";

export type ShikishiConfig = {
  /** Physical board width in millimetres (defaults to 182 mm for Copic M-size shikishi). */
  widthMm?: number;
  /** Physical board height in millimetres (defaults to 212 mm for Copic M-size shikishi). */
  heightMm?: number;
  /** Physical laminated board thickness in millimetres (defaults to 2.0 mm). */
  depthMm?: number;
  /** Width of the wrapped foil edge strip on front and back in millimetres (defaults to 2.0 mm). */
  foilMm?: number;
  /**
   * Front artwork rendering mode:
   * - `"auto"` (default): detects monochrome lineart vs colored character illustration automatically
   * - `"lineart"`: monochrome Copic ink-on-washi rendering matching the reference shader
   * - `"color"`: full-color illustration printed on textured Copic drawing paper
   */
  artMode?: ShikishiArtMode;
  /**
   * How the front character image fits inside the gold-foil aperture:
   * - `"cover"` (default): fills edge-to-edge inside the foil border
   * - `"contain"`: fits entire character cleanly inside with Copic paper margins
   */
  artFit?: ShikishiArtFit;
  /** Optional inner white paper margin around the artwork in millimetres (defaults to 0). */
  artPaddingMm?: number;
  /** Optional dynamic signature text (e.g. `"花咲\nひより"` or `"樱吹雪"`) rendered into a metallic pen mask. */
  signatureText?: string;
  /** Optional CSS font family override for dynamically rendered signature text. */
  signatureFont?: string;
  /** Baseline rising tilt angle in degrees for dynamic signature text (defaults to -10.5). */
  signatureAngleDeg?: number;
  /** Relative scale multiplier for dynamic signature text (0.5..1.6, defaults to 1.0). */
  signatureScale?: number;
  /** Ink material finish for the autograph (`"gold"` | `"silver"` | `"vermilion"`, defaults to `"gold"`). */
  signatureFinish?: ShikishiSignatureFinish;
  /**
   * Signature placement rect `[originX, originY, spanX, spanY]` in Shikishi normalized units
   * (height = 136, center = (0, 0), +Y up). Defaults to `[19.0, -28.25, 34.0, -28.333333]`.
   */
  signatureRect?: readonly [number, number, number, number];
  /** Foil edge wrap metallic finish (`"gold"` | `"silver"`, defaults to `"gold"`). */
  foilFinish?: ShikishiFoilFinish;
  /** Warm paper tint for the traditional gold-flecked back washi sheet (sRGB, defaults to `[1.0, 0.915, 0.666]`). */
  backPaperColor?: ShikishiRgb;
  /** Gold-leaf speckle visibility multiplier on the back face (0..2, defaults to 1.0). */
  backFlakesStrength?: number;
  /** Built-in studio backdrop style when not in `transparentBackground` mode (defaults to `"solid-pink"`). */
  backdropPreset?: ShikishiBackdropPreset;
  /** Solid backdrop color (sRGB, defaults to soft sakura blush `[0.987, 0.945, 0.956]`). */
  backdropColor?: ShikishiRgb;
  /** Dynamic 3-layer soft drop shadow strength on the backdrop (0..2, defaults to 1.0). */
  shadowStrength?: number;
};

export type ShikishiItem = CatalogItemBase & {
  /** Optional custom glTF/GLB board model URL overriding the shared 182×212 mm GLB. */
  modelUrl?: string;
  /** Front character illustration printed inside the gold-foil frame (supports B&W, color, or transparent PNG/WebP). */
  frontTextureUrl: string;
  /**
   * Optional dynamic signature text (supports `\n` multi-line, e.g. `"花咲\nひより"` or `"樱吹雪"`).
   * When non-empty, rasterized on the fly into an organic paint-pen mask so batch production only
   * needs a character image + desired text.
   */
  signatureText?: string;
  /** Optional pre-rendered metallic paint-pen signature mask (used when `signatureText` is omitted). */
  signatureTextureUrl?: string;
  /** Optional per-item back gold-leaf flakes mask overriding the category shared texture. */
  goldFlakesTextureUrl?: string;
  /** Optional per-item HDR ReflectionProbe EXR overriding the category shared probe. */
  reflectionProbeUrl?: string;
  /** Optional physical dimensions, ink mode, signature styling, foil finish, and studio options. */
  shikishiConfig?: ShikishiConfig;
};

export type ShikishiCategory = CatalogCategory<ShikishiItem, ShikishiSharedAssets> & {
  id: "shikishi";
};
