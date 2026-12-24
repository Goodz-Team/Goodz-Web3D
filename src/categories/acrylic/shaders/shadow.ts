export const ACRYLIC_SHADOW_VERTEX_DECLARATIONS = `
uniform mat4 directionalKeyShadowMatrix;
uniform mat4 directionalVioletShadowMatrix;
varying vec4 vDirectionalKeyShadowPosition;
varying vec4 vDirectionalVioletShadowPosition;`;

export const ACRYLIC_SHADOW_VERTEX_ASSIGNMENTS = `
  vDirectionalKeyShadowPosition = directionalKeyShadowMatrix * worldPosition;
  vDirectionalVioletShadowPosition = directionalVioletShadowMatrix * worldPosition;`;

export const ACRYLIC_SHADOW_FRAGMENT_COMMON = `
varying vec4 vDirectionalKeyShadowPosition;
varying vec4 vDirectionalVioletShadowPosition;
uniform sampler2D directionalKeyShadowTex;
uniform sampler2D directionalVioletShadowTex;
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

float unpackUnityShadowDepth(vec4 color) {
  const vec4 bitShift = vec4(1.0 / (256.0 * 256.0 * 256.0), 1.0 / (256.0 * 256.0), 1.0 / 256.0, 1.0);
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
  return receiverDepth <= casterDepth ? 1.0 : 0.0;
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
  vec2 uv = clipSpace.xy * 0.5 + 0.5;
  if (uv.x <= 0.0 || uv.x >= 1.0 || uv.y <= 0.0 || uv.y >= 1.0) {
    return 1.0;
  }

  float receiverDepth = (shadowPosition.z + depthValues.x) / max(depthValues.y, 1.0e-5) - receiverBias;
  vec2 radius = texelSize * max(softnessTexels, 0.0);
  vec4 offsetX = vec4(-radius.x, -radius.x * 0.33333334, radius.x * 0.33333334, radius.x);
  vec4 offsetY = vec4(-radius.y, -radius.y * 0.33333334, radius.y * 0.33333334, radius.y);
  vec4 weights = vec4(0.125, 0.375, 0.375, 0.125);

  float visibility = 0.0;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(offsetX.x, offsetY.x), receiverDepth, depthIsFloat) * weights.x * weights.x;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(offsetX.y, offsetY.x), receiverDepth, depthIsFloat) * weights.y * weights.x;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(offsetX.z, offsetY.x), receiverDepth, depthIsFloat) * weights.z * weights.x;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(offsetX.w, offsetY.x), receiverDepth, depthIsFloat) * weights.w * weights.x;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(offsetX.x, offsetY.y), receiverDepth, depthIsFloat) * weights.x * weights.y;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(offsetX.y, offsetY.y), receiverDepth, depthIsFloat) * weights.y * weights.y;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(offsetX.z, offsetY.y), receiverDepth, depthIsFloat) * weights.z * weights.y;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(offsetX.w, offsetY.y), receiverDepth, depthIsFloat) * weights.w * weights.y;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(offsetX.x, offsetY.z), receiverDepth, depthIsFloat) * weights.x * weights.z;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(offsetX.y, offsetY.z), receiverDepth, depthIsFloat) * weights.y * weights.z;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(offsetX.z, offsetY.z), receiverDepth, depthIsFloat) * weights.z * weights.z;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(offsetX.w, offsetY.z), receiverDepth, depthIsFloat) * weights.w * weights.z;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(offsetX.x, offsetY.w), receiverDepth, depthIsFloat) * weights.x * weights.w;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(offsetX.y, offsetY.w), receiverDepth, depthIsFloat) * weights.y * weights.w;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(offsetX.z, offsetY.w), receiverDepth, depthIsFloat) * weights.z * weights.w;
  visibility += compareUnityShadowDepth(shadowTex, uv + vec2(offsetX.w, offsetY.w), receiverDepth, depthIsFloat) * weights.w * weights.w;

  return mix(1.0, max(visibility, minimumVisibility), strength);
}

float unityDirectionalKeyShadowVisibility() {
  return sampleUnityDirectionalShadow(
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
}

float unityDirectionalVioletShadowVisibility() {
  return sampleUnityDirectionalShadow(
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
}`;
