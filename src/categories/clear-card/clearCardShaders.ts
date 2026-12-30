import { Effect } from "@babylonjs/core/Materials/effect";
import type {
  ClearCardBackdropPreset,
  ClearCardConfig,
  ClearCardEdgeMetalMode,
  ClearCardGlintSpec,
  ClearCardMetalPalette,
  ClearCardMetalPreset,
  ClearCardPrintMode,
  ClearCardProtectRegion,
  ClearCardRgb
} from "./types";

export const CLEAR_CARD_SHADER_NAME = "clearCardResinStudio";
export const CLEAR_CARD_BACKDROP_SHADER_NAME = "clearCardStudioBackdrop";

export const CLEAR_CARD_ATTRIBUTES = ["position", "normal", "uv"] as const;

export const CLEAR_CARD_SAMPLERS = [
  "mouldTex",
  "figureTex",
  "backFigureTex",
  "poolTex",
  "effectMaskTex",
  "tintMapTex"
] as const;

export const CLEAR_CARD_UNIFORMS = [
  "world",
  "worldViewProjection",
  "cameraPosition",
  "cardScale",
  "elapsed",
  "outputLinear",
  "useBackdrop",
  "viewportRes",
  "slabDims",
  "opticsParams",
  "featureFlags",
  "printParams",
  "backdropParams",
  "artRect",
  "backArtRect",
  "tintColor",
  "tintAdditive",
  "letteringColor",
  "transparencyParams",
  "alloyStop0",
  "alloyStop1",
  "alloyStop2",
  "alloyStop3",
  "alloyFlakeTint",
  "glintColor",
  "holoParams",
  "protect0",
  "protect1",
  "protectWeights",
  "glintPos0",
  "glintPos1",
  "glintPos2",
  "glintKey0",
  "glintKey1",
  "glintKey2",
  "lightDir"
] as const;

export const CLEAR_CARD_BACKDROP_ATTRIBUTES = ["position"] as const;
export const CLEAR_CARD_BACKDROP_UNIFORMS = [
  "viewportRes",
  "outputLinear",
  "backdropParams"
] as const;

export type ResolvedClearCardMetalPalette = {
  stops: readonly [ClearCardRgb, ClearCardRgb, ClearCardRgb, ClearCardRgb];
  flakeTint: ClearCardRgb;
  holoStrength: number;
  glintColor: ClearCardRgb;
};

export const CLEAR_CARD_METAL_PRESETS: Record<ClearCardMetalPreset, ResolvedClearCardMetalPalette> = {
  gold: {
    stops: [
      [0.225, 0.081, 0.019],
      [0.813, 0.497, 0.117],
      [0.995, 0.836, 0.382],
      [1.33, 1.269, 1.008]
    ],
    flakeTint: [1.0, 0.971, 0.95],
    holoStrength: 0,
    glintColor: [1.0, 0.886, 0.606]
  },
  silver: {
    stops: [
      [0.16, 0.175, 0.205],
      [0.58, 0.61, 0.66],
      [0.89, 0.915, 0.96],
      [1.32, 1.34, 1.38]
    ],
    flakeTint: [0.97, 0.985, 1.0],
    holoStrength: 0,
    glintColor: [0.92, 0.96, 1.0]
  },
  "rose-gold": {
    stops: [
      [0.26, 0.10, 0.085],
      [0.84, 0.48, 0.42],
      [1.02, 0.78, 0.72],
      [1.35, 1.21, 1.16]
    ],
    flakeTint: [1.0, 0.95, 0.95],
    holoStrength: 0,
    glintColor: [1.0, 0.84, 0.80]
  },
  champagne: {
    stops: [
      [0.24, 0.17, 0.09],
      [0.78, 0.66, 0.44],
      [0.98, 0.90, 0.70],
      [1.34, 1.30, 1.18]
    ],
    flakeTint: [1.0, 0.99, 0.95],
    holoStrength: 0,
    glintColor: [1.0, 0.94, 0.78]
  },
  gunmetal: {
    stops: [
      [0.04, 0.045, 0.055],
      [0.22, 0.24, 0.28],
      [0.56, 0.60, 0.68],
      [1.12, 1.16, 1.24]
    ],
    flakeTint: [0.95, 0.97, 1.0],
    holoStrength: 0,
    glintColor: [0.85, 0.90, 0.98]
  },
  "holo-silver": {
    stops: [
      [0.18, 0.19, 0.22],
      [0.62, 0.65, 0.70],
      [0.92, 0.94, 0.98],
      [1.34, 1.36, 1.40]
    ],
    flakeTint: [0.98, 0.99, 1.0],
    holoStrength: 0.78,
    glintColor: [0.94, 0.97, 1.0]
  }
};

export function resolveClearCardMetalPalette(
  preset: ClearCardMetalPreset = "gold",
  custom?: ClearCardMetalPalette
): ResolvedClearCardMetalPalette {
  const base = CLEAR_CARD_METAL_PRESETS[preset] ?? CLEAR_CARD_METAL_PRESETS.gold;
  if (!custom) {
    return base;
  }
  return {
    stops: custom.stops,
    flakeTint: custom.flakeTint ?? base.flakeTint,
    holoStrength: Math.min(1, Math.max(0, custom.holoStrength ?? base.holoStrength)),
    glintColor: custom.glintColor ?? custom.stops[2]
  };
}

export type ResolvedClearCardConfig = {
  halfWidth: number;
  halfHeight: number;
  halfThickness: number;
  cornerRadius: number;
  bevelWidth: number;
  ior: number;
  frontParallaxDepth: number;
  backParallaxDepth: number;
  artRect: readonly [number, number, number, number];
  backArtRect: readonly [number, number, number, number];
  printMode: ClearCardPrintMode;
  printBackingOpacity: number;
  metalPreset: ClearCardMetalPreset;
  metalPalette: ResolvedClearCardMetalPalette;
  edgeMetalMode: ClearCardEdgeMetalMode;
  tintColor: ClearCardRgb;
  tintAdditive: ClearCardRgb;
  letteringColor: ClearCardRgb;
  panelOpacity: number;
  clearBaseOpacity: number;
  causticStrength: number;
  wireGoldEnabled: boolean;
  holoSparkleEnabled: boolean;
  holoSparkleDensity: number;
  holoSparkleIntensity: number;
  backdropPreset: ClearCardBackdropPreset;
  backdropPatternStrength: number;
  backdropPatternScale: number;
  protectRegions: readonly ClearCardProtectRegion[];
  glints: readonly ClearCardGlintSpec[];
  hasCustomSilhouette: boolean;
};

export const DEFAULT_CLEAR_CARD_PROTECT_REGIONS: readonly ClearCardProtectRegion[] = [
  { centerU: 0.494, centerV: 0.203, scaleU: 7.65, scaleV: 20.9, strength: 1.0 },
  { centerU: 0.48, centerV: 0.272, scaleU: 14.0, scaleV: 43.0, strength: 0.7 }
];

export const DEFAULT_CLEAR_CARD_GLINTS: readonly ClearCardGlintSpec[] = [
  { localX: 0.442, localY: 1.097, keyDirection: [0.26, -0.205, 0.96], intensity: 1.0 },
  { localX: -0.46, localY: -0.937, keyDirection: [-0.441, -0.172, 0.884], intensity: 1.0 },
  { localX: 0.458, localY: 0.128, keyDirection: [-0.82, 0.23, 0.76], intensity: 0.6 }
];

export const DEFAULT_CLEAR_CARD_CONFIG: ResolvedClearCardConfig = {
  halfWidth: 0.5,
  halfHeight: 1.2,
  halfThickness: 0.015,
  cornerRadius: 0.074,
  bevelWidth: 0.005,
  ior: 1.49,
  frontParallaxDepth: 0.0025,
  backParallaxDepth: 0.0165,
  artRect: [0.208, 0.244, 0.59, 1.821],
  backArtRect: [0.208, 0.244, 0.59, 1.821],
  printMode: "single-translucent",
  printBackingOpacity: 0.92,
  metalPreset: "gold",
  metalPalette: CLEAR_CARD_METAL_PRESETS.gold,
  edgeMetalMode: "auto",
  tintColor: [0.696, 0.722, 0.963],
  tintAdditive: [0.028, 0.028, 0.022],
  letteringColor: [0.018, 0.114, 0.205],
  panelOpacity: 0.78,
  clearBaseOpacity: 0.045,
  causticStrength: 1.0,
  wireGoldEnabled: true,
  holoSparkleEnabled: true,
  holoSparkleDensity: 23.7,
  holoSparkleIntensity: 1.0,
  backdropPreset: "patterned-studio",
  backdropPatternStrength: 1.0,
  backdropPatternScale: 4.2,
  protectRegions: DEFAULT_CLEAR_CARD_PROTECT_REGIONS,
  glints: DEFAULT_CLEAR_CARD_GLINTS,
  hasCustomSilhouette: false
};

export function encodeBackdropPreset(preset: ClearCardBackdropPreset): number {
  switch (preset) {
    case "matte-studio":
      return 1;
    case "dark-studio":
      return 2;
    case "transparent":
      return 3;
    default:
      return 0;
  }
}

export function encodeEdgeMetalMode(mode: ClearCardEdgeMetalMode): number {
  switch (mode) {
    case "metal":
      return 1;
    case "clear":
      return 2;
    default:
      return 0;
  }
}

export function resolveClearCardConfig(
  config?: ClearCardConfig,
  options?: { hasBackFigure?: boolean; hasMould?: boolean }
): ResolvedClearCardConfig {
  const hasCustomSilhouette = Boolean(config?.silhouettePoints && config.silhouettePoints.length >= 3);
  let halfWidth = Math.max(0.05, config?.halfWidth ?? DEFAULT_CLEAR_CARD_CONFIG.halfWidth);
  let halfHeight = Math.max(0.05, config?.halfHeight ?? DEFAULT_CLEAR_CARD_CONFIG.halfHeight);
  if (hasCustomSilhouette && config?.silhouettePoints && config.halfWidth === undefined && config.halfHeight === undefined) {
    let maxAbsX = 0.05;
    let maxAbsY = 0.05;
    for (const pt of config.silhouettePoints) {
      if (Number.isFinite(pt[0])) maxAbsX = Math.max(maxAbsX, Math.abs(pt[0]));
      if (Number.isFinite(pt[1])) maxAbsY = Math.max(maxAbsY, Math.abs(pt[1]));
    }
    halfWidth = maxAbsX;
    halfHeight = maxAbsY;
  }

  const halfThickness = Math.max(0.002, config?.halfThickness ?? DEFAULT_CLEAR_CARD_CONFIG.halfThickness);
  const maxRadius = Math.max(0, Math.min(halfWidth, halfHeight) - 0.001);
  const cornerRadius = Math.min(
    Math.max(0.002, config?.cornerRadius ?? DEFAULT_CLEAR_CARD_CONFIG.cornerRadius),
    maxRadius
  );

  // For frameless cards (explicitly no mould) with no explicit artRect, default artRect to full card bounds.
  const fullCardRect: readonly [number, number, number, number] = [0, 0, halfWidth * 2, halfHeight * 2];
  const artRect =
    config?.artRect ??
    (options?.hasMould === false ? fullCardRect : DEFAULT_CLEAR_CARD_CONFIG.artRect);
  const backArtRect = config?.backArtRect ?? artRect;

  const printMode: ClearCardPrintMode =
    config?.printMode ?? (options?.hasBackFigure ? "double-sided" : "single-translucent");
  const metalPreset = config?.metalPreset ?? DEFAULT_CLEAR_CARD_CONFIG.metalPreset;
  const metalPalette = resolveClearCardMetalPalette(metalPreset, config?.metalPalette);

  return {
    halfWidth,
    halfHeight,
    halfThickness,
    cornerRadius,
    bevelWidth: Math.max(0.0005, config?.bevelWidth ?? DEFAULT_CLEAR_CARD_CONFIG.bevelWidth),
    ior: Math.max(1.01, config?.ior ?? DEFAULT_CLEAR_CARD_CONFIG.ior),
    frontParallaxDepth: Math.max(0, config?.frontParallaxDepth ?? DEFAULT_CLEAR_CARD_CONFIG.frontParallaxDepth),
    backParallaxDepth: Math.max(0, config?.backParallaxDepth ?? DEFAULT_CLEAR_CARD_CONFIG.backParallaxDepth),
    artRect,
    backArtRect,
    printMode,
    printBackingOpacity: Math.min(1, Math.max(0, config?.printBackingOpacity ?? DEFAULT_CLEAR_CARD_CONFIG.printBackingOpacity)),
    metalPreset,
    metalPalette,
    edgeMetalMode: config?.edgeMetalMode ?? DEFAULT_CLEAR_CARD_CONFIG.edgeMetalMode,
    tintColor: config?.tintColor ?? DEFAULT_CLEAR_CARD_CONFIG.tintColor,
    tintAdditive: config?.tintAdditive ?? DEFAULT_CLEAR_CARD_CONFIG.tintAdditive,
    letteringColor: config?.letteringColor ?? DEFAULT_CLEAR_CARD_CONFIG.letteringColor,
    panelOpacity: Math.min(1, Math.max(0, config?.panelOpacity ?? DEFAULT_CLEAR_CARD_CONFIG.panelOpacity)),
    clearBaseOpacity: Math.min(
      0.9,
      Math.max(0.02, config?.clearBaseOpacity ?? DEFAULT_CLEAR_CARD_CONFIG.clearBaseOpacity)
    ),
    causticStrength: Math.min(2, Math.max(0, config?.causticStrength ?? DEFAULT_CLEAR_CARD_CONFIG.causticStrength)),
    wireGoldEnabled: config?.wireGoldEnabled ?? DEFAULT_CLEAR_CARD_CONFIG.wireGoldEnabled,
    holoSparkleEnabled: config?.holoSparkleEnabled ?? DEFAULT_CLEAR_CARD_CONFIG.holoSparkleEnabled,
    holoSparkleDensity: Math.max(2, config?.holoSparkleDensity ?? DEFAULT_CLEAR_CARD_CONFIG.holoSparkleDensity),
    holoSparkleIntensity: Math.min(3, Math.max(0, config?.holoSparkleIntensity ?? DEFAULT_CLEAR_CARD_CONFIG.holoSparkleIntensity)),
    backdropPreset: config?.backdropPreset ?? DEFAULT_CLEAR_CARD_CONFIG.backdropPreset,
    backdropPatternStrength: Math.min(
      1.5,
      Math.max(0, config?.backdropPatternStrength ?? DEFAULT_CLEAR_CARD_CONFIG.backdropPatternStrength)
    ),
    backdropPatternScale: Math.max(0.5, config?.backdropPatternScale ?? DEFAULT_CLEAR_CARD_CONFIG.backdropPatternScale),
    protectRegions: (config?.protectRegions ?? DEFAULT_CLEAR_CARD_CONFIG.protectRegions).slice(0, 2),
    glints: (config?.glints ?? DEFAULT_CLEAR_CARD_CONFIG.glints).slice(0, 3),
    hasCustomSilhouette
  };
}

/**
 * Shared GLSL helpers so the fullscreen studio backdrop and the clear-card's refracted rays
 * evaluate the exact same natural studio surface with sub-pixel continuity.
 */
const SHARED_STUDIO_BACKDROP_GLSL = `
vec3 srgbToLinear(vec3 color) {
  vec3 c = clamp(color, vec3(0.0), vec3(2.8));
  vec3 lo = c / 12.92;
  vec3 hi = pow((c + vec3(0.055)) / 1.055, vec3(2.4));
  return mix(lo, hi, step(vec3(0.04045), c));
}

vec3 linearToSrgb(vec3 color) {
  vec3 c = max(color, vec3(0.0));
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(c, vec3(1.0 / 2.4)) - vec3(0.055);
  return mix(lo, hi, step(vec3(0.0031308), c));
}

float hash21(vec2 p) {
  vec3 p3 = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

vec2 screenGround(vec2 fragCoord, vec2 res) {
  vec2 safeRes = max(res, vec2(1.0));
  float unit = max(2.69 / safeRes.y, 1.19 / safeRes.x);
  return (fragCoord - safeRes * 0.5) * unit * 1.102;
}

// Configurable natural studio backdrop shared by the background plane and refracted rays.
// params = (modeCode: 0=patterned, 1=matte, 2=dark, 3=transparent; patternStrength; patternScale; 0)
vec3 studioBackdrop(vec2 p, float softness, vec4 params) {
  if (params.x > 1.5 && params.x < 2.5) {
    // Deep charcoal velvet studio backdrop with soft centered ambient lift.
    float spot = exp(-dot(p * vec2(0.65, 0.45), p * vec2(0.65, 0.45)));
    vec3 darkWall = mix(vec3(0.032, 0.035, 0.048), vec3(0.115, 0.125, 0.165), spot);
    darkWall += 0.007 * (noise(p * 1.4 + 2.0) - 0.5) + 0.005 * (hash21(floor(p * 1140.0)) - 0.5);
    return max(darkWall, vec3(0.0));
  }

  vec3 wall = mix(
    vec3(0.962, 0.949, 0.929),
    vec3(0.818, 0.838, 0.888),
    smoothstep(-1.75, 1.70, p.x + p.y * 0.38)
  );

  float patStrength = (params.x < 0.5) ? params.y : 0.0;
  if (patStrength > 0.001) {
    float weaveFade = 1.0 - softness * 0.85;
    float warp = sin(p.x * 210.0 + noise(p * 12.0) * 1.4) * 0.5 + 0.5;
    float weft = sin(p.y * 210.0 + noise(p * 12.0 + 7.3) * 1.4) * 0.5 + 0.5;
    float linen = (warp * 0.5 + weft * 0.5 - 0.5) * 0.020 * weaveFade * min(patStrength, 1.0);
    wall += vec3(linen, linen * 0.95, linen * 0.85);

    vec2 cell = p * max(params.z, 0.5);
    vec2 f = fract(cell) - 0.5;
    float wLine = mix(0.016, 0.068, softness);
    float wDot = mix(0.014, 0.056, softness);

    float dDiamond = abs(abs(f.x) + abs(f.y) - 0.5);
    float lattice = 1.0 - smoothstep(0.010, 0.010 + wLine, dDiamond);

    float dInner = abs(abs(f.x) + abs(f.y) - 0.39);
    float innerLine = (1.0 - smoothstep(0.004, 0.004 + wLine * 0.9, dInner)) * 0.45;

    vec2 fCorner = fract(cell + 0.5) - 0.5;
    float rCenter = length(f);
    float angCenter = atan(f.y, f.x);
    float petalShape = 0.075 + 0.032 * cos(angCenter * 4.0);
    float rosette = (1.0 - smoothstep(petalShape, petalShape + wDot, rCenter)) * 0.72;
    float centerPip = (1.0 - smoothstep(0.018, 0.018 + wDot * 0.8, rCenter)) * 0.65;

    float rCorner = length(fCorner);
    float cornerStar = (1.0 - smoothstep(0.030, 0.030 + wDot, rCorner)) * 0.78;

    float motif = clamp(
      lattice * 0.85 + innerLine + rosette * 0.65 + cornerStar * 0.70 - centerPip * 0.45,
      0.0,
      1.0
    );
    motif *= mix(1.0, 0.55, softness);

    vec3 motifTint = mix(
      vec3(0.745, 0.732, 0.720),
      vec3(0.655, 0.684, 0.762),
      smoothstep(-1.5, 1.5, p.x)
    );
    wall = mix(wall, motifTint, clamp(motif * 0.62 * patStrength, 0.0, 0.88));
  }

  float diag = dot(p, vec2(-0.68, 0.733));
  float crossAxis = dot(p, vec2(0.733, 0.68));
  float sunBeam1 = smoothstep(-0.55, 0.15, diag) * (1.0 - smoothstep(0.42, 1.05, diag));
  float sunBeam2 = smoothstep(-1.45, -0.95, diag) * (1.0 - smoothstep(-0.78, -0.32, diag));
  float leafDapple = smoothstep(0.42, 0.78, noise(vec2(diag * 2.4, crossAxis * 1.9) + 3.2)) * 0.048;
  float mullion = exp(-pow((diag + 0.48) / 0.24, 2.0)) * 0.068
                + exp(-pow((diag - 0.92) / 0.30, 2.0)) * 0.055;

  wall += vec3(0.040, 0.032, 0.018) * (sunBeam1 * 0.85 + sunBeam2 * 0.55);
  wall *= 1.0 - mullion - leafDapple;
  wall -= vec3(0.010, 0.005, -0.006) * (mullion + leafDapple) * 2.0;

  wall -= 0.018 * dot(p * 0.56, p * 0.56);
  wall += 0.018 * (noise(p * 0.85 + 1.1) - 0.45) + 0.005 * (noise(p * 20.0) - 0.5);
  wall += 0.009 * (hash21(floor(p * 1140.0)) - 0.5);
  return max(wall, vec3(0.0));
}
`;

/**
 * Registers both the configurable studio backdrop shader and the fully parameterized
 * generic Clear Card (透卡) resin shader:
 *   - Supports rounded-rect analytical slabs, arbitrary convex/concave die-cut silhouettes, & GLB meshes
 *   - Supports 6 metallic alloy presets (gold, silver, rose-gold, champagne, gunmetal, holo-silver) + custom ramps
 *   - Supports frameless clear acrylic edges, metallic bezels, or automatic edge-material detection
 *   - Supports single-translucent inner print AND double-sided independent front/back UV prints
 *   - Supports optional explicit craft masks (R=foil/wire, G=holo glitter, B=frosted matte) + heuristic fallback
 *   - Supports optional multi-color stained-resin transmission maps (RGBA) + single uniform tint fallback
 *   - Supports patterned-studio, matte-studio, dark-studio, and transparent Embed SDK backdrops
 */
export function registerClearCardShader() {
  Effect.ShadersStore[`${CLEAR_CARD_BACKDROP_SHADER_NAME}VertexShader`] = `
precision highp float;

attribute vec3 position;

void main(void) {
  gl_Position = vec4(position.xy, 0.9999, 1.0);
}`;

  Effect.ShadersStore[`${CLEAR_CARD_BACKDROP_SHADER_NAME}FragmentShader`] = `
precision highp float;

uniform vec2 viewportRes;
uniform float outputLinear;
uniform vec4 backdropParams;
${SHARED_STUDIO_BACKDROP_GLSL}

void main(void) {
  vec2 ground = screenGround(gl_FragCoord.xy, viewportRes);
  vec3 srgb = studioBackdrop(ground, 0.0, backdropParams);
  vec3 lin = srgbToLinear(srgb);
  gl_FragColor = vec4(mix(srgb, lin, outputLinear), 1.0);
}`;

  Effect.ShadersStore[`${CLEAR_CARD_SHADER_NAME}VertexShader`] = `
precision highp float;

attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;

uniform mat4 world;
uniform mat4 worldViewProjection;
uniform float cardScale;

varying vec3 vCardPos;
varying vec3 vLocalNormal;
varying vec3 vWorldPosition;

void main(void) {
  // Automatically adapt to both Babylon LH procedural meshes (det > 0, -Z front) and
  // standard glTF 2.0 RH .glb meshes under Babylon's __root__ Z-flip (det < 0, +Z front).
  float handSign = dot(cross(world[0].xyz, world[1].xyz), world[2].xyz) < 0.0 ? -1.0 : 1.0;
  vCardPos = vec3(position.x, position.y, -position.z * handSign) / max(cardScale, 1.0e-5);
  vLocalNormal = normalize(vec3(normal.x, normal.y, -normal.z * handSign));
  vWorldPosition = (world * vec4(position, 1.0)).xyz;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}`;

  Effect.ShadersStore[`${CLEAR_CARD_SHADER_NAME}FragmentShader`] = `
#extension GL_EXT_shader_texture_lod : enable
#extension GL_OES_standard_derivatives : enable
precision highp float;

varying vec3 vCardPos;
varying vec3 vLocalNormal;
varying vec3 vWorldPosition;

uniform mat4 world;
uniform vec3 cameraPosition;
uniform float cardScale;
uniform float elapsed;
uniform float outputLinear;
uniform float useBackdrop;
uniform vec2 viewportRes;

uniform vec4 slabDims;           // (halfWidth, halfHeight, halfThickness, cornerRadius)
uniform vec4 opticsParams;       // (bevelWidth, ior, frontParallaxDepth, backParallaxDepth)
uniform vec4 featureFlags;       // (hasMould, hasEffectMask, hasTintMap, useAnalyticalSlab)
uniform vec4 printParams;        // (isDoubleSided, printBackingOpacity, edgeMetalMode, causticStrength)
uniform vec4 backdropParams;     // (backdropMode, patternStrength, patternScale, 0)
uniform vec4 artRect;            // (originX, originY, spanX, spanY) in card units
uniform vec4 backArtRect;        // (originX, originY, spanX, spanY) in card units
uniform vec3 tintColor;
uniform vec3 tintAdditive;
uniform vec3 letteringColor;
uniform vec4 transparencyParams; // (panelOpacity, clearBaseOpacity, wireGoldEnabled, holoSparkleEnabled)
uniform vec3 alloyStop0;
uniform vec3 alloyStop1;
uniform vec3 alloyStop2;
uniform vec3 alloyStop3;
uniform vec3 alloyFlakeTint;
uniform vec3 glintColor;
uniform vec4 holoParams;         // (alloyHoloStrength, holoSparkleDensity, holoSparkleIntensity, 0)
uniform vec4 protect0;           // (centerU, centerV, scaleU, scaleV)
uniform vec4 protect1;
uniform vec2 protectWeights;
uniform vec4 glintPos0;          // (localX, localY, intensity, enabled)
uniform vec4 glintPos1;
uniform vec4 glintPos2;
uniform vec3 glintKey0;
uniform vec3 glintKey1;
uniform vec3 glintKey2;
uniform vec3 lightDir;

uniform sampler2D mouldTex;
uniform sampler2D figureTex;
uniform sampler2D backFigureTex;
uniform sampler2D poolTex;
uniform sampler2D effectMaskTex;
uniform sampler2D tintMapTex;

const vec3 SUN_COLOR = vec3(1.0, 0.98, 0.933);

float sat(float n) {
  return clamp(n, 0.0, 1.0);
}

float sq(float n) {
  return n * n;
}

float luma(vec3 col) {
  return dot(col, vec3(0.254, 0.656, 0.090));
}

mat3 transposeMat3(mat3 m) {
  return mat3(
    vec3(m[0].x, m[1].x, m[2].x),
    vec3(m[0].y, m[1].y, m[2].y),
    vec3(m[0].z, m[1].z, m[2].z)
  );
}

${SHARED_STUDIO_BACKDROP_GLSL}

vec3 hash3(vec2 p) {
  vec3 p3 = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yzz) * p3.zyx);
}

float sdRoundedCard(vec2 p) {
  vec2 q = abs(p) - slabDims.xy + slabDims.w;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - slabDims.w;
}

vec2 uvFor(vec2 xy) {
  return vec2(0.5) + xy * vec2(0.5 / max(slabDims.x, 1.0e-4), -0.5 / max(slabDims.y, 1.0e-4));
}

vec2 rectUv(vec2 uv, vec4 rect, bool flipX) {
  vec2 cardSpan = slabDims.xy * 2.0;
  vec2 q = (uv * cardSpan - rect.xy) / max(rect.zw, vec2(1.0e-4));
  if (flipX) {
    q.x = 1.0 - q.x;
  }
  return q;
}

vec4 sampleFrontArt(vec2 uv, float lod) {
  vec2 q = rectUv(uv, artRect, false);
  vec4 a = texture2DLodEXT(figureTex, clamp(q, vec2(0.0005), vec2(0.9995)), max(0.0, lod - 0.44));
  a.a *= step(max(abs(q.x - 0.5), abs(q.y - 0.5)), 0.5);
  return a;
}

vec4 sampleBackArt(vec2 uv, float lod) {
  vec2 q = rectUv(uv, backArtRect, true);
  vec4 a = texture2DLodEXT(backFigureTex, clamp(q, vec2(0.0005), vec2(0.9995)), max(0.0, lod - 0.44));
  a.a *= step(max(abs(q.x - 0.5), abs(q.y - 0.5)), 0.5);
  return a;
}

vec3 sampleEffectMask(vec2 uv, float lod, bool flipX) {
  vec4 rect = flipX ? backArtRect : artRect;
  vec2 q = rectUv(uv, rect, flipX);
  float inside = step(max(abs(q.x - 0.5), abs(q.y - 0.5)), 0.5);
  return texture2DLodEXT(effectMaskTex, clamp(q, vec2(0.0005), vec2(0.9995)), max(0.0, lod - 0.44)).rgb * inside;
}

float flow(vec2 p, float m) {
  return texture2DLodEXT(poolTex, p, m).r;
}

vec2 wave(vec2 xy) {
  return vec2(noise(xy * 9.14 + 2.0), noise(xy * 8.27 - 3.0)) - 0.5
    + 0.39 * (vec2(noise(xy * 21.4 - 4.0), noise(xy * 20.5 + 7.0)) - 0.5);
}

float band(float x, float w, float d) {
  return 1.0 - smoothstep(w, w + d, abs(x));
}

// Calibrated studio softboxes and reflected flags for rich metallic alloy contrast.
float studio(vec3 r) {
  float v = 0.045 + 0.25 * smoothstep(-0.65, 0.38, r.y);
  v += 1.14 * band(r.x + 0.37 * r.y + 0.46, 0.082, 0.125) * smoothstep(-0.48, 0.12, r.z);
  v += 0.70 * band(r.x - 0.22 * r.y - 0.45, 0.115, 0.105);
  v += 1.39 * band(r.y + 0.25 * r.x - 0.73, 0.032, 0.075);
  v += 0.76 * band(r.y - 0.37 * r.x + 0.64, 0.028, 0.09);
  v += 2.4 * pow(sat(dot(r, normalize(vec3(-0.75, 0.21, 0.79)))), 22.0);
  v += 0.84 * pow(sat(dot(r, normalize(vec3(1.4, 0.82, 0.51)))), 12.0);
  return v;
}

vec3 alloy(float x, vec2 q, vec3 eye) {
  vec3 a = mix(alloyStop0, alloyStop1, smoothstep(-0.13, 0.74, x));
  a = mix(a, alloyStop2, smoothstep(0.59, 1.285, x));
  a = mix(a, alloyStop3, smoothstep(1.22, 2.26, x));
  if (holoParams.x > 0.001) {
    float phase = (q.x * 5.2 + q.y * 3.1) + dot(eye, vec3(7.5, 4.8, 3.2)) + x * 1.4;
    vec3 rainbow = 0.74 + 0.34 * cos(vec3(0.0, 2.094, 4.189) + phase);
    a *= mix(vec3(1.0), rainbow, holoParams.x * smoothstep(0.08, 1.15, x));
  }
  return a;
}

float heightAt(vec2 uv, float lodMould) {
  return texture2DLodEXT(mouldTex, clamp(uv, vec2(0.0005), vec2(0.9995)), lodMould).b;
}

float wire(vec3 a) {
  return (1.0 - smoothstep(0.66, 0.815, a.b))
    * smoothstep(0.060, 0.172, a.r - a.b)
    * smoothstep(0.003, 0.088, a.g - a.b)
    * (1.0 - smoothstep(0.17, 0.32, a.r - a.g))
    * smoothstep(0.22, 0.47, a.r);
}

float wiresAt(vec2 uv, float lod, bool useExplicitMask, bool useBackArt) {
  if (useExplicitMask) {
    return sampleEffectMask(uv, lod + 0.35, useBackArt).r;
  }
  vec4 a = useBackArt ? sampleBackArt(uv, lod + 0.775) : sampleFrontArt(uv, lod + 0.775);
  return max(wire(a.rgb) * a.a, 1.0 - smoothstep(0.245, 0.904, a.a));
}

vec2 relief(vec2 uv, float lodRef, float lodMould) {
  float aspect = slabDims.y / max(slabDims.x, 1.0e-4);
  float sz = clamp(0.00062 * exp2(lodRef), 0.00074, 0.0032);
  vec2 d = vec2(sz, 0.0);
  vec2 e = vec2(0.0, sz / max(aspect, 1.0e-4));
  float spread = max(0.0, lodMould + 0.52);
  return vec2(
    heightAt(uv - d, spread) - heightAt(uv + d, spread),
    heightAt(uv + e, spread) - heightAt(uv - e, spread)
  );
}

float flakes(vec2 q, float scale, vec3 eye, float amount) {
  vec2 grid = q * scale;
  vec2 id = floor(grid);
  vec3 rnd = hash3(id);
  vec2 pos = fract(grid) - 0.5 - (rnd.xy - 0.5) * 0.49;
  float g = 1.0 - smoothstep(0.13, 0.47, length(pos));
  float phi = dot(rnd, vec3(42.1, 41.3, 12.8)) + dot(eye, vec3(16.1, 14.9, 22.6) * (0.3 + rnd * 1.37));
  float strength = cos(phi);
  return g * amount * ((rnd.z - 0.41) * 1.01 + 0.32 * strength + 1.2 * pow(max(0.0, strength), 22.0));
}

float evalGoldFlakeSample(vec2 q, vec3 eye, float detail) {
  float bits = flakes(q, 329.0, eye, 0.94) * detail
    + flakes(q + 0.71, 490.0, eye, 0.56) * detail
    + flakes(q + 2.14, 185.0, eye, 0.88)
    + flakes(q - 1.6, 117.0, eye, 0.56)
    + flakes(q + 0.29, 74.0, eye, 0.30);
  float speck = hash21(floor(q * 932.0)) - 0.5;
  bits += 0.72 * speck * detail;
  return bits;
}

vec3 shadeMetal(vec3 N, vec3 V, vec3 ldir, vec2 q, vec2 dqdx, vec2 dqdy, vec3 eye, float rough, float lodRef) {
  vec3 r = reflect(-V, N);
  vec3 halfV = normalize(ldir + V);
  float lightness = studio(r);
  float head = max(0.0, dot(halfV, N));
  float hot = pow(head, 82.0) * 0.93 + pow(head, 325.0) * 2.4;
  float mottled = noise(q * 33.8) * 0.13 + noise(q * 9.4) * 0.095;
  float val = -0.027 + 0.219 * abs(dot(N, ldir)) + lightness * 0.84 + hot + 0.14 * pow(head, 16.0) + mottled;
  vec3 met = alloy(val, q, eye);
  if (rough > 0.002) {
    float detail = 1.0 - smoothstep(2.6, 4.4, lodRef);
    float base = 0.204 + 0.239 * lightness + 0.123 * max(0.0, dot(N, ldir))
      + 0.51 * mottled + 0.29 * noise(q * 7.0)
      + 0.33 * hot + 0.087 * noise(q * 133.0) + 0.187 * pow(head, 16.0);
    // 4-tap rotated-grid supersampling (RGSS) inside the metallic glitter layer preserves
    // silky sub-pixel glitter density across all desktop & mobile resolutions.
    vec3 flake = vec3(0.0);
    vec2 q0 = q - 0.375 * dqdx + 0.125 * dqdy;
    vec2 q1 = q + 0.375 * dqdx - 0.125 * dqdy;
    vec2 q2 = q + 0.125 * dqdx + 0.375 * dqdy;
    vec2 q3 = q - 0.125 * dqdx - 0.375 * dqdy;
    flake += alloy(base + evalGoldFlakeSample(q0, eye, detail) * 0.79, q0, eye);
    flake += alloy(base + evalGoldFlakeSample(q1, eye, detail) * 0.79, q1, eye);
    flake += alloy(base + evalGoldFlakeSample(q2, eye, detail) * 0.79, q2, eye);
    flake += alloy(base + evalGoldFlakeSample(q3, eye, detail) * 0.79, q3, eye);
    flake *= 0.25 * alloyFlakeTint;
    met = mix(met, flake, min(rough, 0.91));
  }
  return met;
}

float evalGlint(vec2 objXY, vec3 camRh, mat3 M, vec4 glintPos, vec3 glintKey) {
  if (glintPos.w < 0.5) return 0.0;
  vec3 anchorW = M * vec3(glintPos.xy, slabDims.z);
  vec3 e = normalize(camRh - anchorW);
  vec3 r = reflect(-e, M[2]);
  float energy = pow(sat(dot(r, normalize(glintKey))), 325.0);
  vec2 dq = objXY - glintPos.xy;
  float d2 = dot(dq, dq);
  return glintPos.z * energy * (0.66 * exp(-d2 * 355.0) + 0.215 * exp(-d2 * 75.0) + 0.12 * exp(-d2 * 34.0));
}

void main(void) {
  vec3 wx = normalize(world[0].xyz);
  vec3 wy = normalize(world[1].xyz);
  vec3 wz = normalize(world[2].xyz);
  float handSign = dot(cross(wx, wy), wz) < 0.0 ? -1.0 : 1.0;
  mat3 M = mat3(
    vec3( wx.x,  wx.y, -wx.z),
    vec3( wy.x,  wy.y, -wy.z),
    vec3(-wz.x, -wz.y,  wz.z) * handSign
  );
  mat3 MT = transposeMat3(M);

  vec3 obj = vCardPos;
  vec3 vBjs = normalize(cameraPosition - vWorldPosition);
  vec3 V = normalize(vec3(vBjs.x, vBjs.y, -vBjs.z));
  vec3 eye = normalize(MT * V);
  vec3 L = normalize(lightDir);

  // Compute surface normal & side-wall blend: analytical rounded-rect SDF for default slabs,
  // or true 3D geometric bevel normals for arbitrary die-cut silhouettes & custom GLB meshes.
  float side = 0.0;
  vec3 N;
  if (featureFlags.w > 0.5) {
    vec2 eEdge = max(abs(obj.xy) - slabDims.xy + slabDims.w, vec2(0.0));
    vec2 outward = normalize(eEdge + vec2(1.0e-8)) * sign(obj.xy);
    float edge = sdRoundedCard(obj.xy);
    float dz = abs(obj.z) - slabDims.z;
    vec2 be = normalize(max(vec2(edge, dz) + opticsParams.x, vec2(0.000001)));
    side = be.x;
    float faceSign = obj.z >= 0.0 ? 1.0 : -1.0;
    N = normalize(M * vec3(outward * be.x, be.y * faceSign));
  } else {
    vec3 geomN = normalize(vLocalNormal);
    side = sat(length(geomN.xy));
    N = normalize(M * geomN);
  }

  float back = step(eye.z, 0.0);
  vec2 q = obj.xy;

  // Refractive parallax shift to the inner print plane(s) (IOR 1.49).
  float eyeSign = eye.z >= 0.0 ? 1.0 : -1.0;
  vec3 through = refract(-eye, vec3(0.0, 0.0, eyeSign), 1.0 / opticsParams.y);
  vec2 refrSlope = through.xy / max(0.12, abs(through.z));

  bool isDoubleSided = printParams.x > 0.5;
  float primaryDepth = isDoubleSided ? opticsParams.z : mix(opticsParams.z, opticsParams.w, back);
  vec2 face = q + refrSlope * primaryDepth;
  vec2 uv = uvFor(face);

  // Screen-space isotropic mip footprint calibrated to the reference card-space pixel step.
  vec2 dqdx = dFdx(q);
  vec2 dqdy = dFdy(q);
  float rho = max(length(dqdx), length(dqdy)) * 1540.0;
  float lodRef = clamp(log2(max(rho, 1.0e-4)) - 0.35, 0.0, 6.0);
  float lodMould = clamp(lodRef - 0.72, 0.0, 5.5);

  bool hasMould = featureFlags.x > 0.5;
  bool hasEffectMask = featureFlags.y > 0.5;
  bool hasTintMap = featureFlags.z > 0.5;

  vec3 m = hasMould
    ? texture2DLodEXT(mouldTex, clamp(uv, vec2(0.0005), vec2(0.9995)), lodMould).rgb
    : vec3(0.0);

  // Sample inner artwork (single-layer translucent or independent double-sided print).
  bool activeIsBack = isDoubleSided && (back > 0.5);
  vec4 a;
  float artBackAtten = back;
  if (!isDoubleSided) {
    a = sampleFrontArt(uv, lodRef);
  } else {
    vec4 primaryA = activeIsBack ? sampleBackArt(uv, lodRef) : sampleFrontArt(uv, lodRef);
    vec2 farUv = uvFor(q + refrSlope * opticsParams.w);
    vec4 oppositeA = activeIsBack ? sampleFrontArt(farUv, lodRef) : sampleBackArt(farUv, lodRef);
    // Behind primary print, the opposite side can subtly show through where primary alpha is clear.
    float behindWeight = (1.0 - primaryA.a * printParams.y) * oppositeA.a * (1.0 - printParams.y * 0.45);
    float combinedA = sat(primaryA.a + behindWeight * (1.0 - primaryA.a));
    vec3 combinedRgb = mix(oppositeA.rgb * 0.92, primaryA.rgb, primaryA.a / max(combinedA, 1.0e-4));
    a = vec4(combinedRgb, combinedA);
    artBackAtten = 0.0;
  }

  float metal = m.r;
  float flake = max(0.0, min(m.r, m.g));
  float mouldTintMask = max(0.0, m.g - m.r);
  float lettering = sat(1.5 * max(0.0, m.b - m.r));

  // Optional multi-color stained-resin transmission map overrides single uniform tintColor.
  vec3 effectiveTintColor = tintColor;
  float stainedMask = mouldTintMask;
  if (hasTintMap) {
    vec4 tm = texture2DLodEXT(tintMapTex, clamp(uv, vec2(0.0005), vec2(0.9995)), lodMould);
    if (tm.a > 0.001) {
      effectiveTintColor = mix(tintColor, tm.rgb, smoothstep(0.02, 0.25, tm.a));
      stainedMask = max(mouldTintMask, tm.a * (1.0 - metal));
    }
  }

  // Optional explicit craft mask (R=foil/wire, G=holo glitter, B=frosted resin).
  vec3 explicitMask = hasEffectMask ? sampleEffectMask(uv, lodRef, activeIsBack) : vec3(0.0);
  float frostMask = hasEffectMask ? explicitMask.b : 0.0;

  float aspect = slabDims.y / max(slabDims.x, 1.0e-4);
  float sz = 0.00106 * clamp(exp2(lodRef * 0.2), 1.0, 1.85);
  vec2 thru = vec2(sz, 0.0);
  vec2 up = vec2(0.0, sz / max(aspect, 1.0e-4));

  float ink = 0.0;
  vec2 detail = vec2(0.0);
  if (transparencyParams.z > 0.5) {
    if (hasEffectMask) {
      ink = explicitMask.r;
      if (ink > 0.015) {
        vec4 w = vec4(
          wiresAt(uv - thru, 0.0, true, activeIsBack),
          wiresAt(uv + thru, 0.0, true, activeIsBack),
          wiresAt(uv + up, 0.0, true, activeIsBack),
          wiresAt(uv - up, 0.0, true, activeIsBack)
        );
        vec4 v = vec4(
          wiresAt(uv + up - thru, 0.0, true, activeIsBack),
          wiresAt(uv - up + thru, 0.0, true, activeIsBack),
          wiresAt(uv + up + thru, 0.0, true, activeIsBack),
          wiresAt(uv - up - thru, 0.0, true, activeIsBack)
        );
        detail = vec2(w.x - w.y, w.z - w.w)
          + 0.47 * vec2(v.x - v.y - v.z + v.w, v.x - v.y + v.z - v.w);
      }
    } else {
      ink = wire(a.rgb) * a.a;
      if (a.a > 0.36) {
        vec4 w = vec4(
          wiresAt(uv - thru, 0.0, false, activeIsBack),
          wiresAt(uv + thru, 0.0, false, activeIsBack),
          wiresAt(uv + up, 0.0, false, activeIsBack),
          wiresAt(uv - up, 0.0, false, activeIsBack)
        );
        vec4 v = vec4(
          wiresAt(uv + up - thru, 0.0, false, activeIsBack),
          wiresAt(uv - up + thru, 0.0, false, activeIsBack),
          wiresAt(uv + up + thru, 0.0, false, activeIsBack),
          wiresAt(uv - up - thru, 0.0, false, activeIsBack)
        );
        float peak = max(max(w.x, w.y), max(w.z, w.w));
        float crossSum = dot(w, vec4(0.25));

        float protect = 0.0;
        if (protectWeights.x > 0.001) {
          float d0 = length((uv - protect0.xy) * protect0.zw);
          protect = max(protect, protectWeights.x * (1.0 - smoothstep(0.61, 1.04, d0)));
        }
        if (protectWeights.y > 0.001) {
          float d1 = length((uv - protect1.xy) * protect1.zw);
          protect = max(protect, protectWeights.y * (1.0 - smoothstep(0.61, 1.19, d1)));
        }

        ink = max(ink, clamp(peak * 0.375 + crossSum * 0.894 + dot(v, vec4(0.095)), 0.0, 0.99))
          * (1.0 - protect * 0.982);
        detail = vec2(w.x - w.y, w.z - w.w)
          + 0.47 * vec2(v.x - v.y - v.z + v.w, v.x - v.y + v.z - v.w);
      }
    }
  }

  vec2 wv = wave(q);
  // Evaluate shared studio backdrop for optical refraction (in light studio modes) or virtual
  // studio bounce illumination (in dark/transparent modes so artwork & stained resin stay vibrant).
  vec2 ground = screenGround(gl_FragCoord.xy, viewportRes);
  vec2 refr = (-V.xy) + M[2].xy * 0.28;
  vec2 refrGround = ground + 0.028 * refr + 0.018 * wv;
  bool isLightBackdrop = useBackdrop > 0.5 && backdropParams.x < 1.5;
  vec4 underParams = isLightBackdrop ? backdropParams : vec4(1.0, 0.0, 4.2, 0.0);
  float clearSoftness = sat(0.06 + frostMask * 0.55);
  float tintSoftness = sat(0.55 + frostMask * 0.35);
  vec3 underClear = studioBackdrop(refrGround, clearSoftness, underParams);
  vec3 underTinted = studioBackdrop(refrGround + 0.008 * refr, tintSoftness, underParams);
  vec3 under = mix(underClear, underTinted, stainedMask);

  vec3 base = under * vec3(0.988, 0.989, 0.979);
  float stainGain = isLightBackdrop ? 1.0 : 1.08;
  base = mix(base, under * effectiveTintColor * stainGain + tintAdditive, stainedMask);
  float interior = flow(q * 0.82 + 0.4, 2.8) * printParams.w;
  vec3 glass = mix(base, vec3(0.957, 0.946, 1.0), 0.018 + 0.026 * interior + frostMask * 0.07);

  float mk = dot(N, V);
  float fresnel = 0.037 + 0.963 * pow(1.0 - sat(mk), 4.5);
  float shade = 0.89 + 0.122 * abs(dot(N, L));

  vec3 col = a.rgb;
  float cyan = smoothstep(0.062, 0.36, col.b - col.r);
  col = mix(col, vec3(col.r * 0.67, col.g * 0.972, col.b * 1.057), cyan);
  col = mix(vec3(luma(col)), col, 1.116);
  col = mix(col, col * under * 1.04, 0.19 + 0.23 * artBackAtten) * shade;
  col *= vec3(0.99, 1.008, 1.034);
  col = mix(col, base, 0.061 + 0.067 * artBackAtten);
  col += vec3(0.03, 0.044, 0.05) * interior;

  vec2 gn = hasMould ? relief(uv, lodRef, lodMould) : vec2(0.0);

  if (ink > 0.015) {
    vec2 nWire = detail * 0.39;
    vec3 Nw = normalize(N + M * vec3(nWire, 0.0) * (1.0 - 0.41 * artBackAtten));
    vec3 gild = shadeMetal(Nw, V, L, q, dqdx, dqdy, eye, 0.0, lodRef);
    float wireTone = hasEffectMask ? 0.92 : (0.547 + 0.456 * a.r);
    col = mix(col, gild * wireTone * (0.93 + 0.15 * noise(97.0 * face)), ink * 0.945);
  }

  if (transparencyParams.w > 0.5 && holoParams.z > 0.001) {
    float sparkleMask = hasEffectMask
      ? explicitMask.g
      : (smoothstep(0.093, 0.26, a.b - a.r) * a.a);
    if (sparkleMask > 0.03) {
      vec2 cell = (face + vec2(2.36, 1.57)) * holoParams.y;
      vec3 rand = hash3(floor(cell));
      float f = length(fract(cell) - 0.5 - (rand.xy - 0.5) * 0.49);
      float flit = sq(sat(0.47 + 0.55 * sin(8.0 * rand.z + dot(eye, rand * 24.0) + elapsed * 0.785398)));
      float foil = (1.0 - smoothstep(0.104, 0.161, f)) * smoothstep(0.61, 0.79, rand.z);
      vec3 rgb = 0.64 + 0.36 * cos(vec3(0.33, 2.43, 4.2) + rand.x * 14.0 + eye.x * 4.0);
      col += rgb * (0.225 + 1.14 * flit) * sparkleMask * foil * holoParams.z;
      col += vec3(0.47, 0.78, 0.95) * smoothstep(0.81, 0.966, noise(q * 528.0)) * 0.47 * flit * sparkleMask * holoParams.z;
    }
  }

  col = mix(glass, col, a.a);

  float contact = hasMould
    ? texture2DLodEXT(
        mouldTex,
        clamp(uv + vec2(-0.0032, -0.00087), vec2(0.0005), vec2(0.9995)),
        max(1.65, lodMould)
      ).r
    : 0.0;
  float bezelShadow = 1.0 - 0.32 * max(0.0, contact - metal) * (1.0 - back * 0.61) * (1.0 - lettering);
  col *= bezelShadow;
  col = mix(col, letteringColor, min(1.0, lettering * 1.25));

  // Determine whether the perimeter side wall should render as metallic alloy or crystal-clear acrylic.
  float edgeMetalWeight = (printParams.z > 1.5)
    ? 0.0
    : ((printParams.z > 0.5)
        ? 1.0
        : (hasMould ? smoothstep(0.18, 0.55, metal) : 0.0));
  float mMask = max(metal, side * edgeMetalWeight);
  if (mMask > 0.002) {
    vec3 Ng = normalize(N + M * vec3((1.0 - side) * (gn * 1.86 * (1.0 - 0.39 * back) + wv * 0.030), 0.0));
    vec3 met = shadeMetal(Ng, V, L, q, dqdx, dqdy, eye, flake * (1.0 - side), lodRef);
    met *= 1.0 - back * 0.073;
    met *= 1.0 - 0.29 * max(0.0, contact - metal * 0.48) * smoothstep(0.019, 0.39, length(gn));
    met = mix(met, met * vec3(0.91, 0.85, 0.71), side * 0.74);
    col = mix(col, met, mMask);
  }

  float cover = (1.0 - mMask * 0.71) * (1.0 - frostMask * 0.58);
  vec3 ref = reflect(-V, normalize(N + M * vec3(wv * 0.024, 0.0)));
  float soft = studio(ref);
  vec3 overhead = vec3(0.679, 0.749, 0.85) * 0.34 + 0.49 * soft * SUN_COLOR;
  float strip = band(ref.x - 0.45 * ref.y + 0.21, 0.039, 0.017) * smoothstep(-0.18, 0.12, ref.y);
  float glint = pow(sat(dot(ref, L)), 240.0) * 1.08;
  glint += pow(sat(dot(ref, normalize(vec3(0.25, -0.19, 0.96)))), 490.0) * 0.31;
  float secondaryGlint = 0.108 * pow(sat(dot(ref, normalize(vec3(-0.2, -0.15, 0.98)))), 125.0);

  // Polished crystal acrylic side-wall rim (subtle cool TIR dark hairline + bright outer lip)
  // for frameless clear cards; zero effect when perimeter has a metallic bezel (edgeMetalWeight == 1).
  float clearSide = side * (1.0 - edgeMetalWeight);
  if (clearSide > 0.01) {
    float tirBand = smoothstep(0.06, 0.36, clearSide) * (1.0 - smoothstep(0.45, 0.85, clearSide));
    vec3 tirTint = mix(vec3(0.62, 0.67, 0.76), vec3(0.95, 0.98, 1.0), smoothstep(0.45, 0.92, clearSide));
    vec3 acrylicRim = mix(tirTint, SUN_COLOR * (0.74 + 0.48 * soft), 0.42 + 0.35 * fresnel);
    col = mix(col, acrylicRim, sat(clearSide * (0.48 + 0.44 * fresnel) + tirBand * 0.28));
  }

  col = mix(col, overhead, min(0.84, fresnel) * cover);
  col += SUN_COLOR * (glint * (0.145 + 0.855 * metal) + strip * 0.077 * cover);
  col += SUN_COLOR * secondaryGlint * cover;

  // Hero specular star-glints on key front accents.
  vec3 flareColor = vec3(0.0);
  if (back < 0.5) {
    vec3 objCenterBjs = (world * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vec3 camOffsetBjs = (cameraPosition - objCenterBjs) / max(cardScale, 1.0e-5);
    vec3 camRh = vec3(camOffsetBjs.x, camOffsetBjs.y, -camOffsetBjs.z);
    float flare = evalGlint(obj.xy, camRh, M, glintPos0, glintKey0)
      + evalGlint(obj.xy, camRh, M, glintPos1, glintKey1)
      + evalGlint(obj.xy, camRh, M, glintPos2, glintKey2);
    flareColor = flare * glintColor;
    col += flareColor;
  }

  float dither = 0.005 * (hash21(gl_FragCoord.xy) - 0.5);
  col = max(col + dither, vec3(0.0));
  vec3 opaqueLin = srgbToLinear(col);

  if (isLightBackdrop) {
    // Light studio backdrop mode (patterned or matte): clear windows & stained panels
    // directly refract the shared backdrop with sub-pixel continuity.
    gl_FragColor = vec4(mix(linearToSrgb(opaqueLin), opaqueLin, outputLinear), 1.0);
    return;
  }

  // Dark studio & transparent Embed SDK modes: composite with true physical linear alpha
  // so clear windows reveal the underlying dark velvet spotlight or host webpage cleanly.
  float solidMask = sat(max(max(mMask, lettering), a.a));
  float bodyCoverage = sat(max(solidMask, max(stainedMask * transparencyParams.x, frostMask * 0.48)));

  float clearPresence = transparencyParams.y + 0.065 * interior + clearSide * 0.36;
  vec3 clearBodySrgb = vec3(0.90, 0.93, 1.0) * clearPresence * bezelShadow;
  vec3 clearReflSrgb = overhead * min(0.84, fresnel) * cover;
  vec3 clearSpecSrgb = SUN_COLOR * (glint * 0.145 + strip * 0.14 * cover + secondaryGlint * cover);
  vec3 clearLightSrgb = max(
    clearBodySrgb * (1.0 - min(0.84, fresnel)) + clearReflSrgb + clearSpecSrgb + flareColor + dither,
    vec3(0.0)
  );

  float clearAlphaBase = sat(transparencyParams.y + 0.04 * interior + clearSide * 0.42 + min(0.84, fresnel) * 0.80);
  float clearLightPeak = sat(max(clearLightSrgb.r, max(clearLightSrgb.g, clearLightSrgb.b)));
  float clearAlpha = max(clearAlphaBase, clearLightPeak * 0.90);
  float outAlpha = mix(clearAlpha, 1.0, bodyCoverage);

  vec3 clearSrcLin = srgbToLinear(clearLightSrgb) / max(clearAlpha, 0.02);
  vec3 finalLin = mix(clearSrcLin, opaqueLin, bodyCoverage);

  gl_FragColor = vec4(mix(linearToSrgb(finalLin), finalLin, outputLinear), outAlpha);
}`;
}

export function getClearCardFragmentShaderSource(): string {
  registerClearCardShader();
  return Effect.ShadersStore[`${CLEAR_CARD_SHADER_NAME}FragmentShader`];
}

export function getClearCardBackdropFragmentShaderSource(): string {
  registerClearCardShader();
  return Effect.ShadersStore[`${CLEAR_CARD_BACKDROP_SHADER_NAME}FragmentShader`];
}
