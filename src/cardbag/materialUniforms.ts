import { Color3 } from "@babylonjs/core/Maths/math.color";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { UNITY_SCALE } from "./constants";
import type {
  UnityCardBagDirectionalShadowSource,
  UnityCardBagDirectionalShadowSources,
  UnityCardBagFakeLightConfig,
  UnityCardBagFrontConfig,
  UnityCardBagLightConfig,
  UnityCardBagMaterialOptions
} from "./types";
import {
  unityPostBloomAlphaMask,
  unityPostOutputLinear,
  type UnityPostRuntimeState
} from "../rendering/postProcessing";
import { applyUnityShadowMaterialUniforms } from "../rendering/unityShadowMaterial";
import type { UnityCardBagShadowBinding } from "../rendering/unityShadows";

type CardBagLaserConfig = {
  power: number;
  saturation: number;
  contrast: number;
};

type CardBagCommonSurfaceUniforms = {
  mainColor: Color3;
  cullMode?: 0 | 2;
  laserColor02?: Color3;
  contrast: number;
  saturation: number;
  normalPower: number;
  specularPower: number;
  roughnessPower: number;
  laser: CardBagLaserConfig;
  reflectionSpecularScale: number;
};

type CardBagLightingUniforms = {
  directionalKey: UnityCardBagLightConfig;
  directionalViolet: UnityCardBagLightConfig;
  directionalFill?: UnityCardBagLightConfig;
  directionalShadowSources?: Partial<UnityCardBagDirectionalShadowSources>;
};

type CardBagReflectionUniforms = Pick<
  UnityCardBagMaterialOptions,
  | "reflectionProbeEnabled"
  | "reflectionMipScale"
  | "reflectionMipBias"
  | "reflectionSeamSmoothness"
  | "reflectionCubeSize"
  | "reflectionLodGenerationScale"
  | "reflectionDirectionTransform"
  | "reflectionSrgbDecode"
>;

type CardBagSurfaceNormalUniforms = {
  scale: Vector2;
  offset: Vector2;
};

type CardBagHotStampingTextures = {
  defaultWhite: Texture;
  mask: BaseTexture;
  normal: BaseTexture;
  distort: BaseTexture;
  cube: BaseTexture;
  fallbackCube: BaseTexture;
};

const DEFAULT_DIRECTIONAL_SHADOW_SOURCES: UnityCardBagDirectionalShadowSources = {
  key: "primary",
  violet: "secondary",
  fill: "none"
};

const DEFAULT_DIRECTIONAL_FILL: UnityCardBagLightConfig = {
  direction: new Vector3(0, -1, 0),
  color: Color3.Black(),
  intensity: 0
};

function encodeDirectionalShadowSource(source: UnityCardBagDirectionalShadowSource) {
  switch (source) {
    case "primary":
      return 1;
    case "secondary":
      return 2;
    case "none":
      return 0;
  }
}

export function applyUnityCardBagLightingUniforms(material: ShaderMaterial, uniforms: CardBagLightingUniforms) {
  const directionalFill = uniforms.directionalFill ?? DEFAULT_DIRECTIONAL_FILL;
  const directionalShadowSources: UnityCardBagDirectionalShadowSources = {
    ...DEFAULT_DIRECTIONAL_SHADOW_SOURCES,
    ...uniforms.directionalShadowSources
  };

  material.setVector3("directionalKeyDirection", uniforms.directionalKey.direction);
  material.setColor3("directionalKeyColor", uniforms.directionalKey.color);
  material.setFloat("directionalKeyIntensity", uniforms.directionalKey.intensity * UNITY_SCALE.lightIntensity);
  material.setFloat("directionalKeyShadowSource", encodeDirectionalShadowSource(directionalShadowSources.key));

  material.setVector3("directionalVioletDirection", uniforms.directionalViolet.direction);
  material.setColor3("directionalVioletColor", uniforms.directionalViolet.color);
  material.setFloat("directionalVioletIntensity", uniforms.directionalViolet.intensity * UNITY_SCALE.lightIntensity);
  material.setFloat("directionalVioletShadowSource", encodeDirectionalShadowSource(directionalShadowSources.violet));

  material.setVector3("directionalFillDirection", directionalFill.direction);
  material.setColor3("directionalFillColor", directionalFill.color);
  material.setFloat("directionalFillIntensity", directionalFill.intensity * UNITY_SCALE.lightIntensity);
  material.setFloat("directionalFillShadowSource", encodeDirectionalShadowSource(directionalShadowSources.fill));
}

export function applyUnityCardBagCommonSurfaceUniforms(
  material: ShaderMaterial,
  uniforms: CardBagCommonSurfaceUniforms,
  postProcessing: UnityPostRuntimeState
) {
  material.backFaceCulling = uniforms.cullMode !== 0;
  material.setFloat("normalOffset", 0);
  material.setColor3("mainColor", uniforms.mainColor);
  material.setColor3("laserColor02", uniforms.laserColor02 ?? Color3.White());
  material.setFloat("frontBaseScale", 1);
  material.setFloat("frontLaser01Scale", 1);
  material.setFloat("frontIndirect", 0);
  material.setFloat("frontDirectScale", 1);
  material.setFloat("frontSpecularScale", uniforms.reflectionSpecularScale);
  material.setFloat("outputLinear", unityPostOutputLinear(postProcessing));
  material.setFloat("bloomAlphaMask", unityPostBloomAlphaMask(postProcessing));
  material.setFloat("contrast", uniforms.contrast);
  material.setFloat("saturation", uniforms.saturation);
  material.setFloat("normalPower", uniforms.normalPower);
  material.setFloat("specularPower", uniforms.specularPower);
  material.setFloat("roughnessPower", uniforms.roughnessPower);
  material.setFloat("laserPower", uniforms.laser.power);
  material.setFloat("laserSaturation", uniforms.laser.saturation);
  material.setFloat("laserContrast", uniforms.laser.contrast);
}

export function applyUnityCardBagMainAddUniforms(material: ShaderMaterial, enabled: boolean) {
  material.setFloat("mainAddTexMode", enabled ? 1 : 0);
}

export function applyUnityCardBagFakeLightUniforms(
  material: ShaderMaterial,
  config: UnityCardBagFakeLightConfig | undefined
) {
  material.setFloat("fakeLightEnabled", config ? 1 : 0);
  material.setColor3("fakeLightColor", config?.color ?? Color3.White());
  material.setFloat("fakeLightLerp", config?.lerp ?? 0);
  material.setVector3("fakeLightRotationAxis", config?.rotationAxis ?? new Vector3(0, 0, 1));
  material.setFloat("fakeLightRotator", config?.rotator ?? 0.7);
  material.setFloat("fakeLightCycle", config?.cycle ?? 1);
  material.setVector3("fakeLightPoint", config?.point ?? Vector3.Zero());
  material.setFloat("fakeLightSmooth", config?.smooth ?? 0);
}

export function applyUnityCardBagReflectionUniforms(
  material: ShaderMaterial,
  uniforms: CardBagReflectionUniforms,
  directionTransform = uniforms.reflectionDirectionTransform
) {
  material.setFloat("reflectionSrgb", uniforms.reflectionProbeEnabled && uniforms.reflectionSrgbDecode ? 1 : 0);
  material.setFloat("reflectionMipScale", uniforms.reflectionMipScale);
  material.setFloat("reflectionMipBias", uniforms.reflectionMipBias);
  material.setFloat("reflectionSeamSmoothness", uniforms.reflectionSeamSmoothness);
  material.setFloat("reflectionCubeSize", uniforms.reflectionCubeSize);
  material.setFloat("reflectionLodGenerationScale", uniforms.reflectionLodGenerationScale);
  material.setFloat("reflectionDirectionTransform", directionTransform === "unityGenerated" ? 1 : 0);
}

export function applyUnityCardBagMaskLayerUniforms(
  material: ShaderMaterial,
  config: UnityCardBagFrontConfig["laser02"],
  enabled: boolean
) {
  material.setFloat("laserMainLerp02", enabled ? config.mainLerp : 0);
  material.setFloat("laserMaskContrast02", config.maskContrast);
  material.setFloat("laserSpecularMaskPower02", enabled ? config.specularMaskPower : 0);
  material.setVector2("laserDistortTexScale02", new Vector2(config.distortTexST.x, config.distortTexST.y));
  material.setVector2("laserDistortTexOffset02", config.distortTexOffset ?? Vector2.Zero());
  material.setFloat("laserDistortTexContrast02", config.distortTexContrast);
  material.setFloat("laserDistortTexPower02", enabled ? config.distortTexPower : 0);
  material.setFloat("laserDistortScale02", 0);
  material.setFloat("laserDistortMask02", config.distortMask);
  material.setVector2("laserNormalTexScale02", new Vector2(config.normalMapST.x, config.normalMapST.y));
  material.setVector2("laserNormalTexOffset02", config.normalMapOffset ?? Vector2.Zero());
  material.setFloat("laserNormalPower02", config.normalPower);
  material.setFloat("laserFlip02", config.flip);
  material.setFloat("laserContrast02", config.contrast);
  material.setFloat("laserClamp02", config.clamp);
  material.setFloat("laserSaturation02", config.saturation);
  material.setFloat("laserPower02", enabled ? config.power : 0);
  material.setFloat("laserReflectionScale02", enabled ? (config.reflectionScale ?? 1) : 1);
  material.setFloat("laserType02", config.laserType);
  material.setFloat("laserLerp02", config.lerp);
  material.setFloat("laserEndSaturation02", config.endSaturation);
}

export function applyUnityCardBagDisabledMaskLayerUniforms(material: ShaderMaterial, laserPower02 = 0) {
  material.setFloat("laserMainLerp02", 0);
  material.setFloat("laserMaskContrast02", 1);
  material.setFloat("laserSpecularMaskPower02", 0);
  material.setVector2("laserDistortTexScale02", new Vector2(1, 1));
  material.setVector2("laserDistortTexOffset02", Vector2.Zero());
  material.setFloat("laserDistortTexContrast02", 1);
  material.setFloat("laserDistortTexPower02", 1);
  material.setFloat("laserDistortScale02", 0);
  material.setFloat("laserDistortMask02", 0);
  material.setVector2("laserNormalTexScale02", new Vector2(1, 1));
  material.setVector2("laserNormalTexOffset02", Vector2.Zero());
  material.setFloat("laserNormalPower02", 0);
  material.setFloat("laserFlip02", 0);
  material.setFloat("laserContrast02", 1);
  material.setFloat("laserClamp02", 0.1);
  material.setFloat("laserSaturation02", 1);
  material.setFloat("laserPower02", laserPower02);
  material.setFloat("laserReflectionScale02", 1);
  material.setFloat("laserType02", 0);
  material.setFloat("laserLerp02", 0.98);
  material.setFloat("laserEndSaturation02", 1);
}

export function applyUnityCardBagSurfaceNormalUniforms(
  material: ShaderMaterial,
  uniforms: CardBagSurfaceNormalUniforms
) {
  material.setVector2("surfaceNormalTexScale", uniforms.scale);
  material.setVector2("surfaceNormalTexOffset", uniforms.offset);
}

export function applyUnityCardBagHotStampingUniforms(
  material: ShaderMaterial,
  config: UnityCardBagFrontConfig["hotStamping"] | undefined,
  textures: CardBagHotStampingTextures
) {
  material.setFloat("hotStampingEnabled", config?.enabled ? 1 : 0);
  material.setFloat("hotStampingUseGeometryNormal", config?.useGeometryNormal ? 1 : 0);
  material.setVector2("hotStampingDistortTexScale", config?.distortTexST ?? new Vector2(1, 1));
  material.setFloat("hotStampingDistortScale", config?.distortScale ?? 0);
  material.setFloat("hotStampingNormalLerp", config?.normalLerp ?? 0);
  material.setFloat("hotStampingNormalPower", config?.normalPower ?? 0);
  material.setFloat("hotStampingNormalPowerIn", config?.normalPowerIn ?? 0);
  material.setFloat("hotStampingSmoothness", config?.smoothness ?? 0);
  material.setFloat("hotStampingCubeRotator", config?.cubeRotator ?? 0);
  material.setFloat("hotStampingCubePower", config?.cubePower ?? 0);
  material.setFloat("hotStampingCubeSaturation", config?.cubeSaturation ?? 1);
  material.setFloat("hotStampingCubeContrast", config?.cubeContrast ?? 1);
  material.setTexture("hotStampingMaskTex", config?.enabled ? textures.mask : textures.defaultWhite);
  material.setTexture("hotStampingNormalTex", config?.enabled ? textures.normal : textures.defaultWhite);
  material.setTexture("hotStampingDistortTex", config?.enabled ? textures.distort : textures.defaultWhite);
  material.setTexture("hotStampingCubeTex", config?.enabled ? textures.cube : textures.fallbackCube);
}

export function applyUnityCardBagShadowUniforms(
  material: ShaderMaterial,
  shadows: UnityCardBagShadowBinding | undefined,
  defaultWhiteTexture: Texture
) {
  applyUnityShadowMaterialUniforms(material, shadows, defaultWhiteTexture);
}
