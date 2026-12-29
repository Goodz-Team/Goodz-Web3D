import { Effect } from "@babylonjs/core/Materials/effect";

export const ENAMEL_BROOCH_SHADER_NAME = "enamelPinBroochStudio";

export const ENAMEL_BROOCH_ATTRIBUTES = ["position", "normal", "uv2"] as const;

export const ENAMEL_BROOCH_SAMPLERS = [
  "reflectionTex",
  "sandNormalTex",
  "sandSparkleTex",
  "reliefTex"
] as const;

export const ENAMEL_BROOCH_UNIFORMS = [
  "world",
  "worldViewProjection",
  "cameraPosition",
  "broochScale",
  "partOriginBlender",
  "reflectionSpecularScale",
  "reflectionSrgb",
  "reflectionMipScale",
  "reflectionMipBias",
  "reflectionCubeSize",
  "reflectionLodGenerationScale",
  "outputLinear",
  "hasReliefMap",
  "reliefDomain"
] as const;

/**
 * Registers the single-space HDR studio ReflectionProbe shader for the lightweight
 * static vitreous enamel & gold medallion brooch with 2D POM + bevel-normal front relief:
 *   0: Polished brass (outer stepped bezel & relief-mapped shield engraved rims)
 *   1: Struck yellow brass (granulated sandblasted backplate + analytical bar-pin shadow/AO)
 *   2: Midnight blue vitreous enamel (curved pool normals + clearcoat + rim AO)
 *   3: Yellow gold field (central satin medallion disc)
 *   4: Black vitreous enamel (relief-mapped lamp & shield coat-of-arms inlays)
 *   5: Raised gold type (relief-mapped 3D beveled lettering)
 *   6: Bright yellow gold pin (bar-pin needle, hinge yoke, fork, locked thumb latch, dust cap)
 *   7: Recesses and spring (C-barrel journals, stud collars, spring tail strap)
 *   8: Satin bar (tapered mounting plate & peened studs)
 */
export function registerEnamelBroochShader() {
  Effect.ShadersStore[`${ENAMEL_BROOCH_SHADER_NAME}VertexShader`] = `
precision highp float;

attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv2;

uniform mat4 world;
uniform mat4 worldViewProjection;
uniform float broochScale;
uniform vec3 partOriginBlender;

varying vec3 vBlenderPos;
varying vec3 vLocalNormal;
varying vec3 vWorldPosition;
varying float vMatId;

void main(void) {
  vBlenderPos = vec3(position.x, position.z, position.y) / max(broochScale, 1.0e-5) + partOriginBlender;
  vLocalNormal = normalize(normal);
  vWorldPosition = (world * vec4(position, 1.0)).xyz;
  vMatId = uv2.x;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}`;

  Effect.ShadersStore[`${ENAMEL_BROOCH_SHADER_NAME}FragmentShader`] = `
#extension GL_EXT_shader_texture_lod : enable
precision highp float;

varying vec3 vBlenderPos;
varying vec3 vLocalNormal;
varying vec3 vWorldPosition;
varying float vMatId;

uniform mat4 world;
uniform vec3 cameraPosition;
uniform float reflectionSpecularScale;
uniform float reflectionSrgb;
uniform float reflectionMipScale;
uniform float reflectionMipBias;
uniform float reflectionCubeSize;
uniform float reflectionLodGenerationScale;
uniform float outputLinear;
uniform float hasReliefMap;
uniform vec4 reliefDomain; // (centerX, centerZ, span, texelStep)

uniform samplerCube reflectionTex;
uniform sampler2D sandNormalTex;
uniform sampler2D sandSparkleTex;
uniform sampler2D reliefTex;

const vec3 LUMA = vec3(0.2126729, 0.7151522, 0.072175);

float sat(float f) {
  return clamp(f, 0.0, 1.0);
}

float sdBox2D(vec2 point, vec2 halfsize) {
  vec2 q = abs(point) - halfsize;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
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

vec3 envTint(vec3 rgb, float luma, float strength) {
  vec3 norm = rgb / max(luma, 1.0e-4);
  return mix(vec3(1.0), clamp(norm, vec3(0.76), vec3(1.28)), strength);
}

vec3 tonemapPbrNeutral(vec3 c) {
  c = max(c, vec3(0.0));
  float high = max(c.x, max(c.y, c.z));
  if (high > 0.81) {
    float k = 0.81 + 0.19 * (1.0 - exp(-5.26 * (high - 0.81)));
    c *= k / high;
    c = mix(c, vec3(k), 0.98 - 0.98 / (0.95 * (high - k) + 1.0));
  }
  return c;
}

vec3 linearToSrgb(vec3 c) {
  c = max(c, vec3(0.0));
  vec3 lo = 12.92 * c;
  vec3 hi = 1.055 * pow(c, vec3(0.4166667)) - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), c));
}

float evalReliefHeight(vec3 sampleRgb, int baseKind) {
  if (baseKind == 2) {
    return sampleRgb.r;
  }
  return max(sampleRgb.g * 0.82, sampleRgb.b);
}

vec2 traceFrontReliefParallax(vec2 baseUV, vec3 viewLocal, int baseKind) {
  float relDepth = (baseKind == 2) ? 0.013 : 0.016;
  vec2 maxShift = vec2(viewLocal.x, -viewLocal.y) / max(-viewLocal.z, 0.38) * (relDepth / reliefDomain.z);
  const int STEPS = 6;
  float stepH = 1.0 / float(STEPS);

  float currLayer = 1.0;
  vec2 currUV = baseUV + maxShift;
  float currH = evalReliefHeight(texture2D(reliefTex, clamp(currUV, 0.001, 0.999)).rgb, baseKind);
  if (currH >= 0.995) {
    return clamp(currUV, 0.001, 0.999);
  }

  float prevLayer = currLayer;
  vec2 prevUV = currUV;
  float prevH = currH;

  for (int i = 1; i <= STEPS; i++) {
    prevLayer = currLayer;
    prevUV = currUV;
    prevH = currH;

    currLayer = 1.0 - float(i) * stepH;
    currUV = baseUV + maxShift * currLayer;
    currH = evalReliefHeight(texture2D(reliefTex, clamp(currUV, 0.001, 0.999)).rgb, baseKind);
    if (currH >= currLayer) {
      float after = currH - currLayer;
      float before = prevLayer - prevH;
      float w = clamp(after / max(after + before, 1.0e-5), 0.0, 1.0);
      return clamp(mix(currUV, prevUV, w), 0.001, 0.999);
    }
  }
  return clamp(baseUV, 0.001, 0.999);
}

vec2 sampleReliefGradient(vec2 uv, int channel) {
  float e = reliefDomain.w * 1.15;
  vec3 tl = texture2D(reliefTex, clamp(uv + vec2(-e, -e), 0.001, 0.999)).rgb;
  vec3 tc = texture2D(reliefTex, clamp(uv + vec2(0.0, -e), 0.001, 0.999)).rgb;
  vec3 tr = texture2D(reliefTex, clamp(uv + vec2( e, -e), 0.001, 0.999)).rgb;
  vec3 ml = texture2D(reliefTex, clamp(uv + vec2(-e, 0.0), 0.001, 0.999)).rgb;
  vec3 mr = texture2D(reliefTex, clamp(uv + vec2( e, 0.0), 0.001, 0.999)).rgb;
  vec3 bl = texture2D(reliefTex, clamp(uv + vec2(-e,  e), 0.001, 0.999)).rgb;
  vec3 bc = texture2D(reliefTex, clamp(uv + vec2(0.0,  e), 0.001, 0.999)).rgb;
  vec3 br = texture2D(reliefTex, clamp(uv + vec2( e,  e), 0.001, 0.999)).rgb;

  float fTL = (channel == 0) ? tl.r : ((channel == 1) ? tl.g : tl.b);
  float fTC = (channel == 0) ? tc.r : ((channel == 1) ? tc.g : tc.b);
  float fTR = (channel == 0) ? tr.r : ((channel == 1) ? tr.g : tr.b);
  float fML = (channel == 0) ? ml.r : ((channel == 1) ? ml.g : ml.b);
  float fMR = (channel == 0) ? mr.r : ((channel == 1) ? mr.g : mr.b);
  float fBL = (channel == 0) ? bl.r : ((channel == 1) ? bl.g : bl.b);
  float fBC = (channel == 0) ? bc.r : ((channel == 1) ? bc.g : bc.b);
  float fBR = (channel == 0) ? br.r : ((channel == 1) ? br.g : br.b);

  float dU = ((fTR + 2.0 * fMR + fBR) - (fTL + 2.0 * fML + fBL)) * 0.25;
  float dV = ((fBL + 2.0 * fBC + fBR) - (fTL + 2.0 * fTC + fTR)) * 0.25;
  return vec2(dU, dV);
}

vec3 shadeBlueEnamel(vec3 N, vec3 V, vec2 p, float rr) {
  float ndv = max(0.0, dot(N, V));
  float fr = pow(1.0 - ndv, 5.0);
  vec3 env = sampleReflectionProbe(reflect(-V, N), 0.085);
  float light = envLuma(env);
  vec3 tint = envTint(env, light, 0.55);
  vec3 diffEnv = sampleReflectionProbe(N, 0.88);
  float ao = 1.0 - 0.27 * exp(-abs(rr - 1.845) * 26.0) - 0.14 * exp(-abs(rr - 1.338) * 38.0);
  float fill = 0.78 + 0.14 * sat(envLuma(diffEnv) * 0.45) + 0.22 * sat(-p.y * 0.29 + 0.46) + 0.09 * N.x;
  float spec = (0.0016 + 0.0175 * max(0.0, light - 1.05) + 0.112 * fr) * min(2.4, 0.36 + light * 0.52);
  return vec3(0.0038, 0.0110, 0.114) * fill * ao + vec3(0.955, 0.978, 1.0) * tint * spec * ao;
}

vec3 shadeBlackEnamel(vec3 N, vec3 V, vec2 p) {
  float ndv = max(0.0, dot(N, V));
  float fr = pow(1.0 - ndv, 5.0);
  vec3 env = sampleReflectionProbe(reflect(-V, N), 0.085);
  float light = envLuma(env);
  vec3 tint = envTint(env, light, 0.45);
  vec3 diffEnv = sampleReflectionProbe(N, 0.88);
  float fill = 0.78 + 0.14 * sat(envLuma(diffEnv) * 0.45) + 0.22 * sat(-p.y * 0.29 + 0.46) + 0.09 * N.x;
  float spec = (0.0012 + 0.0052 * max(0.0, light - 1.25) + 0.092 * fr) * min(2.1, 0.34 + light * 0.46);
  return vec3(0.0038, 0.0030, 0.0056) * fill + vec3(0.955, 0.978, 1.0) * tint * spec;
}

vec3 shadeRaisedGoldType(vec3 N, vec3 V, vec2 p, vec4 g) {
  float ndv = max(0.0, dot(N, V));
  float fr = pow(1.0 - ndv, 5.0);
  vec3 env = sampleReflectionProbe(reflect(-V, N), 0.38);
  float light = envLuma(env);
  vec3 tint = envTint(env, light, 0.60);
  float scale = 0.42 + 0.21 * min(3.4, light) + 0.05 * p.y;
  return vec3(1.0, 0.77, 0.33) * tint * (scale + g.w * 0.096 + g.z * 0.048) + tint * vec3(fr * 0.26);
}

vec3 shadeSatinGoldField(vec3 N, vec3 V, vec2 p, vec4 g) {
  float ndv = max(0.0, dot(N, V));
  float fr = pow(1.0 - ndv, 5.0);
  vec3 env = sampleReflectionProbe(reflect(-V, N), 0.64);
  vec3 diffEnv = sampleReflectionProbe(N, 0.90);
  float light = mix(envLuma(env), envLuma(diffEnv), 0.35);
  vec3 tint = envTint(env, envLuma(env), 0.55);
  float scale = 0.31 + 0.23 * min(3.0, light) + 0.08 * p.y;
  return vec3(0.955, 0.78, 0.25) * tint * (scale + g.w * 0.096 + g.z * 0.048) + tint * vec3(fr * 0.26);
}

vec3 shadePolishedBrass(vec3 N, vec3 V) {
  float ndv = max(0.0, dot(N, V));
  float fr = pow(1.0 - ndv, 5.0);
  vec3 env = sampleReflectionProbe(reflect(-V, N), 0.15);
  vec3 reflRgb = env * 0.44 + vec3(0.040);
  return mix(vec3(0.991, 0.722, 0.21), vec3(1.0), fr * 0.50) * reflRgb;
}

void main(void) {
  vec3 pos = vBlenderPos;
  vec2 p = pos.xz;
  float rr = length(p);
  int kind = int(floor(vMatId + 0.5));

  vec3 sandRgb = texture2D(sandNormalTex, p * 0.867).rgb;
  float sandSpk = texture2D(sandSparkleTex, p * 0.867).r;
  vec4 g = vec4(sandRgb, sandSpk) - 0.5;

  vec3 baseLocalN = normalize(vLocalNormal);
  vec3 V = normalize(cameraPosition - vWorldPosition);
  vec3 c = vec3(0.0);

  // Front-facing blue enamel (kind 2) & central satin gold field (kind 3) carry 2D POM + bevel-normal relief
  if (hasReliefMap > 0.5 && (kind == 2 || kind == 3) && baseLocalN.z < -0.5) {
    vec2 baseRUV = vec2(
      (pos.x - reliefDomain.x) / reliefDomain.z + 0.5,
      (reliefDomain.y + reliefDomain.z * 0.5 - pos.z) / reliefDomain.z
    );
    vec3 viewLocal = normalize(vec3(
      dot(world[0].xyz, V),
      dot(world[1].xyz, V),
      dot(world[2].xyz, V)
    ));
    vec2 rUV = traceFrontReliefParallax(baseRUV, viewLocal, kind);
    vec3 rSample = texture2D(reliefTex, rUV).rgb;

    if (kind == 2) {
      vec3 blueLocalN = normalize(baseLocalN + vec3(pos.x * 0.064, pos.z * 0.064, 0.0));
      vec3 blueWorldN = normalize(mat3(world) * blueLocalN);
      vec3 blueCol = shadeBlueEnamel(blueWorldN, V, p, rr);

      float hLet = rSample.r;
      if (hLet > 0.005) {
        vec2 gradL = sampleReliefGradient(rUV, 0);
        // Beveled letter shoulder normal catches studio softbox specular like stamped 3D gold type
        vec3 letLocalN = normalize(baseLocalN + vec3(pos.x * 0.045 - gradL.x * 0.85, pos.z * 0.045 + gradL.y * 0.85, 0.0));
        vec3 letWorldN = normalize(mat3(world) * letLocalN);
        vec3 letCol = shadeRaisedGoldType(letWorldN, V, p, g);
        float edgeMask = smoothstep(0.06, 0.38, hLet);
        float footAo = 1.0 - 0.22 * smoothstep(0.0, 0.35, hLet) * (1.0 - edgeMask);
        c = mix(blueCol * footAo, letCol, edgeMask);
      } else {
        c = blueCol;
      }
    } else {
      vec3 fieldLocalN = normalize(baseLocalN + vec3(pos.x * 0.045, pos.z * 0.045, 0.0));
      vec3 fieldWorldN = normalize(mat3(world) * fieldLocalN);
      vec3 fieldCol = shadeSatinGoldField(fieldWorldN, V, p, g);

      float hRim = rSample.g;
      float hOnyx = rSample.b;
      if (hRim > 0.005 || hOnyx > 0.005) {
        vec2 gradRim = sampleReliefGradient(rUV, 1);
        vec3 rimLocalN = normalize(baseLocalN + vec3(-gradRim.x * 0.95, gradRim.y * 0.95, 0.0));
        vec3 rimWorldN = normalize(mat3(world) * rimLocalN);
        vec3 rimCol = shadePolishedBrass(rimWorldN, V);
        float rimMask = smoothstep(0.06, 0.36, hRim);
        float rimFootAo = 1.0 - 0.24 * smoothstep(0.0, 0.32, hRim) * (1.0 - rimMask);
        c = mix(fieldCol * rimFootAo, rimCol, rimMask);

        if (hOnyx > 0.005) {
          vec2 gradOnyx = sampleReliefGradient(rUV, 2);
          vec3 onyxLocalN = normalize(baseLocalN + vec3(pos.x * 0.045 - gradOnyx.x * 0.88, pos.z * 0.045 + gradOnyx.y * 0.88, 0.0));
          vec3 onyxWorldN = normalize(mat3(world) * onyxLocalN);
          vec3 onyxCol = shadeBlackEnamel(onyxWorldN, V, p);
          float onyxMask = smoothstep(0.10, 0.44, hOnyx);
          c = mix(c, onyxCol, onyxMask);
        }
      } else {
        c = fieldCol;
      }
    }
  } else {
    vec3 localN = baseLocalN;
    float flatCheekMask = 0.0;
    if (kind >= 2 && kind <= 5) {
      float domeK = (kind == 2) ? 0.064 : 0.045;
      localN = normalize(localN + vec3(pos.x * domeK, pos.z * domeK, 0.0));
    } else if (kind == 1) {
      localN = normalize(localN + vec3(g.x * 0.726, g.y * 0.764, 0.0));
    } else if (kind == 6 && pos.x > 0.98) {
      // Stamped brass catch fork cheeks have subtle die-struck pillow curvature (~10 deg across
      // the cheek) so crisp mirror-gold reflections glide smoothly as a wave instead of strobing
      // the entire flat face on/off simultaneously.
      flatCheekMask = smoothstep(0.82, 0.96, abs(baseLocalN.x));
      if (flatCheekMask > 0.001) {
        vec2 cheekLocal = vec2(pos.y - 0.36, pos.z - 0.50);
        // localN is in Babylon coords: (x, y=blenderZ, z=blenderY)
        vec3 crowned = normalize(baseLocalN + vec3(0.0, cheekLocal.y * 0.85, cheekLocal.x * 0.85));
        localN = normalize(mix(baseLocalN, crowned, flatCheekMask));
      }
    }

    vec3 N = normalize(mat3(world) * localN);
    float ndv = max(0.0, dot(N, V));
    float fr = pow(1.0 - ndv, 5.0);

    if (kind == 2) {
      c = shadeBlueEnamel(N, V, p, rr);
    } else if (kind == 4) {
      c = shadeBlackEnamel(N, V, p);
    } else if (kind == 3) {
      c = shadeSatinGoldField(N, V, p, g);
    } else if (kind == 5) {
      c = shadeRaisedGoldType(N, V, p, g);
    } else if (kind == 1) {
      float rough = clamp(0.42 - g.z * 0.72, 0.10, 0.86);
      vec3 env = sampleReflectionProbe(reflect(-V, N), rough);
      float light = envLuma(env);
      vec3 tint = envTint(env, light, 0.48);
      vec3 diffEnv = sampleReflectionProbe(normalize(mat3(world) * baseLocalN), 0.88);
      float broad = envLuma(diffEnv);
      float fall = sat(0.53 - 0.32 * p.y);
      vec3 gold = mix(vec3(0.355, 0.276, 0.042), vec3(0.415, 0.392, 0.098), fall);
      float lum = 0.54 + 0.10 * min(broad, 2.2) + 0.32 * min(light, 3.6) + g.z * 0.31 + g.w * 0.68;
      float sparkle =
        smoothstep(1.8, 5.4, light) * 0.135 +
        smoothstep(0.18, 0.40, g.x + g.w * 0.35) * 0.046;
      float x = p.x;
      float lift = smoothstep(0.58, 1.025, -x) * 0.071;
      float d = sdBox2D(vec2(x - 0.096, p.y - 0.45), vec2(1.172, 0.297 - lift));
      float ao = 1.0 - 0.35 * exp(-max(0.0, d) * 29.0) - 0.10 * exp(-max(0.0, d) * 5.0);
      float shadow = sdBox2D(vec2(x - 0.11, p.y - 0.393), vec2(1.152, 0.26 - lift));
      ao -= 0.156 * exp(-max(0.0, shadow) * 9.0);
      c = ao * (gold * tint * lum + vec3(0.98, 0.96, 0.82) * tint * sparkle + tint * vec3(0.08 * fr));
    } else {
      // Mirror-bright 18K jewelry gold on needle, spring, dome & bezel (0.070 / 0.13);
      // flat stamped catch fork cheeks use die-struck crown + 0.125 polish so reflections sweep smoothly.
      float rough = (kind == 8)
        ? 0.48
        : ((kind == 7) ? 0.24 : ((kind == 0) ? 0.13 : mix(0.070, 0.125, flatCheekMask)));
      vec3 env = sampleReflectionProbe(reflect(-V, N), rough);
      vec3 brass = vec3(0.991, 0.722, 0.21);
      float ao = 1.0;
      if (kind >= 6) {
        float field = abs(pos.y - 0.155);
        ao = 0.72 + 0.28 * smoothstep(0.005, 0.11, field);
        if (kind == 6) {
          brass = vec3(0.857, 0.785, 0.235);
          if (pos.x > 1.015) ao *= 0.87 + 0.13 * abs(baseLocalN.x);
          if (pos.x < -0.795) ao *= 0.85 + 0.15 * abs(baseLocalN.y);
        } else if (kind == 7) {
          brass = vec3(0.64, 0.49, 0.105);
        } else if (kind == 8) {
          brass = vec3(0.67, 0.482, 0.090);
          float studs = min(length(p - vec2(0.547, 0.45)), length(p - vec2(-0.178, 0.45)));
          float bar = 1.0 - 0.29 * exp(-abs(p.y - 0.515) * 14.0);
          ao *= 1.0 - 0.32 * exp(-abs(studs - 0.134) * 55.0);
          ao *= bar + 0.045;
          if (studs > 0.14) {
            ao *= 0.92 + 0.08 * smoothstep(0.0, 0.12, min(abs(p.x - 1.124), abs(p.x + 0.925)));
          }
        }
      }
      vec3 reflRgb = env * ((kind == 0) ? 0.48 : 0.54) + vec3(0.032);
      if (kind == 6) {
        reflRgb *= 0.86 + 0.22 * max(0.0, N.y);
      }
      if (kind == 8) reflRgb = vec3(0.28) + env * 0.34;
      c = mix(brass, vec3(1.0), fr * 0.56) * reflRgb * ao;
    }
  }

  vec3 mapped = tonemapPbrNeutral(c);
  gl_FragColor = vec4(mix(linearToSrgb(mapped), mapped, outputLinear), 1.0);
}`;
}

export function getEnamelBroochFragmentShaderSource(): string {
  registerEnamelBroochShader();
  return Effect.ShadersStore[`${ENAMEL_BROOCH_SHADER_NAME}FragmentShader`];
}
