import { Effect } from "@babylonjs/core/Materials/effect";

export const UNITY_CARD_LIT_SHADER_NAME = "ugcCardLitBack";
export const UNITY_CARD_LIT_FACE_SHADER_NAME = "ugcCardLitFace";

// 正面材质把 13 张 2D 贴图打包进一个 sampler2DArray(参考 src/card 的做法),
// 否则 18 个 sampler 超过 WebGL2 下限 MAX_TEXTURE_IMAGE_UNITS=16。
// 层顺序必须和 faceMaterial.ts 的打包顺序一致。
export const CARD_LIT_FACE_TEX_ARRAY_LAYERS = {
  mainTex: 0,
  normalMap: 1,
  laserMaskTex: 2,
  laserNormalMap: 3,
  laserRampTex: 4,
  lightRampTex: 5,
  glossOilDistortTex: 6,
  glossOilMaskTex: 7,
  laserDistortTex: 8,
  hotStampingMaskTex: 9,
  hotStampingDistortTex: 10,
  refPatternMaskTex: 11,
  refPatternNormalTex: 12
} as const;

function buildCardLitFaceFragmentSource(backFragmentSource: string): string {
  let source = backFragmentSource;
  for (const [sampler, layer] of Object.entries(CARD_LIT_FACE_TEX_ARRAY_LAYERS)) {
    source = source.split(`uniform sampler2D ${sampler};`).join("");
    source = source.replace(
      new RegExp(`texture2D\\(${sampler}, ([^)]+)\\)`, "g"),
      `texture(cardLitTexArray, vec3($1, ${layer}.0))`
    );
  }
  return source.replace(
    "uniform samplerCube laserTex;",
    "uniform highp sampler2DArray cardLitTexArray;\nuniform samplerCube laserTex;"
  );
}

function buildCardLitBackFragmentSource(fragmentSource: string): string {
  let source = fragmentSource
    .replace("uniform float refPatternEnabled;", "#define refPatternEnabled 0.0");
  // Babylon 在 shader 处理阶段统计 sampler，关闭分支也必须移除声明与采样。
  // RefPattern 在背面始终关闭，移除采样；HotStamping 在背面按材质启用(TikTok)，保留采样。
  const disabledSamples = [
    ["refPatternMaskTex", "texture2D(refPatternMaskTex, vUV)"],
    ["refPatternNormalTex", "texture2D(refPatternNormalTex, vUV)"]
  ];
  for (const [sampler, sample] of disabledSamples) {
    source = source
      .replace(new RegExp(`uniform sampler(?:2D|Cube) ${sampler};`), "")
      .replace(sample, "vec4(1.0)");
  }
  return source;
}

export function registerUnityCardLitShaders() {
  const vertexShaderSource = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec4 tangent;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 worldViewProjection;
uniform mat4 directionalKeyShadowMatrix;
uniform mat4 directionalVioletShadowMatrix;
varying vec2 vUV;
varying vec3 vWorldNormal;
varying vec3 vWorldTangent;
varying vec3 vWorldBitangent;
varying vec3 vWorldPosition;
varying vec4 vDirectionalKeyShadowPosition;
varying vec4 vDirectionalVioletShadowPosition;
void main(void) {
  vUV = uv;
  vec4 worldPosition = world * vec4(position, 1.0);
  vWorldPosition = worldPosition.xyz;
  vWorldNormal = normalize(mat3(world) * normal);
  vWorldTangent = normalize(mat3(world) * tangent.xyz);
  vWorldBitangent = normalize(cross(vWorldNormal, vWorldTangent) * tangent.w);
  vDirectionalKeyShadowPosition = directionalKeyShadowMatrix * worldPosition;
  vDirectionalVioletShadowPosition = directionalVioletShadowMatrix * worldPosition;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}`;

  const fragmentShaderSource = `
#extension GL_OES_standard_derivatives : enable
#extension GL_EXT_shader_texture_lod : enable
precision highp float;
varying vec2 vUV;
varying vec3 vWorldNormal;
varying vec3 vWorldTangent;
varying vec3 vWorldBitangent;
varying vec3 vWorldPosition;
varying vec4 vDirectionalKeyShadowPosition;
varying vec4 vDirectionalVioletShadowPosition;
uniform mat4 world;
uniform sampler2D mainTex;
uniform sampler2D normalMap;
uniform sampler2D laserMaskTex;
uniform sampler2D laserNormalMap;
uniform sampler2D laserRampTex;
uniform sampler2D lightRampTex;
uniform sampler2D glossOilDistortTex;
uniform sampler2D glossOilMaskTex;
uniform sampler2D laserDistortTex;
uniform sampler2D hotStampingMaskTex;
uniform sampler2D hotStampingDistortTex;
uniform sampler2D refPatternMaskTex;
uniform sampler2D refPatternNormalTex;
uniform samplerCube hotStampingCubeMap;
uniform sampler2D directionalKeyShadowTex;
uniform sampler2D directionalVioletShadowTex;
uniform samplerCube laserTex;
uniform samplerCube reflectionTex;
uniform vec3 cameraPosition;
uniform mat4 view;
uniform vec3 laserColor;
uniform vec3 lightColor;
uniform vec3 hotStampingColor;
uniform vec3 hotStampingCubeColor;
uniform vec3 directionalKeyDirection;
uniform vec3 directionalKeyColor;
uniform vec3 directionalVioletDirection;
uniform vec3 directionalVioletColor;
uniform vec3 directionalFillDirection;
uniform vec3 directionalFillColor;
uniform vec3 ambientSkyColor;
uniform vec3 ambientEquatorColor;
uniform vec3 ambientGroundColor;
uniform float ambientIntensity;
uniform float directionalKeyIntensity;
uniform float directionalVioletIntensity;
uniform float directionalFillIntensity;
uniform float directionalKeyShadowSource;
uniform float directionalVioletShadowSource;
uniform float directionalFillShadowSource;
uniform float albedo;
uniform float specularPower;
uniform float roughnessGlossLerp;
uniform float roughnessPower;
uniform float normalPower;
uniform float normalMapSrgb;
uniform float laserNormalPower;
uniform float laserPower;
uniform float laserCubeRotator;
uniform float laserGlossPower;
uniform float laserLerp;
uniform float laserMainLerp;
uniform float laserSaturation;
uniform float laserContrast;
uniform float laserTex02Lerp;
uniform float laserRampScale;
uniform float laserDistortScale;
uniform float laserLightLerp;
uniform float rampAngle;
uniform float lightRampScale;
uniform float glossOil;
uniform float glossOilDistortScale;
uniform float defaultDistortScaleCoating;
uniform float fresnelEnabled;
uniform float fresnelPower;
uniform float fresnelRange;
uniform float fresnelSoft;
uniform float fresnelRangeSub;
uniform float fresnelSoftSub;
uniform vec2 laserDistortTexScale;
uniform vec2 laserDistortTexOffset;
uniform vec2 hotStampingDistortTexScale;
uniform float hotStampingEnabled;
uniform float hotStampingPower;
uniform float hotStampingCubePower;
uniform float hotStampingCubeRotator;
uniform float hotStampingCubeLightLerp;
uniform float hotStampingCubeNormalPower;
uniform float hotStampingCubeSaturation;
uniform float hotStampingCubeContrast;
uniform float hotStampingDistortScale;
uniform float refPatternEnabled;
uniform float refPatternPower;
uniform float refPatternNormalPower;
uniform float refPatternSmooth;
uniform float refPatternLightLerp;
uniform float refPatternRotator;
uniform float refPatternCycle;
uniform float refPatternLaserPower;
uniform vec3 refPatternPoint;
uniform vec3 refPatternAxis;
uniform float reflectionSrgb;
uniform float reflectionMipScale;
uniform float reflectionMipBias;
uniform float reflectionSeamSmoothness;
uniform float reflectionCubeSize;
uniform float reflectionLodGenerationScale;
uniform float reflectionDirectionTransform;
uniform float frontSpecularScale;
uniform float outputLinear;
uniform float bloomAlphaMask;
uniform vec2 laserMaskTexScale;
uniform vec2 laserNormalMapScale;
uniform vec2 glossOilDistortTexScale;
uniform vec2 glossOilMaskTexScale;
uniform vec2 laserRampPivot;
uniform vec2 lightRampPivot;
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
const vec3 LUMA = vec3(0.2126729, 0.7151522, 0.072175);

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

vec3 saturateColor(vec3 color, float amount) {
  float gray = dot(color, LUMA);
  return mix(vec3(gray), color, amount);
}

float safePow(float value, float powerValue) {
  return pow(abs(value), powerValue);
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

vec3 tangentFrameNormal(vec3 tangentNormal) {
  return normalize(mat3(normalize(vWorldTangent), normalize(vWorldBitangent), normalize(vWorldNormal)) * tangentNormal);
}

float unpackUnityShadowDepth(vec4 color) {
  const vec4 bitShift = vec4(1.0 / (255.0 * 255.0 * 255.0), 1.0 / (255.0 * 255.0), 1.0 / 255.0, 1.0);
  return dot(color, bitShift);
}

float readUnityShadowDepth(vec4 color, float depthIsFloat) {
  return mix(unpackUnityShadowDepth(color), color.r, step(0.5, depthIsFloat));
}

float compareUnityShadowDepth(sampler2D shadowTex, vec2 uv, float receiverDepth, float depthIsFloat) {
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
  return roughness2 / ((d * d) * max(0.1, loH * loH) * normalizationTerm);
}

float unityPerceptualRoughnessToMipmapLevel(float perceptualRoughness) {
  float unityRoughness = perceptualRoughness * (1.7 - 0.7 * perceptualRoughness);
  float unityMip = unityRoughness * reflectionMipScale;
  float prefilteredAlpha = max(perceptualRoughness * perceptualRoughness, 0.0005);
  float prefilteredMip = max(log2(max(reflectionCubeSize * prefilteredAlpha, 1.0)) * reflectionLodGenerationScale, 0.0);
  return clamp(max(unityMip, prefilteredMip) + reflectionMipBias, 0.0, reflectionMipScale);
}

vec3 sampleUnityReflectionProbe(samplerCube probeTex, vec3 direction, float perceptualRoughness) {
  float mipLevel = unityPerceptualRoughnessToMipmapLevel(perceptualRoughness);
  return textureCubeLodEXT(probeTex, normalize(direction), mipLevel).rgb;
}

vec3 sampleUnityAmbientGradient(vec3 normalWS) {
  float y = clamp(normalWS.y, -1.0, 1.0);
  return y >= 0.0
    ? mix(ambientEquatorColor, ambientSkyColor, y)
    : mix(ambientEquatorColor, ambientGroundColor, -y);
}

vec2 rotateAround(vec2 value, vec2 pivot, float radiansValue) {
  float c = cos(radiansValue);
  float s = sin(radiansValue);
  vec2 local = value - pivot;
  return mat2(c, -s, s, c) * local + pivot;
}

float triangleWave(float value) {
  return pow(abs(fract(value) * 2.0 - 1.0), 1.0);
}

// Unity float3x3((cos,0,-sin),(0,1,0),(sin,0,cos)) 行构造 + mul(M,v):
// x' = c*x - s*z; z' = s*x + c*z(Card_Lit.shader 行 779-782/867-871)
vec3 rotateCubeDirectionY(vec3 direction, float degreesValue) {
  float angle = radians(degreesValue);
  float c = cos(angle);
  float s = sin(angle);
  vec3 result = direction;
  result.xz = mat2(c, s, -s, c) * result.xz;
  return result;
}

// Unity Amplify RotateAroundAxis(Card_Lit.shader 行 542-559,罗德里格斯旋转矩阵,行构造 + mul(M,v))
vec3 rotateAroundAxisUnity(vec3 center, vec3 pos, vec3 axis, float angle) {
  vec3 v = pos - center;
  float c = cos(angle);
  float s = sin(angle);
  float t = 1.0 - c;
  vec3 row0 = vec3(t * axis.x * axis.x + c, t * axis.x * axis.y - s * axis.z, t * axis.x * axis.z + s * axis.y);
  vec3 row1 = vec3(t * axis.x * axis.y + s * axis.z, t * axis.y * axis.y + c, t * axis.y * axis.z - s * axis.x);
  vec3 row2 = vec3(t * axis.x * axis.z - s * axis.y, t * axis.y * axis.z + s * axis.x, t * axis.z * axis.z + c);
  return vec3(dot(row0, v), dot(row1, v), dot(row2, v)) + center;
}

vec3 cardLitRampViewDirection(vec3 direction) {
  mat3 objectToWorld = mat3(
    normalize(world[0].xyz),
    normalize(world[1].xyz),
    normalize(world[2].xyz)
  );
  vec3 rampView = objectToWorld * direction;
  return rampView;
}

void main(void) {
  vec3 baseColor = srgbToLinear(texture2D(mainTex, vUV).rgb);
  float laserMask = srgbToLinear(texture2D(laserMaskTex, vUV * laserMaskTexScale).rgb).r;
  // 烫金区从主图扣除(Card_Lit.shader 行 771)
  float hotStampingMask = srgbToLinear(texture2D(hotStampingMaskTex, vUV).rgb).r * hotStampingEnabled;
  vec3 baseAfterHotStamping = baseColor * (1.0 - hotStampingMask);
  vec3 baseMaskedByLaser = mix(baseAfterHotStamping, baseAfterHotStamping * laserMask, laserMainLerp);

  vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
  vec3 laserNormalTS = unpackUnityNormal(texture2D(laserNormalMap, vUV * laserNormalMapScale), laserNormalPower);
  vec3 laserNormalWS = tangentFrameNormal(laserNormalTS);
  // Laser 扭曲噪声采样(Card_Lit.shader 行 802;LaserDistortCoating=0 时只用 laserDistortTex)
  float laserDistortOffset = (srgbToLinear(texture2D(laserDistortTex, vUV * laserDistortTexScale + laserDistortTexOffset).rgb).r - 0.25) * laserDistortScale;

  // RefPattern 折光纹(Card_Lit.shader 行 803-820):法线 unpack 后再 remap *2-1、过两遍 TBN
  // (第二遍不归一化)、dot(viewDirTS, worldNormal) 跨空间点乘,均为 Unity 实现原样照抄
  vec3 refPatternNormalTS = unpackUnityNormal(texture2D(refPatternNormalTex, vUV), refPatternNormalPower);
  vec3 refPatternWorldOnce = tangentFrameNormal(refPatternNormalTS * 2.0 - 1.0);
  vec3 frameT = normalize(vWorldTangent);
  vec3 frameB = normalize(vWorldBitangent);
  vec3 frameN = normalize(vWorldNormal);
  vec3 refPatternWorldTwice = mat3(frameT, frameB, frameN) * refPatternWorldOnce;
  vec3 viewVectorTS = vec3(
    dot(frameT, cameraPosition - vWorldPosition),
    dot(frameB, cameraPosition - vWorldPosition),
    dot(frameN, cameraPosition - vWorldPosition)
  );
  float refPatternDotView = dot(normalize(viewVectorTS), frameN);
  float refPatternNormalViewX = (view * vec4(frameN, 0.0)).x;
  float refPatternAngle = (refPatternRotator + (refPatternCycle * (1.0 - refPatternDotView)) * refPatternNormalViewX) * 3.14159265359;
  vec3 refPatternRotated = rotateAroundAxisUnity(vec3(0.0), refPatternPoint, normalize(refPatternAxis), refPatternAngle);
  float refPatternDot = dot(refPatternWorldTwice, refPatternRotated);
  float refPatternStep = smoothstep(refPatternSmooth * 9.99, 10.0, refPatternDot * refPatternDot);
  float refPatternGate = refPatternStep * refPatternEnabled;
  float refPatternMask = srgbToLinear(texture2D(refPatternMaskTex, vUV).rgb).r;
  float refPatternLaserOffset = refPatternGate * refPatternLaserPower * refPatternMask;

  vec3 reflectionDirection = rotateCubeDirectionY(reflect(-viewDirection, laserNormalWS), laserCubeRotator);
  reflectionDirection += vec3(laserDistortOffset + refPatternLaserOffset);

  vec3 cubeLaserSample = srgbToLinear(textureCube(laserTex, normalize(reflectionDirection)).rgb);
  vec3 cubeLaser = saturateColor(cubeLaserSample, laserSaturation);
  float laserGate = safePow(1.0 - laserMask, laserContrast);

  vec3 objectView = cardLitRampViewDirection(viewDirection);
  float rampRadians = (rampAngle / 180.0) * 3.14159265359;
  vec2 rampBase = rotateAround(objectView.xy, laserRampPivot, rampRadians);
  vec2 laserRampBaseUv = clamp(vec2(triangleWave(rampBase.x), 0.0), vec2(0.01), vec2(0.99));
  vec2 laserRampUv = laserNormalTS.xy + vec2(laserDistortOffset) + laserRampBaseUv * laserRampScale + vec2(refPatternLaserOffset);
  vec3 rampLaserSample = srgbToLinear(texture2D(laserRampTex, laserRampUv).rgb);
  vec3 rampLaser = saturateColor(rampLaserSample, laserSaturation);
  vec3 cubeLaserTerm = clamp(cubeLaser, vec3(0.0), vec3(1.0)) * laserPower * laserGate * laserColor;
  vec3 rampLaserTerm = laserColor * clamp(rampLaser, vec3(0.0), vec3(1.0)) * laserPower * laserGate;
  vec3 laser = mix(cubeLaserTerm, rampLaserTerm, laserTex02Lerp);

  vec2 lightRampBase = rotateAround(objectView.xy, lightRampPivot, rampRadians);
  vec2 lightRampBaseUv = clamp(vec2(triangleWave(lightRampBase.x), 0.0), vec2(0.01), vec2(0.99));
  vec4 mainNormalSample = texture2D(normalMap, vUV);
  mainNormalSample.rgb = mix(mainNormalSample.rgb, srgbToLinear(mainNormalSample.rgb), normalMapSrgb);
  vec3 normalTS = unpackUnityNormal(mainNormalSample, normalPower);
  float glossOilDistort = srgbToLinear(texture2D(glossOilDistortTex, vUV * glossOilDistortTexScale).rgb).r;
  vec2 lightRampUv = lightRampBaseUv * lightRampScale + normalTS.xy + (glossOilDistort - 0.25) * defaultDistortScaleCoating;
  vec3 lightRampSample = srgbToLinear(texture2D(lightRampTex, lightRampUv).rgb);
  vec3 lightRamp = lightRampSample * lightColor;
  float faceSign = gl_FrontFacing ? 1.0 : -1.0;
  vec3 fresnelNormal = normalize(vWorldNormal) * faceSign;
  float fresnelDot = max(1.0 - dot(fresnelNormal, viewDirection), 0.0001);
  float fresnelA = fresnelRange + fresnelPower * pow(fresnelDot, fresnelSoft);
  float fresnelB = fresnelRangeSub + fresnelPower * pow(fresnelDot, fresnelSoftSub);
  float fresnel = mix(1.0, clamp(fresnelA - fresnelB, 0.0, 1.0), step(0.5, fresnelEnabled));
  laser = mix(laser, laser * lightRamp * fresnel, laserLightLerp);

  float glossMask = srgbToLinear(texture2D(glossOilMaskTex, vUV * glossOilMaskTexScale).rgb).r * glossOil;
  vec3 contrastGate = clamp(baseAfterHotStamping, vec3(0.0), vec3(0.5)) * 0.5;
  vec3 laserWithGlossOil = laser + laser * laserGlossPower * glossMask;
  vec3 laserBlend = mix(laserWithGlossOil, contrastGate * laserWithGlossOil, laserLerp);

  // HotStamping 烫金 cubemap(Card_Lit.shader 行 867-887):用主法线图、reflect+RotY、abs+contrast+saturation
  vec3 hotStampingNormalTS = unpackUnityNormal(mainNormalSample, hotStampingCubeNormalPower);
  vec3 hotStampingNormalWS = tangentFrameNormal(hotStampingNormalTS);
  float hotStampingDistort = (srgbToLinear(texture2D(hotStampingDistortTex, vUV * hotStampingDistortTexScale).rgb).r - 0.25) * hotStampingDistortScale;
  vec3 hotCubeDirection = rotateCubeDirectionY(reflect(-viewDirection, hotStampingNormalWS), hotStampingCubeRotator) + vec3(hotStampingDistort);
  vec3 hotCubeSample = abs(srgbToLinear(textureCube(hotStampingCubeMap, normalize(hotCubeDirection)).rgb));
  vec3 hotCubeContrasted = pow(hotCubeSample, vec3(hotStampingCubeContrast));
  vec3 hotCubeSaturated = saturateColor(hotCubeContrasted, hotStampingCubeSaturation);
  vec3 hotStampingCubeTerm = clamp(hotCubeSaturated, vec3(0.0), vec3(1.0)) * hotStampingCubePower * hotStampingCubeColor * hotStampingMask;
  vec3 hotStampingCubeLit = mix(hotStampingCubeTerm, hotStampingCubeTerm * lightRampSample * fresnel, hotStampingCubeLightLerp);

  // HotStamping 光照 ramp 项(Card_Lit.shader 行 904 内嵌)
  vec2 hotStampingLightUv = lightRampBaseUv * lightRampScale + vec2(hotStampingDistort) + normalTS.xy;
  vec3 hotStampingLight = lightColor * hotStampingColor * hotStampingPower * hotStampingMask * fresnel
    * srgbToLinear(texture2D(lightRampTex, hotStampingLightUv).rgb);

  // RefPattern 颜色项(Card_Lit.shader 行 888-891)
  float refPatternValue = refPatternStep * refPatternPower * refPatternMask;
  vec3 refPatternTerm = mix(vec3(refPatternValue), vec3(refPatternValue) * contrastGate, refPatternLightLerp) * refPatternEnabled;

  float glossDistort = clamp(glossOilDistort * glossOilDistortScale, 0.0, 1.0) * glossMask;
  vec3 glossNormalTS = vec3(glossDistort, glossDistort, 0.5);
  vec3 coatingNormalTS = vec3(0.0, 0.0, 0.5);
  float defaultMask = clamp(1.0 - glossMask - hotStampingMask, 0.0, 1.0);
  float defaultDistort = defaultMask * defaultDistortScaleCoating;
  vec3 defaultNormalTS = vec3(defaultDistort, defaultDistort, 0.5);
  vec3 surfaceNormal = tangentFrameNormal((glossNormalTS + coatingNormalTS + normalTS + defaultNormalTS) * 0.25);

  vec3 litBase = (baseMaskedByLaser + laserBlend + hotStampingCubeLit + hotStampingLight + refPatternTerm) * albedo;
  float smoothness = clamp(mix(1.0, glossMask, roughnessGlossLerp) * roughnessPower, 0.0, 1.0);
  float metallic = clamp(specularPower, 0.0, 1.0);
  float oneMinusReflectivity = 0.96 - metallic * 0.96;
  float reflectivity = 1.0 - oneMinusReflectivity;
  vec3 brdfDiffuse = litBase * oneMinusReflectivity;
  vec3 brdfSpecular = mix(vec3(0.04), litBase, metallic);
  float perceptualRoughness = clamp(1.0 - smoothness, 0.0, 1.0);
  float roughness = max(perceptualRoughness * perceptualRoughness, 0.0078125);
  float roughness2 = max(roughness * roughness, 0.000061035);
  float roughness2MinusOne = roughness2 - 1.0;
  float normalizationTerm = roughness * 4.0 + 2.0;

  vec3 keyLightDir = normalize(-directionalKeyDirection);
  vec3 violetLightDir = normalize(-directionalVioletDirection);
  vec3 fillLightDir = normalize(-directionalFillDirection);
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
  float keyNoL = max(dot(surfaceNormal, keyLightDir), 0.0);
  float violetNoL = max(dot(surfaceNormal, violetLightDir), 0.0);
  float fillNoL = max(dot(surfaceNormal, fillLightDir), 0.0);
  float keySpec = unityDirectSpecular(surfaceNormal, keyLightDir, viewDirection, roughness2, roughness2MinusOne, normalizationTerm);
  float violetSpec = unityDirectSpecular(surfaceNormal, violetLightDir, viewDirection, roughness2, roughness2MinusOne, normalizationTerm);
  float fillSpec = unityDirectSpecular(surfaceNormal, fillLightDir, viewDirection, roughness2, roughness2MinusOne, normalizationTerm);
  float keyShadow = selectUnityDirectionalShadow(directionalKeyShadowSource, primaryShadow, secondaryShadow);
  float violetShadow = selectUnityDirectionalShadow(directionalVioletShadowSource, primaryShadow, secondaryShadow);
  float fillShadow = selectUnityDirectionalShadow(directionalFillShadowSource, primaryShadow, secondaryShadow);
  vec3 directColor =
    (brdfDiffuse + brdfSpecular * keySpec) * directionalKeyColor * directionalKeyIntensity * keyNoL * keyShadow +
    (brdfDiffuse + brdfSpecular * violetSpec) * directionalVioletColor * directionalVioletIntensity * violetNoL * violetShadow +
    (brdfDiffuse + brdfSpecular * fillSpec) * directionalFillColor * directionalFillIntensity * fillNoL * fillShadow;

  vec3 probeSample = sampleUnityReflectionProbe(reflectionTex, reflect(-viewDirection, surfaceNormal), perceptualRoughness);
  vec3 probeReflection = mix(probeSample, srgbToLinear(probeSample), reflectionSrgb);
  float envFresnel = pow(max(1.0 - dot(surfaceNormal, viewDirection), 0.0), 4.0);
  float surfaceReduction = 1.0 / (roughness2 + 1.0);
  float grazingTerm = clamp(smoothness + reflectivity, 0.0, 1.0);
  vec3 environmentSpecular = probeReflection * surfaceReduction * mix(brdfSpecular, vec3(grazingTerm), envFresnel);
  vec3 indirectDiffuse = brdfDiffuse * sampleUnityAmbientGradient(normalize(vWorldNormal)) * ambientIntensity;
  vec3 color = directColor + indirectDiffuse + environmentSpecular * frontSpecularScale;
  // Unity Card_Lit 是 Opaque；bloom 遮罩不能作为最终覆盖率，否则镭射区域会被合成成透明。
  float outputAlpha = 1.0;
  gl_FragColor = vec4(mix(linearToSrgb(color), color, outputLinear), outputAlpha);
}`;

  Effect.ShadersStore[`${UNITY_CARD_LIT_SHADER_NAME}VertexShader`] = vertexShaderSource;
  Effect.ShadersStore[`${UNITY_CARD_LIT_SHADER_NAME}FragmentShader`] =
    buildCardLitBackFragmentSource(fragmentShaderSource);
  Effect.ShadersStore[`${UNITY_CARD_LIT_FACE_SHADER_NAME}VertexShader`] = vertexShaderSource;
  Effect.ShadersStore[`${UNITY_CARD_LIT_FACE_SHADER_NAME}FragmentShader`] =
    buildCardLitFaceFragmentSource(fragmentShaderSource);
}

export function getUnityCardLitFragmentShaderSource() {
  registerUnityCardLitShaders();
  return Effect.ShadersStore[`${UNITY_CARD_LIT_SHADER_NAME}FragmentShader`];
}

export function getUnityCardLitFaceFragmentShaderSource() {
  registerUnityCardLitShaders();
  return Effect.ShadersStore[`${UNITY_CARD_LIT_FACE_SHADER_NAME}FragmentShader`];
}
