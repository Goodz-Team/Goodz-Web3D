import {
  ACRYLIC_LIT_FRAGMENT_COMMON,
  ACRYLIC_REFRACTION_FRAGMENT_COMMON
} from "./common";

export const ACRYLIC_GLASS_REFRACTION_FRAGMENT_SHADER = `
precision highp float;
varying vec2 vUV;
varying vec3 vWorldPosition;
varying vec3 vWorldNormal;
varying vec3 vWorldTangent;
varying vec3 vWorldBitangent;
varying vec4 vClipPosition;
uniform sampler2D refractionTex;
uniform sampler2D refractionNormalTex;
uniform samplerCube cubeTex;
uniform vec2 refractionNormalTexScale;
uniform mat4 view;
uniform vec3 cameraPosition;
uniform vec3 mainColor;
uniform float refractionPower;
uniform float refractionNormal;
uniform float refractionOpacity;
uniform float cubeMapPower;
uniform float cubeMapLerp;
uniform float saturation;
uniform float outputLinear;
${ACRYLIC_REFRACTION_FRAGMENT_COMMON}
void main(void) {
  vec3 meshNormalWS = normalize(vWorldNormal);
  vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
  float noV = dot(meshNormalWS, viewDirection);
  vec3 refractionNormalSample = unpackUnityNormal(texture2D(refractionNormalTex, vUV * refractionNormalTexScale), refractionNormal);
  vec2 screenUv = (vClipPosition.xy / vClipPosition.w) * 0.5 + 0.5;
  vec3 normalVS = (view * vec4(meshNormalWS, 0.0)).xyz;
  vec2 refractOffset = normalVS.xy * refractionPower * (1.0 - noV) + refractionNormalSample.xy;
  vec3 grabbed = texture2D(refractionTex, clamp(screenUv + refractOffset, vec2(0.0), vec2(1.0))).rgb;
  vec3 cubeReflection = reflect(-viewDirection, meshNormalWS);
  vec3 cubeRaw = textureCube(cubeTex, cubeReflection).rgb * 5.0;
  vec3 cubeColor = pow(abs(saturateColor(cubeRaw, saturation)), vec3(cubeMapPower));
  vec3 refractionColor = mix(grabbed, grabbed * cubeColor, cubeMapLerp) * mainColor;
  float alpha = clamp(refractionOpacity, 0.0, 1.0);
  gl_FragColor = vec4(mix(linearToSrgb(refractionColor), refractionColor, outputLinear), alpha);
}`;

export const ACRYLIC_GLASS_FORWARD_FRAGMENT_SHADER = `
#extension GL_EXT_shader_texture_lod : enable
precision highp float;
varying vec2 vUV;
varying vec3 vWorldPosition;
varying vec3 vWorldNormal;
varying vec3 vWorldTangent;
varying vec3 vWorldBitangent;
uniform sampler2D normalTex;
uniform samplerCube cubeTex;
uniform samplerCube laserTex;
uniform samplerCube reflectionTex;
uniform vec2 normalTexScale;
uniform vec3 cameraPosition;
uniform vec3 mainColor;
uniform float albedo;
uniform float opacity;
uniform float opacityAdd;
uniform float saturation;
uniform float normalPower;
uniform float specularPower;
uniform float roughnessPower;
uniform float laserPower;
uniform float laserSaturation;
uniform float laserContrast;
uniform float fresnelBias;
uniform float fresnelScale;
uniform float fresnelPower;
uniform float fresnelInvert;
uniform vec3 directionalKeyDirection;
uniform vec3 directionalKeyColor;
uniform float directionalKeyIntensity;
uniform vec3 directionalVioletDirection;
uniform vec3 directionalVioletColor;
uniform float directionalVioletIntensity;
uniform float reflectionSpecularScale;
uniform float reflectionSrgb;
uniform float reflectionMipScale;
uniform float reflectionMipBias;
uniform float reflectionCubeSize;
uniform float reflectionLodGenerationScale;
uniform float reflectionDirectionTransform;
uniform float outputLinear;
${ACRYLIC_LIT_FRAGMENT_COMMON}
void main(void) {
  vec3 meshNormalWS = normalize(vWorldNormal);
  vec3 normalWS = tangentFrameNormal(unpackUnityNormal(texture2D(normalTex, vUV * normalTexScale), normalPower));
  vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
  float noV = dot(meshNormalWS, viewDirection);
  vec3 laserReflection = reflect(-viewDirection, normalWS);
  vec3 cubeReflection = reflect(-viewDirection, meshNormalWS);
  vec3 cubeRaw = textureCube(cubeTex, cubeReflection).rgb * 5.0;
  vec3 cubeColor = saturateColor(cubeRaw, saturation);
  vec3 forwardCubeColor = cubeColor;
  vec3 laserRaw = textureCube(laserTex, laserReflection).rgb;
  vec3 laserColor = saturateColor(pow(abs(laserRaw), vec3(laserContrast)), laserSaturation);
  float fresnelNode = fresnelBias + fresnelScale * pow(max(1.0 - noV, 0.0001), fresnelPower);
  float fresnelClamp = clamp(fresnelNode, 0.0, fresnelInvert);
  float fresnelInverse = 1.0 - fresnelClamp;
  vec3 pbrBaseColor = ((clamp(laserColor, vec3(0.0), vec3(1.0)) * laserPower) + (forwardCubeColor * fresnelInverse))
    * mainColor * albedo;
  vec3 forwardColor = unityUrpPbrColor(
    pbrBaseColor,
    clamp(specularPower, 0.0, 1.0),
    clamp(roughnessPower, 0.0, 1.0),
    normalWS,
    viewDirection
  );
  float alpha = clamp(fresnelClamp * opacity + fresnelInverse * opacityAdd, 0.0, 1.0);
  gl_FragColor = vec4(mix(linearToSrgb(forwardColor), forwardColor, outputLinear), alpha);
}`;

export const ACRYLIC_GLASS_LOW_FORWARD_FRAGMENT_SHADER = `
#extension GL_EXT_shader_texture_lod : enable
precision highp float;
varying vec2 vUV;
varying vec3 vWorldPosition;
varying vec3 vWorldNormal;
varying vec3 vWorldTangent;
varying vec3 vWorldBitangent;
uniform sampler2D normalTex;
uniform samplerCube cubeTex;
uniform samplerCube laserTex;
uniform samplerCube reflectionTex;
uniform vec2 normalTexScale;
uniform vec3 cameraPosition;
uniform vec3 mainColor;
uniform float albedo;
uniform float opacity;
uniform float opacityAdd;
uniform float saturation;
uniform float cubeMapPower;
uniform float cubeMapRotator;
uniform float normalPower;
uniform float specularPower;
uniform float roughnessPower;
uniform float laserPower;
uniform float laserSaturation;
uniform float laserContrast;
uniform float fresnelBias;
uniform float fresnelScale;
uniform float fresnelPower;
uniform float fresnelInvert;
uniform vec3 directionalKeyDirection;
uniform vec3 directionalKeyColor;
uniform float directionalKeyIntensity;
uniform vec3 directionalVioletDirection;
uniform vec3 directionalVioletColor;
uniform float directionalVioletIntensity;
uniform float reflectionSpecularScale;
uniform float reflectionSrgb;
uniform float reflectionMipScale;
uniform float reflectionMipBias;
uniform float reflectionCubeSize;
uniform float reflectionLodGenerationScale;
uniform float reflectionDirectionTransform;
uniform float outputLinear;
${ACRYLIC_LIT_FRAGMENT_COMMON}
vec3 rotateGlassLowCubeDirection(vec3 direction, float degreesValue) {
  float angle = radians(degreesValue);
  float c = cos(angle);
  float s = sin(angle);
  vec3 normalizedDirection = normalize(direction);
  return normalize(vec3(
    normalizedDirection.x * c - normalizedDirection.z * s,
    normalizedDirection.y,
    normalizedDirection.x * s + normalizedDirection.z * c
  ));
}
void main(void) {
  vec3 meshNormalWS = normalize(vWorldNormal);
  vec3 normalWS = tangentFrameNormal(unpackUnityNormal(texture2D(normalTex, vUV * normalTexScale), normalPower));
  vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
  float noV = dot(meshNormalWS, viewDirection);
  vec3 laserReflection = reflect(-viewDirection, normalWS);
  vec3 cubeReflection = rotateGlassLowCubeDirection(reflect(-viewDirection, meshNormalWS), cubeMapRotator);
  vec3 cubeRaw = textureCube(cubeTex, cubeReflection).rgb * 5.0;
  vec3 cubeColor = saturateColor(pow(abs(cubeRaw), vec3(cubeMapPower)), saturation);
  vec3 laserRaw = textureCube(laserTex, laserReflection).rgb;
  vec3 laserColor = saturateColor(pow(abs(laserRaw), vec3(laserContrast)), laserSaturation);
  float fresnelNode = fresnelBias + fresnelScale * pow(max(1.0 - noV, 0.0001), fresnelPower);
  float fresnelClamp = clamp(fresnelNode, 0.0, fresnelInvert);
  float fresnelInverse = 1.0 - fresnelClamp;
  vec3 pbrBaseColor = ((clamp(laserColor, vec3(0.0), vec3(1.0)) * laserPower) + (cubeColor * fresnelInverse))
    * mainColor * albedo;
  vec3 forwardColor = unityUrpPbrColor(
    pbrBaseColor,
    clamp(specularPower, 0.0, 1.0),
    clamp(roughnessPower, 0.0, 1.0),
    normalWS,
    viewDirection
  );
  float alpha = clamp(fresnelClamp * opacity + fresnelInverse * opacityAdd, 0.0, 1.0);
  gl_FragColor = vec4(mix(linearToSrgb(forwardColor), forwardColor, outputLinear), alpha);
}`;
