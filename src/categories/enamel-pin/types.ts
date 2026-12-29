import type { CatalogCategory, CatalogItemBase } from "../types";

export type EnamelPinSharedAssets = {
  textures: {
    reflectionProbeUrl: string;
    broochSandNormalUrl: string;
    broochSandSparkleUrl: string;
  };
};

export type EnamelPinShaderStyle = "brooch-vitreous" | "baked-enamel-edge" | "plique-a-jour";

export type PliqueAJourClutchSpec = {
  /** Clutch center X in badge units. */
  x: number;
  /** Clutch center Y in badge units. */
  y: number;
  /** Clutch outer flange radius in badge units (controls contact AO, cast shadow, and backlight occlusion). */
  radius: number;
};

export type PliqueAJourConfig = {
  /** Badge coordinate units per ENBP Blender unit (defaults to 165). */
  unitsPerBlenderUnit?: number;
  /** Badge texture UV span [width, height] in badge units (defaults to [520, 740]). */
  uvSpan?: readonly [number, number];
  /** Half-thickness of the metal body in badge units (defaults to 10). */
  halfThickness?: number;
  /** Height map decode [scale, offset]: h = tex.a * scale + offset (defaults to [255 / 13.75, -5]). */
  heightDecode?: readonly [number, number];
  /** Optical glass exit plane parameters [frontExitDepth, backExitZ] (defaults to [6.5, 11.79]). */
  windowPlanes?: readonly [number, number];
  /** POM relief envelope limits [frontMinZ, backMaxZ] in badge units (defaults to [9.2, -6.2]). */
  reliefBounds?: readonly [number, number];
  /** Up to 4 back pin clutches used for AO, cast shadow, and backlight occlusion. */
  clutches?: readonly PliqueAJourClutchSpec[];
  /** Fixed backlight intensity (0..1, defaults to 1). */
  backlightPower?: number;
  /** Fixed horizontal rear softbox position (-1.15..1.15, defaults to 0). */
  lampPosition?: number;
};

export type EnamelPinItem = CatalogItemBase & {
  /** Packed ENBP static brooch/badge mesh binary. */
  broochMeshUrl: string;
  /** Optional 3-channel front relief height map (NMCN POM) or front AO/wall-reflection shade map (baked-enamel). */
  broochReliefTextureUrl?: string;
  /** Optional baked high-poly front enamel meniscus normal map (`normal_map_texture` in Embed SDK). */
  enamelNormalTextureUrl?: string;
  /** Optional embossed die normal map for back clutch insert (`normal_map_texture_back` in Embed SDK). */
  stampNormalTextureUrl?: string;
  /** Optional Plique-à-jour stained-glass pigment map (opaque RGB). */
  pliqueInkTextureUrl?: string;
  /** Optional Plique-à-jour front coat RGBA map (normal XY, gold mask B, relief height A). */
  pliqueFrontTextureUrl?: string;
  /** Optional Plique-à-jour back coat RGBA map (normal XY, gold mask B, depth A). */
  pliqueBackTextureUrl?: string;
  /** Optional Plique-à-jour window SDF & translucency class opaque RGB map (front/back SDF RG, class B). */
  pliqueDataTextureUrl?: string;
  /** Optional Plique-à-jour continuous front/back glass meniscus slope RGBA map. */
  pliqueGlassTextureUrl?: string;
  /** Optional per-item Plique-à-jour geometry, optical thickness, and clutch configuration. */
  pliqueConfig?: PliqueAJourConfig;
  /** Optional per-item HDR ReflectionProbe EXR overriding the category shared probe. */
  reflectionProbeUrl?: string;
  /** Material shader preset; defaults to `"brooch-vitreous"` for backwards compatibility. */
  shaderStyle?: EnamelPinShaderStyle;
};

export type EnamelPinCategory = CatalogCategory<EnamelPinItem, EnamelPinSharedAssets> & {
  id: "enamel_pin";
};
