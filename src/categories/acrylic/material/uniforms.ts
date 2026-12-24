import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { UnityPostRuntimeState } from "../../../rendering/postProcessing";
import type { UnityReflectionProbeRuntime } from "../../../rendering/reflectionProbe";
import { applyUnityShadowMaterialUniforms } from "../../../rendering/unityShadowMaterial";
import type { UnityCardBagShadowBinding } from "../../../rendering/unityShadows";
import type { UnityAcrylicGlassConfig, UnityAcrylicStickerConfig } from "./presets";
import { ACRYLIC_LIGHTS } from "../scene";

export const ACRYLIC_LIGHTING_UNIFORMS = [
  "directionalKeyDirection",
  "directionalKeyColor",
  "directionalKeyIntensity",
  "directionalVioletDirection",
  "directionalVioletColor",
  "directionalVioletIntensity"
] as const;

export const ACRYLIC_REFLECTION_UNIFORMS = [
  "reflectionSpecularScale",
  "reflectionSrgb",
  "reflectionMipScale",
  "reflectionMipBias",
  "reflectionCubeSize",
  "reflectionLodGenerationScale",
  "reflectionDirectionTransform"
] as const;

export type UnityAcrylicLightingUniformSource = {
  directionalKey: {
    direction: Vector3;
    color: Color3;
    intensity: number;
  };
  directionalViolet: {
    direction: Vector3;
    color: Color3;
    intensity: number;
  };
};

function setGlassBaseUniforms(material: ShaderMaterial, config: UnityAcrylicGlassConfig) {
  material.setColor3("mainColor", config.color);
  material.setFloat("cubeMapPower", config.cubeMapPower);
  material.setFloat("cubeMapLerp", config.cubeMapLerp);
  material.setFloat("cubeMapRotator", config.cubeMapRotator);
  material.setFloat("saturation", config.saturation);
  material.setFloat("outputLinear", 0);
}

export function setGlassForwardUniforms(material: ShaderMaterial, config: UnityAcrylicGlassConfig) {
  setGlassBaseUniforms(material, config);
  material.setFloat("albedo", config.albedo);
  material.setFloat("opacity", config.opacity);
  material.setFloat("opacityAdd", config.opacityAdd);
  material.setVector2("normalTexScale", config.normalMapScale);
  material.setFloat("normalPower", config.normalPower);
  material.setFloat("normalFlip", config.normalFlip);
  material.setFloat("specularPower", config.specularPower);
  material.setFloat("roughnessPower", config.roughnessPower);
  material.setFloat("laserPower", config.laserPower);
  material.setFloat("laserSaturation", config.laserSaturation);
  material.setFloat("laserContrast", config.laserContrast);
  material.setFloat("fresnelBias", config.fresnelBias);
  material.setFloat("fresnelScale", config.fresnelScale);
  material.setFloat("fresnelPower", config.fresnelPower);
  material.setFloat("fresnelInvert", config.fresnelInvert);
}

export function setGlassRefractionUniforms(material: ShaderMaterial, config: UnityAcrylicGlassConfig) {
  setGlassBaseUniforms(material, config);
  material.setFloat("refractionPower", config.refractionPower);
  material.setFloat("refractionNormal", config.refractionNormal);
  material.setVector2("refractionNormalTexScale", config.refractionNormalMapScale);
  material.setFloat("refractionOpacity", config.refractionOpacity);
  material.setFloat("normalFlip", 0);
}

export function setStickerUniforms(material: ShaderMaterial, config: UnityAcrylicStickerConfig) {
  material.setColor3("mainColor", config.color);
  material.setFloat("albedo", config.albedo);
  material.setFloat("saturation", config.saturation);
  material.setFloat("whiteLerp", config.whiteLerp);
  material.setVector2("mainTexScale", config.mainTexScale);
  material.setFloat("mainTexMipBias", config.mainTexMipBias ?? 0);
  material.setFloat("cubeMapPower", config.cubeMapPower);
  material.setFloat("cubeMapSaturation", config.cubeMapSaturation);
  material.setFloat("cubeMapLerp", config.cubeMapLerp);
  material.setVector2("normalTexScale", config.normalMapScale);
  material.setFloat("normalPower", config.normalPower);
  material.setFloat("normalFlip", config.normalFlip);
  material.setFloat("specularPower", config.specularPower);
  material.setFloat("roughnessPower", config.roughnessPower);
  material.setFloat("laserPower", config.laserPower);
  material.setFloat("laserSaturation", config.laserSaturation);
  material.setFloat("laserContrast", config.laserContrast);
  material.setFloat("opacity", config.opacity);
  material.setFloat("clipThreshold", config.clip);
  material.setFloat("alphaClipEnabled", config.alphaClipEnabled ? 1 : 0);
  material.setFloat("outputLinear", 0);
}

export function setAcrylicLightingUniforms(
  material: ShaderMaterial,
  lights: UnityAcrylicLightingUniformSource = ACRYLIC_LIGHTS
) {
  material.setVector3("directionalKeyDirection", lights.directionalKey.direction);
  material.setColor3("directionalKeyColor", lights.directionalKey.color);
  material.setFloat("directionalKeyIntensity", lights.directionalKey.intensity);
  material.setVector3("directionalVioletDirection", lights.directionalViolet.direction);
  material.setColor3("directionalVioletColor", lights.directionalViolet.color);
  material.setFloat("directionalVioletIntensity", lights.directionalViolet.intensity);
}

export function setAcrylicReflectionUniforms(material: ShaderMaterial, reflectionProbe: UnityReflectionProbeRuntime) {
  material.setFloat("reflectionSpecularScale", reflectionProbe.specularScale);
  material.setFloat("reflectionSrgb", reflectionProbe.srgbDecode ? 1 : 0);
  material.setFloat("reflectionMipScale", reflectionProbe.specularMipScale);
  material.setFloat("reflectionMipBias", reflectionProbe.specularMipBias);
  material.setFloat("reflectionCubeSize", reflectionProbe.specularCubeSize);
  material.setFloat("reflectionLodGenerationScale", reflectionProbe.specularLodGenerationScale);
  material.setFloat("reflectionDirectionTransform", reflectionProbe.directionTransform === "unityGenerated" ? 1 : 0);
}

export function setAcrylicShadowUniforms(
  material: ShaderMaterial,
  shadows: UnityCardBagShadowBinding | undefined,
  fallbackTexture: Texture
) {
  applyUnityShadowMaterialUniforms(material, shadows, fallbackTexture);
}

export function updateAcrylicRuntimeUniforms(
  material: ShaderMaterial,
  cameraPosition: Vector3,
  postProcessing: Pick<UnityPostRuntimeState, "linearOutputActive">
) {
  material.setVector3("cameraPosition", cameraPosition);
  material.setFloat("outputLinear", postProcessing.linearOutputActive ? 1 : 0);
}
