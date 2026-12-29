import { Effect } from "@babylonjs/core/Materials/effect";
import type { PliqueAJourClutchSpec, PliqueAJourConfig } from "./types";

export const ENAMEL_PLIQUE_SHADER_NAME = "enamelPinPliqueAJourStudio";

export const ENAMEL_PLIQUE_ATTRIBUTES = ["position", "normal", "uv2"] as const;

export const ENAMEL_PLIQUE_SAMPLERS = [
  "reflectionTex",
  "inkTex",
  "frontTex",
  "backTex",
  "dataTex",
  "glassTex"
] as const;

export const ENAMEL_PLIQUE_UNIFORMS = [
  "world",
  "worldViewProjection",
  "cameraPosition",
  "broochScale",
  "unitsPerBlenderUnit",
  "uvSpan",
  "bodyParams",
  "windowParams",
  "clutch0",
  "clutch1",
  "clutch2",
  "clutch3",
  "reflectionSpecularScale",
  "reflectionSrgb",
  "reflectionMipScale",
  "reflectionMipBias",
  "reflectionCubeSize",
  "reflectionLodGenerationScale",
  "backlightPower",
  "lampPosition",
  "outputLinear"
] as const;

export type ResolvedPliqueAJourConfig = {
  unitsPerBlenderUnit: number;
  uvSpan: readonly [number, number];
  halfThickness: number;
  heightDecode: readonly [number, number];
  windowPlanes: readonly [number, number];
  reliefBounds: readonly [number, number];
  clutches: readonly PliqueAJourClutchSpec[];
  backlightPower: number;
  lampPosition: number;
};

export const DEFAULT_PLIQUE_A_JOUR_CONFIG: ResolvedPliqueAJourConfig = {
  unitsPerBlenderUnit: 165,
  uvSpan: [520, 740],
  halfThickness: 10,
  heightDecode: [255 / 13.75, -5],
  windowPlanes: [6.5, 11.79],
  reliefBounds: [9.2, -6.2],
  clutches: [],
  backlightPower: 1,
  lampPosition: 0
};

export function resolvePliqueAJourConfig(config?: PliqueAJourConfig): ResolvedPliqueAJourConfig {
  return {
    unitsPerBlenderUnit: config?.unitsPerBlenderUnit ?? DEFAULT_PLIQUE_A_JOUR_CONFIG.unitsPerBlenderUnit,
    uvSpan: config?.uvSpan ?? DEFAULT_PLIQUE_A_JOUR_CONFIG.uvSpan,
    halfThickness: config?.halfThickness ?? DEFAULT_PLIQUE_A_JOUR_CONFIG.halfThickness,
    heightDecode: config?.heightDecode ?? DEFAULT_PLIQUE_A_JOUR_CONFIG.heightDecode,
    windowPlanes: config?.windowPlanes ?? DEFAULT_PLIQUE_A_JOUR_CONFIG.windowPlanes,
    reliefBounds: config?.reliefBounds ?? DEFAULT_PLIQUE_A_JOUR_CONFIG.reliefBounds,
    clutches: (config?.clutches ?? DEFAULT_PLIQUE_A_JOUR_CONFIG.clutches).slice(0, 4),
    backlightPower: config?.backlightPower ?? DEFAULT_PLIQUE_A_JOUR_CONFIG.backlightPower,
    lampPosition: config?.lampPosition ?? DEFAULT_PLIQUE_A_JOUR_CONFIG.lampPosition
  };
}

/**
 * Registers the generic Unity HDR ReflectionProbe Plique-à-jour (空窗珐琅) studio shader:
 *   - Samples standard Unity 6-face linear HDR cubemap samplerCube reflectionTex
 *     (ReflectionProbe_BroochStudio.exr) with texture-normal Specular AA and studio catchlights
 *   - Fully parameterized via uniforms for arbitrary silhouette shapes, aspect ratios (uvSpan),
 *     body thicknesses (bodyParams / windowParams), up to 4 back pin clutches (clutch0..clutch3),
 *     and arbitrary 3D raised bosses/embossings marked via vertex attributes (kind == 4 / item > 0)
 *   - Traces two-interface glass enamel refraction (ior = 1.52) using continuous glass meniscus
 *     slopes (glassTex), signed-distance window aperture coverage (dataTex), Beer-Lambert color
 *     absorption, rear clutch backlight occlusion, and fixed studio rear softbox illumination
 */
export function registerPliqueAJourShader() {
  Effect.ShadersStore[`${ENAMEL_PLIQUE_SHADER_NAME}VertexShader`] = `
precision highp float;

attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv2;

uniform mat4 world;
uniform mat4 worldViewProjection;
uniform float broochScale;
uniform float unitsPerBlenderUnit;

varying vec3 vBadgePos;
varying vec3 vBadgeLocalNormal;
varying vec3 vWorldPosition;
varying float vKind;
varying float vItem;

void main(void) {
  // Recover right-handed badge coordinates (+X right, +Y up, +Z front) from ENBP space.
  float invScale = unitsPerBlenderUnit / max(broochScale, 1.0e-5);
  vBadgePos = vec3(position.x, position.y, -position.z) * invScale;
  vBadgeLocalNormal = normalize(vec3(normal.x, normal.y, -normal.z));
  vWorldPosition = (world * vec4(position, 1.0)).xyz;
  vKind = uv2.x;
  vItem = uv2.y;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}`;

  Effect.ShadersStore[`${ENAMEL_PLIQUE_SHADER_NAME}FragmentShader`] = `
#extension GL_EXT_shader_texture_lod : enable
#extension GL_OES_standard_derivatives : enable
precision highp float;

varying vec3 vBadgePos;
varying vec3 vBadgeLocalNormal;
varying vec3 vWorldPosition;
varying float vKind;
varying float vItem;

uniform mat4 world;
uniform vec3 cameraPosition;
uniform vec2 uvSpan;
uniform vec4 bodyParams;   // (halfThickness, heightScale, heightOffset, frontMinZ)
uniform vec4 windowParams; // (frontExitDepth, backExitZ, backMaxZ, reserved)
uniform vec4 clutch0;      // (x, y, radius, enabled)
uniform vec4 clutch1;
uniform vec4 clutch2;
uniform vec4 clutch3;
uniform float reflectionSpecularScale;
uniform float reflectionSrgb;
uniform float reflectionMipScale;
uniform float reflectionMipBias;
uniform float reflectionCubeSize;
uniform float reflectionLodGenerationScale;
uniform float backlightPower;
uniform float lampPosition;
uniform float outputLinear;

uniform samplerCube reflectionTex;
uniform sampler2D inkTex;
uniform sampler2D frontTex;
uniform sampler2D backTex;
uniform sampler2D dataTex;
uniform sampler2D glassTex;

float sat(float a) {
  return clamp(a, 0.0, 1.0);
}

float sq(float a) {
  return a * a;
}

float bar(float x, float center, float radius, float blur) {
  return 1.0 - smoothstep(radius - blur, radius + blur, abs(x - center));
}

float lob(vec3 r, vec3 a, float s) {
  vec3 g = r - normalize(a);
  return exp2(-dot(g, g) * s);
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

float refSpan() {
  return max(max(uvSpan.x, uvSpan.y), 1.0);
}

vec2 tile(vec2 p) {
  return clamp(vec2(p.x / max(uvSpan.x, 1.0), -p.y / max(uvSpan.y, 1.0)) + 0.5, vec2(0.0005), vec2(0.9995));
}

vec4 coat(vec2 p, bool front, float lod) {
  vec2 uv = tile(p);
  return front ? texture2DLodEXT(frontTex, uv, lod) : texture2DLodEXT(backTex, uv, lod);
}

float frontZAt(vec2 xy) {
  float h = texture2DLodEXT(frontTex, tile(xy), 0.0).a * bodyParams.y + bodyParams.z;
  return bodyParams.x + h;
}

float backZAt(vec2 xy) {
  float h = texture2DLodEXT(backTex, tile(xy), 0.0).a * bodyParams.y + bodyParams.z;
  return -(bodyParams.x + h);
}

vec3 decodeNormal(vec2 encoded) {
  vec2 v = (encoded * 255.0 - 128.0) / 127.0;
  return vec3(v, sqrt(max(0.006, 1.0 - dot(v, v))));
}

vec3 srgbToLinear(vec3 color) {
  vec3 c = max(color, vec3(0.0));
  vec3 lo = c / 12.92;
  vec3 hi = pow((c + vec3(0.055)) / 1.055, vec3(2.4));
  return mix(lo, hi, step(vec3(0.04045), c));
}

float unityPerceptualRoughnessToMipmapLevel(float perceptualRoughness) {
  float r = clamp(perceptualRoughness, 0.0, 1.0);
  float unityRoughness = r * (1.7 - 0.7 * r);
  float unityMip = unityRoughness * reflectionMipScale;
  float prefilteredAlpha = max(r * r, 0.0005);
  float prefilteredMip = max(log2(max(reflectionCubeSize * prefilteredAlpha, 1.0)) * reflectionLodGenerationScale, 0.0);
  return clamp(max(unityMip, prefilteredMip) + reflectionMipBias, 0.0, reflectionMipScale);
}

vec3 sampleReflectionProbe(vec3 rayWorldBjs, float perceptualRoughness) {
  vec3 dir = normalize(rayWorldBjs);
  float mipLevel = unityPerceptualRoughnessToMipmapLevel(perceptualRoughness);
  vec3 raw = textureCubeLodEXT(reflectionTex, dir, mipLevel).rgb;
  vec3 lin = mix(raw, srgbToLinear(raw), reflectionSrgb);
  return lin * reflectionSpecularScale;
}

// Unified HDR ReflectionProbe studio sampling calibrated for luminous 18K gold wires,
// deep vitreous glass, matte brass backplates, and charcoal rubber clutches.
// Screen-space aaRough widens both the cubemap mip filter and analytical studio lobes so
// thin curved cloisonne wire bevels stay silky-smooth without dotted aliasing.
vec3 studioEnv(vec3 R, vec3 pos, float rough, float aaRough) {
  float span = refSpan();
  vec3 r = normalize(R + pos / (span * 1.95));
  float b = rough + aaRough * 0.65 + 0.006;
  float probeRough = clamp(max(rough * 2.15 + 0.04, aaRough * 1.15), 0.04, 0.88);
  vec3 rayBjs = vec3(r.x, r.y, -r.z);
  vec3 probe = max(sampleReflectionProbe(rayBjs, probeRough), vec3(0.0));

  float pLum = dot(probe, vec3(0.2126729, 0.7151522, 0.072175));
  float gain = mix(0.32, 0.54, smoothstep(0.6, 3.8, pLum));
  vec3 rgb = probe * gain;
  rgb = rgb / (vec3(1.0) + rgb * 0.08);
  rgb *= mix(vec3(0.95, 0.96, 1.02), vec3(1.04, 0.98, 0.90), smoothstep(0.35, -0.45, r.y));
  float h = r.y - 0.37 * r.x - 0.10 * r.z;
  float angle = atan(r.x, r.z) - 0.24 * r.y;
  float flagStrength = 0.62 * (1.0 - smoothstep(0.08, 0.34, aaRough) * 0.68);
  rgb *= 1.0 - flagStrength * bar(h, -0.075, 0.072, b + 0.03) * bar(angle, 0.28, 1.35, 0.32);

  rgb += vec3(1.07, 1.0, 0.89) * (
    10.5 * lob(r, vec3(-0.60, 0.71, 0.82), 158.0 / (1.0 + 24.0 * b)) +
    4.8 * lob(r, vec3(0.86, 0.32, -0.50), 131.0 / (1.0 + 27.0 * b))
  ) / (1.0 + 10.0 * b);
  rgb += vec3(0.88, 0.96, 1.0) * (
    4.0 * lob(r, vec3(-0.52, -0.40, -0.63), 129.0 / (1.0 + 18.0 * b))
  ) / (1.0 + 9.0 * b);
  return rgb;
}

vec3 film(vec3 c) {
  c = max(vec3(0.0), c);
  vec3 soft = 0.66 + (c - 0.66) / (1.0 + max(c - 0.66, vec3(0.0)) / 0.385);
  return pow(mix(c, soft, step(vec3(0.66), c)), vec3(0.475));
}

// Soft rear backlight diffuser sampled by refracted rays through pierced stained-glass cells.
vec3 softbox(vec2 q) {
  q /= (refSpan() * 0.973);
  float s = q.x - 0.37 * q.y - 0.36 * lampPosition;
  float stripe = bar(s, 0.0, 0.145, 0.092) + 0.55 * bar(s, 0.225, 0.032, 0.055);
  // Gentler radial falloff compensates for the 42-deg viewer FOV so outer stained-glass cells stay luminous.
  float spot = exp(-2.15 * sq(length(q * vec2(1.0, 0.84) - vec2(0.11 * lampPosition, -0.06))));
  return spot * vec3(0.62, 0.74, 0.93) + stripe * vec3(1.0, 0.935, 0.77) * spot * 1.82;
}

// Generic back-clutch occlusion helpers (supports 0..4 arbitrary clutches).
float clutchApertureFactor(vec2 stopXY, vec4 c) {
  if (c.w < 0.5) return 1.0;
  float r = max(c.z, 1.0);
  float d = length(stopXY - c.xy);
  return smoothstep(r - 3.0, r + 2.0, d);
}

float clutchBackplateAo(vec2 xy, vec2 keyXY, vec4 c) {
  if (c.w < 0.5) return 1.0;
  vec2 p2 = xy - c.xy;
  float r = max(c.z, 1.0);
  float gap = max(0.0, length(p2) - r);
  float shade = exp(-gap / (r * 0.28));
  float castDist = length(p2 + keyXY * (r * 0.91));
  return clamp(1.0 - 0.68 * shade - 0.31 * (1.0 - smoothstep(r * 0.37, r * 1.23, castDist)), 0.05, 1.0);
}

vec4 nearestClutch(vec2 xy) {
  vec4 best = vec4(xy, 43.0, 0.0);
  float bestDist = 1.0e9;
  if (clutch0.w > 0.5) {
    float d0 = length(xy - clutch0.xy);
    if (d0 < bestDist) { bestDist = d0; best = clutch0; }
  }
  if (clutch1.w > 0.5) {
    float d1 = length(xy - clutch1.xy);
    if (d1 < bestDist) { bestDist = d1; best = clutch1; }
  }
  if (clutch2.w > 0.5) {
    float d2 = length(xy - clutch2.xy);
    if (d2 < bestDist) { bestDist = d2; best = clutch2; }
  }
  if (clutch3.w > 0.5) {
    float d3 = length(xy - clutch3.xy);
    if (d3 < bestDist) { bestDist = d3; best = clutch3; }
  }
  return best;
}

// Glass/air interface normal baked strictly from continuous front & back enamel profiles (glassTex).
vec3 windowNormal(vec2 xy, bool front, float lod) {
  vec4 slopes = texture2DLodEXT(glassTex, tile(xy), max(lod - 1.0, 0.0));
  vec2 slope = ((front ? slopes.rg : slopes.ba) * 255.0 - 128.0) / 480.0;
  return normalize(vec3(slope, front ? 1.0 : -1.0));
}

float windowDistance(vec2 xy, bool front) {
  vec2 field = texture2DLodEXT(dataTex, tile(xy), 1.15).rg;
  return (front ? field.x : field.y) * 28.0 - 12.0;
}

float coverage(float x, float halfWidth) {
  return smoothstep(-halfWidth, halfWidth, x);
}

vec3 throughWindow(vec3 p, vec3 dir, mat3 M, vec3 ink, float fres, float lod, bool front) {
  const float ior = 1.52;
  vec3 inside = refract(dir, windowNormal(p.xy, front, lod), 1.0 / ior);
  float thickness = front ? (p.z + windowParams.x) : (windowParams.y - p.z);
  float pathLength = max(thickness, 0.5) / max(0.42, abs(inside.z));
  vec3 farPoint = p + inside * pathLength;

  // At the second interface the normal points back into the enamel.
  vec3 oppNormal = -windowNormal(farPoint.xy, !front, lod);
  float exitCos = dot(inside, oppNormal);
  float k = 1.0 - ior * ior * (1.0 - sq(exitCos));
  float escape = smoothstep(0.0, 0.13, k);
  vec3 outgoing = refract(inside, oppNormal, ior);
  vec3 rayMix = mix(dir, outgoing, 0.56 * escape);

  // Aperture depth and soft penumbra of the finite rear backlight.
  float farDist = windowDistance(farPoint.xy, !front);
  float aperture = coverage(farDist, front ? 4.15 : 3.0);
  float midA = windowDistance(mix(p.xy, farPoint.xy, 0.33), true);
  float midB = windowDistance(mix(p.xy, farPoint.xy, 0.67), true);
  aperture *= coverage(min(midA, midB), 2.3);
  aperture *= smoothstep(0.04, 0.52, abs(dir.z));
  if (front) {
    vec2 beyond = farPoint.xy + rayMix.xy * 3.6 / max(0.13, abs(rayMix.z));
    aperture *= mix(1.0, coverage(windowDistance(beyond, false), 4.4), 0.64);
    vec2 stopXY = farPoint.xy + rayMix.xy * 13.0 / max(0.13, abs(rayMix.z));
    aperture *= clutchApertureFactor(stopXY, clutch0);
    aperture *= clutchApertureFactor(stopXY, clutch1);
    aperture *= clutchApertureFactor(stopXY, clutch2);
    aperture *= clutchApertureFactor(stopXY, clutch3);
  }

  float screenZ = -refSpan() * 0.34;
  vec3 worldOut = M * farPoint;
  vec3 rayWorld = M * rayMix;
  vec2 screenPoint = worldOut.xy + rayWorld.xy * ((worldOut.z - screenZ) / max(0.29, -rayWorld.z));
  vec3 light = softbox(screenPoint);

  vec3 tint = clamp(pow(max(ink, vec3(0.001)), vec3(1.56)) * 0.95, vec3(0.006), vec3(0.96));
  vec3 absorption = -log(tint) / 18.0;
  vec3 atten = exp(-absorption * pathLength);
  float F = 0.04258 + 0.95742 * fres;
  float clearPath = aperture * mix(0.42, 1.0, escape);
  vec3 transmitted = (vec3(0.31, 0.31, 0.33) + backlightPower * (light * 1.66 + vec3(0.18, 0.21, 0.25))) * atten;
  return transmitted * clearPath * (1.0 - F) * (1.0 - 0.044);
}

// Fine inward heightfield POM on front cloisonne relief.
vec3 traceFrontRelief(vec3 pStart, vec3 dir) {
  float z0 = frontZAt(pStart.xy);
  if (pStart.z <= z0 + 0.04 || dir.z >= -0.02) {
    return vec3(pStart.xy, z0);
  }
  float maxDz = max(0.0, pStart.z - bodyParams.w);
  float maxT = min(maxDz / max(-dir.z, 0.24), max(maxDz * 4.0, 4.0));
  float dt = maxT / 20.0;
  float prevT = 0.0;
  float curT = 0.0;
  bool hit = false;

  for (int i = 1; i <= 20; i++) {
    curT = dt * float(i);
    vec3 q = pStart + dir * curT;
    if (q.z <= frontZAt(q.xy)) {
      hit = true;
      break;
    }
    prevT = curT;
  }

  if (!hit) {
    vec3 qEnd = pStart + dir * maxT;
    return vec3(qEnd.xy, frontZAt(qEnd.xy));
  }

  float lo = prevT;
  float hi = curT;
  for (int k = 0; k < 4; k++) {
    float mid = 0.5 * (lo + hi);
    vec3 q = pStart + dir * mid;
    if (q.z <= frontZAt(q.xy)) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  vec3 pHit = pStart + dir * hi;
  return vec3(pHit.xy, frontZAt(pHit.xy));
}

// Fast inward heightfield POM on back recessed stained-glass windows.
vec3 traceBackRelief(vec3 pStart, vec3 dir) {
  float z0 = backZAt(pStart.xy);
  if (z0 <= pStart.z + 0.045 || dir.z <= 0.02) {
    return vec3(pStart.xy, z0);
  }
  float maxDz = max(0.0, windowParams.z - pStart.z);
  float maxT = min(maxDz / max(dir.z, 0.24), max(maxDz * 4.2, 4.0));
  float dt = maxT / 12.0;
  float prevT = 0.0;
  float curT = 0.0;
  bool hit = false;

  for (int i = 1; i <= 12; i++) {
    curT = dt * float(i);
    vec3 q = pStart + dir * curT;
    if (q.z >= backZAt(q.xy)) {
      hit = true;
      break;
    }
    prevT = curT;
  }

  if (!hit) {
    vec3 qEnd = pStart + dir * maxT;
    return vec3(qEnd.xy, backZAt(qEnd.xy));
  }

  float lo = prevT;
  float hi = curT;
  for (int k = 0; k < 4; k++) {
    float mid = 0.5 * (lo + hi);
    vec3 q = pStart + dir * mid;
    if (q.z >= backZAt(q.xy)) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  vec3 pHit = pStart + dir * hi;
  return vec3(pHit.xy, backZAt(pHit.xy));
}

vec3 rubberLight(vec3 p, vec3 nLocal, vec3 view, mat3 M, float aaRough) {
  vec3 w = M * p;
  vec3 N = normalize(M * nLocal);
  vec3 R = reflect(-view, N);
  float grain = hash21(floor((p.xy + vec2(0.31, p.z * 0.93)) * 0.98));
  float f = pow(1.0 - sat(dot(view, N)), 4.0);
  float diff = 0.4 + 0.41 * sat(dot(N, normalize(vec3(-0.6, 1.0, 0.35)))) + 0.21 * N.y;

  vec4 c = nearestClutch(p.xy);
  float r = max(c.z, 1.0);
  float d = c.w > 0.5 ? length(p.xy - c.xy) : 0.0;
  float depth = -p.z - bodyParams.x;
  float ao = smoothstep(-3.0, 17.0, depth) * (0.63 + 0.37 * smoothstep(r * 0.44, r * 1.02, d));
  vec3 li = studioEnv(R, w, 0.18, aaRough);
  return film(ao * (vec3(0.013, 0.013, 0.015) * diff + li * (0.032 + 0.16 * f)) * (0.87 + 0.23 * grain));
}

vec3 enamelLight(vec3 p, vec3 dir, vec3 view, mat3 M, mat3 MT, float px, float aaRough, bool isBevelSide, vec3 geomLocalN) {
  bool front = isBevelSide ? (geomLocalN.z > 0.0) : (p.z > 0.0);
  vec2 uv = tile(p.xy);
  float lod = max(0.0, log2(max(px, 0.20) * 1.35 / (0.63 + 0.37 * abs(dir.z))));
  vec4 s = coat(p.xy, front, lod);
  vec3 data = texture2DLodEXT(dataTex, uv, lod).rgb;
  vec3 ink = texture2DLodEXT(inkTex, uv, lod).rgb;
  vec3 n = decodeNormal(s.xy);
  n.z *= front ? 1.0 : -1.0;
  float gold = s.b;

  float side = 0.0;
  if (isBevelSide) {
    // True 3D outer silhouette bevel & vertical side wall for arbitrary badge contours
    side = sat(length(geomLocalN.xy));
    n = geomLocalN;
    gold = 1.0;
  }

  // Screen-space specular AA on the actual decoded texture/bevel normal (before micro-grain)
  // so curved thin gold cloisonne wire ridges stay silky-smooth instead of speckling.
  vec3 NBase = normalize(M * n);
  vec3 RBase = reflect(-view, NBase);
  vec3 dNdx = dFdx(NBase);
  vec3 dNdy = dFdy(NBase);
  float texNormalVar = max(dot(dNdx, dNdx), dot(dNdy, dNdy));
  vec3 dRdx = dFdx(RBase);
  vec3 dRdy = dFdy(RBase);
  float texRayVar = max(dot(dRdx, dRdx), dot(dRdy, dRdy));
  float specAa = max(aaRough, sqrt(clamp(max(texNormalVar * 0.62, texRayVar * 0.24), 0.0, 0.36)));

  float back = front ? 0.0 : (1.0 - side);
  vec2 gr = p.xy + vec2(p.z * 0.67, p.z * 0.92);
  float grainNyquist = 1.0 - smoothstep(0.35, 1.05, px);
  vec2 grain = (vec2(noise(gr * 1.74), noise(gr * 1.72 + 29.2)) - 0.5) * mix(grainNyquist, 1.0, back * 0.6);
  vec2 fine = vec2(noise(gr * 0.172), noise(gr * 0.158 + 15.4)) - 0.5;
  vec2 warp = vec2(noise(gr * 0.021), noise(gr * 0.018 + 31.3)) - 0.5;
  float edge = sat(((front ? data.r : data.g) * 28.0 - 12.0) / 16.0);

  float micro = 0.006 + 0.018 * gold + back * (0.032 + 0.144 * gold);
  vec2 variation = grain * micro + fine * (0.012 + 0.023 * back) + warp * (0.026 + 0.019 * back);
  n = normalize(n + vec3(variation, 0.0));

  vec3 N = normalize(M * n);
  vec3 w = M * p;
  float nv = sat(dot(N, view));
  vec3 R = reflect(-view, N);
  float rough = 0.012 + 0.034 * gold + back * (0.082 + 0.08 * gold);
  vec3 env = studioEnv(R, w, rough, specAa);
  float fres = pow(1.0 - nv, 5.0);

  vec3 key = normalize(vec3(-0.62, 0.94, 0.91));
  vec3 fill = normalize(vec3(0.87, 0.24, -0.68));
  float diff = 0.29 + 0.62 * sat(dot(N, key)) + 0.56 * sat(dot(N, fill)) + 0.24 * sat(N.y);

  float ao = 1.0;
  if (!front && !isBevelSide) {
    vec3 k = MT * key;
    ao = min(ao, clutchBackplateAo(p.xy, k.xy, clutch0));
    ao = min(ao, clutchBackplateAo(p.xy, k.xy, clutch1));
    ao = min(ao, clutchBackplateAo(p.xy, k.xy, clutch2));
    ao = min(ao, clutchBackplateAo(p.xy, k.xy, clutch3));
  }

  float metalRough = back * 0.93;
  vec3 brass = mix(vec3(0.97, 0.632, 0.234), vec3(0.76, 0.49, 0.195), metalRough);
  vec3 metal = brass * (0.024 + 0.017 * diff + metalRough * (0.159 + 0.16 * diff)) +
    mix(brass, vec3(1.0), fres * 0.68) * env * (0.91 - 0.51 * metalRough);
  metal *= 1.0 - 0.23 * side;
  if (side > 0.65) {
    metal *= 0.9 + 0.055 * cos(p.z * 0.68);
  }
  metal *= 0.992 + 0.073 * fine.x + 0.048 * grain.y + back * (0.20 * grain.x + 0.052 * fine.y);
  if (front) {
    // Detect flat antique/oxidized gold plateaus (data.b ~ 0.5) via derivative gating so
    // bilinear transitions across opaque/translucent borders never smudge gold wires anywhere.
    float antiqueMetal = bar(data.b, 0.5, 0.09, 0.08) * (1.0 - smoothstep(0.10, 0.28, fwidth(data.b)));
    metal *= mix(1.0, 0.58, antiqueMetal);
    metal *= 0.67 + 0.33 * smoothstep(bodyParams.x + 1.0, bodyParams.x + 2.7, p.z + side * 20.0);
  }

  vec3 base = pow(max(ink, vec3(0.001)), vec3(2.16));
  float tr = smoothstep(0.55, 0.93, data.b);
  float inner = 1.0 - smoothstep(0.0, 0.27, edge);
  float transmission = 0.83 + 0.23 * diff + 0.11 * sat(dot(-N, fill));
  transmission += 0.14 * warp.y + 0.042 * fine.x + 0.07 * sin(p.y * 0.022 + p.x * 0.009);
  float ring = exp(-sq((edge - 0.29) / 0.195));
  transmission += ring * (0.24 + back * 0.20) * (0.6 + dot(N, key) * 0.51);
  transmission *= 1.0 - (0.43 + 0.23 * back) * inner;

  float light = transmission * (0.38 + 0.14 * back);
  light *= 0.77 + 0.32 * sat(0.59 + 0.77 * n.y - 0.52 * n.x + 0.3 * sin(0.056 * p.y) + 0.28 * sin(0.043 * p.x));
  light *= 0.80 + 0.20 * sat(dot(N, view));

  vec3 vitreous = mix(base * (0.54 + 0.43 * diff), base * light, tr);
  vitreous += 0.014 * vec3(0.59, 0.58, 0.39) * tr * sat(-N.y + 0.31);
  if (tr > 0.01 && gold < 0.995) {
    vitreous += tr * throughWindow(p, dir, M, ink, fres, lod, front);
  }
  // Suppress broad front-ceiling milky haze on dielectric glass while preserving crisp
  // grazing Fresnel reflections and studio softbox glints so deep jewel tones stay crystal clear.
  float envLum = dot(env, vec3(0.2126729, 0.7151522, 0.072175));
  vec3 glassEnv = env * mix(0.18, 0.92, smoothstep(0.65, 2.8, envLum));
  vitreous += glassEnv * (0.024 + 0.006 * back + 0.58 * fres) * (0.91 + 0.36 * inner);
  vitreous += ring * tr * vec3(0.018, 0.007, 0.002);

  vec3 Ns = normalize(vec3(n.xy * 1.13, n.z));
  vec3 H = normalize(reflect(-view, M * Ns) + w / (refSpan() * 2.38));
  // Preserve full crisp wet-glass dome catchlights across enamel cells; soften only at wire seams.
  float seamDamp = 1.0 - smoothstep(0.08, 0.32, texNormalVar) * 0.45;
  float flashExp = 1.0 / (1.0 + texNormalVar * 3.0);
  float pinExp = 1.0 / (1.0 + texNormalVar * 5.0);
  float flash = lob(H, vec3(-0.36, 0.53, 0.97), 337.0 * flashExp) + 0.56 * lob(H, vec3(0.54, 0.31, 0.91), 224.0 * flashExp);
  flash += 0.81 * lob(H, vec3(-0.94, 0.43, -0.44), 367.0 * flashExp) + 0.62 * lob(H, vec3(0.78, -0.40, -0.48), 524.0 * flashExp);
  flash += 0.44 * lob(H, vec3(0.28, -0.69, 0.42), 355.0 * flashExp);
  vitreous += vec3(1.09, 1.03, 0.94) * flash * seamDamp * (1.0 - back * 0.83) * (1.0 - smoothstep(0.5, 0.79, edge)) * 2.18;

  float pinLight = lob(H, vec3(-0.24, 0.29, 1.0), 1450.0 * pinExp) + 0.60 * lob(H, vec3(0.27, 0.19, 1.0), 1830.0 * pinExp);
  pinLight += 0.56 * lob(H, vec3(-0.39, -0.25, 1.0), 840.0 * pinExp);
  vitreous += pinLight * seamDamp * (1.0 - smoothstep(0.70, 1.0, edge)) * (1.0 - back * 0.89) * 1.72;
  vitreous *= 1.0 - 0.18 * inner;

  metal += backlightPower * brass * (0.035 + 0.35 * pow(1.0 - nv, 3.0));
  vec3 col = mix(vitreous, metal, gold);
  return film(col * ao);
}

void main(void) {
  vec3 wx = normalize(world[0].xyz);
  vec3 wy = normalize(world[1].xyz);
  vec3 wz = normalize(world[2].xyz);
  mat3 M = mat3(
    vec3( wx.x,  wx.y, -wx.z),
    vec3( wy.x,  wy.y, -wy.z),
    vec3(-wz.x, -wz.y,  wz.z)
  );
  mat3 MT = transposeMat3(M);

  vec3 vBjs = normalize(cameraPosition - vWorldPosition);
  vec3 view = normalize(vec3(vBjs.x, vBjs.y, -vBjs.z));
  vec3 dir = normalize(-MT * view);

  vec3 geomLocalN = normalize(vBadgeLocalNormal);
  vec3 geomWorldN = normalize(M * geomLocalN);
  vec3 dNdx = dFdx(geomWorldN);
  vec3 dNdy = dFdy(geomWorldN);
  float normalVar = max(dot(dNdx, dNdx), dot(dNdy, dNdy));
  float aaRough = sqrt(clamp(normalVar * 0.42, 0.0, 0.22));

  float px = max(length(fwidth(vBadgePos.xy)) * 0.7071, 0.18);

  bool isRubber = (vKind > 2.5 && vKind < 3.5);
  bool isBevelSide = (vKind > 0.5 && vKind < 1.5);
  bool isBackCap = (vKind > 1.5 && vKind < 2.5);
  // Vertex attribute vItem > 0 on non-rubber geometry marks true 3D protruding bosses/embossings
  bool isRaised3D = (vItem > 0.02);

  vec3 srgbOut;
  if (isRubber) {
    srgbOut = rubberLight(vBadgePos, geomLocalN, view, M, aaRough);
  } else {
    vec3 p = vBadgePos;
    if (!isBevelSide && !isRaised3D) {
      p = isBackCap ? traceBackRelief(p, dir) : traceFrontRelief(p, dir);
    }
    srgbOut = enamelLight(p, dir, view, M, MT, px, aaRough, isBevelSide, geomLocalN);
  }

  srgbOut += (hash21(gl_FragCoord.xy) - 0.5) * 0.005;
  vec3 linearForResolve = srgbToLinear(srgbOut);
  gl_FragColor = vec4(mix(srgbOut, linearForResolve, outputLinear), 1.0);
}`;
}

export function getPliqueAJourFragmentShaderSource(): string {
  registerPliqueAJourShader();
  return Effect.ShadersStore[`${ENAMEL_PLIQUE_SHADER_NAME}FragmentShader`];
}
