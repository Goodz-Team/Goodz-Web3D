import { Effect } from "@babylonjs/core/Materials/effect";

export function registerUnityCardBagMaterialShaders() {
// Shaders stay inline because they are direct ports of the Unity graph/HLSL math and share many constants.
Effect.ShadersStore["laserFoilVertexShader"] = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec4 tangent;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 worldViewProjection;
uniform mat4 directionalKeyShadowMatrix;
uniform mat4 directionalVioletShadowMatrix;
uniform float normalOffset;
varying vec2 vUV;
varying vec3 vWorldNormal;
varying vec3 vWorldTangent;
varying vec3 vWorldBitangent;
varying vec3 vWorldPosition;
varying vec4 vDirectionalKeyShadowPosition;
varying vec4 vDirectionalVioletShadowPosition;
void main(void) {
  vUV = uv;
  vec3 displaced = position + normal * normalOffset;
  vec4 worldPosition = world * vec4(displaced, 1.0);
  vWorldPosition = worldPosition.xyz;
  vWorldNormal = normalize(mat3(world) * normal);
  vWorldTangent = normalize(mat3(world) * tangent.xyz);
  vWorldBitangent = normalize(cross(vWorldNormal, vWorldTangent) * tangent.w);
  vDirectionalKeyShadowPosition = directionalKeyShadowMatrix * worldPosition;
  vDirectionalVioletShadowPosition = directionalVioletShadowMatrix * worldPosition;
  gl_Position = worldViewProjection * vec4(displaced, 1.0);
}`;

Effect.ShadersStore["frontSurfaceFragmentShader"] = `
#extension GL_OES_standard_derivatives : enable
#extension GL_EXT_shader_texture_lod : enable
precision highp float;
uniform mat4 view;
varying vec2 vUV;
varying vec3 vWorldNormal;
varying vec3 vWorldTangent;
varying vec3 vWorldBitangent;
varying vec3 vWorldPosition;
varying vec4 vDirectionalKeyShadowPosition;
varying vec4 vDirectionalVioletShadowPosition;
uniform sampler2D baseTex;
uniform sampler2D baseAuxTex;
uniform sampler2D maskTex;
uniform sampler2D distortTex;
uniform sampler2D normalTex;
uniform sampler2D surfaceNormalTex;
uniform sampler2D multipleTex;
uniform sampler2D directionalKeyShadowTex;
uniform sampler2D directionalVioletShadowTex;
uniform samplerCube laserTex;
uniform samplerCube envTex;
uniform samplerCube reflectionTex;
uniform sampler2D hotStampingMaskTex;
uniform sampler2D hotStampingNormalTex;
uniform sampler2D hotStampingDistortTex;
uniform samplerCube hotStampingCubeTex;
uniform float reflectionSrgb;
uniform float reflectionMipScale;
uniform float reflectionMipBias;
uniform float reflectionSeamSmoothness;
uniform float reflectionCubeSize;
uniform float reflectionLodGenerationScale;
uniform vec3 cameraPosition;
uniform vec3 mainColor;
uniform vec3 laserColor02;
uniform float mainAddTexMode;
uniform float fakeLightEnabled;
uniform vec3 fakeLightColor;
uniform float fakeLightLerp;
uniform vec3 fakeLightRotationAxis;
uniform float fakeLightRotator;
uniform float fakeLightCycle;
uniform vec3 fakeLightPoint;
uniform float fakeLightSmooth;
uniform vec3 directionalKeyDirection;
uniform vec3 directionalKeyColor;
uniform vec3 directionalVioletDirection;
uniform vec3 directionalVioletColor;
uniform vec3 directionalFillDirection;
uniform vec3 directionalFillColor;
uniform float directionalKeyShadowSource;
uniform float directionalVioletShadowSource;
uniform float directionalFillShadowSource;
uniform float frontBaseScale;
uniform float frontLaser01Scale;
uniform float frontIndirect;
uniform float frontDirectScale;
uniform float frontSpecularScale;
uniform float outputLinear;
uniform float bloomAlphaMask;
uniform float contrast;
uniform float saturation;
uniform float normalPower;
uniform float specularPower;
uniform float roughnessPower;
uniform float laserPower;
uniform float laserSaturation;
uniform float laserContrast;
uniform float laserMainLerp02;
uniform float laserMaskContrast02;
uniform float laserSpecularMaskPower02;
uniform float directionalKeyIntensity;
uniform float directionalVioletIntensity;
uniform float directionalFillIntensity;
uniform vec2 directionalKeyShadowDepthValues;
uniform vec2 directionalVioletShadowDepthValues;
uniform vec2 directionalKeyShadowTexelSize;
uniform vec2 directionalVioletShadowTexelSize;
uniform float directionalKeyShadowBias;
uniform float directionalVioletShadowBias;
uniform float directionalKeyShadowSoftness;
uniform float directionalVioletShadowSoftness;
uniform float directionalKeyShadowMinimumVisibility;
uniform float directionalVioletShadowMinimumVisibility;
uniform float directionalKeyShadowStrength;
uniform float directionalVioletShadowStrength;
uniform float directionalKeyShadowDepthIsFloat;
uniform float directionalVioletShadowDepthIsFloat;
uniform float receiveShadows;
uniform vec2 laserDistortTexScale02;
uniform vec2 laserDistortTexOffset02;
uniform float laserDistortTexContrast02;
uniform float laserDistortTexPower02;
uniform float laserDistortScale02;
uniform float laserDistortMask02;
uniform vec2 laserNormalTexScale02;
uniform vec2 laserNormalTexOffset02;
uniform float laserNormalPower02;
uniform float laserFlip02;
uniform float laserContrast02;
uniform float laserClamp02;
uniform float laserSaturation02;
uniform float laserPower02;
uniform float laserReflectionScale02;
uniform float laserType02;
uniform float laserLerp02;
uniform float laserEndSaturation02;
uniform vec2 surfaceNormalTexScale;
uniform vec2 surfaceNormalTexOffset;
uniform float hotStampingEnabled;
uniform float hotStampingUseGeometryNormal;
uniform vec2 hotStampingDistortTexScale;
uniform float hotStampingDistortScale;
uniform float hotStampingNormalLerp;
uniform float hotStampingNormalPower;
uniform float hotStampingNormalPowerIn;
uniform float hotStampingSmoothness;
uniform float hotStampingCubeRotator;
uniform float hotStampingCubePower;
uniform float hotStampingCubeSaturation;
uniform float hotStampingCubeContrast;
const vec3 LUMA = vec3(0.2126729, 0.7151522, 0.072175);

vec3 saturateColor(vec3 color, float amount) {
  float gray = dot(color, LUMA);
  return mix(vec3(gray), color, amount);
}

vec3 calculateContrast(float contrastValue, vec3 color) {
  // Unity calls CalculateContrast with half4(color, 0.0), so the matrix offset is multiplied by w=0.
  return color * contrastValue;
}

vec3 srgbToLinear(vec3 color) {
  vec3 c = max(color, vec3(0.0));
  vec3 lo = c / 12.92;
  vec3 hi = pow((c + vec3(0.055)) / 1.055, vec3(2.4));
  return mix(lo, hi, step(vec3(0.04045), c));
}

vec3 linearToSrgb(vec3 color) {
  vec3 c = max(color, vec3(0.0));
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), c));
}

vec3 sampleUnityCubeTexture(samplerCube cubeMap, vec3 direction) {
  return textureCube(cubeMap, normalize(direction)).rgb;
}

vec3 sampleUnityPrimaryLaserCubeTexture(samplerCube cubeMap, vec3 direction) {
  return textureCube(cubeMap, normalize(direction)).rgb;
}

float safePow(float value, float powerValue) {
  return pow(abs(value), powerValue);
}

vec3 rotateUnityVectorAroundAxis(vec3 original, vec3 axis, float angle) {
  float cosine = cos(angle);
  float sine = sin(angle);
  return original * cosine + cross(axis, original) * sine + axis * dot(axis, original) * (1.0 - cosine);
}

float unityDirectSpecular(
  vec3 normalWS,
  vec3 lightDirectionWS,
  vec3 viewDirectionWS,
  float roughness2,
  float roughness2MinusOne,
  float normalizationTerm
) {
  vec3 halfDir = normalize(lightDirectionWS + viewDirectionWS);
  float noH = max(dot(normalWS, halfDir), 0.0);
  float loH = max(dot(lightDirectionWS, halfDir), 0.0);
  float d = noH * noH * roughness2MinusOne + 1.00001;
  // URP caps specularTerm at 1000 on its half-precision path (BRDF.hlsl DirectBRDFSpecular);
  // Unity's frame output matches that ceiling, so keep it here to avoid overshooting bloom.
  return min(roughness2 / ((d * d) * max(0.1, loH * loH) * normalizationTerm), 1000.0);
}

vec2 reflectionUv(vec3 direction) {
  vec3 dir = normalize(direction);
  return vec2(
    atan(dir.z, dir.x) / 6.28318530718 + 0.5,
    asin(clamp(dir.y, -1.0, 1.0)) / 3.14159265359 + 0.5
  );
}

vec2 reflectionProbeUv(vec3 direction) {
  vec2 uv = reflectionUv(direction);
  return vec2(fract(uv.x), clamp(uv.y, 0.0, 1.0));
}

vec2 unityCubemapAtlasUv(vec3 direction) {
  vec3 dir = normalize(direction);
  vec3 absDir = abs(dir);
  float face = 0.0;
  vec2 uv = vec2(0.0);

  if (absDir.x >= absDir.y && absDir.x >= absDir.z) {
    if (dir.x > 0.0) {
      face = 0.0;
      uv = vec2(-dir.z, -dir.y) / absDir.x;
    } else {
      face = 1.0;
      uv = vec2(dir.z, -dir.y) / absDir.x;
    }
  } else if (absDir.y >= absDir.z) {
    if (dir.y > 0.0) {
      face = 2.0;
      uv = vec2(dir.x, dir.z) / absDir.y;
    } else {
      face = 3.0;
      uv = vec2(dir.x, -dir.z) / absDir.y;
    }
  } else {
    if (dir.z > 0.0) {
      face = 4.0;
      uv = vec2(dir.x, -dir.y) / absDir.z;
    } else {
      face = 5.0;
      uv = vec2(-dir.x, -dir.y) / absDir.z;
    }
  }

  uv = uv * 0.5 + 0.5;
  return vec2((face + clamp(uv.x, 0.002, 0.998)) / 6.0, clamp(uv.y, 0.002, 0.998));
}

float unityPerceptualRoughnessToMipmapLevel(float perceptualRoughness) {
  float unityRoughness = perceptualRoughness * (1.7 - 0.7 * perceptualRoughness);
  float unityMip = unityRoughness * reflectionMipScale;
  float prefilteredAlpha = max(perceptualRoughness * perceptualRoughness, 0.0005);
  float prefilteredMip = max(log2(max(reflectionCubeSize * prefilteredAlpha, 1.0)) * reflectionLodGenerationScale, 0.0);
  return clamp(max(unityMip, prefilteredMip) + reflectionMipBias, 0.0, reflectionMipScale);
}

vec3 sampleUnityReflectionProbe(samplerCube probeTex, vec3 direction, float perceptualRoughness) {
  vec3 dir = normalize(direction);
  float mipLevel = unityPerceptualRoughnessToMipmapLevel(perceptualRoughness);
  return textureCubeLodEXT(probeTex, dir, mipLevel).rgb;
}

vec3 unpackUnityNormal(vec4 packedNormal, float scaleValue) {
  packedNormal.w *= packedNormal.x;
  vec3 normalSample;
  normalSample.xy = packedNormal.wy * 2.0 - 1.0;
  normalSample.z = sqrt(max(1.0e-16, 1.0 - clamp(dot(normalSample.xy, normalSample.xy), 0.0, 1.0)));
  normalSample.xy *= scaleValue;
  normalSample.z = mix(1.0, normalSample.z, clamp(scaleValue, 0.0, 1.0));
  return normalSample;
}

vec3 unpackUnitySurfaceNormal(vec4 packedNormal, float scaleValue) {
  packedNormal.w *= packedNormal.x;
  vec3 normalSample;
  normalSample.xy = packedNormal.wy * 2.0 - 1.0;
  normalSample.z = sqrt(max(1.0e-16, 1.0 - clamp(dot(normalSample.xy, normalSample.xy), 0.0, 1.0)));
  normalSample.xy *= scaleValue;
  normalSample.z = mix(1.0, normalSample.z, clamp(scaleValue, 0.0, 1.0));
  return normalSample;
}

vec3 tangentFrameNormal(vec3 tangentNormal) {
  return normalize(mat3(normalize(vWorldTangent), normalize(vWorldBitangent), normalize(vWorldNormal)) * tangentNormal);
}

vec3 tangentFrameVector(vec3 tangentVector) {
  return mat3(normalize(vWorldTangent), normalize(vWorldBitangent), normalize(vWorldNormal)) * tangentVector;
}

float unpackUnityShadowDepth(vec4 color) {
  const vec4 bitShift = vec4(1.0 / (255.0 * 255.0 * 255.0), 1.0 / (255.0 * 255.0), 1.0 / 255.0, 1.0);
  return dot(color, bitShift);
}

float readUnityShadowDepth(vec4 color, float depthIsFloat) {
  return mix(unpackUnityShadowDepth(color), color.r, step(0.5, depthIsFloat));
}

float compareUnityShadowDepth(
  sampler2D shadowTex,
  vec2 uv,
  float receiverDepth,
  float depthIsFloat
) {
  float casterDepth = readUnityShadowDepth(texture2D(shadowTex, uv), depthIsFloat);
  return step(receiverDepth, casterDepth + 0.00002);
}

float sampleUnityDirectionalShadow(
  sampler2D shadowTex,
  vec4 shadowPosition,
  vec2 depthValues,
  vec2 texelSize,
  float receiverBias,
  float softnessTexels,
  float minimumVisibility,
  float strength,
  float depthIsFloat
) {
  if (receiveShadows < 0.5 || strength <= 0.0) {
    return 1.0;
  }

  vec3 clipSpace = shadowPosition.xyz / max(abs(shadowPosition.w), 1.0e-5);
  vec2 uv = clipSpace.xy * 0.5 + vec2(0.5);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    return 1.0;
  }

  float receiverDepth = (shadowPosition.z + depthValues.x) / max(depthValues.y, 1.0e-5) - receiverBias;
  if (receiverDepth < 0.0 || receiverDepth > 1.0) {
    return 1.0;
  }

  vec2 radius = texelSize * max(softnessTexels, 0.0);
  float visibility = 0.0;
  visibility += compareUnityShadowDepth(shadowTex, uv, receiverDepth, depthIsFloat) * 0.18;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2( radius.x, 0.0), receiverDepth, depthIsFloat) * 0.11;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(-radius.x, 0.0), receiverDepth, depthIsFloat) * 0.11;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(0.0,  radius.y), receiverDepth, depthIsFloat) * 0.11;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(0.0, -radius.y), receiverDepth, depthIsFloat) * 0.11;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2( radius.x,  radius.y), receiverDepth, depthIsFloat) * 0.095;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(-radius.x,  radius.y), receiverDepth, depthIsFloat) * 0.095;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2( radius.x, -radius.y), receiverDepth, depthIsFloat) * 0.095;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(-radius.x, -radius.y), receiverDepth, depthIsFloat) * 0.095;

  visibility = max(visibility, minimumVisibility);
  return mix(1.0, visibility, clamp(strength, 0.0, 1.0));
}

float selectUnityDirectionalShadow(float source, float primaryShadow, float secondaryShadow) {
  if (source < 0.5) {
    return 1.0;
  }

  if (source < 1.5) {
    return primaryShadow;
  }

  return secondaryShadow;
}

void main(void) {
  vec4 base = texture2D(baseTex, vUV);
  vec3 baseLinear = srgbToLinear(base.rgb);
  vec3 baseSample = base.rgb;
  vec3 maskTexel = texture2D(maskTex, vUV).rgb;
#ifdef CARD_BAG_LASER_MASK_SRGB
  float maskSample = maskTexel.r;
#else
  float maskSample = srgbToLinear(maskTexel).r;
#endif
  float laserMask = safePow(1.0 - maskSample, laserMaskContrast02);
  vec4 multipleSample = texture2D(multipleTex, vUV);
  vec4 multiple = vec4(srgbToLinear(multipleSample.rgb), multipleSample.a);

  vec3 surfaceNormalSample = unpackUnitySurfaceNormal(
    texture2D(surfaceNormalTex, vUV * surfaceNormalTexScale + surfaceNormalTexOffset),
    normalPower
  );
  vec3 baseTangentNormal = normalize(surfaceNormalSample);
  vec3 surfaceNormal = tangentFrameNormal(baseTangentNormal);
  vec3 viewDirection = normalize(cameraPosition - vWorldPosition);

  vec3 source = saturateColor(pow(abs(baseLinear), vec3(contrast)), saturation);
  vec4 baseAuxSample = texture2D(baseAuxTex, vUV);
  vec4 mainAdd = vec4(srgbToLinear(baseAuxSample.rgb), baseAuxSample.a);
  vec3 sourceWithMainAdd = mix(source, mainAdd.rgb, mainAdd.a * mainAddTexMode);
  vec3 laser01Raw = sampleUnityPrimaryLaserCubeTexture(laserTex, reflect(-viewDirection, surfaceNormal));
  vec3 laser01 = saturateColor(pow(abs(laser01Raw), vec3(laserContrast)), laserSaturation) * laserPower;
  float primaryLaserMask = mix(srgbToLinear(baseAuxSample.rgb).r, 1.0, mainAddTexMode);
  vec3 baseTerm =
    mainColor *
    (sourceWithMainAdd * (1.0 - laserMask * laserMainLerp02)) *
    frontBaseScale;

  vec3 keyLightDir = normalize(-directionalKeyDirection);
  vec3 violetLightDir = normalize(-directionalVioletDirection);
  vec3 fillLightDir = normalize(-directionalFillDirection);
  vec3 keyLightColor = srgbToLinear(directionalKeyColor);
  vec3 violetLightColor = srgbToLinear(directionalVioletColor);
  vec3 fillLightColor = srgbToLinear(directionalFillColor);
  float primaryShadow = sampleUnityDirectionalShadow(
    directionalKeyShadowTex,
    vDirectionalKeyShadowPosition,
    directionalKeyShadowDepthValues,
    directionalKeyShadowTexelSize,
    directionalKeyShadowBias,
    directionalKeyShadowSoftness,
    directionalKeyShadowMinimumVisibility,
    directionalKeyShadowStrength,
    directionalKeyShadowDepthIsFloat
  );
  float secondaryShadow = sampleUnityDirectionalShadow(
    directionalVioletShadowTex,
    vDirectionalVioletShadowPosition,
    directionalVioletShadowDepthValues,
    directionalVioletShadowTexelSize,
    directionalVioletShadowBias,
    directionalVioletShadowSoftness,
    directionalVioletShadowMinimumVisibility,
    directionalVioletShadowStrength,
    directionalVioletShadowDepthIsFloat
  );

  vec3 contrastGate = calculateContrast(0.3, clamp(baseLinear, vec3(0.0), vec3(0.5)));
  vec3 laser01Term = laser01 * primaryLaserMask * frontLaser01Scale;
  float distortion = safePow(
    srgbToLinear(texture2D(distortTex, vUV * laserDistortTexScale02 + laserDistortTexOffset02).rgb).r,
    laserDistortTexContrast02
  );
  vec3 normalSample = unpackUnityNormal(
    texture2D(normalTex, vUV * laserNormalTexScale02 + laserNormalTexOffset02),
    laserNormalPower02
  );
  vec3 perturbedNormal = tangentFrameVector(normalSample);
  vec3 reflected = reflect(-viewDirection, perturbedNormal) + (distortion - 0.25) * laserDistortScale02;

  vec3 laserCubeRaw = sampleUnityCubeTexture(envTex, reflected);
  vec3 flippedCube = mix(1.0 - laserCubeRaw, laserCubeRaw, laserFlip02);
  vec3 laserCube = clamp(pow(abs(flippedCube), vec3(laserContrast02)), vec3(laserClamp02), vec3(1.0));
  laserCube = saturateColor(laserCube, laserSaturation02);

  vec3 unityLaser02 =
    (clamp(distortion, 0.0, 1.0) * laserDistortTexPower02 * laserMask) +
    (clamp(laserCube, 0.0, 1.0) * laserPower02 * laserMask * laserColor02);
  vec3 distortionMasked = mix(unityLaser02, distortion * unityLaser02, laserDistortMask02);
  vec3 typedLaser = mix(distortionMasked, distortionMasked * contrastGate, laserType02);
  vec3 blendedLaser = mix(typedLaser, contrastGate * typedLaser, laserLerp02);
  vec3 finalLaser = saturateColor(blendedLaser, laserEndSaturation02);
  vec3 maskLayerBase = finalLaser * mainColor * frontBaseScale;
  vec3 mainBase = baseTerm + laser01Term + maskLayerBase;

  float smoothness = clamp(roughnessPower * multiple.b, 0.0, 1.0);
  if (hotStampingEnabled > 0.5) {
    float hotMask = srgbToLinear(texture2D(hotStampingMaskTex, vUV).rgb).r;
    float hotBaseRetain = 1.0 - hotMask;
    float hotDistort = srgbToLinear(texture2D(hotStampingDistortTex, vUV * hotStampingDistortTexScale).rgb).r;
    vec3 hotInnerNormal = normalize(vWorldNormal);
    if (hotStampingUseGeometryNormal < 0.5) {
      vec3 hotInnerNormalSample = unpackUnityNormal(texture2D(hotStampingNormalTex, vUV), hotStampingNormalPowerIn);
      hotInnerNormal = tangentFrameNormal(hotInnerNormalSample);
    }
    vec3 hotDirection = reflect(-viewDirection, hotInnerNormal);
    float hotRadians = radians(hotStampingCubeRotator);
    float hotCos = cos(hotRadians);
    float hotSin = sin(hotRadians);
    hotDirection.xz = vec2(
      hotCos * hotDirection.x - hotSin * hotDirection.z,
      hotSin * hotDirection.x + hotCos * hotDirection.z
    );
    hotDirection += vec3((hotDistort - 0.25) * hotStampingDistortScale);
    vec3 hotCube = sampleUnityCubeTexture(hotStampingCubeTex, hotDirection);
    vec3 hotFoil = saturateColor(pow(abs(hotCube), vec3(hotStampingCubeContrast)), hotStampingCubeSaturation);
    mainBase = mainBase * hotBaseRetain + hotFoil * hotStampingCubePower * hotMask * frontBaseScale;
    maskLayerBase *= hotBaseRetain;
    smoothness = clamp(smoothness * hotBaseRetain + hotMask * hotStampingSmoothness, 0.0, 1.0);

    if (hotStampingUseGeometryNormal < 0.5) {
      vec3 hotSurfaceNormalSample = unpackUnityNormal(texture2D(hotStampingNormalTex, vUV), hotStampingNormalPower);
      float hotNormalBaseLerp = clamp(hotBaseRetain - hotStampingNormalLerp, 0.0, 1.0);
      vec3 hotMaskedNormal = mix(hotSurfaceNormalSample, baseTangentNormal, hotNormalBaseLerp);
      surfaceNormal = tangentFrameNormal(normalize(hotMaskedNormal));
    }
  }

  if (fakeLightEnabled > 0.5) {
    vec3 worldNormal = normalize(vWorldNormal);
    vec3 viewVector = cameraPosition - vWorldPosition;
    vec3 viewDirectionTS = normalize(
      normalize(vWorldTangent) * viewVector.x +
      normalize(vWorldBitangent) * viewVector.y +
      worldNormal * viewVector.z
    );
    float fakeViewDot = dot(viewDirectionTS, worldNormal);
    vec3 viewNormal = (view * vec4(worldNormal, 0.0)).xyz;
    float fakeAngle = (
      fakeLightRotator + fakeLightCycle * (1.0 - fakeViewDot) * viewNormal.x
    ) * 3.14159265359;
    vec3 fakeDirection = rotateUnityVectorAroundAxis(
      fakeLightPoint,
      normalize(fakeLightRotationAxis),
      fakeAngle
    );
    float fakeNoL = dot(worldNormal, fakeDirection);
    float fakeMask = smoothstep(fakeLightSmooth * 9.99, 10.0, fakeNoL * fakeNoL);
    vec3 fakeLight = fakeMask * fakeLightColor;
    maskLayerBase *= 1.0 + fakeLight * fakeLightLerp;
    fakeLight = mix(fakeLight, fakeLight * mainBase, fakeLightLerp);
    mainBase += fakeLight;
  }

  float metallic = clamp(specularPower * (multiple.g - laserMask * laserSpecularMaskPower02), 0.0, 1.0);
  float oneMinusReflectivity = 0.96 - metallic * 0.96;
  float reflectivity = 1.0 - oneMinusReflectivity;
  vec3 brdfDiffuse = mainBase * oneMinusReflectivity;
  vec3 brdfSpecular = mix(vec3(0.04), mainBase, metallic);
  float perceptualRoughness = clamp(1.0 - smoothness, 0.0, 1.0);
  float roughness = max(perceptualRoughness * perceptualRoughness, 0.0078125);
  float roughness2 = max(roughness * roughness, 0.000061035);
  float roughness2MinusOne = roughness2 - 1.0;
  float normalizationTerm = roughness * 4.0 + 2.0;
  float keyNoL = max(dot(surfaceNormal, keyLightDir), 0.0);
  float violetNoL = max(dot(surfaceNormal, violetLightDir), 0.0);
  float fillNoL = max(dot(surfaceNormal, fillLightDir), 0.0);
  float keySpec = unityDirectSpecular(surfaceNormal, keyLightDir, viewDirection, roughness2, roughness2MinusOne, normalizationTerm);
  float violetSpec = unityDirectSpecular(surfaceNormal, violetLightDir, viewDirection, roughness2, roughness2MinusOne, normalizationTerm);
  float fillSpec = unityDirectSpecular(surfaceNormal, fillLightDir, viewDirection, roughness2, roughness2MinusOne, normalizationTerm);
  float keyLightShadow = selectUnityDirectionalShadow(directionalKeyShadowSource, primaryShadow, secondaryShadow);
  float violetLightShadow = selectUnityDirectionalShadow(directionalVioletShadowSource, primaryShadow, secondaryShadow);
  float fillLightShadow = selectUnityDirectionalShadow(directionalFillShadowSource, primaryShadow, secondaryShadow);
  vec3 directColor =
    (brdfDiffuse + brdfSpecular * keySpec) * keyLightColor * directionalKeyIntensity * keyNoL * keyLightShadow +
    (brdfDiffuse + brdfSpecular * violetSpec) * violetLightColor * directionalVioletIntensity * violetNoL * violetLightShadow +
    (brdfDiffuse + brdfSpecular * fillSpec) * fillLightColor * directionalFillIntensity * fillNoL * fillLightShadow;

  vec3 reflectionDir = reflect(-viewDirection, surfaceNormal);
  vec3 probeSample = sampleUnityReflectionProbe(reflectionTex, reflectionDir, perceptualRoughness);
  vec3 probeReflection = mix(probeSample, srgbToLinear(probeSample), reflectionSrgb);
  float fresnel = pow(1.0 - clamp(dot(surfaceNormal, viewDirection), 0.0, 1.0), 4.0);
  float surfaceReduction = 1.0 / (roughness2 + 1.0);
  float grazingTerm = clamp(smoothness + reflectivity, 0.0, 1.0);
  // 只缩放 Laser02 对环境探针镜面反射的增量。
  vec3 probeSpecular = brdfSpecular - maskLayerBase * metallic * (1.0 - laserReflectionScale02);
  vec3 environmentSpecular = probeReflection * surfaceReduction * mix(probeSpecular, vec3(grazingTerm), fresnel);
  vec3 color =
    directColor * frontDirectScale +
    brdfDiffuse * frontIndirect +
    environmentSpecular * frontSpecularScale;

  // Unity keeps LaserMask02 in BaseColor rather than Emission; gate it out of bloom extraction only.
  // Alpha is always 1 for compositing; bloom masking is handled in the prefilter pass.
  gl_FragColor = vec4(mix(linearToSrgb(color), color, outputLinear), 1.0);
}`;

}

export function getUnityCardBagFrontFragmentShaderSource() {
  registerUnityCardBagMaterialShaders();
  return Effect.ShadersStore["frontSurfaceFragmentShader"];
}
