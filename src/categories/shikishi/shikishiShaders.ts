import { Effect } from "@babylonjs/core/Materials/effect";
import {
  resolveShikishiDimensions,
  type ResolvedShikishiDimensions
} from "./shikishiGeometry";
import type {
  ShikishiArtFit,
  ShikishiArtMode,
  ShikishiBackdropPreset,
  ShikishiConfig,
  ShikishiFoilFinish,
  ShikishiRgb,
  ShikishiSignatureFinish
} from "./types";

export const SHIKISHI_SHADER_NAME = "shikishiCopicBoard";
export const SHIKISHI_BACKDROP_SHADER_NAME = "shikishiStudioBackdrop";

export const SHIKISHI_ATTRIBUTES = ["position", "normal", "uv", "uv2"] as const;

export const SHIKISHI_SAMPLERS = [
  "artTex",
  "penTex",
  "grainTex",
  "flakesTex"
] as const;

export const SHIKISHI_UNIFORMS = [
  "world",
  "worldViewProjection",
  "cameraPosition",
  "unitScale",
  "outputLinear",
  "cardMetrics",
  "artRect",
  "artTexSize",
  "signatureRect",
  "featureFlags",
  "finishParams",
  "backPaperColor"
] as const;

export const SHIKISHI_BACKDROP_ATTRIBUTES = ["position"] as const;
export const SHIKISHI_BACKDROP_SAMPLERS = [] as const;
export const SHIKISHI_BACKDROP_UNIFORMS = [
  "viewportRes",
  "outputLinear",
  "backdropColor",
  "centre",
  "scale",
  "shadowStrength",
  "corner0",
  "corner1",
  "corner2",
  "corner3",
  "rotCol0",
  "rotCol1",
  "rot2z"
] as const;

export type ResolvedShikishiConfig = {
  dimensions: ResolvedShikishiDimensions;
  artMode: ShikishiArtMode;
  artFit: ShikishiArtFit;
  artPaddingMm: number;
  signatureText?: string;
  signatureFont?: string;
  signatureAngleDeg: number;
  signatureScale: number;
  signatureFinish: ShikishiSignatureFinish;
  signatureRect: readonly [number, number, number, number];
  foilFinish: ShikishiFoilFinish;
  backPaperColor: ShikishiRgb;
  backFlakesStrength: number;
  backdropPreset: ShikishiBackdropPreset;
  backdropColor: ShikishiRgb;
  shadowStrength: number;
};

export const DEFAULT_SHIKISHI_SIGNATURE_RECT: readonly [number, number, number, number] = [
  19.0,
  -28.25,
  34.0,
  -28.333333
];

export const DEFAULT_SHIKISHI_BACK_PAPER_COLOR: ShikishiRgb = [1.0, 0.915, 0.666];
export const DEFAULT_SHIKISHI_BACKDROP_COLOR: ShikishiRgb = [0.987, 0.945, 0.956];

export function encodeShikishiSignatureFinish(finish: ShikishiSignatureFinish): number {
  switch (finish) {
    case "silver":
      return 1;
    case "vermilion":
      return 2;
    default:
      return 0;
  }
}

export function encodeShikishiFoilFinish(finish: ShikishiFoilFinish): number {
  return finish === "silver" ? 1 : 0;
}

export function resolveShikishiConfig(config?: ShikishiConfig): ResolvedShikishiConfig {
  const signatureText = config?.signatureText?.trim() || undefined;
  return {
    dimensions: resolveShikishiDimensions(config),
    artMode: config?.artMode ?? "auto",
    artFit: config?.artFit ?? "cover",
    artPaddingMm: Math.min(40, Math.max(0, config?.artPaddingMm ?? 0)),
    signatureText,
    signatureFont: config?.signatureFont?.trim() || undefined,
    signatureAngleDeg: Math.min(35, Math.max(-35, config?.signatureAngleDeg ?? -10.5)),
    signatureScale: Math.min(1.6, Math.max(0.5, config?.signatureScale ?? 1.0)),
    signatureFinish: config?.signatureFinish ?? "gold",
    signatureRect: config?.signatureRect ?? DEFAULT_SHIKISHI_SIGNATURE_RECT,
    foilFinish: config?.foilFinish ?? "gold",
    backPaperColor: config?.backPaperColor ?? DEFAULT_SHIKISHI_BACK_PAPER_COLOR,
    backFlakesStrength: Math.min(2, Math.max(0, config?.backFlakesStrength ?? 1.0)),
    backdropPreset: config?.backdropPreset ?? "solid-pink",
    backdropColor: config?.backdropColor ?? DEFAULT_SHIKISHI_BACKDROP_COLOR,
    shadowStrength: Math.min(2, Math.max(0, config?.shadowStrength ?? 1.0))
  };
}

/**
 * Computes cover-fit or contain-fit artwork placement inside the inner foil aperture
 * `[-(hx - rim - pad), +(hx - rim - pad)] × [-(hy - rim - pad), +(hy - rim - pad)]`.
 * Default `"cover"` with `paddingMm = 0` matches `portraitBounds()` from the reference renderer.
 */
export function computeShikishiArtRect(
  dims: ResolvedShikishiDimensions,
  imageWidth: number,
  imageHeight: number,
  fit: ShikishiArtFit = "cover",
  paddingMm = 0
): readonly [number, number, number, number] {
  const safeW = Math.max(1, imageWidth);
  const safeH = Math.max(1, imageHeight);
  const padUnits = Math.max(0, paddingMm) * dims.mm;
  const innerWidth = Math.max(1, 2 * (dims.hx - dims.rim - padUnits));
  const innerHeight = Math.max(1, 2 * (dims.hy - dims.rim - padUnits));
  const scale =
    fit === "contain"
      ? Math.min(innerWidth / safeW, innerHeight / safeH)
      : Math.max(innerWidth / safeW, innerHeight / safeH);
  const w = safeW * scale;
  const h = safeH * scale;
  return [-w * 0.5, h * 0.5, w, -h];
}

const SHARED_SRGB_GLSL = `
vec3 srgbToLinear(vec3 color) {
  vec3 c = clamp(color, vec3(0.0), vec3(1.0));
  vec3 lo = c / 12.92;
  vec3 hi = pow((c + vec3(0.055)) / 1.055, vec3(2.4));
  return mix(lo, hi, step(vec3(0.04045), c));
}
`;

/**
 * Registers both the generalized Copic Shikishi board material shader (compatible with both
 * ready-made glTF 2.0 RH .glb meshes and procedural Babylon LH meshes) and the sakura tabletop
 * studio backdrop shader with live 3-layer perspective-projected SDF drop shadow.
 */
export function registerShikishiShaders(): void {
  Effect.ShadersStore[`${SHIKISHI_BACKDROP_SHADER_NAME}VertexShader`] = `
precision highp float;

attribute vec3 position;

void main(void) {
  gl_Position = vec4(position.xy, 0.9999, 1.0);
}`;

  Effect.ShadersStore[`${SHIKISHI_BACKDROP_SHADER_NAME}FragmentShader`] = `
precision highp float;

uniform vec2 viewportRes;
uniform float outputLinear;
uniform vec3 backdropColor;
uniform vec2 centre;
uniform float scale;
uniform float shadowStrength;
uniform vec2 corner0;
uniform vec2 corner1;
uniform vec2 corner2;
uniform vec2 corner3;
uniform vec3 rotCol0;
uniform vec3 rotCol1;
uniform float rot2z;
${SHARED_SRGB_GLSL}

vec3 halfPlane(vec2 a, vec2 b, float faceSign) {
  vec2 delta = b - a;
  vec2 n = normalize(vec2(delta.y, -delta.x) + vec2(0.000001)) * faceSign;
  return vec3(n, -dot(n, a));
}

void main(void) {
  vec2 res = max(viewportRes, vec2(1.0));
  vec2 xy = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);

  vec2 q = (xy - centre) * vec2(1.0, -1.0) / max(scale, 0.001);
  float faceSign = rot2z >= 0.0 ? 1.0 : -1.0;
  vec3 n0 = halfPlane(corner0, corner1, faceSign);
  vec3 n1 = halfPlane(corner1, corner2, faceSign);
  vec3 n2 = halfPlane(corner2, corner3, faceSign);
  vec3 n3 = halfPlane(corner3, corner0, faceSign);

  float falloff = smoothstep(0.005, 0.18, abs(rot2z));
  float z = clamp((dot(q, rotCol0.xy) * rotCol0.z + dot(q, rotCol1.xy) * rotCol1.z) * 0.028, -0.85, 0.85);
  float soft = 1.06 + z * 0.39;

  float density = 0.0;
  for (int i = 0; i < 3; i++) {
    float amt = i == 0 ? 0.8 : (i == 1 ? 3.7 : 9.4);
    float blur = soft * (i == 0 ? 1.58 : (i == 1 ? 4.75 : 12.0));
    vec3 l = vec3(q - vec2(0.57, -1.0) * amt * soft, 1.0);
    vec2 d = vec2(max(dot(l, n0), dot(l, n2)), max(dot(l, n1), dot(l, n3)));
    float alpha = 1.0 - smoothstep(-blur, blur, length(max(d, 0.0)) + min(max(d.x, d.y), 0.0));
    density += alpha * (i == 0 ? 0.132 : 0.105);
  }

  float shadow = clamp(density * falloff * shadowStrength, 0.0, 1.0);
  vec3 srgb = clamp(backdropColor * (vec3(1.0) - shadow * vec3(0.79, 0.96, 0.97)), vec3(0.0), vec3(1.0));
  vec3 lin = srgbToLinear(srgb);
  gl_FragColor = vec4(mix(srgb, lin, outputLinear), 1.0);
}`;

  Effect.ShadersStore[`${SHIKISHI_SHADER_NAME}VertexShader`] = `
precision highp float;

attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
attribute vec2 uv2;

uniform mat4 world;
uniform mat4 worldViewProjection;
uniform float unitScale;

varying vec3 vLocalPos;
varying vec3 vLocalNormal;
varying vec3 vWorldPosition;
varying float vMaterial;

void main(void) {
  // Automatically adapt to both Babylon LH procedural meshes (det > 0, -Z front) and
  // standard glTF 2.0 RH .glb meshes under Babylon's __root__ Z-flip (det < 0, +Z front).
  float handSign = dot(cross(world[0].xyz, world[1].xyz), world[2].xyz) < 0.0 ? -1.0 : 1.0;
  vLocalPos = vec3(position.x, position.y, -position.z * handSign) / max(unitScale, 1.0e-6);
  vLocalNormal = normalize(vec3(normal.x, normal.y, -normal.z * handSign));
  vWorldPosition = (world * vec4(position, 1.0)).xyz;
  vMaterial = uv2.x;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}`;

  Effect.ShadersStore[`${SHIKISHI_SHADER_NAME}FragmentShader`] = `
#extension GL_OES_standard_derivatives : enable
precision highp float;

varying vec3 vLocalPos;
varying vec3 vLocalNormal;
varying vec3 vWorldPosition;
varying float vMaterial;

uniform mat4 world;
uniform vec3 cameraPosition;
uniform float outputLinear;
uniform vec4 cardMetrics;      // (hx, hy, mm, foilMm)
uniform vec4 artRect;          // (left, top, width, -height)
uniform vec2 artTexSize;       // (width, height) in texels
uniform vec4 signatureRect;    // (left, top, width, -height)
uniform vec4 featureFlags;     // (isColorArt, hasSignature, backFlakesStrength, 0)
uniform vec4 finishParams;     // (signatureFinish: 0=gold 1=silver 2=vermilion, foilFinish: 0=gold 1=silver, 0, 0)
uniform vec3 backPaperColor;

uniform sampler2D artTex;
uniform sampler2D penTex;
uniform sampler2D grainTex;
uniform sampler2D flakesTex;
${SHARED_SRGB_GLSL}

float sat(float p) {
  return clamp(p, 0.0, 1.0);
}

float bell(float x, float width) {
  float f = x / width;
  return exp(-f * f);
}

vec3 toSilverTone(vec3 goldCol) {
  float lum = dot(goldCol, vec3(0.32, 0.56, 0.12));
  return mix(vec3(lum) * vec3(0.95, 0.97, 1.03), vec3(0.96, 0.975, 1.0), 0.12 * sat(lum));
}

vec3 envGold(vec3 r, float rough) {
  // Soft studio boxes, warm bounce, and a darker band below the horizon.
  float h = r.y + 0.255 * r.x + 0.135 * r.z;
  float u = r.x - 0.3 * r.z + 0.18 * r.y;
  float key = bell(h - 0.49, 0.28 + rough * 0.28) * 0.62
            + bell(u + 0.62, 0.20 + rough * 0.32) * 0.47;
  float val = 0.25 + 0.13 * r.y + 0.07 * r.z + key
            + 0.21 * bell(u - 0.68, 0.27)
            - 0.22 * bell(h + 0.39, 0.13 + rough * 0.16);
  float soft = bell(h - 0.30, 0.069 + rough * 0.29) * 0.64
             + bell(h + 0.81, 0.09 + rough * 0.27) * 0.86
             + bell(u + 0.15, 0.082 + rough * 0.28) * 0.70
             + bell(u - 0.93, 0.09 + rough * 0.26) * 0.61;
  vec3 metal = mix(vec3(0.385, 0.196, 0.039), vec3(1.0, 0.74, 0.29), sat(val * 0.94));
  metal = mix(metal, vec3(1.0, 0.938, 0.701), sat((val - 0.88) * 1.3 + soft * 0.77));
  return metal + vec3(0.14, 0.148, 0.21) * max(0.0, soft - 0.57);
}

void main(void) {
  float material = floor(vMaterial + 0.5);

  vec3 wx = normalize(world[0].xyz);
  vec3 wy = normalize(world[1].xyz);
  vec3 wz = normalize(world[2].xyz);
  float handSign = dot(cross(wx, wy), wz) < 0.0 ? -1.0 : 1.0;
  mat3 rot = mat3(
    vec3( wx.x,  wx.y, -wx.z),
    vec3( wy.x,  wy.y, -wy.z),
    vec3(-wz.x, -wz.y,  wz.z) * handSign
  );

  vec3 localPos = vLocalPos;
  vec3 wn = normalize(vLocalNormal);
  vec3 pos = rot * localPos;

  vec3 vBjs = normalize(cameraPosition - vWorldPosition);
  vec3 view = normalize(vec3(vBjs.x, vBjs.y, -vBjs.z));

  float hx = cardMetrics.x;
  float hy = cardMetrics.y;
  float mm = cardMetrics.z;
  float foilMm = cardMetrics.w;

  vec2 p = localPos.xy;
  vec2 ab = abs(p);
  vec2 dist = (vec2(hx, hy) - ab) / mm;

  vec2 tex = p / 27.5;
  bool isFoil = (material == 0.0 || material == 2.0 || material == 3.0);
  if (isFoil) {
    vec2 tangent2 = material == 0.0 ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    float h = localPos.z / mm;
    float sideDistance = dot(dist, tangent2.yx);
    tex = vec2(dot(p, tangent2) / mm, h + sign(h) * sideDistance) / 29.0;
  }

  vec3 fiber = texture2D(grainTex, tex).rgb - 0.5;
  vec3 fine = texture2D(grainTex, tex.yx * 1.91 + vec2(0.23, 0.87)).rgb - 0.5;
  vec3 m = texture2D(grainTex, tex * 0.268).rgb - 0.5;
  vec3 k = texture2D(grainTex, tex * 0.067).rgb - 0.5;
  float fleck = fiber.r * 0.32 + fine.g * 0.19 + m.r * 0.13;

  vec3 finalSrgb;

  if (material >= 4.0) {
    finalSrgb = (material == 4.0 ? vec3(0.64, 0.505, 0.31) : vec3(0.902, 0.820, 0.612)) * (1.0 + 0.15 * m.r);
  } else if (isFoil) {
    float isVertical = material == 2.0 ? 1.0 : 0.0;
    vec3 normal = wn;
    vec3 tangent = vec3(1.0 - isVertical, isVertical, 0.0);
    float t = dot(p, tangent.xy) / mm;
    float edge = mix(dist.y, dist.x, isVertical);
    float endDistance = mix(dist.x, dist.y, isVertical);
    float height = localPos.z / mm;
    float side = smoothstep(0.05, 0.92, 1.0 - abs(normal.z));
    float corner = 1.0 - smoothstep(0.03, max(0.2, foilMm - 0.16), endDistance);
    float overlap = (1.0 - isVertical) * (1.0 - smoothstep(max(0.1, foilMm - 0.18), foilMm + 0.17, endDistance));
    float across = height + sign(height) * edge;
    float shift = 0.015 * sin(t * 0.66 + height * 2.7)
                + 0.019 * k.r
                + 0.014 * m.b
                + 0.035 * sin(t * 0.23 + height * 3.9);

    vec3 longGrain = texture2D(grainTex, vec2(t * 0.00089, (across + shift) * 0.029)).rgb - 0.5;
    vec3 wrinkle = texture2D(grainTex, vec2(t * 0.00194, (across + shift) * 0.012)).rgb - 0.5;
    vec3 micro = texture2D(grainTex, vec2(t * 0.011, across * 0.041)).rgb - 0.5;

    float emboss = longGrain.r * 0.12 + wrinkle.r * 0.14 + micro.g * 0.11 + 0.045 * fiber.g;
    float small = 0.48 * wrinkle.g + 0.4 * m.r + 0.22 * k.b;
    float waviness = sin(0.14 * t + 0.94 * height) * 0.012
                   + sin(0.71 * t + 1.48 * height) * 0.015
                   + 0.047 * small;
    vec3 acrossDir = normalize(cross(tangent, normal) + vec3(0.000001));
    float pinch = corner * (0.34 * wrinkle.b + 0.22 * micro.r + 0.08 * sin(9.0 * edge + height + t * 6.0 + 0.7 * k.r));
    vec3 n = normalize(rot * (normal + tangent * (0.42 * emboss + pinch) + acrossDir * (waviness + 0.77 * emboss + pinch)));

    vec3 r = reflect(-view, n);
    vec3 reflet = envGold(r, 0.25);
    float s = sign(mix(p.y, p.x, isVertical));
    float facing = dot(rot * vec3(isVertical * s, (1.0 - isVertical) * s, 0.0), view);
    float exposure = smoothstep(-0.45, 0.63, facing);
    float diffuse = dot(n, normalize(vec3(-0.18, 0.40, 0.86)));
    float pool = bell(r.x + 0.48 * r.y - 0.29, 0.64) * 0.48
               + 0.38 * bell(r.x - 0.31 * r.y + 0.92, 0.53);
    float shine = sat(0.36 + 0.28 * diffuse + 0.24 * exposure + 0.22 * pool + 0.05 * sin(t * 0.21));
    vec3 leaf = mix(vec3(0.693, 0.38, 0.092), vec3(0.99, 0.81, 0.39), shine);
    vec3 surface = mix(leaf, reflet, 0.32);
    surface += vec3(0.11, 0.095, 0.05) * pool;
    surface += vec3(0.02, 0.05, 0.10) * bell(r.y + 0.42 * r.x - 0.52, 0.43) * exposure;
    surface += vec3(0.05, 0.054, 0.034) * sin(t * 0.062 + 0.67) * sin(t * 0.10 + 1.0);

    // Compressed layers of the paperboard show subtly through the thin foil, using a cohesive
    // gold-leaf tone with the folded face so oblique angles stay unified rather than dark orange.
    float fold = height + shift * 0.69;
    float layer = bell(fold - 0.55, 0.046) + 0.50 * bell(fold + 0.735, 0.048);
    float shade = bell(fold - 0.65, 0.077) + 0.51 * bell(fold + 0.626, 0.084);
    float wallShine = sat(0.32 + 0.24 * diffuse + 0.36 * exposure + 0.18 * pool);
    vec3 wallLeaf = mix(vec3(0.78, 0.49, 0.14), vec3(0.99, 0.79, 0.37), wallShine);
    vec3 wall = mix(wallLeaf, reflet, 0.30);
    wall += vec3(0.15, 0.165, 0.145) * (layer - shade);
    wall += vec3(0.048, 0.038, 0.016) * sin(3.0 * height - 1.1);
    wall *= 0.90 + 0.11 * diffuse + 0.09 * exposure + 0.09 * longGrain.g + 0.058 * wrinkle.g + 0.044 * micro.g;
    wall += vec3(0.08, 0.068, 0.035) * pool + 0.10 * small;

    vec3 base = mix(surface, wall, side);
    float folded = bell(abs(normal.z) - 0.56, 0.29);
    base = mix(base, vec3(1.0, 0.92, 0.62), sat(0.42 * folded + 0.24 * pool * folded + 0.14 * layer * side));
    base += vec3(0.16, 0.115, 0.038) * bell(abs(height) - 0.905, 0.043) * (1.0 - smoothstep(0.03, 0.27, edge));
    base *= 1.0 + 0.055 * longGrain.r + 0.061 * wrinkle.r + 0.053 * micro.r + fleck * 0.24;

    // Horizontal strip laps cleanly over the vertical strip with a subtle contact hairline shadow.
    float joint = dist.y - foilMm;
    base *= 1.0 - isVertical * 0.29 * bell(joint - 0.01, 0.069);
    base += 0.095 * overlap * bell(edge - max(0.06, foilMm - 0.06), 0.06);
    base += corner * (0.095 * m.g + 0.20 * wrinkle.r + 0.08 * k.r);
    base -= 0.14 * corner * bell(height - 0.805, 0.109);
    if (material == 3.0) {
      base = mix(base, vec3(0.84, 0.56, 0.18), 0.16) * (0.94 + 0.12 * wrinkle.g);
    }
    if (finishParams.y > 0.5) {
      base = toSilverTone(base);
    }
    finalSrgb = base;
  } else {
    vec2 uv = (p - artRect.xy) / artRect.zw;
    vec3 n = rot * wn;
    float illuminance = 0.884 + 0.097 * dot(n, normalize(vec3(-0.35, 0.64, 0.93))) + 0.021 * n.z;
    illuminance += 0.021 * (pos.y / 68.0 - pos.x / 60.0) - 0.015 * pow(length(p) / 86.0, 2.0);
    float grainLevel = dot(fiber, vec3(0.045, 0.016, 0.225)) + fine.r * 0.036 + m.g * 0.013 + k.r * 0.008;
    float lip = min(dist.x, dist.y) - foilMm;
    float bevel = 1.0 - 0.096 * exp(-max(lip, 0.0) * 14.0);

    vec3 result;
    if (material > 0.0) {
      bool outOfArt = any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)));
      vec4 rawArt = outOfArt ? vec4(1.0) : texture2D(artTex, clamp(uv, vec2(0.0), vec2(1.0)));
      // Composite transparent PNG/WebP character cutouts cleanly onto warm Copic paper white.
      vec3 drawing = mix(vec3(1.0), rawArt.rgb, rawArt.a);
      float value = outOfArt ? 1.0 : dot(drawing, vec3(0.27, 0.59, 0.14));

      if (featureFlags.x > 0.5) {
        // Full-color Copic marker/illustration mode on textured warm cotton shikishi paper.
        result = drawing * vec3(1.0, 0.998, 0.989) * illuminance;
        result += grainLevel * (0.35 + 0.65 * value);
      } else {
        // Reference monochrome ink-on-Copic-board lineart mode with crisp AA sharpening.
        float aa = clamp(log2(max(fwidth(uv.x) * max(artTexSize.x, 1.0), 1.0)), 0.0, 2.5);
        value = pow(max(value, 0.0), 1.025 + 0.07 * aa);
        result = mix(vec3(0.007, 0.006, 0.012), vec3(1.0, 0.998, 0.989), value) * illuminance;
        result += grainLevel * (0.41 + 0.59 * value);
      }

      if (featureFlags.y > 0.5) {
        vec2 st = (p - signatureRect.xy) / signatureRect.zw;
        float inSig = step(0.0, st.x) * step(st.x, 1.0) * step(0.0, st.y) * step(st.y, 1.0);
        if (inSig > 0.5) {
          float mask = texture2D(penTex, clamp(st + (fiber.rg + 0.35 * fine.rg) * 0.00098, vec2(0.0), vec2(1.0))).r;
          vec3 nibN = normalize(n + rot * vec3(fiber.rg * 0.115 + fine.rg * 0.09 + m.rg * 0.058, 0.0));
          vec3 r = reflect(-view, nibN);
          vec3 ink = envGold(r, 0.45);
          float gleam = bell(r.x - 0.48 - 0.36 * r.y, 0.32) + 0.72 * bell(r.x + 0.57 + 0.34 * r.y, 0.19);
          vec3 penColor = mix(vec3(0.516, 0.327, 0.077), ink, 0.39) + vec3(0.23, 0.202, 0.105) * gleam;
          penColor += 0.16 * m.g + 0.21 * fiber.g + 0.23 * fine.r + 0.09 * k.r;
          penColor += vec3(0.17, 0.155, 0.11) * smoothstep(0.29, 0.48, fiber.r);
          if (finishParams.x > 1.5) {
            // Traditional vermilion ink / hanko stamp finish absorbed into paper fibers.
            penColor = vec3(0.76, 0.16, 0.12) * illuminance + grainLevel * 0.62 + vec3(0.05, 0.015, 0.01) * gleam;
          } else if (finishParams.x > 0.5) {
            penColor = toSilverTone(penColor);
          }
          result = mix(result, penColor, mask);
        }
      }
    } else {
      vec2 flakeUv = p / vec2(hx * 2.0, -hy * 2.0) + 0.5;
      float goldDot = texture2D(flakesTex, clamp(flakeUv, vec2(0.0), vec2(1.0))).r * featureFlags.z;
      float mottling = (texture2D(grainTex, tex * 0.012).r - 0.5) * 0.018
                     + (texture2D(grainTex, tex * 0.047).b - 0.5) * 0.082;
      result = backPaperColor * (illuminance + grainLevel * 1.28 + mottling);
      vec3 r = reflect(-view, normalize(n + vec3(m.rg * 0.34 + fiber.rg * 0.19, 0.0)));
      vec3 flakeMetal = envGold(r, 0.23) * (0.86 + 0.16 * goldDot + 0.24 * fiber.g);
      if (finishParams.y > 0.5) {
        flakeMetal = toSilverTone(flakeMetal);
      }
      result = mix(result, flakeMetal, min(1.0, goldDot * 1.45));
    }

    finalSrgb = result * bevel;
  }

  vec3 clampedSrgb = clamp(finalSrgb, vec3(0.0), vec3(1.0));
  vec3 lin = srgbToLinear(clampedSrgb);
  gl_FragColor = vec4(mix(clampedSrgb, lin, outputLinear), 1.0);
}`;
}

export function getShikishiFragmentShaderSource(): string {
  registerShikishiShaders();
  return Effect.ShadersStore[`${SHIKISHI_SHADER_NAME}FragmentShader`];
}

export function getShikishiBackdropFragmentShaderSource(): string {
  registerShikishiShaders();
  return Effect.ShadersStore[`${SHIKISHI_BACKDROP_SHADER_NAME}FragmentShader`];
}
