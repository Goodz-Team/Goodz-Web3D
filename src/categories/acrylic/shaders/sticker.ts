import { ACRYLIC_LIT_FRAGMENT_COMMON } from "./common";

export const ACRYLIC_STICKER_FRAGMENT_SHADER = `
#extension GL_EXT_shader_texture_lod : enable
precision highp float;
varying vec2 vUV;
varying vec3 vWorldPosition;
varying vec3 vWorldNormal;
varying vec3 vWorldTangent;
varying vec3 vWorldBitangent;
uniform sampler2D mainTex;
uniform sampler2D normalTex;
uniform samplerCube cubeTex;
uniform samplerCube laserTex;
uniform samplerCube reflectionTex;
uniform vec2 mainTexScale;
uniform vec2 normalTexScale;
uniform vec3 cameraPosition;
uniform vec3 mainColor;
uniform float albedo;
uniform float saturation;
uniform float whiteLerp;
uniform float mainTexMipBias;
uniform float cubeMapPower;
uniform float cubeMapSaturation;
uniform float cubeMapLerp;
uniform float normalPower;
uniform float specularPower;
uniform float roughnessPower;
uniform float laserPower;
uniform float laserSaturation;
uniform float laserContrast;
uniform float opacity;
uniform float clipThreshold;
uniform float alphaClipEnabled;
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
  vec4 source = texture2D(mainTex, vUV * mainTexScale, mainTexMipBias);
  float alpha = source.a * opacity;
  if (alphaClipEnabled > 0.5 && alpha < clipThreshold) {
    discard;
  }
  vec3 baseLinear = mix(srgbToLinear(source.rgb), vec3(source.a), whiteLerp);
  baseLinear = saturateColor(baseLinear, saturation);
  vec3 meshNormalWS = normalize(vWorldNormal);
  vec3 normalWS = tangentFrameNormal(unpackUnityNormal(texture2D(normalTex, vUV * normalTexScale), normalPower));
  vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
  vec3 laserReflection = reflect(-viewDirection, normalWS);
  vec3 cubeReflection = reflect(-viewDirection, meshNormalWS);
  vec3 cubeColor = textureCube(cubeTex, cubeReflection).rgb;
  cubeColor = pow(abs(saturateColor(cubeColor, cubeMapSaturation) * 5.0), vec3(cubeMapPower));
  vec3 laserRaw = textureCube(laserTex, laserReflection).rgb;
  vec3 laserColor = saturateColor(pow(abs(laserRaw), vec3(laserContrast)), laserSaturation);
  vec3 baseWithCube = mix(baseLinear, baseLinear * cubeColor, cubeMapLerp);
  vec3 pbrBaseColor = mainColor * ((clamp(laserColor, vec3(0.0), vec3(1.0)) * laserPower) + baseWithCube) * albedo;
  vec3 color = unityUrpPbrColor(
    pbrBaseColor,
    clamp(specularPower, 0.0, 1.0),
    clamp(roughnessPower, 0.0, 1.0),
    normalWS,
    viewDirection
  );
  gl_FragColor = vec4(mix(linearToSrgb(color), color, outputLinear), alpha);
}`;
