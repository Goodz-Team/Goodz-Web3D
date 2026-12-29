import type { CatalogCategory, CatalogItemBase } from "../types";

export type ClearCardSharedAssets = {
  textures: {
    reflectionProbeUrl: string;
    causticPoolUrl: string;
  };
};

export type ClearCardProtectRegion = {
  /** Center U in card mould UV space (0..1, left to right). */
  centerU: number;
  /** Center V in card mould UV space (0..1, top to bottom). */
  centerV: number;
  /** Elliptical inverse radius along U. */
  scaleU: number;
  /** Elliptical inverse radius along V. */
  scaleV: number;
  /** Protection weight (0..1) that suppresses metallic wire-gilding over delicate artwork areas. */
  strength?: number;
};

export type ClearCardGlintSpec = {
  /** Glint anchor X in card local coordinates ([-halfWidth, +halfWidth]). */
  localX: number;
  /** Glint anchor Y in card local coordinates ([-halfHeight, +halfHeight]). */
  localY: number;
  /** Normalized studio key reflection vector in right-handed world space. */
  keyDirection: readonly [number, number, number];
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
  /** Outer rounded corner radius in card units (defaults to 0.074). */
  cornerRadius?: number;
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
   * `[0..2*halfWidth, 0..2*halfHeight]` (top-left origin). Defaults to `[0.208, 0.244, 0.590, 1.821]`.
   */
  artRect?: readonly [number, number, number, number];
  /** Stained translucent resin tint multiplier (sRGB, defaults to `[0.696, 0.722, 0.963]`). */
  tintColor?: readonly [number, number, number];
  /** Subtle internal scatter lift on the stained resin panel (sRGB, defaults to `[0.028, 0.028, 0.022]`). */
  tintAdditive?: readonly [number, number, number];
  /** Incised lettering pigment color (sRGB, defaults to `[0.018, 0.114, 0.205]`). */
  letteringColor?: readonly [number, number, number];
  /** Translucent opacity of the stained inner resin window (0..1, defaults to 0.82). */
  panelOpacity?: number;
  /** Subtle crystal-clear resin glass presence in the clear border (0..1, defaults to 0.14). */
  clearBaseOpacity?: number;
  /** Enable gilded metallic gold-wire detection & relief shading on artwork lines (defaults to true). */
  wireGoldEnabled?: boolean;
  /** Enable view-dependent holographic iridescent sparkle flakes on cool artwork regions (defaults to true). */
  holoSparkleEnabled?: boolean;
  /** Up to 2 elliptical regions protected from metallic wire gilding (e.g. character face & fingers). */
  protectRegions?: readonly ClearCardProtectRegion[];
  /** Up to 3 hero specular star-glint anchors on the gold frame. */
  glints?: readonly ClearCardGlintSpec[];
};

export type ClearCardItem = CatalogItemBase & {
  /** Inner UV-printed transparent illustration (straight unpremultiplied RGBA). */
  figureTextureUrl: string;
  /**
   * Relief & material mould atlas (RGB):
   * R = metallic bezel/ornament mask,
   * G = gold glitter flake density (when R > 0) or tinted stained-resin panel (when R == 0),
   * B = gold relief height (when R > 0) or incised lettering mask (when B > R).
   */
  mouldTextureUrl: string;
  /** Optional per-item seamless water caustic pool texture overriding the category shared texture. */
  causticPoolUrl?: string;
  /** Optional per-item HDR ReflectionProbe EXR overriding the category shared probe. */
  reflectionProbeUrl?: string;
  /** Optional per-item slab geometry, refraction, artwork placement, tint, and glint configuration. */
  clearCardConfig?: ClearCardConfig;
};

export type ClearCardCategory = CatalogCategory<ClearCardItem, ClearCardSharedAssets> & {
  id: "clear_card";
};
