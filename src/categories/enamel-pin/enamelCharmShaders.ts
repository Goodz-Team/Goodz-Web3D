import { Effect } from "@babylonjs/core/Materials/effect";
import type {
  EnamelCharmBackdropConfig,
  EnamelCharmBeadsConfig,
  EnamelCharmBellConfig,
  EnamelCharmConfig,
  EnamelCharmCordConfig,
  EnamelCharmOpticalPlaneConfig,
  EnamelCharmRgb
} from "./types";

export const ENAMEL_CHARM_BACKDROP_SHADER_NAME = "enamelPinCharmBackdrop";

export const ENAMEL_CHARM_BACKDROP_ATTRIBUTES = ["position"] as const;
export const ENAMEL_CHARM_BACKDROP_UNIFORMS = [
  "viewportRes",
  "backdropLightColor",
  "backdropEdgeColor",
  "backdropGrainStrength",
  "outputLinear"
] as const;

export const ENAMEL_CHARM_PART_SHADERS = {
  metal: "enamelPinCharmMetal",
  enamel: "enamelPinCharmEnamel",
  bead: "enamelPinCharmBead",
  bell: "enamelPinCharmBell",
  cord: "enamelPinCharmCord"
} as const;

export type EnamelCharmPartKey = keyof typeof ENAMEL_CHARM_PART_SHADERS;

export const ENAMEL_CHARM_ATTRIBUTES = ["position", "normal", "uv2"] as const;

export const ENAMEL_CHARM_SAMPLERS = [
  "reflectionTex",
  "opticalTex",
  "secondaryOpticalTex"
] as const;

export const ENAMEL_CHARM_PART_SAMPLERS: Record<EnamelCharmPartKey, readonly string[]> = {
  metal: ["reflectionTex", "opticalTex", "secondaryOpticalTex"],
  enamel: ["reflectionTex", "opticalTex", "secondaryOpticalTex"],
  bead: ["reflectionTex"],
  bell: ["reflectionTex"],
  cord: ["reflectionTex"]
};

const COMMON_UNIFORMS = [
  "world",
  "worldViewProjection",
  "cameraPosition",
  "broochScale",
  "unitsPerBlenderUnit",
  "modelCenter",
  "refExtent",
  "reflectionSpecularScale",
  "reflectionSrgb",
  "reflectionMipScale",
  "reflectionMipBias",
  "reflectionCubeSize",
  "reflectionLodGenerationScale",
  "backlightPower",
  "gleamStrength",
  "clarity",
  "outputLinear"
] as const;

const OPTICAL_PLANE_UNIFORMS = [
  "hasPrimaryOptical",
  "hasSecondaryOptical",
  "primaryPlaneRotOrigin",
  "primaryPlaneRestSpan",
  "primaryUvCenter",
  "primaryOpticalParams",
  "secondaryPlaneRotOrigin",
  "secondaryPlaneRestSpan",
  "secondaryUvCenter",
  "secondaryOpticalParams"
] as const;

const BACKDROP_TONE_UNIFORMS = [
  "backdropLightColor",
  "backdropEdgeColor"
] as const;

export const ENAMEL_CHARM_PART_UNIFORMS: Record<EnamelCharmPartKey, readonly string[]> = {
  metal: [
    ...COMMON_UNIFORMS,
    ...OPTICAL_PLANE_UNIFORMS,
    "metalColor",
    "pearlColor",
    "primaryDeepTint",
    "secondaryDeepTint"
  ],
  enamel: [
    ...COMMON_UNIFORMS,
    ...OPTICAL_PLANE_UNIFORMS,
    ...BACKDROP_TONE_UNIFORMS,
    "metalColor",
    "primaryLightTint",
    "primaryDeepTint",
    "primaryFillTint",
    "primaryDeepFillTint",
    "secondaryLightTint",
    "secondaryDeepTint",
    "secondaryFillTint",
    "secondaryDeepFillTint"
  ],
  bead: [
    ...COMMON_UNIFORMS,
    ...BACKDROP_TONE_UNIFORMS,
    "metalColor",
    "bead0",
    "bead1",
    "beadAxis",
    "beadOptics",
    "beadLightTint",
    "beadDeepTint",
    "beadScatterTint"
  ],
  bell: [
    ...COMMON_UNIFORMS,
    "bellCenter",
    "bellAxis",
    "bellTint",
    "bead0",
    "bead1",
    "beadLightTint",
    "beadDeepTint"
  ],
  cord: [
    ...COMMON_UNIFORMS,
    "cordPrimaryColor",
    "cordSecondaryColor",
    "cordSheenColor",
    "cordWeaveScale"
  ]
};

export type ResolvedOpticalPlane = {
  uvSpan: readonly [number, number];
  uvCenter: readonly [number, number];
  mapRotationRad: number;
  restOrigin: readonly [number, number];
  posedOrigin: readonly [number, number];
  halfThickness: number;
  ior: number;
  lightTint: EnamelCharmRgb;
  deepTint: EnamelCharmRgb;
  fillTint: EnamelCharmRgb;
  deepFillTint: EnamelCharmRgb;
  hasDensityAlpha: boolean;
};

export type ResolvedEnamelCharmConfig = {
  unitsPerBlenderUnit: number;
  modelCenter: readonly [number, number, number];
  refExtent: number;
  metalColor: EnamelCharmRgb;
  pearlColor: EnamelCharmRgb;
  backlightPower: number;
  gleamStrength: number;
  clarity: number;
  primaryEnamel: ResolvedOpticalPlane;
  secondaryEnamel: ResolvedOpticalPlane;
  beads: {
    bead0: readonly [number, number, number, number];
    bead1: readonly [number, number, number, number];
    axis: readonly [number, number, number];
    boreRadius: number;
    pinRadius: number;
    ior: number;
    lightTint: EnamelCharmRgb;
    deepTint: EnamelCharmRgb;
    scatterTint: EnamelCharmRgb;
  };
  bell: {
    center: readonly [number, number, number];
    innerRadius: number;
    latheAxis: readonly [number, number, number];
    tint: EnamelCharmRgb;
  };
  cord: {
    primaryColor: EnamelCharmRgb;
    secondaryColor: EnamelCharmRgb;
    sheenColor: EnamelCharmRgb;
    weaveScale: number;
  };
  backdrop: {
    mode: "studio-paper" | "none";
    lightColor: EnamelCharmRgb;
    edgeColor: EnamelCharmRgb;
    grainStrength: number;
  };
};

const DEFAULT_PRIMARY_ENAMEL: ResolvedOpticalPlane = {
  uvSpan: [560, 560],
  uvCenter: [0, 0],
  mapRotationRad: 0,
  restOrigin: [0, 0],
  posedOrigin: [0, 0],
  halfThickness: 7.08,
  ior: 1.52,
  lightTint: [0.78, 0.996, 1.0],
  deepTint: [0.21, 0.827, 0.965],
  fillTint: [0.1602, 0.2878, 0.3212],
  deepFillTint: [0.018, 0.2402, 0.3148],
  hasDensityAlpha: true
};

const DEFAULT_SECONDARY_ENAMEL: ResolvedOpticalPlane = {
  uvSpan: [560, 560],
  uvCenter: [0, 0],
  mapRotationRad: 0,
  restOrigin: [0, 0],
  posedOrigin: [0, 0],
  halfThickness: 7.08,
  ior: 1.52,
  lightTint: [0.883, 0.936, 0.972],
  deepTint: [0.623, 0.838, 0.985],
  fillTint: [0.226, 0.286, 0.344],
  deepFillTint: [0.226, 0.286, 0.344],
  hasDensityAlpha: true
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function deriveFillTint(
  lightTint: EnamelCharmRgb,
  deepTint: EnamelCharmRgb
): EnamelCharmRgb {
  return [
    (lightTint[0] * 0.65 + deepTint[0] * 0.35) * 0.31,
    (lightTint[1] * 0.65 + deepTint[1] * 0.35) * 0.31,
    (lightTint[2] * 0.65 + deepTint[2] * 0.35) * 0.31
  ];
}

function deriveDeepFillTint(
  fillTint: EnamelCharmRgb,
  lightTint: EnamelCharmRgb,
  deepTint: EnamelCharmRgb
): EnamelCharmRgb {
  const scale = (i: 0 | 1 | 2) => {
    const ratio = Math.max(0.08, Math.min(1, deepTint[i] / Math.max(lightTint[i], 0.05)));
    return fillTint[i] * (0.12 + 0.88 * ratio);
  };
  return [scale(0), scale(1), scale(2)];
}

function resolveOpticalPlane(
  config: EnamelCharmOpticalPlaneConfig | undefined,
  fallback: ResolvedOpticalPlane
): ResolvedOpticalPlane {
  const lightTint = config?.lightTint ?? fallback.lightTint;
  const deepTint = config?.deepTint ?? fallback.deepTint;
  const hasCustomTints = Boolean(config?.lightTint || config?.deepTint);
  const fillTint =
    config?.fillTint ?? (hasCustomTints ? deriveFillTint(lightTint, deepTint) : fallback.fillTint);
  const deepFillTint =
    config?.deepFillTint ??
    (config?.fillTint || hasCustomTints
      ? deriveDeepFillTint(fillTint, lightTint, deepTint)
      : fallback.deepFillTint);
  return {
    uvSpan: config?.uvSpan ?? fallback.uvSpan,
    uvCenter: config?.uvCenter ?? fallback.uvCenter,
    mapRotationRad: config?.mapRotationRad ?? fallback.mapRotationRad,
    restOrigin: config?.restOrigin ?? fallback.restOrigin,
    posedOrigin: config?.posedOrigin ?? fallback.posedOrigin,
    halfThickness: config?.halfThickness ?? fallback.halfThickness,
    ior: config?.ior ?? fallback.ior,
    lightTint,
    deepTint,
    fillTint,
    deepFillTint,
    hasDensityAlpha: config?.hasDensityAlpha ?? fallback.hasDensityAlpha
  };
}

function resolveBeadsConfig(config?: EnamelCharmBeadsConfig): ResolvedEnamelCharmConfig["beads"] {
  const b0 = config?.items?.[0];
  const b1 = config?.items?.[1];
  const bead0: readonly [number, number, number, number] = b0
    ? [b0.center[0], b0.center[1], b0.center[2], b0.radius ?? 49.2]
    : [0, 0, 0, 0];
  const bead1: readonly [number, number, number, number] = b1
    ? [b1.center[0], b1.center[1], b1.center[2], b1.radius ?? 49.2]
    : [0, 0, 0, 0];

  let ax = 0;
  let ay = 1;
  let az = 0;
  if (b0 && b1) {
    const dx = bead0[0] - bead1[0];
    const dy = bead0[1] - bead1[1];
    const dz = bead0[2] - bead1[2];
    const len = Math.hypot(dx, dy, dz);
    if (len > 1e-4) {
      ax = dx / len;
      ay = dy / len;
      az = dz / len;
    }
  }

  const lightTint: EnamelCharmRgb = config?.lightTint ?? [0.55, 0.962, 1.0];
  const deepTint: EnamelCharmRgb = config?.deepTint ?? [0.197, 0.821, 0.979];
  const hasCustomBeadTints = Boolean(config?.lightTint || config?.deepTint);
  const scatterTint: EnamelCharmRgb =
    config?.scatterTint ??
    (hasCustomBeadTints
      ? [
          (deepTint[0] * 0.72 + lightTint[0] * 0.28) * 0.32,
          (deepTint[1] * 0.72 + lightTint[1] * 0.28) * 0.32,
          (deepTint[2] * 0.72 + lightTint[2] * 0.28) * 0.32
        ]
      : [0.095, 0.268, 0.32]);

  return {
    bead0,
    bead1,
    axis: [ax, ay, az],
    boreRadius: config?.boreRadius ?? 3.24,
    pinRadius: config?.pinRadius ?? 2.28,
    ior: config?.ior ?? 1.49,
    lightTint,
    deepTint,
    scatterTint
  };
}

function resolveBellConfig(config?: EnamelCharmBellConfig): ResolvedEnamelCharmConfig["bell"] {
  const axis = config?.latheAxis ?? [0.857793185, 0.446859049, -0.253983939];
  const len = Math.hypot(axis[0], axis[1], axis[2]) || 1;
  return {
    center: config?.center ?? [0, 0, 0],
    innerRadius: config?.innerRadius ?? 40.1,
    latheAxis: [axis[0] / len, axis[1] / len, axis[2] / len],
    tint: config?.tint ?? [0.955, 0.964, 0.976]
  };
}

function resolveCordConfig(config?: EnamelCharmCordConfig): ResolvedEnamelCharmConfig["cord"] {
  const primaryColor: EnamelCharmRgb = config?.primaryColor ?? [0.012, 0.61, 0.82];
  const secondaryColor: EnamelCharmRgb = config?.secondaryColor ?? [0.055, 0.89, 1.04];
  const hasCustomCordColors = Boolean(config?.primaryColor || config?.secondaryColor);
  const sheenColor: EnamelCharmRgb =
    config?.sheenColor ??
    (hasCustomCordColors
      ? [
          clamp01(secondaryColor[0] * 0.48 + 0.34),
          clamp01(secondaryColor[1] * 0.48 + 0.34),
          clamp01(secondaryColor[2] * 0.48 + 0.34)
        ]
      : [0.38, 0.72, 0.80]);
  return {
    primaryColor,
    secondaryColor,
    sheenColor,
    weaveScale: config?.weaveScale ?? 1
  };
}

function resolveBackdropConfig(
  config?: EnamelCharmBackdropConfig
): ResolvedEnamelCharmConfig["backdrop"] {
  return {
    mode: config?.mode ?? "studio-paper",
    lightColor: config?.lightColor ?? [0.974, 0.955, 0.922],
    edgeColor: config?.edgeColor ?? [0.934, 0.909, 0.869],
    grainStrength: config?.grainStrength ?? 0.016
  };
}

export function resolveEnamelCharmConfig(config?: EnamelCharmConfig): ResolvedEnamelCharmConfig {
  return {
    unitsPerBlenderUnit: config?.unitsPerBlenderUnit ?? 270,
    modelCenter: config?.modelCenter ?? [0, 0, 0],
    refExtent: config?.refExtent ?? 1310,
    metalColor: config?.metalColor ?? [0.997, 0.51, 0.093],
    pearlColor: config?.pearlColor ?? [0.96, 0.97, 0.98],
    backlightPower: config?.backlightPower ?? 1,
    gleamStrength: config?.gleamStrength ?? 1,
    clarity: config?.clarity ?? 0,
    primaryEnamel: resolveOpticalPlane(config?.primaryEnamel, DEFAULT_PRIMARY_ENAMEL),
    secondaryEnamel: resolveOpticalPlane(config?.secondaryEnamel, DEFAULT_SECONDARY_ENAMEL),
    beads: resolveBeadsConfig(config?.beads),
    bell: resolveBellConfig(config?.bell),
    cord: resolveCordConfig(config?.cord),
    backdrop: resolveBackdropConfig(config?.backdrop)
  };
}

/**
 * Classifies an ENBP part's vertex material `kind` into one of the 5 generic
 * `enamel-charm` material families:
 *   - `metal`  : kind 0, 2, 3, 8, 10, 11 (gold/alloy cloisonne frames, clasps, rings, pearl, clapper)
 *   - `enamel` : kind 1, 4 (primary & secondary translucent plique-a-jour / cloisonne enamel)
 *   - `bead`   : kind 5, 6 (drilled crystal/glass spherical beads)
 *   - `bell`   : kind 7, 12 (mirror-polished metallic bell / spherical charms & eyelets)
 *   - `cord`   : kind 9 (braided textile lanyard / tassel)
 */
export function classifyEnamelCharmPartByKind(kind: number): EnamelCharmPartKey {
  const k = Math.round(kind);
  if (k === 1 || k === 4) return "enamel";
  if (k === 5 || k === 6) return "bead";
  if (k === 7 || k === 12) return "bell";
  if (k === 9) return "cord";
  return "metal";
}

const SHARED_VERTEX_SHADER = `
precision highp float;

attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv2;

uniform mat4 world;
uniform mat4 worldViewProjection;
uniform float broochScale;
uniform float unitsPerBlenderUnit;
uniform vec3 modelCenter;

varying vec3 vRefPos;
varying vec3 vRefNormal;
varying vec3 vWorldPosition;
varying float vKind;
varying float vBlocked;

void main(void) {
  float invScale = unitsPerBlenderUnit / max(broochScale, 1.0e-5);
  vRefPos = vec3(position.x, position.y, -position.z) * invScale + modelCenter;
  vRefNormal = normalize(vec3(normal.x, normal.y, -normal.z));
  vWorldPosition = (world * vec4(position, 1.0)).xyz;
  vKind = uv2.x;
  vBlocked = mod(uv2.y, 256.0) / 255.0;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}`;

const SHARED_CORE_GLSL = `
#extension GL_EXT_shader_texture_lod : enable
#extension GL_OES_standard_derivatives : enable
precision highp float;

varying vec3 vRefPos;
varying vec3 vRefNormal;
varying vec3 vWorldPosition;
varying float vKind;
varying float vBlocked;

uniform mat4 world;
uniform vec3 cameraPosition;
uniform vec3 modelCenter;
uniform float refExtent;
uniform float backlightPower;
uniform float gleamStrength;
uniform float clarity;
uniform float outputLinear;

float sat(float x) {
  return clamp(x, 0.0, 1.0);
}

float sq(float a) {
  return a * a;
}

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, s, -s, c);
}

mat3 transposeMat3(mat3 m) {
  return mat3(
    vec3(m[0].x, m[1].x, m[2].x),
    vec3(m[0].y, m[1].y, m[2].y),
    vec3(m[0].z, m[1].z, m[2].z)
  );
}

float hash21(vec2 p) {
  vec3 p3 = fract(p.xyx * vec3(0.1031, 0.103, 0.0973));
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

float lob(vec3 r, vec3 a, float s) {
  vec3 g = r - normalize(a);
  return exp2(-dot(g, g) * s);
}

vec3 srgbToLinear(vec3 color) {
  vec3 c = max(color, vec3(0.0));
  vec3 lo = c / 12.92;
  vec3 hi = pow((c + vec3(0.055)) / 1.055, vec3(2.4));
  return mix(lo, hi, step(vec3(0.04045), c));
}

vec3 film(vec3 c) {
  c = max(vec3(0.0), c);
  vec3 soft = 0.73 + (c - 0.73) / (1.0 + max(c - 0.73, vec3(0.0)) / 0.305);
  return pow(mix(c, soft, step(vec3(0.73), c)), vec3(0.475));
}

float nightFactor() {
  return 1.0 - smoothstep(0.0, 0.78, backlightPower);
}

float beamFactor() {
  return mix(0.06, 0.18, sat(backlightPower)) + max(0.0, backlightPower - 1.0) * 0.48;
}

float effectiveClarity() {
  return clamp(clarity + max(0.0, backlightPower - 1.0) * 0.24, -1.0, 1.0);
}

mat3 buildBaseM() {
  vec3 wx = normalize(world[0].xyz);
  vec3 wy = normalize(world[1].xyz);
  vec3 wz = normalize(world[2].xyz);
  return mat3(
    vec3( wx.x,  wx.y, -wx.z),
    vec3( wy.x,  wy.y, -wy.z),
    vec3(-wz.x, -wz.y,  wz.z)
  );
}

vec4 finishColor(vec3 col) {
  vec3 srgbOut = film(col) + (hash21(gl_FragCoord.xy) - 0.5) * 0.005;
  vec3 linearForResolve = srgbToLinear(srgbOut);
  return vec4(mix(srgbOut, linearForResolve, outputLinear), 1.0);
}
`;

// Unified enamel-pin HDR ReflectionProbe cubemap sampler (shared across all 5 part shaders).
const SHARED_PROBE_SAMPLER_GLSL = `
uniform float reflectionSpecularScale;
uniform float reflectionSrgb;
uniform float reflectionMipScale;
uniform float reflectionMipBias;
uniform float reflectionCubeSize;
uniform float reflectionLodGenerationScale;
uniform samplerCube reflectionTex;

float unityPerceptualRoughnessToMipmapLevel(float perceptualRoughness) {
  float r = clamp(perceptualRoughness, 0.0, 1.0);
  float unityRoughness = r * (1.7 - 0.7 * r);
  float unityMip = unityRoughness * reflectionMipScale;
  float prefilteredAlpha = max(r * r, 0.0005);
  float prefilteredMip = max(log2(max(reflectionCubeSize * prefilteredAlpha, 1.0)) * reflectionLodGenerationScale, 0.0);
  return clamp(max(unityMip, prefilteredMip) + reflectionMipBias, 0.0, reflectionMipScale);
}

vec3 sampleReflectionProbeRh(vec3 rayRh, float perceptualRoughness) {
  vec3 dir = normalize(vec3(rayRh.x, rayRh.y, -rayRh.z));
  float mipLevel = unityPerceptualRoughnessToMipmapLevel(perceptualRoughness);
  vec3 raw = textureCubeLodEXT(reflectionTex, dir, mipLevel).rgb;
  vec3 lin = mix(raw, srgbToLinear(raw), reflectionSrgb);
  return max(lin * reflectionSpecularScale, vec3(0.0));
}

float computeSpecAa(vec3 geomN, vec3 geomR) {
  vec3 dNdx = dFdx(geomN);
  vec3 dNdy = dFdy(geomN);
  float nVar = max(dot(dNdx, dNdx), dot(dNdy, dNdy));
  vec3 dRdx = dFdx(geomR);
  vec3 dRdy = dFdy(geomR);
  float rVar = max(dot(dRdx, dRdx), dot(dRdy, dRdy));
  return sqrt(clamp(max(nVar * 0.56, rVar * 0.22), 0.0, 0.34));
}
`;

// Studio reflection helper used by metal & bead shaders: samples the 1:1 HDR studio probe
// directly in linear radiance with razor-crisp mirror mip selection (never over-blurred by
// curved wire normal derivatives!) so 18K gold clasps, jump rings & wires keep full metallic contrast.
const SHARED_STUDIO_ENV_GLSL = `
vec3 studioEnv(vec3 R, vec3 pos, float rough, float aaRough) {
  float span = max(refExtent, 1.0);
  vec3 r = normalize(R + pos / (span * 2.35));
  float probeRough = clamp(rough * 0.92 + aaRough, 0.012, 0.36);
  return sampleReflectionProbeRh(r, probeRough);
}
`;

const SCREEN_LIGHT_GLSL = `
uniform vec3 backdropLightColor;
uniform vec3 backdropEdgeColor;

float bar(float x, float center0, float radius, float blur) {
  return 1.0 - smoothstep(radius - blur, radius + blur, abs(x - center0));
}

// 1:1 transmitted optical daylight behind translucent stained glass & crystal beads
// (visible studio paper backdrop remains clean & shadowless in BACKDROP_FRAGMENT_SHADER).
vec3 evalStudioPaperOptical(vec2 g) {
  float s = g.x - 0.24 * g.y;
  float d = dot(g - vec2(0.03, 0.10), g - vec2(0.03, 0.10));
  float shade = bar(s, 0.27, 0.095, 0.115) + 0.47 * bar(s, 0.439, 0.023, 0.062);
  float lum = exp(-2.8 * d);
  float l = exp(-2.5 * dot(g + vec2(0.28, -0.25), g + vec2(0.28, -0.25)));
  float f1 = bar(g.x + 0.41 * g.y, -0.08, 0.214, 0.196);
  float f2 = bar(g.x + 0.34 * g.y, 0.39, 0.053, 0.119);
  vec3 c = mix(vec3(0.739, 0.672, 0.596), vec3(0.944, 0.892, 0.806), l);
  c += vec3(0.038, 0.046, 0.062) * f1 - 0.039 * f2;
  c *= 0.94 + 0.062 * lum - 0.078 * shade - 0.052 * smoothstep(0.11, 0.62, d);
  // Subtle tint pull toward configured backdrop color so custom backdrops still harmonize
  vec3 paperLin = pow(max(mix(backdropEdgeColor, backdropLightColor, 0.55), vec3(0.01)), vec3(1.0 / 0.475));
  c *= mix(vec3(1.0), paperLin / max(vec3(0.84, 0.78, 0.70), vec3(0.01)), 0.18);
  float slit = bar(s, 0.0, 0.067, 0.034) + 0.5 * bar(s, -0.105, 0.016, 0.018);
  float spot = exp(-3.45 * sq(length(g * vec2(1.0, 0.84) - vec2(0.0, -0.06))));
  return c + beamFactor() * spot * (slit * vec3(0.66, 0.68, 0.67) + vec3(0.044, 0.065, 0.09));
}

vec3 screenLight(vec2 q) {
  vec2 g = q / (max(refExtent, 1.0) * 1.115);
  vec3 dayCol = evalStudioPaperOptical(g);
  float lum = exp(-2.8 * dot(g - vec2(0.03, 0.10), g - vec2(0.03, 0.10)));
  vec3 dark = mix(vec3(0.015, 0.026, 0.052), vec3(0.094, 0.156, 0.222), lum);
  return mix(dayCol, dark, nightFactor());
}
`;

const FLECKS_GLSL = `
vec4 random4(vec2 p) {
  vec4 p4 = fract(p.xyxy * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  p4 += dot(p4, p4.wzxy + 33.33);
  return fract((p4.xxyz + p4.yzzw) * p4.zywx);
}

// Fast, lean hexagonal mica sparkle layer: avoids pow()/rot2() per call so ANGLE D3D11
// compiles in <100ms while preserving crisp, luminous suspended crystal sequins.
vec3 flecks(vec2 q, float size, float seed, float aa, vec3 eye, float depth) {
  vec2 uv0 = q / size + seed;
  vec2 cell = floor(uv0);
  vec4 id = random4(cell);
  vec4 h = fract(id.wxyz * vec4(17.31, 23.73, 13.19, 29.47));
  vec2 v = fract(uv0) - 0.5 - 0.68 * (id.xy - 0.5);
  float ca = h.z * 2.0 - 1.0;
  float sa = sqrt(max(0.0, 1.0 - ca * ca));
  v = vec2(ca * v.x - sa * v.y, sa * v.x + ca * v.y);
  v.y *= 1.0 + 0.90 * h.y;
  float d = max(abs(v.x) * 0.866 + abs(v.y) * 0.5, abs(v.y));
  float radius = 0.053 + 0.112 * sq(h.w);
  float a = aa / size * 0.52;
  float mask = 1.0 - smoothstep(radius - a, radius + a, d);
  mask *= min(1.0, sq(radius / max(0.0001, a)));
  float phase = dot(eye, vec3(id.z - 0.5, h.y - 0.48, 0.36)) * 28.0 + seed + id.w * 29.0;
  float shine = 0.5 + 0.5 * sin(phase);
  float s2 = shine * shine;
  float s4 = s2 * s2;
  float s8 = s4 * s4;
  // Crisp shine^14 diamond flash (fast multiply chain, zero log/exp pow() cost)
  float flare = s8 * s4 * s2 * smoothstep(0.22, 0.92, h.x);
  vec3 foil = mix(vec3(0.85, 0.96, 1.0), vec3(1.0, 0.95, 0.82), smoothstep(0.72, 0.97, id.w));
  vec3 base = mix(vec3(-0.075, -0.095, -0.098), foil * 0.90, s2 * shine);
  vec3 flake = (base + foil * flare * 6.8) * mask;
  return flake * depth;
}

// Normalizes screen-space flake AA footprint across 1x and HiDPI screens to match reference dpr ~1.8
float flakeFootprint(float px) {
  return px / (1.0 + 0.95 * max(0.0, px - 0.65));
}
`;

// Generic 2-slot optical plane projection & sampling (supports arbitrary posed/rotated sub-charms).
const OPTICAL_PLANES_GLSL = `
uniform float hasPrimaryOptical;
uniform float hasSecondaryOptical;
uniform vec4 primaryPlaneRotOrigin;     // (cosR, sinR, posedOriginX, posedOriginY)
uniform vec4 primaryPlaneRestSpan;      // (restOriginX, restOriginY, uvSpanX, uvSpanY)
uniform vec2 primaryUvCenter;           // (uvCenterX, uvCenterY)
uniform vec4 primaryOpticalParams;      // (halfThickness, ior, hasDensityAlpha, reserved)
uniform vec4 secondaryPlaneRotOrigin;
uniform vec4 secondaryPlaneRestSpan;
uniform vec2 secondaryUvCenter;
uniform vec4 secondaryOpticalParams;

uniform sampler2D opticalTex;
uniform sampler2D secondaryOpticalTex;

bool isSecondaryCharm() {
  return (vKind > 3.5 && vKind < 4.5) || (vKind > 10.5 && vKind < 11.5);
}

bool usesOpticalPlane() {
  return vKind < 3.5 || isSecondaryCharm();
}

vec4 activePlaneRotOrigin() {
  return isSecondaryCharm() ? secondaryPlaneRotOrigin : primaryPlaneRotOrigin;
}

vec4 activePlaneRestSpan() {
  return isSecondaryCharm() ? secondaryPlaneRestSpan : primaryPlaneRestSpan;
}

vec2 activeUvCenter() {
  return isSecondaryCharm() ? secondaryUvCenter : primaryUvCenter;
}

vec4 activeOpticalParams() {
  return isSecondaryCharm() ? secondaryOpticalParams : primaryOpticalParams;
}

bool hasActiveOpticalMap() {
  return isSecondaryCharm() ? (hasSecondaryOptical > 0.5) : (hasPrimaryOptical > 0.5);
}

// Inverse plane transform from posed 3D mesh space back into casting optical map space.
void toOpticalPlaneSpace(inout vec3 p, inout vec3 n, inout mat3 M) {
  vec4 ro = activePlaneRotOrigin();
  vec4 rs = activePlaneRestSpan();
  float c = ro.x;
  float s = ro.y;
  mat3 plane = mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0);
  mat3 planeT = transposeMat3(plane);
  vec3 posedOrigin = vec3(ro.zw, 0.0);
  vec3 restOrigin = vec3(rs.xy, 0.0);
  p = planeT * (p - posedOrigin) + restOrigin;
  n = planeT * n;
  M = M * plane;
}

// Forward plane transform from casting optical map space back to posed mesh coordinates.
vec3 fromOpticalPlaneSpace(vec3 pMap) {
  vec4 ro = activePlaneRotOrigin();
  vec4 rs = activePlaneRestSpan();
  float c = ro.x;
  float s = ro.y;
  mat3 plane = mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0);
  vec3 posedOrigin = vec3(ro.zw, 0.0);
  vec3 restOrigin = vec3(rs.xy, 0.0);
  return plane * (pMap - restOrigin) + posedOrigin;
}

vec2 opticalTile(vec2 x) {
  vec2 span = max(activePlaneRestSpan().zw, vec2(1.0));
  vec2 rel = x - activeUvCenter();
  return clamp(vec2(rel.x / span.x, -rel.y / span.y) + 0.5 + vec2(0.5 / 2048.0), vec2(0.0005), vec2(0.9995));
}

vec4 sampleOptical(vec2 x, float lod) {
  if (!hasActiveOpticalMap()) {
    return vec4(0.5, 0.5, 0.65, 0.45);
  }
  vec2 uv = opticalTile(x);
  return isSecondaryCharm()
    ? texture2DLodEXT(secondaryOpticalTex, uv, lod)
    : texture2DLodEXT(opticalTex, uv, lod);
}

float distCell(vec2 x) {
  return sampleOptical(x, 0.56).b * 42.0 - 14.0;
}

vec3 opticalNormalAt(vec2 x, float zSign) {
  vec2 a = sampleOptical(x, 0.43).rg - 0.5;
  return normalize(vec3(0.8 * a, zSign));
}
`;

// Part 0: Generic polished alloy cloisonne frames, jump rings, clasps, pearl accents & dark clappers.
// Uses the active enamel-pin HDR ReflectionProbe cubemap with screen-space specular AA and
// alloy/enamel-adaptive inner bounce (supports 18K gold, rose gold, silver, gunmetal, etc.).
const METAL_FRAGMENT_SHADER = `${SHARED_CORE_GLSL}
${SHARED_PROBE_SAMPLER_GLSL}
${SHARED_STUDIO_ENV_GLSL}
${OPTICAL_PLANES_GLSL}

uniform vec3 metalColor;
uniform vec3 pearlColor;
uniform vec3 primaryDeepTint;
uniform vec3 secondaryDeepTint;

void main(void) {
  mat3 baseM = buildBaseM();
  vec3 p = vRefPos;
  vec3 w = baseM * (p - modelCenter);
  mat3 M = baseM;

  vec3 vBjs = normalize(cameraPosition - vWorldPosition);
  vec3 view = normalize(vec3(vBjs.x, vBjs.y, -vBjs.z));
  vec3 n = normalize(vRefNormal);

  if (usesOpticalPlane()) {
    toOpticalPlaneSpace(p, n, M);
  }

  vec3 geomN = normalize(M * n);
  vec3 geomR = reflect(-view, geomN);
  float specAa = computeSpecAa(geomN, geomR);

  bool pearl = vKind > 1.5 && vKind < 2.5;
  bool clapper = vKind > 7.5 && vKind < 8.5;
  bool cloisonneFrame = vKind < 0.5 || isSecondaryCharm();
  float halfThick = max(activeOpticalParams().x, 1.0);
  float sideWall = 1.0 - smoothstep(0.05, 0.55, abs(n.z));

  vec2 q = p.xy + vec2(0.74, 0.961) * p.z;
  vec2 grain = vec2(noise(q * 1.72), noise(q * 1.53 + 26.3)) - 0.5;
  vec2 surf = vec2(noise(q * 0.14), noise(q * 0.114 + 7.93)) - 0.5;
  vec2 warp = vec2(noise(q * 0.021), noise(q * 0.018 + 53.2)) - 0.5;

  // Tangent-safe jewelry micro-polish (crisp cast-alloy undulation on rings/clasps, cleaner on narrow wires)
  vec2 fine = pearl
    ? (0.012 * grain + 0.018 * surf + 0.022 * warp)
    : (cloisonneFrame
        ? (0.008 * grain + 0.022 * surf + 0.036 * warp)
        : (0.016 * grain + 0.038 * surf + 0.056 * warp));
  vec3 rawPerturb = vec3(fine, (surf.x - grain.y) * 0.012 * sideWall);
  vec3 tangentPerturb = rawPerturb - n * dot(rawPerturb, n);
  n = normalize(n + tangentPerturb);

  // Generic 3D rolled-metal dome bevel ONLY for truly wide flat cloisonne wire junction hubs
  // (distCell < -4.8; strictly 0.0 on normal thin wires where distCell ~ -2..-3.5 so narrow
  // vertical wires never get a false centerline crease or diagonal black striping!).
  if (cloisonneFrame && hasActiveOpticalMap() && sideWall < 0.35) {
    float dc = distCell(p.xy);
    float hubMask = smoothstep(-4.8, -8.5, dc) * (1.0 - smoothstep(0.08, 0.35, sideWall)) * smoothstep(halfThick * 0.777, halfThick * 1.059, abs(p.z));
    if (hubMask > 0.001) {
      float dx = distCell(p.xy + vec2(3.2, 0.0)) - distCell(p.xy - vec2(3.2, 0.0));
      float dy = distCell(p.xy + vec2(0.0, 3.2)) - distCell(p.xy - vec2(0.0, 3.2));
      vec2 grad = vec2(dx, dy);
      float gLen = length(grad);
      vec2 outward = gLen > 0.04 ? (grad / gLen) : vec2(0.0);
      vec2 domeTilt = outward * (0.20 * smoothstep(0.10, 1.8, gLen)) + vec2(-0.08, 0.12) * (1.0 - smoothstep(0.2, 1.4, gLen));
      n = normalize(n + vec3(domeTilt * hubMask, 0.0));
    }
  }

  vec3 N = normalize(M * n);
  float nv = sat(dot(N, view));
  vec3 refl = reflect(-view, N);
  // Mirror-polished alloy: ultra-sharp reflections on clasps/jump rings, with full
  // geometric normal-variance specular AA on narrow curved cloisonne wires so 3px vertical
  // wires stay silky mirror metal with zero Nyquist moire barber-pole stripes!
  float metalRough = cloisonneFrame ? mix(0.032, 0.068, sideWall) : 0.016;
  float metalAa = cloisonneFrame ? (specAa * 0.68) : (specAa * 0.14);
  vec3 env = studioEnv(refl, w, pearl ? 0.095 : metalRough, pearl ? (specAa * 0.25) : metalAa);
  if (!pearl && !clapper) {
    // Preserve full mirror-metal dynamic range (deep shadow folds beside bright highlights)
    float contrastPow = cloisonneFrame ? 1.08 : 1.18;
    env = pow(max(env, vec3(0.0)), vec3(contrastPow)) * 1.10;
  }
  float omV = 1.0 - nv;
  float omV2 = omV * omV;
  float fres = omV2 * omV2 * omV;
  vec3 key = normalize(vec3(-0.62, 0.94, 0.91));
  vec3 fill = normalize(vec3(0.87, 0.24, -0.68));
  float diff = 0.29 + 0.62 * sat(dot(N, key)) + 0.56 * sat(dot(N, fill)) + 0.24 * sat(N.y);

  vec3 col;
  if (clapper) {
    col = vec3(0.015, 0.017, 0.019) * (0.35 + 0.61 * diff) + 0.011 * min(env, vec3(1.25));
  } else if (pearl) {
    float wrapLight = sat(0.46 + 0.41 * dot(N, key) + 0.14 * N.y + 0.095 * dot(N, fill));
    vec3 nacre = mix(pearlColor * vec3(0.52, 0.56, 0.58), pearlColor * vec3(1.12, 1.11, 1.10), wrapLight);
    col = nacre * (0.857 + 0.122 * nv) + (0.048 + 0.155 * fres) * min(env, vec3(3.1));
  } else {
    float side = sideWall;
    float height = smoothstep(halfThick * 0.72, halfThick * 1.25, abs(p.z));
    float alloyPeak = max(max(metalColor.r, metalColor.g), metalColor.b);
    // Pure metallic Fresnel-tinted mirror reflection
    vec3 metal = metalColor * (0.014 + 0.014 * diff) + mix(metalColor, vec3(1.0), fres * 0.43) * env * 0.925;
    metal *= 0.983 + 0.060 * surf.x + 0.078 * grain.y;

    if (cloisonneFrame) {
      // Alloy-adaptive rolled cloisonne wire bevel, enamel-step shadow & enamel-tinted inner-cell bounce
      // (broad bevel transition widths avoid diagonal triangle-strip zippering on narrow wires)
      metal *= 0.94 + 0.095 * height;
      float ridge = abs(p.z);
      float shadowLine = exp(-sq((ridge - halfThick * 0.727) / (halfThick * 0.134)));
      vec3 sideTint = mix(vec3(1.0), sqrt(max(metalColor, vec3(0.01))), 0.46);
      vec3 sideBurnish = metalColor * (metalColor * 0.105 + vec3(0.022));
      metal = mix(metal, metal * sideTint + sideBurnish, side * 0.50);
      metal *= 1.0 - shadowLine * 0.24;
      vec3 ridgeGlint = metalColor * 0.120 + vec3(0.020 * alloyPeak);
      metal += ridgeGlint * exp(-sq((ridge - halfThick * 1.215) / (halfThick * 0.102))) * nv * (1.0 - 0.55 * side);
      if (hasActiveOpticalMap()) {
        float a0 = distCell(p.xy + 2.0 * n.xy);
        float insideCell = smoothstep(-1.4, 2.6, a0);
        metal *= 1.0 - 0.24 * insideCell * side;
        // Enamel color bounce on inner wire bevel walls facing the active charm's glass cells
        vec3 mRef = transposeMat3(M) * refl;
        float intoCell = smoothstep(-1.8, 4.0, distCell(p.xy + mRef.xy * 8.0));
        float facingCell = intoCell * (1.0 - smoothstep(0.04, 0.58, (p.z >= 0.0 ? 1.0 : -1.0) * mRef.z));
        vec3 cellTint = isSecondaryCharm() ? secondaryDeepTint : primaryDeepTint;
        vec3 cellBounceMul = vec3(0.52) + cellTint * 0.40;
        vec3 cellBounceAdd = cellTint * 0.038;
        metal = mix(metal, metal * cellBounceMul + cellBounceAdd, facingCell * 0.64);
      }
    }
    metal += metalColor * 0.009 * height * max(n.y, 0.0);
    metal += metalColor * (0.019 + 0.078 * side) * beamFactor();
    col = metal;
  }

  // Deep metallic crevice AO on clasps/jump rings (1.16/0.91) and rich clean bevel AO on cloisonne frames
  float aoWeight = clapper ? 1.16 : (pearl ? 0.57 : (cloisonneFrame ? 0.94 : 1.16));
  float aoCap = clapper ? 0.91 : (pearl ? 0.58 : (cloisonneFrame ? 0.80 : 0.91));
  col *= 1.0 - min(aoCap, aoWeight * vBlocked);
  gl_FragColor = finishColor(col);
}
`;

// Part 1: Generic 2-slot translucent plique-a-jour / cloisonne glass enamel with two-interface
// refraction, Beer-Lambert absorption, optical-alpha pigment density, and suspended mica sparkle.
const ENAMEL_FRAGMENT_SHADER = `${SHARED_CORE_GLSL}
${SHARED_PROBE_SAMPLER_GLSL}
${SCREEN_LIGHT_GLSL}
${OPTICAL_PLANES_GLSL}
${FLECKS_GLSL}

uniform vec3 metalColor;
uniform vec3 primaryLightTint;
uniform vec3 primaryDeepTint;
uniform vec3 primaryFillTint;
uniform vec3 primaryDeepFillTint;
uniform vec3 secondaryLightTint;
uniform vec3 secondaryDeepTint;
uniform vec3 secondaryFillTint;
uniform vec3 secondaryDeepFillTint;

vec3 shadeEnamel(vec3 p, vec3 dir, vec3 view, mat3 baseM, mat3 M, vec3 n, float nv, float px, float specAa) {
  float zSign = p.z >= 0.0 ? 1.0 : -1.0;
  vec4 optCenter = sampleOptical(p.xy, 0.48);
  float edge = max(0.0, optCenter.b * 42.0 - 14.0);
  vec4 op = activeOpticalParams();
  float halfThick = max(op.x, 1.0);
  float ior = max(op.y, 1.05);

  vec3 nf = normalize(vec3(0.8 * (optCenter.rg - 0.5), zSign));
  vec3 inside = refract(dir, nf, 1.0 / ior);
  float dist = (abs(p.z) + halfThick) / max(0.39, abs(inside.z));
  vec3 other = p + inside * dist;
  float fd = distCell(other.xy);
  dist = (abs(p.z) + halfThick * 0.69 + halfThick * 0.40 * (1.0 - exp(-max(0.0, fd) / 9.0))) / max(0.41, abs(inside.z));
  other = p + inside * dist;
  vec4 optOther = sampleOptical(other.xy, 0.48);
  fd = optOther.b * 42.0 - 14.0;

  vec3 n2 = -normalize(vec3(0.8 * (optOther.rg - 0.5), -zSign));
  float exitCos = dot(inside, n2);
  float k = 1.0 - ior * ior * (1.0 - sq(exitCos));
  float escape = smoothstep(0.0, 0.145, k);
  vec3 outgoing = refract(inside, n2, ior);
  vec3 ray = mix(dir, outgoing, 0.8 * escape);

  float passage = smoothstep(-2.25, 1.35, fd);
  float med = min(distCell(mix(p.xy, other.xy, 0.36)), distCell(mix(p.xy, other.xy, 0.72)));
  passage *= smoothstep(-1.2, 1.0, med);
  vec2 beyond = other.xy + ray.xy * 3.2 / max(0.13, abs(ray.z));
  passage *= mix(0.49, 1.0, smoothstep(-2.2, 1.9, distCell(beyond)));
  float clearPath = passage * smoothstep(0.02, 0.33, abs(dir.z)) * mix(0.36, 1.0, escape);

  float screenZ = -0.42 * max(refExtent, 1.0);
  vec3 otherPosed = fromOpticalPlaneSpace(other);
  vec3 outPos = baseM * (otherPosed - modelCenter);
  vec3 outDir = M * ray;
  vec2 screenP = outPos.xy + outDir.xy * (outPos.z - screenZ) / max(0.32, -outDir.z);
  vec3 illum = screenLight(screenP);

  float effClar = effectiveClarity();
  float fallbackDye = sat(0.28 + 0.32 * exp(-edge / 7.5));
  float dye = mix(fallbackDye, optCenter.a, step(0.5, op.z));
  bool sec = isSecondaryCharm();
  vec3 lightTint = sec ? secondaryLightTint : primaryLightTint;
  vec3 deepTint = sec ? secondaryDeepTint : primaryDeepTint;
  vec3 fillTint = sec ? secondaryFillTint : primaryFillTint;
  vec3 deepFillTint = sec ? secondaryDeepFillTint : primaryDeepFillTint;

  vec3 tint = mix(lightTint, deepTint, dye);
  float attenScale = sec ? 17.4 : 16.2;
  vec3 atten = exp(log(max(tint, vec3(0.005))) * (dist / attenScale));
  atten = pow(atten, vec3(1.0 - 0.36 * max(0.0, effClar)));

  float omV = 1.0 - nv;
  float omV2 = omV * omV;
  float F = 0.043 + 0.957 * (omV2 * omV2 * omV);
  float s = sat(0.62 + n.y * 0.75 - n.x * 0.58 + 0.31 * sin(p.y * 0.048) + 0.26 * sin(p.x * 0.032));
  float pool = (0.872 + 0.136 * s) * (0.958 + 0.051 * noise(p.xy * 0.037) + 0.035 * noise(p.xy * 0.019));
  vec3 light = illum * 0.97 * atten * clearPath * (1.0 - F) * pool;
  light *= 1.0 + effClar * (effClar > 0.0 ? 0.23 : 0.87);

  float ring = exp(-sq((edge - 3.8) / 2.4));
  float facing = dot(normalize(n.xy + vec2(0.01)), normalize(vec2(-0.65, 1.0)));
  float seal = exp(-edge / 3.35);

  // Volumetric light scattered inside the stained-glass body & returned by the inner alloy walls
  vec3 fill = mix(fillTint, deepFillTint, dye);
  fill *= 1.0 - 0.81 * effClar;
  light += max(0.0, -effClar) * tint * 0.39;
  light += fill * (0.472 + 0.198 * nightFactor() + 0.31 * ring * (1.0 - F) + 0.22 * (1.0 - clearPath)) * (0.75 + 0.43 * s);
  float shade = (1.0 - (0.57 + 0.20 * facing) * seal) * (0.96 + 0.04 * smoothstep(0.1, 9.0, edge));
  float wallAlloyPeak = max(max(metalColor.r, metalColor.g), metalColor.b);
  vec3 wallMetalBounce = sqrt(max(metalColor, vec3(0.01))) * 0.16 + vec3(0.020 * wallAlloyPeak);
  light += (1.0 - clearPath) * wallMetalBounce * (0.76 + 0.42 * noise(p.xy * 0.37));
  light *= shade;

  vec2 at = p.xy - inside.xy * (p.z / inside.z);
  vec2 dz = inside.xy / inside.z;
  float fpx = flakeFootprint(px);
  // 3 balanced multi-depth sparkle planes (fine shimmer, medium-large mica, star glints):
  // crisper & slightly richer than reference while compiling 3x faster in D3D11.
  vec3 pigment = flecks(at + dz * 4.2, 2.05, 12.8, fpx, dir, 0.92)
               + flecks(at - dz * 3.1, 4.25, 37.1, fpx, dir, 1.15);
  vec3 glintLayer = flecks(at + dz * 3.1, 6.85, 85.0, fpx, dir, 1.24);
  float speck = noise(at * 2.05) - 0.5;
  light += gleamStrength * glintLayer * smoothstep(0.45, 3.6, med) * (0.34 + 0.70 * nv);
  light += gleamStrength * (0.055 * speck + pigment) * (0.64 + 0.44 * dye) * smoothstep(-0.6, 2.1, med) * (0.56 + 0.46 * sqrt(nv));

  // 1:1 front glass surface & far-interface studio reflections from the baked 1:1 studio EXR probe
  vec3 N = normalize(M * n);
  vec3 glassRefl = normalize(reflect(-view, N) + (baseM * (fromOpticalPlaneSpace(p) - modelCenter)) / (max(refExtent, 1.0) * 2.0));
  float glassMip = clamp(max(0.016, specAa * 0.60), 0.016, 0.42);
  vec3 glassEnv = sampleReflectionProbeRh(glassRefl, glassMip);
  float fresnel = 0.041 + 0.94 * (omV2 * omV2 * omV);
  light += fresnel * min(glassEnv, vec3(9.0));
  light += 0.021 * glassEnv * ring * max(0.0, 0.51 + 0.49 * facing);
  return light;
}

void main(void) {
  mat3 baseM = buildBaseM();
  vec3 p = vRefPos;
  mat3 M = baseM;

  vec3 vBjs = normalize(cameraPosition - vWorldPosition);
  vec3 view = normalize(vec3(vBjs.x, vBjs.y, -vBjs.z));
  vec3 n = normalize(vRefNormal);

  toOpticalPlaneSpace(p, n, M);
  mat3 MT = transposeMat3(M);
  vec3 dir = normalize(-MT * view);
  float px = clamp(max(length(dFdx(p)), length(dFdy(p))), 0.16, 6.0);

  vec3 geomN = normalize(M * n);
  float specAa = computeSpecAa(geomN, reflect(-view, geomN));

  vec2 q = p.xy + vec2(0.74, 0.961) * p.z;
  vec2 grain = vec2(noise(q * 1.72), noise(q * 1.53 + 26.3)) - 0.5;
  vec2 surf = vec2(noise(q * 0.14), noise(q * 0.114 + 7.93)) - 0.5;
  vec2 warp = vec2(noise(q * 0.021), noise(q * 0.018 + 53.2)) - 0.5;
  n = normalize(n + vec3(0.004 * grain + 0.015 * surf + 0.029 * warp, 0.0));

  vec3 N = normalize(M * n);
  float nv = sat(dot(N, view));

  vec3 col = shadeEnamel(p, dir, view, baseM, M, n, nv, px, specAa);
  col *= 1.0 - min(0.65, 0.56 * vBlocked);
  gl_FragColor = finishColor(col);
}
`;

// Part 2: Generic spherical translucent crystal/glass beads with axial drill bore, metallic headpin,
// TIR, unified ReflectionProbe_BroochStudio.exr reflections, and suspended mica flecks.
const BEAD_FRAGMENT_SHADER = `${SHARED_CORE_GLSL}
${SHARED_PROBE_SAMPLER_GLSL}
${SHARED_STUDIO_ENV_GLSL}
${SCREEN_LIGHT_GLSL}
${FLECKS_GLSL}

uniform vec3 metalColor;
uniform vec4 bead0;
uniform vec4 bead1;
uniform vec3 beadAxis;
uniform vec4 beadOptics; // (boreRadius, pinRadius, ior, reserved)
uniform vec3 beadLightTint;
uniform vec3 beadDeepTint;
uniform vec3 beadScatterTint;

vec3 shadeBead(vec3 p, vec3 dir, vec3 view, mat3 M, vec3 N, vec3 env, float nv, float px) {
  bool isFirst = vKind < 5.5;
  vec4 spec = isFirst ? bead0 : (bead1.w > 0.01 ? bead1 : bead0);
  vec3 org = spec.xyz;
  float radius = max(spec.w, 1.0);
  float boreR = max(beadOptics.x, 0.1);
  float metalR = max(beadOptics.y, 0.05);
  float ior = max(beadOptics.z, 1.05);
  float effClar = effectiveClarity();
  vec3 axis = normalize(beadAxis);

  vec3 local = normalize(p - org);
  vec3 outer = normalize(vRefNormal);
  vec3 gn = dot(outer, local) > 0.97 ? local : outer;
  vec3 ray = refract(dir, gn, 1.0 / ior);
  vec3 start = p - org;
  float chord = -dot(ray, start);
  float len = chord + sqrt(max(0.0, chord * chord + radius * radius - dot(start, start)));
  vec3 exitP = p + ray * len;
  vec3 inside = normalize(org - exitP);
  vec3 ex = refract(ray, inside, ior);
  if (dot(ex, ex) < 0.01) ex = reflect(ray, inside);

  float screenZ = -0.42 * max(refExtent, 1.0);
  vec3 w2 = M * (exitP - modelCenter);
  vec3 d2 = M * ex;
  vec2 ref = w2.xy + d2.xy * (w2.z - screenZ) / max(0.28, -d2.z);
  vec3 bg = screenLight(ref);
  vec3 incident = studioEnv(d2, w2, 0.065, 0.03);

  float edge = (1.0 - nv) * (1.0 - nv) * (1.0 - nv);
  vec3 tint = mix(beadDeepTint, beadLightTint, sat(0.5 + 0.37 * local.y - 0.18 * local.x));
  vec3 logTint = log(max(tint, vec3(0.01)));
  float clarAtten = 1.0 - effClar * 0.40;
  vec3 atten = exp(logTint * ((len / (2.0 * radius)) * clarAtten));
  vec3 transmitted = mix(bg, bg * 0.14 + 0.48 * min(incident, vec3(3.0)), 0.37 + 0.36 * edge);
  vec3 scatter = beadScatterTint * (0.747 - 0.62 * effClar) * (0.94 + 0.12 * local.y);
  scatter += max(0.0, -effClar) * tint * 0.24;
  vec3 c = transmitted * atten * (0.89 + 0.14 * effClar) + scatter;

  // Axial drill bore + internal metallic headpin ray intersection
  vec3 q = start - axis * dot(start, axis);
  vec3 v = ray - axis * dot(ray, axis);
  float v2 = max(0.00001, dot(v, v));
  float tc = -dot(v, q) / v2;
  float impact = length(q + tc * v);
  float t = tc - sqrt(max(0.0, boreR * boreR - impact * impact) / v2);
  float width = clamp(0.34 * px, 0.037, 0.69);
  float flux = 1.0 - smoothstep(boreR - width, boreR + width, impact);
  float metalWeight = 0.0;

  if (t > 0.001 && t < len && flux > 0.0) {
    vec3 hit = start + t * ray;
    vec3 wall = normalize(hit - axis * dot(axis, hit));
    float ct = sat(-dot(wall, ray));
    float cost2 = 1.0 - ior * ior * (1.0 - ct * ct);
    float fresnel = 1.0;
    vec3 air = vec3(0.0);
    vec3 airHit = vec3(0.0);
    vec3 pinBounce = vec3(0.0);
    float coverage = 0.0;
    if (cost2 > 0.00001) {
      float ct2 = sqrt(cost2);
      float rs = (ior * ct - ct2) / (ior * ct + ct2);
      float rp = (ct - ior * ct2) / (ct + ior * ct2);
      fresnel = 0.5 * (rs * rs + rp * rp);
      air = refract(ray, wall, ior);
      vec3 dv = air - axis * dot(air, axis);
      float speed = max(0.00001, dot(dv, dv));
      float nearT = -dot(hit, dv) / speed;
      float sep = length(wall * boreR + nearT * dv);
      float gap = nearT - sqrt(max(0.0, metalR * metalR - sep * sep) / speed);
      airHit = hit + gap * air;
      vec3 pin = normalize(airHit - axis * dot(airHit, axis));
      coverage = 1.0 - smoothstep(metalR - width, metalR + width, sep);
      pinBounce = reflect(air, pin);
    }

    vec3 radiance = vec3(0.0);
    for (int path = 0; path < 3; path++) {
      float weight = path == 0 ? fresnel : (1.0 - fresnel) * (path == 1 ? 1.0 - coverage : coverage);
      if (weight < 0.0001) continue;
      vec3 src = hit;
      vec3 outRay = reflect(ray, wall);
      if (path > 0) {
        src = path == 2 ? airHit : hit;
        vec3 inAir = path == 2 ? pinBounce : air;
        vec3 off = src - axis * dot(src, axis);
        vec3 vel = inAir - axis * dot(inAir, axis);
        float rate = max(0.00001, dot(vel, vel));
        float a = dot(off, vel);
        float advance = (sqrt(max(0.0, a * a + rate * (boreR * boreR - dot(off, off)))) - a) / rate;
        src += inAir * max(advance, 0.0);
        vec3 outWall = normalize(src - axis * dot(src, axis));
        outRay = refract(inAir, -outWall, 1.0 / ior);
      }
      float h = dot(src, outRay);
      float travel = max(0.0, sqrt(max(0.0, h * h + radius * radius - dot(src, src))) - h);
      vec3 last = src + travel * outRay;
      vec3 outN = -normalize(last);
      vec3 outDir = refract(outRay, outN, ior);
      if (dot(outDir, outDir) < 0.01) outDir = reflect(outRay, outN);
      vec3 worldR = M * outDir;
      vec3 room = sampleReflectionProbeRh(worldR, 0.24) * 0.55;
      vec3 filterRGB = exp(logTint * ((t + travel) / (2.0 * radius) * clarAtten));
      vec3 bounce;
      if (path == 2) {
        float pinWarmth = sat(max(metalColor.r - metalColor.b, 0.0) * 1.1);
        vec3 pinKeyTint = mix(vec3(1.04, 1.02, 1.00), vec3(1.30, 0.90, 0.72), pinWarmth);
        vec3 pinBase = mix(vec3(0.18, 0.18, 0.19), vec3(0.24, 0.16, 0.12), pinWarmth);
        vec3 key = min(room, vec3(2.4)) * pinKeyTint;
        vec3 through = metalColor * (pinBase + 0.85 * key + 0.14 * bg);
        bounce = through * filterRGB + scatter * 0.51;
      } else {
        float outward = smoothstep(0.16, 0.68, -worldR.z);
        vec3 alt = mix(0.10 + 0.52 * min(room, vec3(2.38)), bg, outward * 0.84);
        bounce = filterRGB * alt * (0.93 + 0.12 * effClar) + scatter * 0.84;
      }
      radiance += weight * bounce;
    }
    metalWeight = flux * (1.0 - fresnel) * coverage;
    float hazy = 0.17 + 0.16 * (1.0 - effClar) * (0.55 + 0.45 * noise(vec2(dot(start, axis) * 0.53, impact * 3.0)));
    c = mix(c, radiance, flux * (1.0 - hazy));
  }

  c *= 1.0 - 0.24 * pow(sat(abs(dot(local, axis))), 9.0);
  // Crystal-tinted internal caustic refraction crescent & wet-glass specular highlight
  vec3 causticTint = pow(max(beadDeepTint, vec3(0.01)), vec3(1.5)) * 0.46;
  c += causticTint * sq(sat(0.64 - N.y)) * (0.32 + 0.68 * edge) * (1.0 - 0.78 * metalWeight);
  float omB = 1.0 - nv;
  float omB2 = omB * omB;
  float f = 0.066 + 0.74 * (omB2 * omB2);
  c = mix(c, env * vec3(1.0, 0.988, 0.975), min(0.96, f));
  vec3 beadSpecTint = vec3(0.44) + beadLightTint * 1.24;
  c += 0.55 * lob(normalize(reflect(-view, N)), vec3(-0.54, 0.58, 0.80), 58.0) * beadSpecTint;
  c *= 1.0 - 0.24 * exp(-sq((nv - 0.26) / 0.21));

  // Optional neighbor bead contact occlusion when 2 beads touch
  vec4 otherSpec = isFirst ? bead1 : bead0;
  if (otherSpec.w > 0.01) {
    float knot = length(p - otherSpec.xyz);
    c *= 1.0 - 0.34 * exp(-max(0.0, knot - otherSpec.w) / 8.0);
  }

  vec3 vp0 = p + ray * len * 0.24;
  vec3 vp1 = p + ray * len * 0.66;
  float fpx = flakeFootprint(px);
  float fs0 = smoothstep(0.14, 0.45, abs(dot(ray, vec3(-0.42, 0.0, 1.0))));
  float fs1 = smoothstep(0.14, 0.48, abs(dot(ray, vec3(0.70, -0.23, 1.0))));
  vec3 m0 = flecks(vec2(vp0.x + vp0.z * 0.42, vp0.y), 2.95, 63.0, fpx, dir, 1.05 * fs0);
  vec3 sparks = flecks(vec2(vp1.x - 0.70 * vp1.z, vp1.y + 0.23 * vp1.z), 6.65, 85.0, fpx, dir, 1.02 * fs1);
  c += gleamStrength * 0.96 * smoothstep(0.06, 0.56, nv) * (m0 + sparks * (1.0 - 0.80 * flux));
  return c;
}

void main(void) {
  mat3 M = buildBaseM();
  mat3 MT = transposeMat3(M);
  vec3 p = vRefPos;
  vec3 w = M * (p - modelCenter);

  vec3 vBjs = normalize(cameraPosition - vWorldPosition);
  vec3 view = normalize(vec3(vBjs.x, vBjs.y, -vBjs.z));
  vec3 dir = normalize(-MT * view);
  vec3 n = normalize(vRefNormal);
  float px = clamp(max(length(dFdx(p)), length(dFdy(p))), 0.16, 6.0);

  vec3 geomN = normalize(M * n);
  float specAa = computeSpecAa(geomN, reflect(-view, geomN));

  vec2 q = p.xy + vec2(0.74, 0.961) * p.z;
  vec2 grain = vec2(noise(q * 1.72), noise(q * 1.53 + 26.3)) - 0.5;
  vec2 surf = vec2(noise(q * 0.14), noise(q * 0.114 + 7.93)) - 0.5;
  n = normalize(n + vec3(0.010 * grain + 0.022 * surf, 0.0));

  vec3 N = normalize(M * n);
  float nv = sat(dot(N, view));
  vec3 env = studioEnv(reflect(-view, N), w, 0.036, specAa * 0.18);
  vec3 col = shadeBead(p, dir, view, M, N, env, nv, px);
  col *= 1.0 - min(0.55, 0.58 * vBlocked);
  gl_FragColor = finishColor(col);
}
`;

// Part 3: Generic mirror-polished metallic bell / sphere charm & eyelet using enamel-pin's
// unified ReflectionProbe_BroochStudio.exr plus optional analytical neighbor bead reflections.
const BELL_FRAGMENT_SHADER = `${SHARED_CORE_GLSL}
${SHARED_PROBE_SAMPLER_GLSL}

uniform vec4 bellCenter; // (cx, cy, cz, innerRadius)
uniform vec3 bellAxis;
uniform vec3 bellTint;
uniform vec4 bead0;
uniform vec4 bead1;
uniform vec3 beadLightTint;
uniform vec3 beadDeepTint;

float sphereRay(vec3 p, vec3 d, vec3 origin, float radius, out float edge) {
  vec3 o = origin - p;
  float t = dot(o, d);
  float r2 = max(0.0, dot(o, o) - t * t);
  edge = sqrt(r2) - radius;
  return t > 0.0 ? max(0.0, t - sqrt(max(0.0, radius * radius - r2))) : 1.0e5;
}

void reflectNeighborBead(
  vec3 p,
  vec3 d,
  vec4 spec,
  mat3 M,
  float footprint,
  inout float nearest,
  inout vec3 col
) {
  if (spec.w <= 0.01) return;
  float edge;
  float t = sphereRay(p, d, spec.xyz, spec.w, edge);
  if (t >= nearest) return;
  float feather = 0.85 + 0.95 * footprint * t;
  if (edge > feather) return;
  vec3 n = normalize(p + t * d - spec.xyz);
  float k = clamp(dot(-d, n), 0.0, 1.0);
  vec3 local = M * n;
  vec3 forward = normalize(M * (spec.xyz - bellCenter.xyz));
  vec3 projected = local - dot(local, forward) * forward;
  float l = sat(0.60 + 0.34 * local.y + 0.78 * projected.y - 0.50 * projected.x);
  vec3 beadCol = mix(beadDeepTint * 0.45, beadLightTint * 1.15, l);
  beadCol *= 0.58 + 0.44 * sqrt(k);
  vec3 bounce = M * reflect(d, n);
  beadCol += 0.16 * lob(bounce, vec3(-0.55, 0.64, 0.83), 18.0);
  col = mix(col, beadCol, 1.0 - smoothstep(-feather, feather, edge));
  nearest = t;
}

void main(void) {
  mat3 M = buildBaseM();
  mat3 MT = transposeMat3(M);
  vec3 p = vRefPos;
  vec3 w = M * (p - modelCenter);

  vec3 vBjs = normalize(cameraPosition - vWorldPosition);
  vec3 view = normalize(vec3(vBjs.x, vBjs.y, -vBjs.z));
  vec3 dir = normalize(-MT * view);
  vec3 n = normalize(vRefNormal);
  float px = clamp(max(length(dFdx(p)), length(dFdy(p))), 0.16, 6.0);

  vec3 geomN = normalize(M * n);
  float specAa = computeSpecAa(geomN, reflect(-view, geomN));

  bool trim = vKind < 7.5;
  vec3 relative = p - bellCenter.xyz;
  float radius = length(relative);
  float side = dot(relative, n) / max(0.0001, radius);
  if (!trim && bellCenter.w > 0.01 && side < -0.43 && radius < bellCenter.w) {
    vec3 cavity = vec3(0.014, 0.013, 0.012) * (0.53 + 0.47 * sat(dot(-n, dir)));
    gl_FragColor = finishColor(cavity);
    return;
  }

  vec3 capAxis = normalize(bellAxis);
  float height = dot(relative, capAxis);
  vec2 uv = vec2(height, dot(relative, vec3(0.029, 0.823, 0.464)));
  float striae = noise(uv * vec2(3.38, 0.17)) - 0.5;
  float stipple = noise((relative.xy + relative.z * vec2(0.713, 0.81)) * 2.95) - 0.5;

  vec2 q = p.xy + vec2(0.74, 0.961) * p.z;
  vec2 grain = vec2(noise(q * 1.72), noise(q * 1.53 + 26.3)) - 0.5;
  vec2 surf = vec2(noise(q * 0.14), noise(q * 0.114 + 7.93)) - 0.5;
  n = normalize(n + vec3(0.0036 * grain + 0.0085 * surf, 0.0));

  vec3 N = normalize(M * n);
  float nv = sat(dot(N, view));
  vec3 rayLocal = reflect(dir, n);
  vec3 reflWorld = normalize(M * rayLocal);
  float rough = (trim ? 0.042 : 0.024) + 0.004 * striae;
  float foot = rough + 0.021 * min(1.0, px);

  // Mirror silver reflection driven directly by the active HDR ReflectionProbe cubemap
  float probeRough = clamp(max(rough * 1.15, specAa * 0.75), 0.010, 0.72);
  vec3 probe = sampleReflectionProbeRh(reflWorld, probeRough);
  float pLum = dot(probe, vec3(0.2126729, 0.7151522, 0.072175));
  vec3 incoming = probe * mix(0.58, 0.66, smoothstep(0.55, 4.0, pLum));
  incoming = incoming / (vec3(1.0) + incoming * 0.14);

  float nearest = 1.0e4;
  reflectNeighborBead(p, rayLocal, bead1, M, foot, nearest, incoming);
  reflectNeighborBead(p, rayLocal, bead0, M, foot, nearest, incoming);
  vec3 radiance = min(incoming, vec3(2.85));

  float direct = sat(0.16 + 0.84 * dot(N, normalize(vec3(-0.61, 0.83, 0.79))));
  vec3 metal = bellTint * radiance;
  vec3 body = bellTint * vec3(0.65, 0.68, 0.73) * (0.16 + 0.70 * direct);
  vec3 col = mix(body, metal, (trim ? 0.92 : 0.96) + 0.03 * pow(1.0 - nv, 3.0));
  col *= 1.0 + (0.045 * stipple + 0.022 * striae) * (1.0 - smoothstep(0.26, 1.36, px));
  // Subtle physical grazing silhouette definition so the bell's round contour reads crisply
  col *= 0.86 + 0.14 * smoothstep(0.02, 0.34, nv);

  float aoWeight = trim ? 0.55 : 0.34;
  col *= 1.0 - min(0.55, aoWeight * vBlocked);
  gl_FragColor = finishColor(col);
}
`;

// Part 4: Generic braided textile lanyard / tassel shader driven by 3D sculpted mesh normals,
// triplanar yarn micro-fibers, velvet grazing fuzz, baked groove AO, and shared ReflectionProbe.
const CORD_FRAGMENT_SHADER = `${SHARED_CORE_GLSL}
${SHARED_PROBE_SAMPLER_GLSL}

uniform vec3 cordPrimaryColor;
uniform vec3 cordSecondaryColor;
uniform vec3 cordSheenColor;
uniform float cordWeaveScale;

void main(void) {
  mat3 M = buildBaseM();
  vec3 p = vRefPos;

  vec3 vBjs = normalize(cameraPosition - vWorldPosition);
  vec3 view = normalize(vec3(vBjs.x, vBjs.y, -vBjs.z));
  vec3 n = normalize(vRefNormal);
  float px = clamp(max(length(dFdx(p)), length(dFdy(p))), 0.16, 6.0);

  // Geometry-agnostic 3D helical yarn fiber pattern aligned with the local surface
  float ws = max(cordWeaveScale, 0.1);
  vec3 fp = p * 0.24 * ws;
  vec2 diagA = vec2(fp.x + fp.y * 0.85, fp.z - fp.y * 0.55);
  vec2 diagB = vec2(fp.x - fp.y * 0.85, fp.z + fp.y * 0.55);
  float strandMask = smoothstep(-0.22, 0.22, sin(diagA.x * 3.1 + diagA.y * 2.4));
  float drift = noise(vec2(fp.y * 1.4, (fp.x + fp.z) * 1.6)) - 0.5;
  float plyA = sin(diagA.x * 16.0 + 3.2 * drift);
  float plyB = sin(diagB.x * 16.0 - 3.2 * drift);
  float ply = mix(plyB, plyA, strandMask);

  float a0 = 1.0 - smoothstep(0.39, 1.37, px);
  float a1 = 1.0 - smoothstep(0.12, 0.65, px);
  float bundle = noise(diagA * vec2(4.2, 1.3)) - 0.5;
  float fineFiber = noise(diagB * vec2(12.0, 2.8) + drift * 2.0) - 0.5;
  float tufts = noise(diagA * vec2(16.5, 4.0) + 11.7);
  float tone = 1.0 + a0 * (0.075 * ply + 0.24 * bundle) + a1 * (0.38 * fineFiber);

  vec2 q = p.xy + vec2(0.74, 0.961) * p.z;
  vec2 grain = vec2(noise(q * 1.72), noise(q * 1.53 + 26.3)) - 0.5;
  n = normalize(n + vec3(0.035 * grain, 0.0));
  vec3 N = normalize(M * n);
  float nv = sat(dot(N, view));

  // Ambient studio wrap from enamel-pin's shared ReflectionProbe_BroochStudio.exr
  vec3 probeDiff = sampleReflectionProbeRh(N, 0.85);
  float probeWrap = clamp(dot(probeDiff, vec3(0.2126729, 0.7151522, 0.072175)) * 0.16, 0.18, 0.52);

  vec3 key = normalize(vec3(-0.74, 0.82, 0.88));
  float light = 0.28 + probeWrap * 0.35 + 0.56 * sat(0.17 + 0.83 * dot(N, key)) + 0.16 * sat(dot(N, vec3(0.86, 0.36, -0.13)));
  float fuzz = pow(1.0 - nv, 2.8) * (0.76 + 0.24 * (0.5 + 0.5 * ply));

  vec3 albedo = mix(cordPrimaryColor, cordSecondaryColor, sat(0.42 + 0.34 * strandMask + 0.20 * drift));
  vec3 col = albedo * light * tone;
  col += cordSheenColor * (0.26 * fuzz + 0.032 * (1.0 + 0.55 * drift));
  col += mix(cordSheenColor, vec3(0.96, 0.96, 0.97), 0.55) * 0.16 * a1 * smoothstep(0.72, 0.96, tufts);

  col *= 1.0 - min(0.78, 0.72 * vBlocked);
  gl_FragColor = finishColor(col);
}
`;

// Fullscreen shadowless soft studio paper backdrop (auto-hidden during transparent captures).
const BACKDROP_VERTEX_SHADER = `
precision highp float;

attribute vec3 position;

void main(void) {
  gl_Position = vec4(position.xy, 0.9999, 1.0);
}`;

const BACKDROP_FRAGMENT_SHADER = `
precision highp float;

uniform vec2 viewportRes;
uniform vec3 backdropLightColor;
uniform vec3 backdropEdgeColor;
uniform float backdropGrainStrength;
uniform float outputLinear;

float sat(float x) {
  return clamp(x, 0.0, 1.0);
}

float hash21(vec2 p) {
  vec3 p3 = fract(p.xyx * vec3(0.1031, 0.103, 0.0973));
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

vec3 srgbToLinear(vec3 color) {
  vec3 c = max(color, vec3(0.0));
  vec3 lo = c / 12.92;
  vec3 hi = pow((c + vec3(0.055)) / 1.055, vec3(2.4));
  return mix(lo, hi, step(vec3(0.04045), c));
}

void main(void) {
  vec2 res = max(viewportRes, vec2(1.0));
  vec2 u = (gl_FragCoord.xy - 0.5 * res) / res.y;
  float grad = sat(0.52 + 0.34 * u.x + 0.30 * u.y);
  vec3 col = mix(backdropEdgeColor, backdropLightColor, grad);
  float softLift = exp(-1.8 * dot(u - vec2(0.04, 0.06), u - vec2(0.04, 0.06)));
  col = mix(col, min(vec3(1.0), backdropLightColor * 1.005), 0.18 * softLift);

  // Subtle organic matte paper texture (no cast shadow, no dark vignette)
  vec2 grain = gl_FragCoord.xy;
  float pore = noise(grain * 0.35) + 0.55 * noise(grain * 0.11) + 0.28 * noise(grain * 0.032) - 0.915;
  col += backdropGrainStrength * pore;

  vec3 srgbOut = clamp(col + (hash21(gl_FragCoord.xy) - 0.5) * 0.006, vec3(0.0), vec3(1.0));
  vec3 linearForResolve = srgbToLinear(srgbOut);
  gl_FragColor = vec4(mix(srgbOut, linearForResolve, outputLinear), 1.0);
}`;

const FRAGMENT_SHADERS: Record<EnamelCharmPartKey, string> = {
  metal: METAL_FRAGMENT_SHADER,
  enamel: ENAMEL_FRAGMENT_SHADER,
  bead: BEAD_FRAGMENT_SHADER,
  bell: BELL_FRAGMENT_SHADER,
  cord: CORD_FRAGMENT_SHADER
};

/**
 * Registers the generic multi-material `enamel-charm` studio rendering pipeline:
 *   - 5 lightweight part shaders (`metal`, `enamel`, `bead`, `bell`, `cord`) sharing
 *     `enamel-pin`'s unified Unity 6-face HDR ReflectionProbe (`ReflectionProbe_BroochStudio.exr`)
 *   - 1 shadowless soft studio paper backdrop shader
 */
export function registerEnamelCharmShaders() {
  Effect.ShadersStore[`${ENAMEL_CHARM_BACKDROP_SHADER_NAME}VertexShader`] = BACKDROP_VERTEX_SHADER;
  Effect.ShadersStore[`${ENAMEL_CHARM_BACKDROP_SHADER_NAME}FragmentShader`] = BACKDROP_FRAGMENT_SHADER;
  for (const key of Object.keys(ENAMEL_CHARM_PART_SHADERS) as EnamelCharmPartKey[]) {
    const name = ENAMEL_CHARM_PART_SHADERS[key];
    Effect.ShadersStore[`${name}VertexShader`] = SHARED_VERTEX_SHADER;
    Effect.ShadersStore[`${name}FragmentShader`] = FRAGMENT_SHADERS[key];
  }
}

export function getEnamelCharmFragmentShaderSource(part?: EnamelCharmPartKey): string {
  registerEnamelCharmShaders();
  if (part) {
    return Effect.ShadersStore[`${ENAMEL_CHARM_PART_SHADERS[part]}FragmentShader`];
  }
  return (Object.keys(ENAMEL_CHARM_PART_SHADERS) as EnamelCharmPartKey[])
    .map((key) => Effect.ShadersStore[`${ENAMEL_CHARM_PART_SHADERS[key]}FragmentShader`])
    .join("\n");
}
