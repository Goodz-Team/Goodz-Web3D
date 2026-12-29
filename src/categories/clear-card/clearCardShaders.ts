import { Effect } from "@babylonjs/core/Materials/effect";
import type { ClearCardConfig, ClearCardGlintSpec, ClearCardProtectRegion } from "./types";

export const CLEAR_CARD_SHADER_NAME = "clearCardResinStudio";
export const CLEAR_CARD_BACKDROP_SHADER_NAME = "clearCardStudioBackdrop";

export const CLEAR_CARD_ATTRIBUTES = ["position", "normal", "uv"] as const;

export const CLEAR_CARD_SAMPLERS = ["mouldTex", "figureTex", "poolTex"] as const;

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
  "artRect",
  "tintColor",
  "tintAdditive",
  "letteringColor",
  "transparencyParams",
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
export const CLEAR_CARD_BACKDROP_UNIFORMS = ["viewportRes", "outputLinear"] as const;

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
  tintColor: readonly [number, number, number];
  tintAdditive: readonly [number, number, number];
  letteringColor: readonly [number, number, number];
  panelOpacity: number;
  clearBaseOpacity: number;
  wireGoldEnabled: boolean;
  holoSparkleEnabled: boolean;
  protectRegions: readonly ClearCardProtectRegion[];
  glints: readonly ClearCardGlintSpec[];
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
  tintColor: [0.696, 0.722, 0.963],
  tintAdditive: [0.028, 0.028, 0.022],
  letteringColor: [0.018, 0.114, 0.205],
  panelOpacity: 0.78,
  clearBaseOpacity: 0.045,
  wireGoldEnabled: true,
  holoSparkleEnabled: true,
  protectRegions: DEFAULT_CLEAR_CARD_PROTECT_REGIONS,
  glints: DEFAULT_CLEAR_CARD_GLINTS
};

export function resolveClearCardConfig(config?: ClearCardConfig): ResolvedClearCardConfig {
  const halfWidth = Math.max(0.05, config?.halfWidth ?? DEFAULT_CLEAR_CARD_CONFIG.halfWidth);
  const halfHeight = Math.max(0.05, config?.halfHeight ?? DEFAULT_CLEAR_CARD_CONFIG.halfHeight);
  const halfThickness = Math.max(0.002, config?.halfThickness ?? DEFAULT_CLEAR_CARD_CONFIG.halfThickness);
  const maxRadius = Math.max(0, Math.min(halfWidth, halfHeight) - 0.001);
  const cornerRadius = Math.min(
    Math.max(0.002, config?.cornerRadius ?? DEFAULT_CLEAR_CARD_CONFIG.cornerRadius),
    maxRadius
  );

  return {
    halfWidth,
    halfHeight,
    halfThickness,
    cornerRadius,
    bevelWidth: Math.max(0.0005, config?.bevelWidth ?? DEFAULT_CLEAR_CARD_CONFIG.bevelWidth),
    ior: Math.max(1.01, config?.ior ?? DEFAULT_CLEAR_CARD_CONFIG.ior),
    frontParallaxDepth: Math.max(0, config?.frontParallaxDepth ?? DEFAULT_CLEAR_CARD_CONFIG.frontParallaxDepth),
    backParallaxDepth: Math.max(0, config?.backParallaxDepth ?? DEFAULT_CLEAR_CARD_CONFIG.backParallaxDepth),
    artRect: config?.artRect ?? DEFAULT_CLEAR_CARD_CONFIG.artRect,
    tintColor: config?.tintColor ?? DEFAULT_CLEAR_CARD_CONFIG.tintColor,
    tintAdditive: config?.tintAdditive ?? DEFAULT_CLEAR_CARD_CONFIG.tintAdditive,
    letteringColor: config?.letteringColor ?? DEFAULT_CLEAR_CARD_CONFIG.letteringColor,
    panelOpacity: Math.min(1, Math.max(0, config?.panelOpacity ?? DEFAULT_CLEAR_CARD_CONFIG.panelOpacity)),
    clearBaseOpacity: Math.min(
      0.9,
      Math.max(0.02, config?.clearBaseOpacity ?? DEFAULT_CLEAR_CARD_CONFIG.clearBaseOpacity)
    ),
    wireGoldEnabled: config?.wireGoldEnabled ?? DEFAULT_CLEAR_CARD_CONFIG.wireGoldEnabled,
    holoSparkleEnabled: config?.holoSparkleEnabled ?? DEFAULT_CLEAR_CARD_CONFIG.holoSparkleEnabled,
    protectRegions: (config?.protectRegions ?? DEFAULT_CLEAR_CARD_CONFIG.protectRegions).slice(0, 2),
    glints: (config?.glints ?? DEFAULT_CLEAR_CARD_CONFIG.glints).slice(0, 3)
  };
}

/**
 * Shared GLSL helpers so the fullscreen studio backdrop and the clear-card's refracted rays
 * evaluate the exact same natural sunlit matte surface with sub-pixel continuity.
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

// Natural sunlit linen-paper & delicate diamond-botanical motif studio backdrop
// shared identically by the background plane and refracted rays.
// softness: 0 = crisp backdrop, 0.08 = crystal-clear resin, 0.55 = gently diffused tinted resin.
vec3 studioBackdrop(vec2 p, float softness) {
  vec3 wall = mix(
    vec3(0.962, 0.949, 0.929),
    vec3(0.818, 0.838, 0.888),
    smoothstep(-1.75, 1.70, p.x + p.y * 0.38)
  );

  // Subtle woven linen warp & weft grain for tactile natural paper feel.
  float weaveFade = 1.0 - softness * 0.85;
  float warp = sin(p.x * 210.0 + noise(p * 12.0) * 1.4) * 0.5 + 0.5;
  float weft = sin(p.y * 210.0 + noise(p * 12.0 + 7.3) * 1.4) * 0.5 + 0.5;
  float linen = (warp * 0.5 + weft * 0.5 - 0.5) * 0.020 * weaveFade;
  wall += vec3(linen, linen * 0.95, linen * 0.85);

  // Delicate editorial diamond-rosette lattice (~4.2 tiles across card width) so clear-card
  // transparency and live 3D optical refraction read unmistakably at a glance.
  vec2 cell = p * 4.2;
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
  wall = mix(wall, motifTint, motif * 0.62);

  // Soft natural morning window light, gentle diagonal mullion & organic leaf dapple.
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

  // Soft studio vignette & subtle organic matte paper grain.
  wall -= 0.018 * dot(p * 0.56, p * 0.56);
  wall += 0.018 * (noise(p * 0.85 + 1.1) - 0.45) + 0.005 * (noise(p * 20.0) - 0.5);
  wall += 0.009 * (hash21(floor(p * 1140.0)) - 0.5);
  return max(wall, vec3(0.0));
}
`;

/**
 * Registers both the natural sunlit studio backdrop shader and the parameterized
 * Clear Card (透卡 / 透明金边水牌) studio resin shader.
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
${SHARED_STUDIO_BACKDROP_GLSL}

void main(void) {
  vec2 ground = screenGround(gl_FragCoord.xy, viewportRes);
  vec3 srgb = studioBackdrop(ground, 0.0);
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
varying vec3 vWorldPosition;

void main(void) {
  // Recover right-handed card coordinates (+X right, +Y up, +Z front) from Babylon LH mesh space.
  vCardPos = vec3(position.x, position.y, -position.z) / max(cardScale, 1.0e-5);
  vWorldPosition = (world * vec4(position, 1.0)).xyz;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}`;

  Effect.ShadersStore[`${CLEAR_CARD_SHADER_NAME}FragmentShader`] = `
#extension GL_EXT_shader_texture_lod : enable
#extension GL_OES_standard_derivatives : enable
precision highp float;

varying vec3 vCardPos;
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
uniform vec4 artRect;            // (originX, originY, spanX, spanY) in card units
uniform vec3 tintColor;
uniform vec3 tintAdditive;
uniform vec3 letteringColor;
uniform vec4 transparencyParams; // (panelOpacity, clearBaseOpacity, wireGoldEnabled, holoSparkleEnabled)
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
uniform sampler2D poolTex;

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

vec4 art(vec2 uv, float lod) {
  vec2 cardSpan = slabDims.xy * 2.0;
  vec2 q = (uv * cardSpan - artRect.xy) / max(artRect.zw, vec2(1.0e-4));
  vec4 a = texture2DLodEXT(figureTex, clamp(q, vec2(0.0005), vec2(0.9995)), max(0.0, lod - 0.44));
  a.a *= step(max(abs(q.x - 0.5), abs(q.y - 0.5)), 0.5);
  return a;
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

// Calibrated studio softboxes and reflected flags for rich cast-gold contrast.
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

vec3 alloy(float x) {
  vec3 a = mix(vec3(0.225, 0.081, 0.019), vec3(0.813, 0.497, 0.117), smoothstep(-0.13, 0.74, x));
  a = mix(a, vec3(0.995, 0.836, 0.382), smoothstep(0.59, 1.285, x));
  return mix(a, vec3(1.33, 1.269, 1.008), smoothstep(1.22, 2.26, x));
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

float wiresAt(vec2 uv, float lod) {
  vec4 a = art(uv, lod + 0.775);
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

vec3 shadeGold(vec3 N, vec3 V, vec3 ldir, vec2 q, vec2 dqdx, vec2 dqdy, vec3 eye, float rough, float lodRef) {
  vec3 r = reflect(-V, N);
  vec3 halfV = normalize(ldir + V);
  float lightness = studio(r);
  float head = max(0.0, dot(halfV, N));
  float hot = pow(head, 82.0) * 0.93 + pow(head, 325.0) * 2.4;
  float mottled = noise(q * 33.8) * 0.13 + noise(q * 9.4) * 0.095;
  float val = -0.027 + 0.219 * abs(dot(N, ldir)) + lightness * 0.84 + hot + 0.14 * pow(head, 16.0) + mottled;
  vec3 gold = alloy(val);
  if (rough > 0.002) {
    float detail = 1.0 - smoothstep(2.6, 4.4, lodRef);
    float base = 0.204 + 0.239 * lightness + 0.123 * max(0.0, dot(N, ldir))
      + 0.51 * mottled + 0.29 * noise(q * 7.0)
      + 0.33 * hot + 0.087 * noise(q * 133.0) + 0.187 * pow(head, 16.0);
    // 4-tap rotated-grid supersampling (RGSS) inside the metallic glitter layer matches
    // the reference 4x sub-pixel glitter fineness without post-process FXAA blurring.
    vec3 flake = vec3(0.0);
    flake += alloy(base + evalGoldFlakeSample(q - 0.375 * dqdx + 0.125 * dqdy, eye, detail) * 0.79);
    flake += alloy(base + evalGoldFlakeSample(q + 0.375 * dqdx - 0.125 * dqdy, eye, detail) * 0.79);
    flake += alloy(base + evalGoldFlakeSample(q + 0.125 * dqdx + 0.375 * dqdy, eye, detail) * 0.79);
    flake += alloy(base + evalGoldFlakeSample(q - 0.125 * dqdx - 0.375 * dqdy, eye, detail) * 0.79);
    flake *= 0.25 * vec3(1.0, 0.971, 0.95);
    gold = mix(gold, flake, min(rough, 0.91));
  }
  return gold;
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
  mat3 M = mat3(
    vec3( wx.x,  wx.y, -wx.z),
    vec3( wy.x,  wy.y, -wy.z),
    vec3(-wz.x, -wz.y,  wz.z)
  );
  mat3 MT = transposeMat3(M);

  vec3 obj = vCardPos;
  vec3 vBjs = normalize(cameraPosition - vWorldPosition);
  vec3 V = normalize(vec3(vBjs.x, vBjs.y, -vBjs.z));
  vec3 eye = normalize(MT * V);
  vec3 L = normalize(lightDir);

  // Analytical rounded-slab bevel & side-wall normal matching the reference ray-slab SDF.
  vec2 eEdge = max(abs(obj.xy) - slabDims.xy + slabDims.w, vec2(0.0));
  vec2 outward = normalize(eEdge + vec2(1.0e-8)) * sign(obj.xy);
  float edge = sdRoundedCard(obj.xy);
  float dz = abs(obj.z) - slabDims.z;
  vec2 be = normalize(max(vec2(edge, dz) + opticsParams.x, vec2(0.000001)));
  float side = be.x;
  float faceSign = obj.z >= 0.0 ? 1.0 : -1.0;
  vec3 N = normalize(M * vec3(outward * be.x, be.y * faceSign));

  float back = step(eye.z, 0.0);
  vec2 q = obj.xy;

  // Refractive parallax shift to the inner print plane (IOR 1.49, deeper from back).
  float eyeSign = eye.z >= 0.0 ? 1.0 : -1.0;
  vec3 through = refract(-eye, vec3(0.0, 0.0, eyeSign), 1.0 / opticsParams.y);
  float depth = mix(opticsParams.z, opticsParams.w, back);
  vec2 face = q + through.xy / max(0.12, abs(through.z)) * depth;
  vec2 uv = uvFor(face);

  // Screen-space isotropic mip footprint calibrated to the reference card-space pixel step.
  vec2 dqdx = dFdx(q);
  vec2 dqdy = dFdy(q);
  float rho = max(length(dqdx), length(dqdy)) * 1540.0;
  float lodRef = clamp(log2(max(rho, 1.0e-4)) - 0.35, 0.0, 6.0);
  float lodMould = clamp(lodRef - 0.72, 0.0, 5.5);

  vec3 m = texture2DLodEXT(mouldTex, clamp(uv, vec2(0.0005), vec2(0.9995)), lodMould).rgb;
  vec4 a = art(uv, lodRef);

  float metal = m.r;
  float flake = max(0.0, min(m.r, m.g));
  float lavender = max(0.0, m.g - m.r);
  float lettering = sat(1.5 * max(0.0, m.b - m.r));

  float aspect = slabDims.y / max(slabDims.x, 1.0e-4);
  float sz = 0.00106 * clamp(exp2(lodRef * 0.2), 1.0, 1.85);
  vec2 thru = vec2(sz, 0.0);
  vec2 up = vec2(0.0, sz / max(aspect, 1.0e-4));

  float ink = 0.0;
  vec2 detail = vec2(0.0);
  if (transparencyParams.z > 0.5) {
    ink = wire(a.rgb) * a.a;
    if (a.a > 0.36) {
      vec4 w = vec4(
        wiresAt(uv - thru, 0.0),
        wiresAt(uv + thru, 0.0),
        wiresAt(uv + up, 0.0),
        wiresAt(uv - up, 0.0)
      );
      vec4 v = vec4(
        wiresAt(uv + up - thru, 0.0),
        wiresAt(uv - up + thru, 0.0),
        wiresAt(uv + up + thru, 0.0),
        wiresAt(uv - up - thru, 0.0)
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

  vec2 wv = wave(q);
  // Sample the exact same patterned studio backdrop behind the card: sharp + refracted through
  // the crystal-clear outer resin border, and softly diffused through the tinted lavender panel.
  vec2 ground = screenGround(gl_FragCoord.xy, viewportRes);
  vec2 refr = (-V.xy) + M[2].xy * 0.28;
  vec2 refrGround = ground + 0.028 * refr + 0.018 * wv;
  vec3 underClear = studioBackdrop(refrGround, 0.06);
  vec3 underTinted = studioBackdrop(refrGround + 0.008 * refr, 0.55);
  vec3 under = mix(underClear, underTinted, lavender);

  vec3 base = under * vec3(0.988, 0.989, 0.979);
  float lavGain = mix(1.08, 1.0, useBackdrop);
  base = mix(base, under * tintColor * lavGain + tintAdditive, lavender);
  float interior = flow(q * 0.82 + 0.4, 2.8);
  vec3 glass = mix(base, vec3(0.957, 0.946, 1.0), 0.018 + 0.026 * interior);

  float mk = dot(N, V);
  float fresnel = 0.037 + 0.963 * pow(1.0 - sat(mk), 4.5);
  float shade = 0.89 + 0.122 * abs(dot(N, L));

  vec3 col = a.rgb;
  float cyan = smoothstep(0.062, 0.36, col.b - col.r);
  col = mix(col, vec3(col.r * 0.67, col.g * 0.972, col.b * 1.057), cyan);
  col = mix(vec3(luma(col)), col, 1.116);
  col = mix(col, col * under * 1.04, 0.19 + 0.23 * back) * shade;
  col *= vec3(0.99, 1.008, 1.034);
  col = mix(col, base, 0.061 + 0.067 * back);
  col += vec3(0.03, 0.044, 0.05) * interior;

  vec2 gn = relief(uv, lodRef, lodMould);

  if (ink > 0.015) {
    vec2 nWire = detail * 0.39;
    vec3 Nw = normalize(N + M * vec3(nWire, 0.0) * (1.0 - 0.41 * back));
    vec3 gild = shadeGold(Nw, V, L, q, dqdx, dqdy, eye, 0.0, lodRef);
    col = mix(col, gild * (0.547 + 0.456 * a.r) * (0.93 + 0.15 * noise(97.0 * face)), ink * 0.945);
  }

  if (transparencyParams.w > 0.5) {
    float cool = smoothstep(0.093, 0.26, a.b - a.r) * a.a;
    if (cool > 0.03) {
      vec2 cell = (face + vec2(2.36, 1.57)) * 23.7;
      vec3 rand = hash3(floor(cell));
      float f = length(fract(cell) - 0.5 - (rand.xy - 0.5) * 0.49);
      float flit = sq(sat(0.47 + 0.55 * sin(8.0 * rand.z + dot(eye, rand * 24.0) + elapsed * 0.785398)));
      float foil = (1.0 - smoothstep(0.104, 0.161, f)) * smoothstep(0.61, 0.79, rand.z);
      vec3 rgb = 0.64 + 0.36 * cos(vec3(0.33, 2.43, 4.2) + rand.x * 14.0 + eye.x * 4.0);
      col += rgb * (0.225 + 1.14 * flit) * cool * foil;
      col += vec3(0.47, 0.78, 0.95) * smoothstep(0.81, 0.966, noise(q * 528.0)) * 0.47 * flit * cool;
    }
  }

  col = mix(glass, col, a.a);

  float contact = texture2DLodEXT(
    mouldTex,
    clamp(uv + vec2(-0.0032, -0.00087), vec2(0.0005), vec2(0.9995)),
    max(1.65, lodMould)
  ).r;
  float bezelShadow = 1.0 - 0.32 * max(0.0, contact - metal) * (1.0 - back * 0.61) * (1.0 - lettering);
  col *= bezelShadow;
  col = mix(col, letteringColor, min(1.0, lettering * 1.25));

  float mMask = max(metal, side);
  if (metal > 0.002 || side > 0.01) {
    vec3 Ng = normalize(N + M * vec3((1.0 - side) * (gn * 1.86 * (1.0 - 0.39 * back) + wv * 0.030), 0.0));
    vec3 gold = shadeGold(Ng, V, L, q, dqdx, dqdy, eye, flake * (1.0 - side), lodRef);
    gold *= 1.0 - back * 0.073;
    gold *= 1.0 - 0.29 * max(0.0, contact - metal * 0.48) * smoothstep(0.019, 0.39, length(gn));
    gold = mix(gold, gold * vec3(0.91, 0.85, 0.71), side * 0.74);
    col = mix(col, gold, mMask);
  }

  float cover = 1.0 - mMask * 0.71;
  vec3 ref = reflect(-V, normalize(N + M * vec3(wv * 0.024, 0.0)));
  float soft = studio(ref);
  vec3 overhead = vec3(0.679, 0.749, 0.85) * 0.34 + 0.49 * soft * SUN_COLOR;
  float strip = band(ref.x - 0.45 * ref.y + 0.21, 0.039, 0.017) * smoothstep(-0.18, 0.12, ref.y);
  float glint = pow(sat(dot(ref, L)), 240.0) * 1.08;
  glint += pow(sat(dot(ref, normalize(vec3(0.25, -0.19, 0.96)))), 490.0) * 0.31;
  float secondaryGlint = 0.108 * pow(sat(dot(ref, normalize(vec3(-0.2, -0.15, 0.98)))), 125.0);

  col = mix(col, overhead, min(0.84, fresnel) * cover);
  col += SUN_COLOR * (glint * (0.145 + 0.855 * metal) + strip * 0.077 * cover);
  col += SUN_COLOR * secondaryGlint * cover;

  // Hero specular star-glints on key cast-gold corner accents (front view).
  vec3 flareColor = vec3(0.0);
  if (back < 0.5) {
    vec3 objCenterBjs = (world * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vec3 camOffsetBjs = (cameraPosition - objCenterBjs) / max(cardScale, 1.0e-5);
    vec3 camRh = vec3(camOffsetBjs.x, camOffsetBjs.y, -camOffsetBjs.z);
    float flare = evalGlint(obj.xy, camRh, M, glintPos0, glintKey0)
      + evalGlint(obj.xy, camRh, M, glintPos1, glintKey1)
      + evalGlint(obj.xy, camRh, M, glintPos2, glintKey2);
    flareColor = flare * vec3(1.0, 0.886, 0.606);
    col += flareColor;
  }

  float dither = 0.005 * (hash21(gl_FragCoord.xy) - 0.5);
  col = max(col + dither, vec3(0.0));
  vec3 opaqueLin = srgbToLinear(col);

  if (useBackdrop > 0.5) {
    // Natural studio backdrop mode: the clear outer window and lavender panel refract the exact
    // shared sunlit studio backdrop behind the card (identical optics to the reference showcase).
    gl_FragColor = vec4(mix(linearToSrgb(opaqueLin), opaqueLin, outputLinear), 1.0);
    return;
  }

  // Transparent background embed mode: composite with true physical linear alpha over host pages.
  float solidMask = sat(max(max(mMask, lettering), a.a));
  float bodyCoverage = sat(max(solidMask, lavender * transparencyParams.x));

  float clearPresence = transparencyParams.y + 0.065 * interior;
  vec3 clearBodySrgb = vec3(0.90, 0.93, 1.0) * clearPresence * bezelShadow;
  vec3 clearReflSrgb = overhead * min(0.84, fresnel) * cover;
  vec3 clearSpecSrgb = SUN_COLOR * (glint * 0.145 + strip * 0.14 * cover + secondaryGlint * cover);
  vec3 clearLightSrgb = max(
    clearBodySrgb * (1.0 - min(0.84, fresnel)) + clearReflSrgb + clearSpecSrgb + flareColor + dither,
    vec3(0.0)
  );

  float clearAlphaBase = sat(transparencyParams.y + 0.04 * interior + min(0.84, fresnel) * 0.80);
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
