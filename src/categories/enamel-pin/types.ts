import type { CatalogCategory, CatalogItemBase } from "../types";

export type EnamelPinSharedAssets = {
  textures: {
    reflectionProbeUrl: string;
    broochSandNormalUrl: string;
    broochSandSparkleUrl: string;
  };
};

export type EnamelPinShaderStyle =
  | "brooch-vitreous"
  | "baked-enamel-edge"
  | "plique-a-jour"
  | "enamel-charm";

export type EnamelCharmRgb = readonly [number, number, number];

export type EnamelCharmOpticalPlaneConfig = {
  /** Optical map UV span [width, height] in charm units (defaults to [560, 560]). */
  uvSpan?: readonly [number, number];
  /** Optical map UV center [cx, cy] in casting rest coordinates (defaults to [0, 0]). */
  uvCenter?: readonly [number, number];
  /** In-plane rotation (radians) from casting rest coordinates to posed mesh space (defaults to 0). */
  mapRotationRad?: number;
  /** Casting rest pivot [x, y] mapped onto `posedOrigin` when transforming back to optical map space. */
  restOrigin?: readonly [number, number];
  /** Posed mesh pivot [x, y] corresponding to `restOrigin`. */
  posedOrigin?: readonly [number, number];
  /** Enamel glass half-thickness in charm units (defaults to 7.08). */
  halfThickness?: number;
  /** Enamel refractive index (defaults to 1.52). */
  ior?: number;
  /** Luminous pale glass transmission tint for low pigment density regions. */
  lightTint?: EnamelCharmRgb;
  /** Deep saturated glass transmission tint for high pigment density / edge-pooled regions. */
  deepTint?: EnamelCharmRgb;
  /** Soft internal scatter fill tint for low-pigment / grazing angles. */
  fillTint?: EnamelCharmRgb;
  /** Optional deep internal scatter fill tint for high-pigment regions (auto-derived from `fillTint`/`deepTint` when omitted). */
  deepFillTint?: EnamelCharmRgb;
  /** Whether the optical texture alpha channel stores spatial pigment density (defaults to true). */
  hasDensityAlpha?: boolean;
};

export type EnamelCharmBeadSpec = {
  /** Spherical bead center [x, y, z] in charm units. */
  center: readonly [number, number, number];
  /** Spherical bead outer radius in charm units (defaults to 49.2). */
  radius?: number;
};

export type EnamelCharmBeadsConfig = {
  /** Up to 2 spherical translucent glass/crystal beads (kind 5 -> items[0], kind 6 -> items[1]). */
  items?: readonly EnamelCharmBeadSpec[];
  /** Internal axial drill bore radius in charm units (defaults to 3.24). */
  boreRadius?: number;
  /** Internal metallic headpin radius in charm units (defaults to 2.28). */
  pinRadius?: number;
  /** Bead glass refractive index (defaults to 1.49). */
  ior?: number;
  /** Pale crystal transmission tint. */
  lightTint?: EnamelCharmRgb;
  /** Saturated crystal transmission tint. */
  deepTint?: EnamelCharmRgb;
  /** Soft internal volumetric scatter color. */
  scatterTint?: EnamelCharmRgb;
};

export type EnamelCharmBellConfig = {
  /** Mirror-polished bell or spherical metallic charm center [x, y, z] in charm units. */
  center?: readonly [number, number, number];
  /** Inner cavity shell radius in charm units (inward-facing shells inside this radius render dark). */
  innerRadius?: number;
  /** Anisotropic lathe polishing axis [x, y, z]. */
  latheAxis?: readonly [number, number, number];
  /** Mirror metallic tint (defaults to bright silver [0.955, 0.964, 0.976]). */
  tint?: EnamelCharmRgb;
};

export type EnamelCharmCordConfig = {
  /** Primary braided yarn albedo tint. */
  primaryColor?: EnamelCharmRgb;
  /** Secondary highlight yarn albedo tint. */
  secondaryColor?: EnamelCharmRgb;
  /** Soft fiber grazing sheen tint. */
  sheenColor?: EnamelCharmRgb;
  /** Procedural textile weave scale multiplier (defaults to 1). */
  weaveScale?: number;
};

export type EnamelCharmBackdropConfig = {
  /** Backdrop mode: `"studio-paper"` renders a shadowless matte studio paper backdrop; `"none"` uses scene clear color. */
  mode?: "studio-paper" | "none";
  /** Bright upper-right studio paper sRGB tone (defaults to soft warm cream [0.974, 0.955, 0.922]). */
  lightColor?: EnamelCharmRgb;
  /** Outer lower-left studio paper sRGB tone (defaults to soft warm cream [0.934, 0.909, 0.869]). */
  edgeColor?: EnamelCharmRgb;
  /** Subtle matte paper grain amplitude (defaults to 0.016). */
  grainStrength?: number;
};

export type EnamelCharmConfig = {
  /** Coordinate units per ENBP Blender unit (defaults to 270). */
  unitsPerBlenderUnit?: number;
  /** Reference center [x, y, z] in charm units subtracted during ENBP packing (defaults to [0, 0, 0]). */
  modelCenter?: readonly [number, number, number];
  /** Reference overall span in charm units for studio screen projection (defaults to 1310). */
  refExtent?: number;
  /** Metallic alloy tint for cloisonne frames, clasps, rings, and bead headpins (defaults to clean 18K gold). */
  metalColor?: EnamelCharmRgb;
  /** Pearl / nacre accent tint for kind == 2 sculpted elements. */
  pearlColor?: EnamelCharmRgb;
  /** Ambient studio transmission / backlight strength (0..1.5, defaults to 1). */
  backlightPower?: number;
  /** Suspended metallic mica sparkle intensity (defaults to 1). */
  gleamStrength?: number;
  /** Glass translucency bias (-1..1, defaults to 0). */
  clarity?: number;
  /** Primary translucent enamel optical plane & pigment config (kind 0/1). */
  primaryEnamel?: EnamelCharmOpticalPlaneConfig;
  /** Secondary translucent enamel optical plane & pigment config (kind 4/11). */
  secondaryEnamel?: EnamelCharmOpticalPlaneConfig;
  /** Optional spherical drilled crystal beads config (kind 5/6). */
  beads?: EnamelCharmBeadsConfig;
  /** Optional mirror-polished metallic bell / sphere charm config (kind 7/12). */
  bell?: EnamelCharmBellConfig;
  /** Optional braided textile lanyard cord config (kind 9). */
  cord?: EnamelCharmCordConfig;
  /** Optional soft shadowless studio paper backdrop config. */
  backdrop?: EnamelCharmBackdropConfig;
};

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
  /** Packed ENBP static brooch/badge/charm mesh binary. */
  broochMeshUrl: string;
  /** Three-channel front relief height map or baked lacquer map for occlusion and metal wall reflections. */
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
  /** Optional generic enamel-charm primary optical RGBA map (RG=meniscus normal, B=cell SDF, A=pigment density). */
  charmOpticalTextureUrl?: string;
  /** Optional generic enamel-charm secondary charm optical RGBA map (RG=meniscus normal, B=cell SDF, A=pigment density). */
  charmSecondaryOpticalTextureUrl?: string;
  /** Optional generic multi-material enamel charm/keychain configuration (`shaderStyle: "enamel-charm"`). */
  charmConfig?: EnamelCharmConfig;
  /** Optional per-item HDR ReflectionProbe EXR overriding the category shared probe. */
  reflectionProbeUrl?: string;
  /** Material shader preset; defaults to `"brooch-vitreous"` for backwards compatibility. */
  shaderStyle?: EnamelPinShaderStyle;
};

export type EnamelPinCategory = CatalogCategory<EnamelPinItem, EnamelPinSharedAssets> & {
  id: "enamel_pin";
};
