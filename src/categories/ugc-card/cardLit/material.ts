import { Color3 } from "@babylonjs/core/Maths/math.color";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Scene } from "@babylonjs/core/scene";
import { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector";
import {
  UNITY_SHADOW_SHADER_SAMPLERS,
  UNITY_SHADOW_SHADER_UNIFORMS
} from "../../../rendering/unityShadowMaterial";
import type { UnityReflectionProbeRuntime } from "../../../rendering/reflectionProbe";
import type { UnityCardBagShadowBinding } from "../../../rendering/unityShadows";
import {
  createUnityDefaultWhiteTexture,
  createUnityImportedTexture,
} from "../../../cardbag/textures";
import {
  applyUnityCardBagLightingUniforms,
  applyUnityCardBagReflectionUniforms,
  applyUnityCardBagShadowUniforms
} from "../../../cardbag/materialUniforms";
import type {
  UnityCardBagDirectionalShadowSources,
  UnityCardBagLightConfig
} from "../../../cardbag/materialSystem";
import {
  unityPostBloomAlphaMask,
  unityPostOutputLinear,
  type UnityPostRuntimeState
} from "../../../rendering/postProcessing";
import { isBackSurfaceMaterialName, replaceSurfaceMaterial } from "../../../cardbag/meshBinding";
import { registerUnityCardLitShaders, UNITY_CARD_LIT_SHADER_NAME } from "./shaders";
import { createImageCubemapTexture } from "../../../rendering/cubemap/texture";

export type UnityCardLitBackAssets = {
  mainTexture: string;
  normalTexture: string;
  laserMaskTexture: string;
  laserNormalTexture: string;
  laserCubeTexture: string;
  laserRampTexture: string;
  lightRampTexture: string;
  glossOilDistortTexture: string;
  glossOilMaskTexture: string;
  laserDistortTexture?: string;
  hotStampingMaskTexture?: string;
  hotStampingDistortTexture?: string;
  hotStampingCubeTexture?: string;
};

export type UnityCardLitBackConfig = {
  albedo: number;
  specularPower: number;
  roughnessGlossLerp: number;
  roughnessPower: number;
  normalPower: number;
  normalTextureSrgb?: boolean;
  laserNormalPower: number;
  laserPower: number;
  laserCubeRotator: number;
  laserGlossPower: number;
  laserLerp: number;
  laserMainLerp: number;
  laserSaturation: number;
  laserContrast: number;
  laserTex02Lerp: number;
  laserRampScale: number;
  laserDistortScale: number;
  laserLightLerp: number;
  rampAngle: number;
  lightRampScale: number;
  glossOil: boolean;
  glossOilDistortScale: number;
  defaultDistortScaleCoating: number;
  laserColor: Color3;
  lightColor: Color3;
  laserMaskTexScale: Vector2;
  laserNormalMapScale: Vector2;
  glossOilDistortTexScale: Vector2;
  glossOilMaskTexScale: Vector2;
  laserRampPivot: Vector2;
  lightRampPivot: Vector2;
  laserDistortTexScale?: Vector2;
  laserDistortTexOffset?: Vector2;
  fresnel: {
    enabled: boolean;
    power: number;
    range: number;
    soft: number;
    rangeSub: number;
    softSub: number;
  };
  hotStamping?: {
    enabled: boolean;
    power: number;
    color: Color3;
    cubePower: number;
    cubeColor: Color3;
    cubeRotator: number;
    cubeLightLerp: number;
    cubeNormalPower: number;
    cubeSaturation: number;
    cubeContrast: number;
    distortScale: number;
    distortTexScale: Vector2;
  };
};

type UnityCardLitMaterialOptions = {
  scene: Scene;
  assets: UnityCardLitBackAssets;
  config: UnityCardLitBackConfig;
  ambientLighting: {
    intensity: number;
    skyColor: Color3;
    equatorColor: Color3;
    groundColor: Color3;
  };
  reflectionProbe: UnityReflectionProbeRuntime;
  directionalKey: UnityCardBagLightConfig;
  directionalViolet: UnityCardBagLightConfig;
  directionalFill?: UnityCardBagLightConfig;
  directionalShadowSources?: Partial<UnityCardBagDirectionalShadowSources>;
  shadows: UnityCardBagShadowBinding;
  postProcessing: UnityPostRuntimeState;
};

export type UnityCardLitBackMaterialRuntime = {
  material: ShaderMaterial;
  applyToMeshes(meshes: readonly AbstractMesh[]): void;
  update(cameraPosition: Vector3): void;
};

const CARD_LIT_ATTRIBUTES = ["position", "normal", "tangent", "uv"] as const;

const CARD_LIT_UNIFORMS = [
  "world",
  "worldViewProjection",
  "view",
  "cameraPosition",
  "laserColor",
  "lightColor",
  "hotStampingColor",
  "hotStampingCubeColor",
  "directionalKeyDirection",
  "directionalKeyColor",
  "directionalVioletDirection",
  "directionalVioletColor",
  "directionalFillDirection",
  "directionalFillColor",
  "ambientSkyColor",
  "ambientEquatorColor",
  "ambientGroundColor",
  "ambientIntensity",
  "directionalKeyIntensity",
  "directionalVioletIntensity",
  "directionalFillIntensity",
  "directionalKeyShadowSource",
  "directionalVioletShadowSource",
  "directionalFillShadowSource",
  "albedo",
  "specularPower",
  "roughnessGlossLerp",
  "roughnessPower",
  "normalPower",
  "normalMapSrgb",
  "laserNormalPower",
  "laserPower",
  "laserCubeRotator",
  "laserGlossPower",
  "laserLerp",
  "laserMainLerp",
  "laserSaturation",
  "laserContrast",
  "laserTex02Lerp",
  "laserRampScale",
  "laserDistortScale",
  "laserLightLerp",
  "rampAngle",
  "lightRampScale",
  "glossOil",
  "glossOilDistortScale",
  "defaultDistortScaleCoating",
  "fresnelEnabled",
  "fresnelPower",
  "fresnelRange",
  "fresnelSoft",
  "fresnelRangeSub",
  "fresnelSoftSub",
  "reflectionSrgb",
  "reflectionMipScale",
  "reflectionMipBias",
  "reflectionSeamSmoothness",
  "reflectionCubeSize",
  "reflectionLodGenerationScale",
  "reflectionDirectionTransform",
  "frontSpecularScale",
  "outputLinear",
  "bloomAlphaMask",
  "laserMaskTexScale",
  "laserNormalMapScale",
  "glossOilDistortTexScale",
  "glossOilMaskTexScale",
  "laserRampPivot",
  "lightRampPivot",
  "laserDistortTexScale",
  "laserDistortTexOffset",
  "hotStampingDistortTexScale",
  "hotStampingEnabled",
  "hotStampingPower",
  "hotStampingCubePower",
  "hotStampingCubeRotator",
  "hotStampingCubeLightLerp",
  "hotStampingCubeNormalPower",
  "hotStampingCubeSaturation",
  "hotStampingCubeContrast",
  "hotStampingDistortScale",
  "refPatternEnabled",
  "refPatternPower",
  "refPatternNormalPower",
  "refPatternSmooth",
  "refPatternLightLerp",
  "refPatternRotator",
  "refPatternCycle",
  "refPatternLaserPower",
  "refPatternPoint",
  "refPatternAxis",
  ...UNITY_SHADOW_SHADER_UNIFORMS
] as const;

const CARD_LIT_SAMPLERS = [
  "mainTex",
  "normalMap",
  "laserMaskTex",
  "laserNormalMap",
  "laserRampTex",
  "lightRampTex",
  "glossOilDistortTex",
  "glossOilMaskTex",
  "laserDistortTex",
  "hotStampingMaskTex",
  "hotStampingDistortTex",
  "hotStampingCubeMap",
  "laserTex",
  "reflectionTex",
  ...UNITY_SHADOW_SHADER_SAMPLERS
] as const;

export function importedLinearTexture(scene: Scene, texturePath: string) {
  const texture = createUnityImportedTexture(scene, texturePath);
  texture.gammaSpace = false;
  texture.wrapU = Texture.WRAP_ADDRESSMODE;
  texture.wrapV = Texture.WRAP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = 8;
  return texture;
}

export function applyOutputUniforms(material: ShaderMaterial, postProcessing: UnityPostRuntimeState) {
  material.setFloat("outputLinear", unityPostOutputLinear(postProcessing));
  material.setFloat("bloomAlphaMask", unityPostBloomAlphaMask(postProcessing));
}

export const CARD_LIT_SHADER_ATTRIBUTES = CARD_LIT_ATTRIBUTES;
export const CARD_LIT_SHADER_UNIFORMS = CARD_LIT_UNIFORMS;
export const CARD_LIT_SHADER_SAMPLERS = CARD_LIT_SAMPLERS;

// Card_Lit 的 RefPattern 分支在背面材质中关闭,
// 关闭分支不绑定纹理，shader 注册时已移除 refPattern 采样。
// HotStamping 分支按材质启用(如 TikTok 卡背)，保留采样。
function applyDisabledCardLitFaceFeatureUniforms(material: ShaderMaterial, scene: Scene) {
  const defaultWhiteTexture = createUnityDefaultWhiteTexture(scene);
  material.setTexture("laserDistortTex", defaultWhiteTexture);
  material.setVector2("laserDistortTexScale", Vector2.One());
  material.setVector2("laserDistortTexOffset", Vector2.Zero());
  material.setTexture("hotStampingMaskTex", defaultWhiteTexture);
  material.setTexture("hotStampingDistortTex", defaultWhiteTexture);
  material.setVector2("hotStampingDistortTexScale", Vector2.One());
  material.setColor3("hotStampingColor", Color3.Black());
  material.setColor3("hotStampingCubeColor", Color3.Black());
  material.setFloat("hotStampingEnabled", 0);
  material.setFloat("hotStampingPower", 0);
  material.setFloat("hotStampingCubePower", 0);
  material.setFloat("hotStampingCubeRotator", 0);
  material.setFloat("hotStampingCubeLightLerp", 0);
  material.setFloat("hotStampingCubeNormalPower", 0);
  material.setFloat("hotStampingCubeSaturation", 1);
  material.setFloat("hotStampingCubeContrast", 1);
  material.setFloat("hotStampingDistortScale", 0);
  material.setFloat("refPatternEnabled", 0);
  material.setFloat("refPatternPower", 0);
  material.setFloat("refPatternNormalPower", 0);
  material.setFloat("refPatternSmooth", 0);
  material.setFloat("refPatternLightLerp", 0);
  material.setFloat("refPatternRotator", 0);
  material.setFloat("refPatternCycle", 0);
  material.setFloat("refPatternLaserPower", 0);
  material.setVector3("refPatternPoint", Vector3.Zero());
  material.setVector3("refPatternAxis", Vector3.Forward());
}

function applyBackHotStampingUniforms(
  material: ShaderMaterial,
  scene: Scene,
  assets: UnityCardLitBackAssets,
  config: UnityCardLitBackConfig,
  laserCubeTexture: BaseTexture
) {
  const hotStamping = config.hotStamping;
  if (!hotStamping?.enabled) {
    applyDisabledCardLitFaceFeatureUniforms(material, scene);
    material.setTexture("hotStampingCubeMap", laserCubeTexture);
    return;
  }

  const defaultWhiteTexture = createUnityDefaultWhiteTexture(scene);
  material.setTexture("hotStampingMaskTex", assets.hotStampingMaskTexture
    ? importedLinearTexture(scene, assets.hotStampingMaskTexture) : defaultWhiteTexture);
  material.setTexture("hotStampingDistortTex", assets.hotStampingDistortTexture
    ? importedLinearTexture(scene, assets.hotStampingDistortTexture) : defaultWhiteTexture);

  const hotStampingCubeTexture = assets.hotStampingCubeTexture
    ? createImageCubemapTexture(scene, assets.hotStampingCubeTexture, {
        decodeSrgbToLinearBytes: false,
        generateMipMaps: false,
        faceSize: 512,
        sourceMapping: "equirectangular"
      })
    : laserCubeTexture;
  hotStampingCubeTexture.gammaSpace = false;
  material.setTexture("hotStampingCubeMap", hotStampingCubeTexture);

  material.setColor3("hotStampingColor", hotStamping.color);
  material.setColor3("hotStampingCubeColor", hotStamping.cubeColor);
  material.setVector2("hotStampingDistortTexScale", hotStamping.distortTexScale);
  material.setFloat("hotStampingEnabled", 1);
  material.setFloat("hotStampingPower", hotStamping.power);
  material.setFloat("hotStampingCubePower", hotStamping.cubePower);
  material.setFloat("hotStampingCubeRotator", hotStamping.cubeRotator);
  material.setFloat("hotStampingCubeLightLerp", hotStamping.cubeLightLerp);
  material.setFloat("hotStampingCubeNormalPower", hotStamping.cubeNormalPower);
  material.setFloat("hotStampingCubeSaturation", hotStamping.cubeSaturation);
  material.setFloat("hotStampingCubeContrast", hotStamping.cubeContrast);
  material.setFloat("hotStampingDistortScale", hotStamping.distortScale);

  material.setFloat("refPatternEnabled", 0);
  material.setFloat("refPatternPower", 0);
  material.setFloat("refPatternNormalPower", 0);
  material.setFloat("refPatternSmooth", 0);
  material.setFloat("refPatternLightLerp", 0);
  material.setFloat("refPatternRotator", 0);
  material.setFloat("refPatternCycle", 0);
  material.setFloat("refPatternLaserPower", 0);
  material.setVector3("refPatternPoint", Vector3.Zero());
  material.setVector3("refPatternAxis", Vector3.Forward());
}

export function createUnityCardLitBackMaterial({
  scene,
  assets,
  config,
  ambientLighting,
  reflectionProbe,
  directionalKey,
  directionalViolet,
  directionalFill,
  directionalShadowSources,
  shadows,
  postProcessing
}: UnityCardLitMaterialOptions): UnityCardLitBackMaterialRuntime {
  registerUnityCardLitShaders();

  const material = new ShaderMaterial(
    "unity-card-lit-back",
    scene,
    { vertex: UNITY_CARD_LIT_SHADER_NAME, fragment: UNITY_CARD_LIT_SHADER_NAME },
    {
      attributes: [...CARD_LIT_ATTRIBUTES],
      uniforms: [...CARD_LIT_UNIFORMS],
      samplers: [...CARD_LIT_SAMPLERS]
    }
  );
  material.backFaceCulling = true;

  const defaultWhiteTexture = createUnityDefaultWhiteTexture(scene);
  const mainTexture = importedLinearTexture(scene, assets.mainTexture);
  const normalTexture = importedLinearTexture(scene, assets.normalTexture);
  const laserMaskTexture = importedLinearTexture(scene, assets.laserMaskTexture);
  const laserNormalTexture = importedLinearTexture(scene, assets.laserNormalTexture);
  const laserRampTexture = importedLinearTexture(scene, assets.laserRampTexture);
  const lightRampTexture = importedLinearTexture(scene, assets.lightRampTexture);
  const glossOilDistortTexture = config.glossOil || config.defaultDistortScaleCoating !== 0
    ? importedLinearTexture(scene, assets.glossOilDistortTexture) : defaultWhiteTexture;
  const glossOilMaskTexture = config.glossOil
    ? importedLinearTexture(scene, assets.glossOilMaskTexture) : defaultWhiteTexture;
  const laserCubeTexture = createImageCubemapTexture(scene, assets.laserCubeTexture, {
    cubeFaceInvertY: true,
    decodeSrgbToLinearBytes: false,
    generateMipMaps: false,
    faceSize: 512,
    sourceMapping: "singleFace"
  });
  laserCubeTexture.gammaSpace = false;

  material.setTexture("mainTex", mainTexture);
  material.setTexture("normalMap", normalTexture);
  material.setTexture("laserMaskTex", laserMaskTexture);
  material.setTexture("laserNormalMap", laserNormalTexture);
  material.setTexture("laserRampTex", laserRampTexture);
  material.setTexture("lightRampTex", lightRampTexture);
  material.setTexture("glossOilDistortTex", glossOilDistortTexture);
  material.setTexture("glossOilMaskTex", glossOilMaskTexture);
  material.setTexture("laserTex", laserCubeTexture);
  material.setTexture("reflectionTex", reflectionProbe.texture ?? laserCubeTexture);
  applyBackHotStampingUniforms(material, scene, assets, config, laserCubeTexture);
  material.setTexture("laserDistortTex", assets.laserDistortTexture
    ? importedLinearTexture(scene, assets.laserDistortTexture) : defaultWhiteTexture);

  material.setColor3("laserColor", config.laserColor);
  material.setColor3("lightColor", config.lightColor);
  material.setColor3("ambientSkyColor", ambientLighting.skyColor);
  material.setColor3("ambientEquatorColor", ambientLighting.equatorColor);
  material.setColor3("ambientGroundColor", ambientLighting.groundColor);
  material.setFloat("ambientIntensity", ambientLighting.intensity);
  material.setFloat("albedo", config.albedo);
  material.setFloat("specularPower", config.specularPower);
  material.setFloat("roughnessGlossLerp", config.roughnessGlossLerp);
  material.setFloat("roughnessPower", config.roughnessPower);
  material.setFloat("normalPower", config.normalPower);
  material.setFloat("normalMapSrgb", config.normalTextureSrgb ? 1 : 0);
  material.setFloat("laserNormalPower", config.laserNormalPower);
  material.setFloat("laserPower", config.laserPower);
  material.setFloat("laserCubeRotator", config.laserCubeRotator);
  material.setFloat("laserGlossPower", config.laserGlossPower);
  material.setFloat("laserLerp", config.laserLerp);
  material.setFloat("laserMainLerp", config.laserMainLerp);
  material.setFloat("laserSaturation", config.laserSaturation);
  material.setFloat("laserContrast", config.laserContrast);
  material.setFloat("laserTex02Lerp", config.laserTex02Lerp);
  material.setFloat("laserRampScale", config.laserRampScale);
  material.setFloat("laserDistortScale", config.laserDistortScale);
  material.setFloat("laserLightLerp", config.laserLightLerp);
  material.setFloat("rampAngle", config.rampAngle);
  material.setFloat("lightRampScale", config.lightRampScale);
  material.setFloat("glossOil", config.glossOil ? 1 : 0);
  material.setFloat("glossOilDistortScale", config.glossOilDistortScale);
  material.setFloat("defaultDistortScaleCoating", config.defaultDistortScaleCoating);
  material.setFloat("fresnelEnabled", config.fresnel.enabled ? 1 : 0);
  material.setFloat("fresnelPower", config.fresnel.power);
  material.setFloat("fresnelRange", config.fresnel.range);
  material.setFloat("fresnelSoft", config.fresnel.soft);
  material.setFloat("fresnelRangeSub", config.fresnel.rangeSub);
  material.setFloat("fresnelSoftSub", config.fresnel.softSub);
  material.setFloat("frontSpecularScale", reflectionProbe.specularScale);
  material.setVector2("laserMaskTexScale", config.laserMaskTexScale);
  material.setVector2("laserNormalMapScale", config.laserNormalMapScale);
  material.setVector2("glossOilDistortTexScale", config.glossOilDistortTexScale);
  material.setVector2("glossOilMaskTexScale", config.glossOilMaskTexScale);
  material.setVector2("laserRampPivot", config.laserRampPivot);
  material.setVector2("lightRampPivot", config.lightRampPivot);
  material.setVector2("laserDistortTexScale", config.laserDistortTexScale ?? Vector2.One());
  material.setVector2("laserDistortTexOffset", config.laserDistortTexOffset ?? Vector2.Zero());

  applyUnityCardBagLightingUniforms(material, {
    directionalKey,
    directionalViolet,
    directionalFill,
    directionalShadowSources
  });
  applyUnityCardBagReflectionUniforms(material, {
    reflectionProbeEnabled: reflectionProbe.enabled,
    reflectionMipScale: reflectionProbe.specularMipScale,
    reflectionMipBias: reflectionProbe.specularMipBias,
    reflectionSeamSmoothness: reflectionProbe.specularSeamSmoothness,
    reflectionCubeSize: reflectionProbe.specularCubeSize,
    reflectionLodGenerationScale: reflectionProbe.specularLodGenerationScale,
    reflectionDirectionTransform: reflectionProbe.directionTransform,
    reflectionSrgbDecode: reflectionProbe.srgbDecode
  });
  applyOutputUniforms(material, postProcessing);
  applyUnityCardBagShadowUniforms(material, shadows, defaultWhiteTexture);

  return {
    material,
    applyToMeshes(meshes: AbstractMesh[]) {
      meshes.forEach((mesh) => {
        replaceSurfaceMaterial(mesh, isBackSurfaceMaterialName, material);
      });
    },
    update(cameraPosition: Vector3) {
      material.setVector3("cameraPosition", cameraPosition);
      applyOutputUniforms(material, postProcessing);
      applyUnityCardBagShadowUniforms(material, shadows, defaultWhiteTexture);
    }
  };
}
