import { Material } from "@babylonjs/core/Materials/material";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import { Scene } from "@babylonjs/core/scene";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { createUnityDefaultWhiteTexture } from "../../../cardbag/textures";
import type { UnityReflectionProbeRuntime } from "../../../rendering/reflectionProbe";
import {
  UNITY_SHADOW_SHADER_SAMPLERS,
  UNITY_SHADOW_SHADER_UNIFORMS
} from "../../../rendering/unityShadowMaterial";
import type { UnityCardBagShadowBinding } from "../../../rendering/unityShadows";
import {
  UNITY_ACRYLIC_GLASS_LAYERS,
  UNITY_ACRYLIC_STICKER_LAYERS
} from "../layers/layers";
import type { AcrylicRuntimeTextures, AcrylicStickerTextures } from "./runtime";
import {
  ACRYLIC_LIGHTING_UNIFORMS,
  ACRYLIC_REFLECTION_UNIFORMS,
  setAcrylicLightingUniforms,
  setAcrylicReflectionUniforms,
  setAcrylicShadowUniforms,
  setGlassForwardUniforms,
  setGlassRefractionUniforms,
  setStickerUniforms,
  type UnityAcrylicLightingUniformSource
} from "./uniforms";
import type {
  UnityAcrylicGlassConfig,
  UnityAcrylicStickerConfig
} from "./presets";
import { applyUnityAcrylicRenderState, offsetUnityAcrylicAlphaIndex } from "./renderState";

type AcrylicMaterialReplacementsOptions = {
  scene: Scene;
  textures: AcrylicRuntimeTextures;
  stickers: AcrylicStickerTextures;
  reflectionProbe: UnityReflectionProbeRuntime;
  shadows: UnityCardBagShadowBinding;
  refractionTexture: BaseTexture;
  layers?: AcrylicMaterialLayerSet;
  lighting?: UnityAcrylicLightingUniformSource;
};

export type AcrylicMaterialGlassLayer = {
  materialName: string;
  config: UnityAcrylicGlassConfig;
};

export type AcrylicMaterialStickerLayer = {
  materialName: string;
  textureSide: string;
  config: UnityAcrylicStickerConfig;
};

export type AcrylicMaterialLayerSet = {
  glass: readonly AcrylicMaterialGlassLayer[];
  stickers: readonly AcrylicMaterialStickerLayer[];
};

export type AcrylicMaterialLibrary = {
  replacements: Map<string, Material>;
  runtimeMaterials: ShaderMaterial[];
  shadowReceiverMaterials: ShaderMaterial[];
  glassRefractionMaterials: Map<string, ShaderMaterial>;
  stickerMaterials: Map<string, ShaderMaterial>;
  shadowFallbackTexture: Texture;
};

const ACRYLIC_SHADER_ATTRIBUTES = ["position", "normal", "tangent", "uv"] as const;

const ACRYLIC_GLASS_FORWARD_UNIFORMS = [
  "world",
  "worldViewProjection",
  "cameraPosition",
  "mainColor",
  "albedo",
  "opacity",
  "opacityAdd",
  "saturation",
  "cubeMapPower",
  "cubeMapLerp",
  "cubeMapRotator",
  "normalTexScale",
  "normalPower",
  "normalFlip",
  "specularPower",
  "roughnessPower",
  "laserPower",
  "laserSaturation",
  "laserContrast",
  "fresnelBias",
  "fresnelScale",
  "fresnelPower",
  "fresnelInvert",
  ...ACRYLIC_LIGHTING_UNIFORMS,
  ...ACRYLIC_REFLECTION_UNIFORMS,
  ...UNITY_SHADOW_SHADER_UNIFORMS,
  "outputLinear"
] as const;

const ACRYLIC_GLASS_FORWARD_SAMPLERS = [
  "normalTex",
  "cubeTex",
  "laserTex",
  "reflectionTex",
  ...UNITY_SHADOW_SHADER_SAMPLERS
] as const;

const ACRYLIC_GLASS_REFRACTION_UNIFORMS = [
  "world",
  "view",
  "worldViewProjection",
  "cameraPosition",
  "mainColor",
  "refractionPower",
  "refractionNormal",
  "refractionNormalTexScale",
  "refractionOpacity",
  "cubeMapPower",
  "cubeMapLerp",
  "saturation",
  "normalFlip",
  "outputLinear"
] as const;

const ACRYLIC_GLASS_REFRACTION_SAMPLERS = [
  "refractionTex",
  "refractionNormalTex",
  "cubeTex"
] as const;

const ACRYLIC_STICKER_UNIFORMS = [
  "world",
  "worldViewProjection",
  "cameraPosition",
  "mainColor",
  "mainTexScale",
  "mainTexMipBias",
  "albedo",
  "saturation",
  "whiteLerp",
  "cubeMapPower",
  "cubeMapSaturation",
  "cubeMapLerp",
  "normalTexScale",
  "normalPower",
  "normalFlip",
  "specularPower",
  "roughnessPower",
  "laserPower",
  "laserSaturation",
  "laserContrast",
  "opacity",
  "clipThreshold",
  "alphaClipEnabled",
  ...ACRYLIC_LIGHTING_UNIFORMS,
  ...ACRYLIC_REFLECTION_UNIFORMS,
  ...UNITY_SHADOW_SHADER_UNIFORMS,
  "outputLinear"
] as const;

const ACRYLIC_STICKER_SAMPLERS = [
  "mainTex",
  "normalTex",
  "cubeTex",
  "laserTex",
  "reflectionTex",
  ...UNITY_SHADOW_SHADER_SAMPLERS
] as const;

function createAcrylicShaderMaterial(
  scene: Scene,
  materialName: string,
  fragmentShaderName: "acrylicGlassForward" | "acrylicGlassLowForward" | "acrylicGlassRefraction" | "acrylicSticker",
  uniforms: readonly string[],
  samplers: readonly string[],
  options: {
    vertexShaderName?: "acrylicCommon" | "acrylicRefraction";
    needAlphaBlending?: boolean;
    needAlphaTesting?: boolean;
  } = { needAlphaBlending: true }
) {
  return new ShaderMaterial(
    materialName,
    scene,
    { vertex: options.vertexShaderName ?? "acrylicCommon", fragment: fragmentShaderName },
    {
      needAlphaBlending: options.needAlphaBlending ?? true,
      needAlphaTesting: options.needAlphaTesting ?? false,
      attributes: [...ACRYLIC_SHADER_ATTRIBUTES],
      uniforms: [...uniforms],
      samplers: [...samplers]
    }
  );
}

function setAcrylicSharedUniforms(
  material: ShaderMaterial,
  reflectionProbe: UnityReflectionProbeRuntime,
  shadows: UnityCardBagShadowBinding,
  shadowFallbackTexture: Texture,
  lighting?: UnityAcrylicLightingUniformSource
) {
  setAcrylicLightingUniforms(material, lighting);
  setAcrylicReflectionUniforms(material, reflectionProbe);
  setAcrylicShadowUniforms(material, shadows, shadowFallbackTexture);
}

function glassRefractionNormalTexture(config: UnityAcrylicGlassConfig, textures: AcrylicRuntimeTextures) {
  return config.refractionNormalSlot === "circle"
    ? textures.glassCircleRefractionNormal
    : textures.glassRefractionNormal;
}

function createGlassForwardMaterial(
  scene: Scene,
  name: string,
  config: UnityAcrylicGlassConfig,
  textures: AcrylicRuntimeTextures,
  reflectionProbe: UnityReflectionProbeRuntime,
  shadows: UnityCardBagShadowBinding,
  shadowFallbackTexture: Texture,
  lighting?: UnityAcrylicLightingUniformSource
) {
  const fragmentShaderName = config.unityShader === "Glass_Low"
    ? "acrylicGlassLowForward"
    : "acrylicGlassForward";
  const material = createAcrylicShaderMaterial(
    scene,
    name,
    fragmentShaderName,
    ACRYLIC_GLASS_FORWARD_UNIFORMS,
    ACRYLIC_GLASS_FORWARD_SAMPLERS
  );

  applyUnityAcrylicRenderState(material, config, { needDepthPrePass: false });
  material.setTexture("normalTex", textures.glassNormal);
  material.setTexture("cubeTex", textures.glassCube);
  material.setTexture("laserTex", textures.laserCube);
  material.setTexture("reflectionTex", textures.reflectionProbe);
  setGlassForwardUniforms(material, config);
  setAcrylicSharedUniforms(material, reflectionProbe, shadows, shadowFallbackTexture, lighting);
  return material;
}

function createGlassRefractionMaterial(
  scene: Scene,
  name: string,
  config: UnityAcrylicGlassConfig,
  textures: AcrylicRuntimeTextures,
  refractionTexture: BaseTexture
) {
  const material = createAcrylicShaderMaterial(
    scene,
    `${name}.GlassRefractionPass`,
    "acrylicGlassRefraction",
    ACRYLIC_GLASS_REFRACTION_UNIFORMS,
    ACRYLIC_GLASS_REFRACTION_SAMPLERS,
    {
      vertexShaderName: "acrylicRefraction"
    }
  );

  applyUnityAcrylicRenderState(material, config, { needDepthPrePass: false });
  offsetUnityAcrylicAlphaIndex(material, -0.25);
  material.setTexture("refractionTex", refractionTexture);
  material.setTexture("refractionNormalTex", glassRefractionNormalTexture(config, textures));
  material.setTexture("cubeTex", textures.glassCube);
  setGlassRefractionUniforms(material, config);
  return material;
}

function unityStickerShadowAlphaCutoff(config: UnityAcrylicStickerConfig) {
  if (!config.alphaClipEnabled || config.opacity <= 0) {
    return config.clip;
  }

  return Math.min(Math.max(config.clip / config.opacity, 0), 1);
}

function applyUnityStickerShadowCasterState(
  material: ShaderMaterial,
  config: UnityAcrylicStickerConfig,
  mainTexture: Texture
) {
  material.transparencyMode = config.alphaClipEnabled
    ? Material.MATERIAL_ALPHATESTANDBLEND
    : Material.MATERIAL_ALPHABLEND;

  const shadowAwareMaterial = material as ShaderMaterial & {
    alphaCutOff: number;
    getAlphaTestTexture: () => Texture;
  };

  shadowAwareMaterial.alphaCutOff = unityStickerShadowAlphaCutoff(config);
  shadowAwareMaterial.getAlphaTestTexture = () => mainTexture;
}

function createStickerMaterial(
  scene: Scene,
  name: string,
  config: UnityAcrylicStickerConfig,
  mainTexture: Texture,
  textures: AcrylicRuntimeTextures,
  reflectionProbe: UnityReflectionProbeRuntime,
  shadows: UnityCardBagShadowBinding,
  shadowFallbackTexture: Texture,
  lighting?: UnityAcrylicLightingUniformSource
) {
  const material = createAcrylicShaderMaterial(
    scene,
    name,
    "acrylicSticker",
    ACRYLIC_STICKER_UNIFORMS,
    ACRYLIC_STICKER_SAMPLERS,
    {
      needAlphaBlending: true,
      needAlphaTesting: false
    }
  );

  applyUnityAcrylicRenderState(material, config);
  material.setTexture("mainTex", mainTexture);
  applyUnityStickerShadowCasterState(material, config, mainTexture);
  material.setTexture("normalTex", textures.stickerNormal);
  material.setTexture("cubeTex", textures.glassCube);
  material.setTexture("laserTex", textures.laserCube);
  material.setTexture("reflectionTex", textures.reflectionProbe);
  setStickerUniforms(material, config);
  setAcrylicSharedUniforms(material, reflectionProbe, shadows, shadowFallbackTexture, lighting);
  return material;
}

export function createAcrylicMaterialReplacements({
  scene,
  textures,
  stickers,
  reflectionProbe,
  shadows,
  refractionTexture,
  layers,
  lighting
}: AcrylicMaterialReplacementsOptions) {
  const replacements = new Map<string, Material>();
  const runtimeMaterials: ShaderMaterial[] = [];
  const shadowReceiverMaterials: ShaderMaterial[] = [];
  const glassRefractionMaterials = new Map<string, ShaderMaterial>();
  const stickerMaterials = new Map<string, ShaderMaterial>();
  const shadowFallbackTexture = createUnityDefaultWhiteTexture(scene);

  const glassLayers = layers?.glass ?? UNITY_ACRYLIC_GLASS_LAYERS;
  const stickerLayers = layers?.stickers ?? UNITY_ACRYLIC_STICKER_LAYERS;

  glassLayers.forEach((layer) => {
    const forwardMaterial = createGlassForwardMaterial(
      scene,
      layer.materialName,
      layer.config,
      textures,
      reflectionProbe,
      shadows,
      shadowFallbackTexture,
      lighting
    );

    replacements.set(layer.materialName, forwardMaterial);
    runtimeMaterials.push(forwardMaterial);
    shadowReceiverMaterials.push(forwardMaterial);

    if (layer.config.unityShader !== "Glass_Low") {
      const refractionMaterial = createGlassRefractionMaterial(
        scene,
        layer.materialName,
        layer.config,
        textures,
        refractionTexture
      );
      glassRefractionMaterials.set(layer.materialName, refractionMaterial);
      runtimeMaterials.push(refractionMaterial);
    }
  });

  stickerLayers.forEach((layer) => {
    const texture = stickers[layer.textureSide] ?? (layer.textureSide === "back" ? stickers.back : stickers.front);
    const material = createStickerMaterial(
      scene,
      layer.materialName,
      layer.config,
      texture,
      textures,
      reflectionProbe,
      shadows,
      shadowFallbackTexture,
      lighting
    );
    replacements.set(layer.materialName, material);
    stickerMaterials.set(layer.materialName, material);
    runtimeMaterials.push(material);
    shadowReceiverMaterials.push(material);
  });

  return {
    replacements,
    runtimeMaterials,
    shadowReceiverMaterials,
    glassRefractionMaterials,
    stickerMaterials,
    shadowFallbackTexture
  };
}
