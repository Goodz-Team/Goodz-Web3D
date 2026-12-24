import { ACRYLIC_SHADOW_FRAGMENT_COMMON } from "./shadow";

export const ACRYLIC_PBR_PROBE_FRAGMENT_COMMON = `
${ACRYLIC_SHADOW_FRAGMENT_COMMON}
vec3 tangentFrameNormal(vec3 tangentNormal) {
  return normalize(mat3(normalize(vWorldTangent), normalize(vWorldBitangent), normalize(vWorldNormal)) * tangentNormal);
}
vec3 unityGeneratedCubemapDirection(vec3 direction) {
  return normalize(vec3(direction.x, direction.z, -direction.y));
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
  return clamp(unityRoughness * reflectionMipScale + reflectionMipBias, 0.0, reflectionMipScale);
}
vec3 sampleUnityReflectionProbe(vec3 direction, float perceptualRoughness) {
  float mipLevel = unityPerceptualRoughnessToMipmapLevel(perceptualRoughness);
  vec3 rawDirection = normalize(direction);
  vec3 probeDirection = normalize(mix(rawDirection, unityGeneratedCubemapDirection(rawDirection), reflectionDirectionTransform));
  vec3 sampleValue = textureCubeLodEXT(reflectionTex, probeDirection, mipLevel).rgb;
  return mix(sampleValue, srgbToLinear(sampleValue), reflectionSrgb);
}
vec3 unityUrpPbrDirectColor(
  vec3 baseColor,
  float metallic,
  float smoothness,
  vec3 normalWS,
  vec3 viewDirection
) {
  vec3 keyLightDir = normalize(-directionalKeyDirection);
  vec3 violetLightDir = normalize(-directionalVioletDirection);
  float oneMinusReflectivity = 0.96 - metallic * 0.96;
  float reflectivity = 1.0 - oneMinusReflectivity;
  vec3 brdfDiffuse = baseColor * oneMinusReflectivity;
  vec3 brdfSpecular = mix(vec3(0.04), baseColor, metallic);
  float perceptualRoughness = clamp(1.0 - smoothness, 0.0, 1.0);
  float roughness = max(perceptualRoughness * perceptualRoughness, 0.0078125);
  float roughness2 = max(roughness * roughness, 0.000061035);
  float roughness2MinusOne = roughness2 - 1.0;
  float normalizationTerm = roughness * 4.0 + 2.0;
  float keyNoL = max(dot(normalWS, keyLightDir), 0.0);
  float violetNoL = max(dot(normalWS, violetLightDir), 0.0);
  float keySpec = unityDirectSpecular(normalWS, keyLightDir, viewDirection, roughness2, roughness2MinusOne, normalizationTerm);
  float violetSpec = unityDirectSpecular(normalWS, violetLightDir, viewDirection, roughness2, roughness2MinusOne, normalizationTerm);
  float keyLightShadow = unityDirectionalKeyShadowVisibility();
  float violetLightShadow = unityDirectionalVioletShadowVisibility();
  vec3 directColor =
    (brdfDiffuse + brdfSpecular * keySpec) * directionalKeyColor * directionalKeyIntensity * keyNoL * keyLightShadow +
    (brdfDiffuse + brdfSpecular * violetSpec) * directionalVioletColor * directionalVioletIntensity * violetNoL * violetLightShadow;
  return directColor;
}

vec3 unityUrpPbrColorWithEnvironmentScale(
  vec3 baseColor,
  float metallic,
  float smoothness,
  vec3 normalWS,
  vec3 viewDirection,
  float environmentScale
) {
  float oneMinusReflectivity = 0.96 - metallic * 0.96;
  float reflectivity = 1.0 - oneMinusReflectivity;
  vec3 brdfSpecular = mix(vec3(0.04), baseColor, metallic);
  float perceptualRoughness = clamp(1.0 - smoothness, 0.0, 1.0);
  float roughness = max(perceptualRoughness * perceptualRoughness, 0.0078125);
  float roughness2 = max(roughness * roughness, 0.000061035);
  vec3 directColor = unityUrpPbrDirectColor(baseColor, metallic, smoothness, normalWS, viewDirection);
  vec3 reflectionDir = reflect(-viewDirection, normalWS);
  vec3 probeReflection = sampleUnityReflectionProbe(reflectionDir, perceptualRoughness);
  float noV = clamp(dot(normalWS, viewDirection), 0.0, 1.0);
  float fresnel = pow(1.0 - noV, 4.0);
  float surfaceReduction = 1.0 / (roughness2 + 1.0);
  float grazingTerm = clamp(smoothness + reflectivity, 0.0, 1.0);
  vec3 environmentSpecular = probeReflection * surfaceReduction * mix(brdfSpecular, vec3(grazingTerm), fresnel);
  return directColor + environmentSpecular * reflectionSpecularScale * environmentScale;
}

vec3 unityUrpPbrColor(vec3 baseColor, float metallic, float smoothness, vec3 normalWS, vec3 viewDirection) {
  return unityUrpPbrColorWithEnvironmentScale(baseColor, metallic, smoothness, normalWS, viewDirection, 1.0);
}`;
