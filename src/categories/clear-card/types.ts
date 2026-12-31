import type { CatalogCategory, CatalogItemBase } from "../types";

export type ClearCardSharedAssets = {
  models: {
    slabModelUrl: string;
  };
  textures: {
    reflectionProbeUrl: string;
    causticPoolUrl: string;
  };
};

export type ClearCardRgb = readonly [number, number, number];

export type ClearCardMetalPreset =
  | "gold"
  | "silver"
  | "rose-gold"
  | "champagne"
  | "gunmetal"
  | "holo-silver";

export type ClearCardMetalPalette = {
  /** 4-stop tonal ramp from deep shadow to specular peak in sRGB/HDR space. */
  stops: readonly [ClearCardRgb, ClearCardRgb, ClearCardRgb, ClearCardRgb];
  /** Subtle tint multiplier applied to the glitter flake layer. */
  flakeTint?: ClearCardRgb;
  /** Optional holographic rainbow shift strength (0..1) on the metallic foil/bezel. */
  holoStrength?: number;
  /** Color of the hero corner star-glints (defaults to stops[2] warm/cool highlight). */
  glintColor?: ClearCardRgb;
};

export type ClearCardEdgeMetalMode = "auto" | "metal" | "clear";

export type ClearCardPrintMode = "single-translucent" | "double-sided";

export type ClearCardBackdropPreset =
  | "patterned-studio"
  | "matte-studio"
  | "dark-studio"
  | "transparent";

export type ClearCardProtectRegion = {
  /** Center U in card UV space (0..1, left to right). */
  centerU: number;
  /** Center V in card UV space (0..1, top to bottom). */
  centerV: number;
  /** Elliptical inverse radius along U. */
  scaleU: number;
  /** Elliptical inverse radius along V. */
  scaleV: number;
  /** Protection weight (0..1) that suppresses heuristic wire-gilding over delicate areas. */
  strength?: number;
};

export type ClearCardGlintSpec = {
  /** Glint anchor X in card local coordinates ([-halfWidth, +halfWidth]). */
  localX: number;
  /** Glint anchor Y in card local coordinates ([-halfHeight, +halfHeight]). */
  localY: number;
  /** Normalized studio key reflection vector in right-handed world space. */
  keyDirection: ClearCardRgb;
  /** Relative flare intensity multiplier (defaults to 1). */
  intensity?: number;
};

export type ClearCardConfig = {
  /** Slab half-width in card units (defaults to 0.5). */
  halfWidth?: number;
  /** Slab half-height in card units (defaults to 1.2). */
  halfHeight?: number;
  /** Slab half-thickness in card units (defaults to 0.015). */
  halfThickness?: number;
  /** Outer rounded corner radius in card units for standard rectangular slabs (defaults to 0.074). */
  cornerRadius?: number;
  /**
   * Optional arbitrary closed 2D die-cut silhouette polygon `[[x, y], ...]` in card local units
   * (convex or concave, e.g. arch, ticket, heart, scalloped frame). When provided, the slab
   * geometry is built with ear-clipping triangulation and a real 3D chamfered bevel perimeter.
   */
  silhouettePoints?: readonly (readonly [number, number])[];
  /** Specular bevel width around perimeter edges in card units (defaults to 0.005). */
  bevelWidth?: number;
  /** Resin refractive index (defaults to 1.49 for cast PMMA/acrylic resin). */
  ior?: number;
  /** Inner print plane optical depth from front face in card units (defaults to 0.0025). */
  frontParallaxDepth?: number;
  /** Inner print plane optical depth from back face in card units (defaults to 0.0165). */
  backParallaxDepth?: number;
  /**
   * Inner figure placement rect `[originX, originY, spanX, spanY]` in card units
   * `[0..2*halfWidth, 0..2*halfHeight]` (top-left origin). Defaults to full card when omitted
   * on custom items, or `[0.208, 0.244, 0.590, 1.821]` for the Moontide layout.
   */
  artRect?: readonly [number, number, number, number];
  /**
   * Optional independent back-face artwork rect `[originX, originY, spanX, spanY]` in card units.
   * Defaults to `artRect`.
   */
  backArtRect?: readonly [number, number, number, number];
  /**
   * Single-layer translucent print (front art seen mirrored from back) vs double-sided print
   * (independent `backFigureTextureUrl` reading left-to-right when flipped).
   * Automatically defaults to `"double-sided"` when `backFigureTextureUrl` is supplied.
   */
  printMode?: ClearCardPrintMode;
  /**
   * White-ink backing opacity (0..1) behind the inner artwork in double-sided mode, controlling
   * how much the opposite face is blocked vs ghosted through (defaults to 0.92).
   */
  printBackingOpacity?: number;
  /** Named metallic alloy preset for bezels/foil/wire gilding (defaults to `"gold"`). */
  metalPreset?: ClearCardMetalPreset;
  /** Optional custom 4-stop metallic alloy palette overriding `metalPreset`. */
  metalPalette?: ClearCardMetalPalette;
  /**
   * Controls side-wall edge appearance:
   * - `"auto"` (default): metallic side wall when `mould.r` covers the edge, clear acrylic edge otherwise
   * - `"metal"`: always brushed metallic alloy side wall
   * - `"clear"`: always crystal-clear polished acrylic edge with internal Fresnel rim highlight
   */
  edgeMetalMode?: ClearCardEdgeMetalMode;
  /** Stained translucent resin tint multiplier (sRGB, defaults to `[0.696, 0.722, 0.963]`). */
  tintColor?: ClearCardRgb;
  /** Subtle internal scatter lift on the stained resin panel (sRGB, defaults to `[0.028, 0.028, 0.022]`). */
  tintAdditive?: ClearCardRgb;
  /** Incised lettering pigment color (sRGB, defaults to `[0.018, 0.114, 0.205]`). */
  letteringColor?: ClearCardRgb;
  /** Translucent opacity of the stained inner resin window (0..1, defaults to 0.78). */
  panelOpacity?: number;
  /** Subtle crystal-clear resin glass presence in clear windows (0..1, defaults to 0.045). */
  clearBaseOpacity?: number;
  /** Internal water-caustic shimmer intensity multiplier (0..2, defaults to 1.0). */
  causticStrength?: number;
  /** Enable metallic wire/foil gilding over artwork (defaults to true). */
  wireGoldEnabled?: boolean;
  /** Enable view-dependent holographic iridescent sparkle flakes (defaults to true). */
  holoSparkleEnabled?: boolean;
  /** Holo sparkle cell frequency scale (defaults to 23.7). */
  holoSparkleDensity?: number;
  /** Holo sparkle brightness multiplier (defaults to 1.0). */
  holoSparkleIntensity?: number;
  /** Built-in studio backdrop style when not in `transparentBackground` mode (defaults to `"patterned-studio"`). */
  backdropPreset?: ClearCardBackdropPreset;
  /** Strength of the subtle diamond-rosette motif in `"patterned-studio"` backdrop (0..1.5, defaults to 1.0). */
  backdropPatternStrength?: number;
  /** Repeat scale of the backdrop pattern motif (defaults to 4.2). */
  backdropPatternScale?: number;
  /** Up to 2 elliptical regions protected from heuristic wire-gilding (used when no explicit effectMask is given). */
  protectRegions?: readonly ClearCardProtectRegion[];
  /** Up to 3 hero specular star-glint anchors on the front face. */
  glints?: readonly ClearCardGlintSpec[];
};

export type ClearCardItem = CatalogItemBase & {
  /** Optional custom 3D mesh URL (GLB/GLTF/OBJ) overriding the procedural rounded/die-cut slab. */
  modelUrl?: string;
  /** Inner UV-printed front illustration (straight unpremultiplied RGBA). */
  figureTextureUrl: string;
  /** Optional independent back-side inner illustration for double-sided clear cards. */
  backFigureTextureUrl?: string;
  /**
   * Optional 3-channel relief & material mould atlas (RGB):
   * R = metallic bezel/ornament mask,
   * G = glitter flake roughness (when R > 0) or stained-resin window mask (when R == 0),
   * B = relief height (when R > 0) or incised lettering mask (when B > R).
   * Omit for frameless crystal-clear acrylic cards.
   */
  mouldTextureUrl?: string;
  /**
   * Optional explicit craft mask map (RGB) mapped in artwork space (`artRect`):
   * R = metallic foil / wire-gilding mask (replaces color-heuristic `wire()`),
   * G = holographic sparkle mask (replaces cyan-heuristic `cool`),
   * B = localized frosted/matte resin mask (0 = glossy clearcoat, 1 = satin frosted resin).
   */
  effectMaskTextureUrl?: string;
  /**
   * Optional multi-color stained-resin transmission map (RGBA) in card UV space:
   * RGB = per-pixel stained resin color multiplier (supports gradients / multi-color stained windows),
   * A = local stained window strength (0 = crystal clear, 1 = full stained tint).
   */
  tintMapTextureUrl?: string;
  /** Optional per-item seamless water caustic pool texture overriding the category shared texture. */
  causticPoolUrl?: string;
  /** Optional per-item HDR ReflectionProbe EXR overriding the category shared probe. */
  reflectionProbeUrl?: string;
  /** Optional per-item geometry, alloy, craft, optics, and backdrop configuration. */
  clearCardConfig?: ClearCardConfig;
};

export type ClearCardCategory = CatalogCategory<ClearCardItem, ClearCardSharedAssets> & {
  id: "clear_card";
};
