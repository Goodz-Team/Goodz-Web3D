import { Effect } from "@babylonjs/core/Materials/effect";

export const ENAMEL_BAKED_EDGE_SHADER_NAME = "enamelPinBakedEdgeStudio";

export const ENAMEL_BAKED_EDGE_ATTRIBUTES = ["position", "normal", "uv2"] as const;

export const ENAMEL_BAKED_EDGE_SAMPLERS = [
  "reflectionTex",
  "shadeTex",
  "enamelNormalTex",
  "stampTex"
] as const;

export const ENAMEL_BAKED_EDGE_UNIFORMS = [
  "world",
  "worldViewProjection",
  "cameraPosition",
  "broochScale",
  "reflectionSpecularScale",
  "reflectionSrgb",
  "reflectionMipScale",
  "reflectionMipBias",
  "reflectionCubeSize",
  "reflectionLodGenerationScale",
  "hasEnamelNormalMap",
  "hasStampNormalMap",
  "slide",
  "lamp",
  "outputLinear"
] as const;

/**
 * Registers the unified Unity HDR ReflectionProbe baked-enamel `#edge` studio shader:
 *   - Samples standard Unity 6-face linear HDR cubemap `samplerCube reflectionTex`
 *     across mirror (0.0), gloss (0.16), brushed satin (0.36), and velvety matte-frosted (0.58)
 *     roughness mip levels with highlight-only roll-off preserving luminous 18K midtones
 *   - Uses the 2048px `enamelNormalTex` to reconstruct concave lacquer edges on a single-part ENBP mesh.
 *   - Preserves exact frosted backplate grain, ray-cast clutch shadow & radial AO,
 *     side mold-line polish, reverse metallic perimeter border, and embossed clutch insert
 *
 *   When the high bit of uv2.x is set, the lower 15 bits hold the RGB555 lacquer color.
 *   Otherwise, uv2.x holds the material ID. uv2.y identifies the body or clasp component.
 */
export function registerBakedEnamelEdgeShader() {
  Effect.ShadersStore[`${ENAMEL_BAKED_EDGE_SHADER_NAME}VertexShader`] = `
precision highp float;

attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv2;

uniform mat4 world;
uniform mat4 worldViewProjection;
uniform float broochScale;

varying vec3 vRefPosMm;
varying vec3 vRefLocalNormal;
varying vec3 vWorldPosition;
varying float vKind;
varying float vItem;

void main(void) {
  // Restore right-handed coordinates in millimeters using the same scale as build-yuzu-tanuki.py.
  float invMmScale = 7.5 / max(broochScale, 1.0e-5);
  vRefPosMm = vec3(position.x, position.y, -position.z) * invMmScale;
  vRefLocalNormal = normalize(vec3(normal.x, normal.y, -normal.z));
  vWorldPosition = (world * vec4(position, 1.0)).xyz;
  vKind = uv2.x;
  vItem = uv2.y;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}`;

  Effect.ShadersStore[`${ENAMEL_BAKED_EDGE_SHADER_NAME}FragmentShader`] = `
#extension GL_EXT_shader_texture_lod : enable
#extension GL_OES_standard_derivatives : enable
precision highp float;

varying vec3 vRefPosMm;
varying vec3 vRefLocalNormal;
varying vec3 vWorldPosition;
varying float vKind;
varying float vItem;

uniform mat4 world;
uniform vec3 cameraPosition;
uniform float reflectionSpecularScale;
uniform float reflectionSrgb;
uniform float reflectionMipScale;
uniform float reflectionMipBias;
uniform float reflectionCubeSize;
uniform float reflectionLodGenerationScale;
uniform float hasEnamelNormalMap;
uniform float hasStampNormalMap;
uniform float slide;
uniform vec2 lamp;
uniform float outputLinear;

uniform samplerCube reflectionTex;
uniform sampler2D shadeTex;
uniform sampler2D enamelNormalTex;
uniform sampler2D stampTex;

const vec3 LUMA = vec3(0.2126729, 0.7151522, 0.072175);
const float MAX_ENAMEL_NXY = 0.90;

float sat(float x) {
  return clamp(x, 0.0, 1.0);
}

mat3 transposeMat3(mat3 m) {
  return mat3(
    vec3(m[0].x, m[1].x, m[2].x),
    vec3(m[0].y, m[1].y, m[2].y),
    vec3(m[0].z, m[1].z, m[2].z)
  );
}

float hash(vec2 p) {
  vec3 v = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  v += dot(v, v.yzx + 33.33);
  return fract((v.x + v.y) * v.z);
}

float grain(vec2 q) {
  vec2 f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  vec2 a = floor(q);
  return mix(
    mix(hash(a), hash(a + vec2(1.0, 0.0)), f.x),
    mix(hash(a + vec2(0.0, 1.0)), hash(a + vec2(1.0, 1.0)), f.x),
    f.y
  ) - 0.5;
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

vec3 sampleReflectionProbe(vec3 rayWorld, float perceptualRoughness) {
  vec3 dir = normalize(rayWorld);
  float mipLevel = unityPerceptualRoughnessToMipmapLevel(perceptualRoughness);
  vec3 raw = textureCubeLodEXT(reflectionTex, dir, mipLevel).rgb;
  vec3 lin = mix(raw, srgbToLinear(raw), reflectionSrgb);
  return lin * reflectionSpecularScale;
}

float envLuma(vec3 rgb) {
  return dot(rgb, LUMA);
}

// Preserve luminous 18K midtones (~1.0) while gently rolling off BroochStudio's bright
// studio window peaks (p90 5.31, max 6.66 -> ~2.8–3.2) so gold never washes out to white.
float calibrateProbeRadiance(float lum) {
  float scaled = lum * 0.86;
  return scaled / (1.0 + scaled * 0.14);
}

void main(void) {
  vec3 p = vRefPosMm;
  bool colored = vKind >= 32767.5;
  int kind = colored ? 2 : int(floor(vKind + 0.5));
  int item = int(floor(vItem + 0.5));

  // Orthonormal right-handed rotation matrix mapping reference local space -> reference world space
  // (+X right, +Y up, +Z toward camera): rot = F * normalize(mat3(world)) * F where F = diag(1, 1, -1).
  vec3 wx = normalize(world[0].xyz);
  vec3 wy = normalize(world[1].xyz);
  vec3 wz = normalize(world[2].xyz);
  mat3 rot = mat3(
    vec3( wx.x,  wx.y, -wx.z),
    vec3( wy.x,  wy.y, -wy.z),
    vec3(-wz.x, -wz.y,  wz.z)
  );
  mat3 rotT = transposeMat3(rot);

  bool back = (kind == 1);
  bool satin = (kind == 4);
  bool enamel = (kind == 2 || kind == 3);

  vec3 localBaseN = normalize(vRefLocalNormal);
  vec2 uv2 = vec2(0.5) + vec2(p.x, -p.y) / 32.0;

  // Decode the baked meniscus normals.
  if (enamel && hasEnamelNormalMap > 0.5 && localBaseN.z > 0.25) {
    vec3 nSamp = texture2D(enamelNormalTex, clamp(uv2, 0.0005, 0.9995)).rgb;
    vec2 sEnc = nSamp.rg * 2.0 - 1.0;
    vec2 nxy = sign(sEnc) * (sEnc * sEnc) * MAX_ENAMEL_NXY;
    float nz = sqrt(max(1.0 - dot(nxy, nxy), 0.0025));
    localBaseN = normalize(vec3(nxy, nz));
  }

  vec3 N = normalize(rot * localBaseN);
  vec3 vBjs = normalize(cameraPosition - vWorldPosition);
  vec3 V = normalize(vec3(vBjs.x, vBjs.y, -vBjs.z));

  vec2 rc = p.xy - vec2(0.0, 1.3);
  float r = length(rc);

  if (kind == 5 && hasStampNormalMap > 0.5) {
    vec3 die = texture2D(stampTex, vec2(0.5) + rc * vec2(1.0, -1.0) / 11.4).rgb * 2.0 - 1.0;
    N = normalize(rot * die);
  }

  // Capture clean geometric normal before procedural brushed/orange-peel micro-grain
  // so screen-space specular anti-aliasing only filters steep sub-pixel metallic bevels.
  vec3 geomN = N;

  float cut = grain(p.xy * vec2(1.75, 31.0)) * 0.6 + grain(p.xy * vec2(4.0, 78.0)) * 0.4;
  float frost = grain(p.xy * 18.0) * 0.55 + grain(p.xy * 44.0 + vec2(17.3, 9.1)) * 0.45;
  if (back) {
    N = normalize(N + rot * (vec3(0.004, 0.024, 0.0) * cut + vec3(frost, grain(p.yx * 26.0 + vec2(5.7, 13.1)), 0.0) * 0.016));
  } else if (satin) {
    N = normalize(N + rot * (vec3(0.0025, 0.023, 0.0) * cut));
  }
  if (enamel) {
    vec2 orange = vec2(grain(p.xy * 4.25), grain(p.yx * 3.84 + vec2(20.49, 61.27))) * 0.0017;
    orange += vec2(grain(p.xy * 13.0), grain(p.yx * 12.0)) * 0.00078;
    N = normalize(N + rot * vec3(orange, 0.0));
  }

  vec3 R = reflect(-V, N);
  vec3 geomR = reflect(-V, geomN);
  float nv = sat(dot(N, V));
  float f = pow(1.0 - nv, 5.0);

  // Screen-space geometric specular AA (Kaplanyan-Hill / Toksvig):
  // Flat/smooth surfaces stay at ~0.0 roughness (razor-sharp reflections), while sub-pixel curved
  // metallic micro-bevels (reverse border, side mold seam, outer rim) raise the GGX mip floor
  // smoothly so sharp HDR softbox transitions never alias into dotted/sawtooth lines.
  vec3 dNdx = dFdx(geomN);
  vec3 dNdy = dFdy(geomN);
  float normalVariance = max(dot(dNdx, dNdx), dot(dNdy, dNdy));
  vec3 dRdx = dFdx(geomR);
  vec3 dRdy = dFdy(geomR);
  float rayVariance = max(dot(dRdx, dRdx), dot(dRdy, dRdy));
  float specAaRoughness = sqrt(clamp(max(normalVariance * 0.45, rayVariance * 0.16), 0.0, 0.25));

  // Sample standard Unity 6-face HDR cubemap reflectionProbe in Babylon world space (R_bjs = (R.x, R.y, -R.z)).
  // Separate mirror (0.0), gloss (0.16), matte-brushed satin (0.36), and velvety matte-frosted (0.58)
  // roughness bands so BroochStudio's sharp window panels melt smoothly on satin & matte backplate surfaces.
  vec3 rayBjs = vec3(R.x, R.y, -R.z);
  float envR = calibrateProbeRadiance(envLuma(sampleReflectionProbe(rayBjs, specAaRoughness)));
  float envGloss = calibrateProbeRadiance(envLuma(sampleReflectionProbe(rayBjs, max(0.16, specAaRoughness))));
  float envSatin = calibrateProbeRadiance(envLuma(sampleReflectionProbe(rayBjs, max(0.36, specAaRoughness))));
  float envB = calibrateProbeRadiance(envLuma(sampleReflectionProbe(rayBjs, max(0.58, specAaRoughness))));

  float a = back
    ? (envB * 0.94)
    : (satin
        ? envSatin
        : (enamel
            ? (mix(envR, envGloss, 0.31) * 1.08)
            : mix(envR, envGloss, 0.18)));
  float g = 1.0;
  vec3 c;
  vec3 localN = rotT * N;
  float sideGloss = 0.0;

  if (lamp.y > 0.0 && item == 0 && p.z > 0.83 && rot[2].z > 0.0) {
    vec3 face = rot[2];
    vec3 D = -reflect(vec3(0.0, 0.0, 1.0), face);
    vec3 offset = reflect(vec3(0.87462, 0.48481, 0.0), face);
    vec3 pt = rot * p;
    float dt = dot(R, D);
    float dist = (68.0 - dot(pt, D)) / max(0.005, dt);
    float dd = dot(pt + dist * R, offset) - lamp.x * 1.58;
    float mainBand = smoothstep(-8.3, 1.15, dd) * (1.0 - smoothstep(0.23, 5.35, dd));
    float beam = smoothstep(0.78, 0.96, dt) * mainBand * lamp.y;
    a += beam * (enamel ? 5.65 : 2.65);
    sideGloss = beam;
  }

  if (enamel) {
    float ao = (kind == 2) ? texture2D(shadeTex, uv2).r : 0.0;
    float spec = (kind == 2) ? 0.0215 : 0.014;
    vec3 ray = rotT * R;
    float curvature = 1.0 - smoothstep(0.855, 1.0, localN.z);
    vec3 lacquer = vec3(0.002, 0.0024, 0.0036);
    if (colored) {
      // Invert the original tone mapping for RGB555 colors. Clamp the denominator to keep white channels finite.
      vec3 rgb = mod(floor((vKind + 0.5) / vec3(1024.0, 32.0, 1.0)), 32.0);
      vec3 base = srgbToLinear(rgb / 31.0);
      lacquer = pow(0.70 * base / max(1.0 - base, vec3(0.05)), vec3(1.0 / 1.315));
    }
    c = (lacquer + vec3(0.865, 0.93, 1.02) * a * mix(spec, 0.64, f)) * (1.0 - 0.89 * ao);
    if (kind == 2) {
      vec2 shift = vec2(ray.x, -ray.y) * 0.30 / (32.0 * max(0.12, ray.z));
      float edge = texture2D(shadeTex, uv2 + shift).g * smoothstep(0.02, 0.55, ray.z);
      float rim = texture2D(shadeTex, uv2 + shift * 0.75).g;
      float rr = edge * 0.75 + rim * 0.25;
      vec3 metal = vec3(0.09, 0.045, 0.012) * (0.57 + 0.95 * sat(-ray.y + 0.23)) * (1.0 + sideGloss);
      c = mix(c, metal, rr * sat(0.45 + 2.8 * f + 0.18 * (1.0 - nv)));
      c += curvature * vec3(0.014, 0.010, 0.005) * (1.0 - rr * 0.62);
    } else {
      c *= 0.68;
    }
  } else {
    vec3 gold = vec3(1.0, 0.665, 0.247);
    if (back) {
      gold = vec3(0.942, 0.55, 0.181);
    }
    bool blank = (item == 0 && abs(p.z - 0.835) < 0.00012 && localN.z > 0.985);
    if (blank) {
      float ao = texture2D(shadeTex, uv2).r;
      a = mix(0.21, envB, 0.53) * (0.92 - 0.56 * ao) * (0.99 + grain(p.xy * 65.0) * 0.16);
      gold = vec3(0.85, 0.465, 0.132);
    }
    if (satin) {
      gold = vec3(1.0, 0.674, 0.268);
    }
    if (kind == 6) {
      gold = vec3(1.0, 0.38, 0.145);
    }
    vec3 refl = mix(gold, vec3(1.0), f * 0.81);
    if (item == 0) {
      if (back) {
        vec3 L = rotT * R;
        float d = length(rc + L.xy * (5.0 + slide) / max(-L.z, 0.02));
        float ref = (1.0 - smoothstep(2.0, 9.0, d)) * 0.58 * sat(-L.z) * exp(-slide * 0.12);
        g *= 1.0 - ref;
        g *= 1.0 - 0.46 * (1.0 - smoothstep(2.1, 7.8, r)) * exp(-slide * 0.26);
        g *= 1.0 - 0.53 * (1.0 - smoothstep(2.24, 2.72, r));
        gold = mix(gold, gold * vec3(0.98, 0.64, 0.32), ref);
        refl = gold;
      }
      if (p.z > 0.89 && p.z < 1.5 && nv < 0.58 && p.y > -7.85) {
        g *= 0.64 + 0.36 * sat((p.z - 1.0) * 3.0);
      }
    } else {
      vec3 L = rotT * R;
      float occl = 1.0 - smoothstep(4.94, 6.28, r);
      if (item == 1) {
        g *= 0.70 + 0.29 * smoothstep(0.27, 1.0, -p.z - 0.82);
        if (r < 1.4) {
          g *= 0.69 + 0.31 * smoothstep(3.6, 7.2, -p.z);
        }
      } else {
        float base = occl * (1.0 - smoothstep(4.55, 7.38, -p.z));
        g *= 1.0 - base * 0.52;
        if (item == 2) {
          g *= 0.53 + 0.47 * smoothstep(4.54, 8.6, -p.z);
        }
        if (kind == 5) {
          g *= 0.89;
        }
      }
      float k = smoothstep(0.09, 0.8, L.z) * exp(-slide * 0.061);
      refl = mix(refl, refl * vec3(1.0, 0.75, 0.46), k);
      a = mix(a, 0.28 + a * 0.29, k * 0.68);
    }
    float avg = back ? 0.058 : (satin ? 0.11 : 0.016);
    c = refl * (a + avg) * g;
    if (back) {
      c *= 1.0 + cut * 0.095 + frost * 0.065;
    } else if (satin) {
      c *= 1.0 + cut * 0.10;
    }
    c *= vec3(1.0, 1.0, 1.0 + 0.07 * R.y);
  }

  c = pow(max(c, vec3(0.0)), vec3(1.315));
  c = c / (c + 0.70);
  vec3 srgbOut = pow(c, vec3(0.45455)) + (hash(gl_FragCoord.xy) - 0.5) / 320.0;
  vec3 linearForResolve = srgbToLinear(srgbOut);
  gl_FragColor = vec4(mix(srgbOut, linearForResolve, outputLinear), 1.0);
}`;
}

export function getBakedEnamelEdgeFragmentShaderSource(): string {
  registerBakedEnamelEdgeShader();
  return Effect.ShadersStore[`${ENAMEL_BAKED_EDGE_SHADER_NAME}FragmentShader`];
}
