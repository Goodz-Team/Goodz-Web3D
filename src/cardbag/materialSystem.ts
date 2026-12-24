import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MultiMaterial } from "@babylonjs/core/Materials/multiMaterial";
import type { Nullable } from "@babylonjs/core/types";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Scene } from "@babylonjs/core/scene";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector";
import {
  UNITY_CARD_BAG_SURFACE_ATTRIBUTES,
  UNITY_CARD_BAG_SURFACE_SAMPLERS,
  UNITY_CARD_BAG_SURFACE_UNIFORMS,
  UNITY_SCALE
} from "./constants";
import type {
  UnityCardBagHardwareConfig,
  UnityCardBagMaterialAssets,
  UnityCardBagMaterialOptions,
  UnityCardBagMaterialSystem
} from "./types";
import { createUnityCardBagFrontBaseTexture as createFrontBaseTextureFromAssets } from "./frontBaseTexture";
import {
  applyUnityCardBagCommonSurfaceUniforms,
  applyUnityCardBagDisabledMaskLayerUniforms,
  applyUnityCardBagFakeLightUniforms,
  applyUnityCardBagHotStampingUniforms,
  applyUnityCardBagLightingUniforms,
  applyUnityCardBagMainAddUniforms,
  applyUnityCardBagMaskLayerUniforms,
  applyUnityCardBagReflectionUniforms,
  applyUnityCardBagShadowUniforms,
  applyUnityCardBagSurfaceNormalUniforms
} from "./materialUniforms";
import {
  isBackSurfaceMaterialName,
  isFrontSurfaceMaterialName,
  replaceHardwareMaterial,
  replaceSurfaceMaterial
} from "./meshBinding";
import {
  resolveCardBagBackSurfaceMode,
  shouldCreateCardBagBackSurface,
  shouldCreateCardBagFrontSurface
} from "./materialOptions";
import { registerUnityCardBagMaterialShaders } from "./shaders";
import {
  createUnityDefaultBlackTexture,
  createUnityDefaultWhiteTexture,
  createUnityImportedTexture,
  createUnityRawCubemapTexture,
  createUnitySolidColorCubemapTexture
} from "./textures";
import { createImageCubemapTexture } from "../rendering/cubemap/texture";

export { UNITY_SCALE } from "./constants";
export type {
  UnityCardBagBackConfig,
  UnityCardBagDirectionalShadowSource,
  UnityCardBagDirectionalShadowSources,
  UnityCardBagFakeLightConfig,
  UnityCardBagFrontConfig,
  UnityCardBagHardwareConfig,
  UnityCardBagLightConfig,
  UnityCardBagCoreMaterialAssets,
  UnityCardBagBackMaterialAssets,
  UnityCardBagMaterialAssets,
  UnityCardBagMaterialOptions,
  UnityCardBagMaterialSystem
} from "./types";

export function createUnityCardBagMaterialSystem(
  scene: Scene,
  options: UnityCardBagMaterialOptions
): UnityCardBagMaterialSystem {
  // Reflection probe and two directional lights are passed into custom materials explicitly, matching Unity's scene setup.
  const {
    assets,
    reflectionProbeEnabled,
    reflectionIntensity,
    reflectionTexture,
    reflectionMipScale,
    reflectionMipBias,
    reflectionSeamSmoothness,
    reflectionCubeSize,
    reflectionLodGenerationScale,
    reflectionDirectionTransform,
    reflectionSrgbDecode,
    environmentReflectionColor = new Color3(0.5, 0.5, 0.5),
    environmentReflectionIntensity = 0,
    directionalKey,
    directionalViolet,
    directionalFill,
    directionalShadowSources,
    shadows,
    postProcessing,
    frontConfig,
    backConfig,
    backSurfaceMode: requestedBackSurfaceMode,
    frontSurfaceMode: requestedFrontSurfaceMode,
    frontLaserMaskLayerEnabled,
    semanticSurfaceBindingEnabled = true,
    pinConfig,
    smoothConfig,
    hardwareMaterialSlots,
    frontBaseTextureLimits
  } = options;
  const backSurfaceMode = resolveCardBagBackSurfaceMode(requestedBackSurfaceMode);
  const cardBagBackSurfaceEnabled = shouldCreateCardBagBackSurface(backSurfaceMode);
  const cardBagFrontSurfaceEnabled = shouldCreateCardBagFrontSurface(requestedFrontSurfaceMode);
  const backAssets = cardBagBackSurfaceEnabled
    ? assets as UnityCardBagMaterialAssets
    : null;
  const localReflectionEnabled = reflectionProbeEnabled && Boolean(reflectionTexture);
  const reflectionSpecularScale = localReflectionEnabled
    ? reflectionIntensity
    : environmentReflectionIntensity;
  const materialEnvironmentIntensity = localReflectionEnabled
    ? reflectionIntensity
    : environmentReflectionIntensity;
  const lightingUniforms = {
    directionalKey,
    directionalViolet,
    directionalFill,
    directionalShadowSources
  };
  const reflectionUniforms = {
    reflectionProbeEnabled: localReflectionEnabled,
    reflectionMipScale,
    reflectionMipBias,
    reflectionSeamSmoothness,
    reflectionCubeSize,
    reflectionLodGenerationScale,
    reflectionDirectionTransform,
    reflectionSrgbDecode
  };

  registerUnityCardBagMaterialShaders();

  const unityDefaultWhiteTexture = createUnityDefaultWhiteTexture(scene);
  const unityDefaultBlackTexture = createUnityDefaultBlackTexture(scene);

  // 正面由外部材质系统接管时(frontSurfaceMode: "external"),跳过正面专用贴图和材质,
  // 避免多余的 shader 编译与纹理上传(激光/正反面共享的 envTex、multipleTex 等仍保留,中框在用)。
  const laserBaseTexture = cardBagFrontSurfaceEnabled
    ? createUnityImportedTexture(scene, assets.frontTexture)
    : null;
  // When the mask layer is disabled (e.g. film), use a white texture for maskTex so that
  // laserMask=0 in the shader, preventing bloom alpha from being zeroed out.
  const laserMaskTexture = cardBagFrontSurfaceEnabled
    ? (frontLaserMaskLayerEnabled && assets.laserMaskTexture
      ? new Texture(assets.laserMaskTexture, scene, {
          invertY: false,
          samplingMode: assets.laserMaskTextureSrgbMipMaps
            ? Texture.LINEAR_LINEAR_MIPNEAREST
            : Texture.BILINEAR_SAMPLINGMODE,
          useSRGBBuffer: assets.laserMaskTextureSrgbMipMaps
        })
      : unityDefaultWhiteTexture)
    : null;
  const primaryLaserMaskTexture = cardBagFrontSurfaceEnabled
    ? (assets.primaryLaserMaskTexture
      ? createUnityImportedTexture(scene, assets.primaryLaserMaskTexture)
      : unityDefaultWhiteTexture)
    : null;
  const laserDistortTexture = cardBagFrontSurfaceEnabled
    ? createUnityImportedTexture(scene, assets.laserDistortTexture)
    : null;
  const laserNormalTexture = cardBagFrontSurfaceEnabled
    ? createUnityImportedTexture(
        scene,
        assets.laserNormalTexture,
        assets.laserNormalTextureMipMaps ? Texture.LINEAR_LINEAR_MIPNEAREST : undefined,
        assets.laserNormalTextureMipMaps === false
      )
    : null;
  const laserEnvTexture = createImageCubemapTexture(scene, assets.laserEnvTexture, {
    sourceMapping: "equirectangular", faceSize: 256, maxEdge: 4096, generateMipMaps: false,
    ...assets.laserEnvCubemapOptions
  });
  const defaultReflectionTexture = createUnitySolidColorCubemapTexture(scene, environmentReflectionColor);
  const reflectionSamplerTexture = localReflectionEnabled && reflectionTexture
    ? reflectionTexture
    : defaultReflectionTexture;
  const frontNormalTexture = createUnityImportedTexture(scene, assets.frontNormalTexture);
  const frontMultipleTexture = createUnityImportedTexture(scene, assets.frontMultipleTexture);
  const frontLaserCubeTexture = createUnityRawCubemapTexture(scene, assets.frontLaserCubemap);
  if (laserBaseTexture) laserBaseTexture.gammaSpace = false;
  if (primaryLaserMaskTexture) primaryLaserMaskTexture.gammaSpace = false;
  if (laserMaskTexture) {
    laserMaskTexture.gammaSpace = false;
    if (assets.laserMaskTextureSrgbMipMaps) laserMaskTexture.anisotropicFilteringLevel = 1;
  }
  if (laserDistortTexture) laserDistortTexture.gammaSpace = false;
  if (laserNormalTexture) laserNormalTexture.gammaSpace = false;
  laserEnvTexture.gammaSpace = false;
  frontNormalTexture.gammaSpace = false;
  frontMultipleTexture.gammaSpace = false;

  // When hot stamping mask is unavailable, use black (not white) so hotMask=0 and no foil is applied.
  const hotStampingMaskTexture = assets.frontHotStampingMaskTexture
    ? createUnityImportedTexture(scene, assets.frontHotStampingMaskTexture)
    : unityDefaultBlackTexture;
  const hotStampingNormalTexture = assets.frontHotStampingNormalTexture
    ? createUnityImportedTexture(scene, assets.frontHotStampingNormalTexture)
    : unityDefaultWhiteTexture;
  const hotStampingDistortTexture = assets.frontHotStampingDistortTexture
    ? createUnityImportedTexture(scene, assets.frontHotStampingDistortTexture)
    : unityDefaultWhiteTexture;
  const hotStampingCubeTexture = assets.frontHotStampingCubemap
    ? createImageCubemapTexture(scene, assets.frontHotStampingCubemap, {
      sourceMapping: "equirectangular", faceSize: 256, maxEdge: 4096, generateMipMaps: false,
      ...assets.frontHotStampingCubemapOptions
    })
    : laserEnvTexture;
  hotStampingMaskTexture.gammaSpace = false;
  hotStampingNormalTexture.gammaSpace = false;
  hotStampingDistortTexture.gammaSpace = false;
  hotStampingCubeTexture.gammaSpace = false;

  const hotStampingTextures = {
    defaultWhite: unityDefaultWhiteTexture,
    mask: hotStampingMaskTexture,
    normal: hotStampingNormalTexture,
    distort: hotStampingDistortTexture,
    cube: hotStampingCubeTexture,
    fallbackCube: laserEnvTexture
  };

  function applyUnityShadowUniforms(material: ShaderMaterial) {
    applyUnityCardBagShadowUniforms(material, shadows, unityDefaultWhiteTexture);
  }

  function createCardBagShaderMaterial(materialName: string) {
    return new ShaderMaterial(
      materialName,
      scene,
      { vertex: "laserFoil", fragment: "frontSurface" },
      {
        attributes: [...UNITY_CARD_BAG_SURFACE_ATTRIBUTES],
        uniforms: [...UNITY_CARD_BAG_SURFACE_UNIFORMS],
        samplers: [...UNITY_CARD_BAG_SURFACE_SAMPLERS]
      }
    );
  }

  const frontSurfaceMaterial = cardBagFrontSurfaceEnabled
    ? (() => {
        const material = createCardBagShaderMaterial("unity-cardbag-front-surface");
        // 按实际上传格式选择解码路径，兼容无法对 mipmap 使用 sRGB 缓冲的 WebGL。
        material.setDefine(
          "#define CARD_BAG_LASER_MASK_SRGB",
          laserMaskTexture?.getInternalTexture()?._useSRGBBuffer === true
        );
        applyUnityCardBagCommonSurfaceUniforms(material, {
          mainColor: frontConfig.color,
          cullMode: frontConfig.cullMode,
          laserColor02: frontConfig.laser02.color,
          contrast: frontConfig.contrast,
          saturation: frontConfig.saturation,
          normalPower: frontConfig.normalPower,
          specularPower: frontConfig.specularPower,
          roughnessPower: frontConfig.roughnessPower,
          laser: frontConfig.laser,
          reflectionSpecularScale
        }, postProcessing);
        applyUnityCardBagLightingUniforms(material, lightingUniforms);
        const setMaskLayerEnabled = (enabled: boolean) =>
          applyUnityCardBagMaskLayerUniforms(material, frontConfig.laser02, enabled);
        setMaskLayerEnabled(frontLaserMaskLayerEnabled);
        options.onFrontLaserMaskLayerReady?.(setMaskLayerEnabled);
        applyUnityCardBagSurfaceNormalUniforms(material, {
          scale: new Vector2(1, 1),
          offset: new Vector2(0, 0)
        });
        applyUnityCardBagReflectionUniforms(material, reflectionUniforms);
        applyUnityCardBagMainAddUniforms(material, false);
        applyUnityCardBagFakeLightUniforms(material, undefined);
        material.setTexture("baseTex", laserBaseTexture!);
        material.setTexture("baseAuxTex", primaryLaserMaskTexture!);
        material.setTexture("maskTex", laserMaskTexture!);
        material.setTexture("distortTex", laserDistortTexture!);
        material.setTexture("normalTex", laserNormalTexture!);
        material.setTexture("surfaceNormalTex", frontNormalTexture);
        material.setTexture("multipleTex", frontMultipleTexture);
        material.setTexture("laserTex", frontLaserCubeTexture);
        material.setTexture("envTex", laserEnvTexture);
        material.setTexture("reflectionTex", reflectionSamplerTexture);
        applyUnityCardBagHotStampingUniforms(material, frontConfig.hotStamping, hotStampingTextures);
        applyUnityShadowUniforms(material);
        return material;
      })()
    : null;

  let backSurfaceBaseTexture: Texture | null = null;
  let backSurfaceNormalTexture: Texture | null = null;
  const backSurfaceMaterial = cardBagBackSurfaceEnabled && backAssets && backConfig
    ? (() => {
        const material = createCardBagShaderMaterial("unity-cardbag-back-surface");
        applyUnityCardBagCommonSurfaceUniforms(material, {
          mainColor: backConfig.color,
          cullMode: backConfig.cullMode,
          contrast: 1,
          saturation: backConfig.saturation,
          normalPower: backConfig.normalPower,
          specularPower: backConfig.specularPower,
          roughnessPower: backConfig.roughnessPower,
          laser: backConfig.laser,
          reflectionSpecularScale
        }, postProcessing);
        applyUnityCardBagLightingUniforms(material, lightingUniforms);
        applyUnityCardBagDisabledMaskLayerUniforms(material);
        applyUnityCardBagSurfaceNormalUniforms(material, backConfig.normalTexST);
        applyUnityCardBagReflectionUniforms(material, reflectionUniforms);
        const backAddTextureUrl = backConfig.mainAddTextureEnabled ? backAssets.backAddTexture : undefined;
        applyUnityCardBagMainAddUniforms(material, Boolean(backAddTextureUrl));
        applyUnityCardBagFakeLightUniforms(material, backConfig.fakeLight);
        backSurfaceBaseTexture = new Texture(backAssets.backBaseTexture, scene, false, false);
        // 无贴纸时，此槽采样 Unity 默认的白色主镭射遮罩。
        const backSurfaceAuxTexture = backAddTextureUrl
          ? new Texture(backAddTextureUrl, scene, false, false)
          : unityDefaultWhiteTexture;
        backSurfaceNormalTexture = new Texture(backAssets.backNormalTexture, scene, false, false);
        const backSurfaceMultipleTexture = new Texture(backAssets.backMultipleTexture, scene, false, false);
        backSurfaceBaseTexture.gammaSpace = false;
        backSurfaceAuxTexture.gammaSpace = false;
        backSurfaceNormalTexture.gammaSpace = false;
        backSurfaceMultipleTexture.gammaSpace = false;
        material.setTexture("baseTex", backSurfaceBaseTexture);
        material.setTexture("baseAuxTex", backSurfaceAuxTexture);
        material.setTexture("maskTex", unityDefaultWhiteTexture);
        material.setTexture("distortTex", unityDefaultWhiteTexture);
        material.setTexture("normalTex", backSurfaceNormalTexture);
        material.setTexture("surfaceNormalTex", backSurfaceNormalTexture);
        material.setTexture("multipleTex", backSurfaceMultipleTexture);
        material.setTexture("laserTex", frontLaserCubeTexture);
        material.setTexture("envTex", laserEnvTexture);
        material.setTexture("reflectionTex", reflectionSamplerTexture);
        applyUnityCardBagHotStampingUniforms(material, undefined, hotStampingTextures);
        applyUnityShadowUniforms(material);
        return material;
      })()
    : null;

const pinSmoothNormalTexture = new Texture(assets.hardwareNormalTexture, scene, false, false);
pinSmoothNormalTexture.gammaSpace = false;

function createUnityCardBagHardwareMaterial(
  materialName: string,
  config: UnityCardBagHardwareConfig
) {
  const primaryLaserTexture = config.laser.cubemap === "generatedEnvironment" ? laserEnvTexture : frontLaserCubeTexture;
  const multipleTexture = config.multipleTex === "unityDefaultWhite" ? unityDefaultWhiteTexture : frontMultipleTexture;
  const hardwareReflectionDirection =
    config.reflectionProbeDirection && config.reflectionProbeDirection !== "runtime"
      ? config.reflectionProbeDirection
      : reflectionDirectionTransform;
  const material = createCardBagShaderMaterial(materialName);

  applyUnityCardBagCommonSurfaceUniforms(material, {
    mainColor: config.color,
    cullMode: config.cullMode,
    contrast: config.contrast,
    saturation: config.saturation,
    normalPower: config.normalPower,
    specularPower: config.specularPower,
    roughnessPower: config.roughnessPower,
    laser: config.laser,
    reflectionSpecularScale
  }, postProcessing);
  applyUnityCardBagLightingUniforms(material, lightingUniforms);
  applyUnityCardBagDisabledMaskLayerUniforms(material, config.laser02Power);
  applyUnityCardBagSurfaceNormalUniforms(material, config.normalTexST);
  applyUnityCardBagReflectionUniforms(material, reflectionUniforms, hardwareReflectionDirection);
  applyUnityCardBagMainAddUniforms(material, false);
  applyUnityCardBagFakeLightUniforms(material, config.fakeLight);
  let hardwareBaseTexture: Texture;
  if (config.baseTextureUrl) {
    hardwareBaseTexture = createUnityImportedTexture(scene, config.baseTextureUrl);
    hardwareBaseTexture.gammaSpace = false;
  } else if (config.baseTexture === "backBase" && backSurfaceBaseTexture) {
    hardwareBaseTexture = backSurfaceBaseTexture;
  } else if (config.baseTexture === "black") {
    hardwareBaseTexture = unityDefaultBlackTexture;
  } else {
    hardwareBaseTexture = unityDefaultWhiteTexture;
  }
  material.setTexture("baseTex", hardwareBaseTexture);
  material.setTexture("baseAuxTex", unityDefaultWhiteTexture);
  material.setTexture("maskTex", unityDefaultWhiteTexture);
  material.setTexture("distortTex", unityDefaultWhiteTexture);
  material.setTexture("normalTex", unityDefaultWhiteTexture);
  material.setTexture(
    "surfaceNormalTex",
    config.normalTexture === "back" && backSurfaceNormalTexture
      ? backSurfaceNormalTexture
      : pinSmoothNormalTexture
  );
  material.setTexture("multipleTex", multipleTexture);
  material.setTexture("laserTex", primaryLaserTexture);
  material.setTexture("envTex", laserEnvTexture);
  material.setTexture("reflectionTex", reflectionSamplerTexture);
  applyUnityCardBagHotStampingUniforms(material, undefined, hotStampingTextures);
  applyUnityShadowUniforms(material);

  return material;
}

const pinSurfaceMaterial = pinConfig ? createUnityCardBagHardwareMaterial("unity-cardbag-pin", pinConfig) : null;
const smoothSurfaceMaterial = smoothConfig
  ? createUnityCardBagHardwareMaterial("unity-cardbag-smooth", smoothConfig)
  : null;
const customHardwareMaterials =
  hardwareMaterialSlots?.map((slot) => ({
    materialNameIncludes: slot.materialNameIncludes.toLowerCase(),
    material: createUnityCardBagHardwareMaterial(slot.materialName, slot.config)
  })) ?? [];


const textureCache = new Map<string, Texture>();

function badgeTexture(texturePath: string, gammaSpace = true, uScale = 1, vScale = 1, uOffset = 0, vOffset = 0) {
  // gammaSpace=true means Babylon will decode sRGB into the linear shader workflow.
  const key = `${texturePath}:${gammaSpace}:${uScale}:${vScale}:${uOffset}:${vOffset}`;
  const cached = textureCache.get(key);
  if (cached) {
    return cached;
  }

  const texture = new Texture(texturePath, scene, true, false);
  texture.gammaSpace = gammaSpace;
  texture.uScale = uScale;
  texture.vScale = vScale;
  texture.uOffset = uOffset;
  texture.vOffset = vOffset;
  texture.anisotropicFilteringLevel = 8;
  textureCache.set(key, texture);
  return texture;
}

function tuneCardBagMaterials(meshes: AbstractMesh[], frontBaseTexture: Nullable<Texture>) {
  // Replace imported GLB materials by semantic slot names: front, back, pin and smooth.
  const seen = new Set<Nullable<unknown>>();

  meshes.forEach((mesh) => {
    if (semanticSurfaceBindingEnabled) {
      applyFrontSurfaceMaterial(mesh);
    }
    applyCardBagHardwareSurfaceMaterial(mesh);
    tuneMaterial(mesh.material, seen, frontBaseTexture);
    if (semanticSurfaceBindingEnabled) {
      applyBackSurfaceMaterial(mesh);
    }
  });
}

function applyFrontSurfaceMaterial(mesh: AbstractMesh) {
  if (!frontSurfaceMaterial) {
    return;
  }

  replaceSurfaceMaterial(mesh, isFrontSurfaceMaterialName, frontSurfaceMaterial);
}

function applyBackSurfaceMaterial(mesh: AbstractMesh) {
  if (!backSurfaceMaterial) {
    return;
  }

  replaceSurfaceMaterial(mesh, isBackSurfaceMaterialName, backSurfaceMaterial);
}

function hardwareMaterialForName(materialName: string) {
  const name = materialName.toLowerCase();
  const customHardware = customHardwareMaterials.find((slot) => name.includes(slot.materialNameIncludes));
  if (customHardware) {
    return customHardware.material;
  }

  if (name.includes("pin") && pinSurfaceMaterial) {
    return pinSurfaceMaterial;
  }

  if (name.includes("smooth") && smoothSurfaceMaterial) {
    return smoothSurfaceMaterial;
  }

  return null;
}

function applyCardBagHardwareSurfaceMaterial(mesh: AbstractMesh) {
  replaceHardwareMaterial(mesh, hardwareMaterialForName);
}

function tuneMaterial(material: Nullable<unknown>, seen: Set<Nullable<unknown>>, frontBaseTexture: Nullable<Texture>) {
  if (!material || seen.has(material)) {
    return;
  }

  seen.add(material);

  if (material instanceof MultiMaterial) {
    material.subMaterials.forEach((subMaterial) => tuneMaterial(subMaterial, seen, frontBaseTexture));
    return;
  }

  if (!(material instanceof PBRMaterial)) {
    return;
  }

  const name = material.name.toLowerCase();
  material.environmentIntensity = materialEnvironmentIntensity;
  material.directIntensity = 1;
  material.specularIntensity = 1;
  material.useRadianceOverAlpha = true;
  material.forceIrradianceInFragment = true;
  material.clearCoat.isEnabled = false;

  if (isFrontSurfaceMaterialName(name)) {
    if (frontBaseTexture) {
      material.albedoTexture = frontBaseTexture;
    }
    material.bumpTexture = badgeTexture(assets.frontNormalTexture, false);
    material.bumpTexture.level = frontConfig.normalPower;
    material.albedoColor = frontConfig.color.scale(UNITY_SCALE.hdrBase * 3.3);
    material.roughness = 0.16;
    material.metallic = frontConfig.specularPower;
    material.emissiveTexture = null;
    material.emissiveColor = Color3.Black();
    return;
  }

  if (isBackSurfaceMaterialName(name) && backAssets && backConfig) {
    material.albedoTexture = badgeTexture(backAssets.backBaseTexture, true);
    material.bumpTexture = badgeTexture(
      backAssets.backNormalTexture,
      false,
      backConfig.normalTexST.scale.x,
      backConfig.normalTexST.scale.y,
      backConfig.normalTexST.offset.x,
      backConfig.normalTexST.offset.y
    );
    material.bumpTexture.level = backConfig.normalPower;
    material.albedoColor = new Color3(1.08, 0.98, 0.82);
    material.roughness = 1 - backConfig.roughnessPower;
    material.metallic = backConfig.specularPower;
    material.emissiveTexture = badgeTexture(backAssets.backBaseTexture, true);
    material.emissiveColor = new Color3(0.62, 0.54, 0.4);
    return;
  }

  if (name.includes("smooth") || name.includes("pin")) {
    return;
  }

  material.bumpTexture = badgeTexture(
    assets.hardwareNormalTexture,
    false,
    1,
    2,
    0.2,
    name.includes("smooth") ? 0.3 : 0
  );
  material.bumpTexture.level = 0.4;
  material.roughness = 0.14;
  material.metallic = 0.16;
  material.albedoColor = new Color3(1.02, 1, 0.94);
  material.emissiveColor = Color3.Black();
}

  return {
    // 正面由外部材质系统接管时不创建正面基底贴图(不会被使用)
    createFrontBaseTexture: () =>
      cardBagFrontSurfaceEnabled
        ? createFrontBaseTextureFromAssets({
            scene,
            frontTexture: assets.frontTexture,
            laserMaskTexture: assets.laserMaskTexture,
            frontConfig,
            frontLaserMaskLayerEnabled,
            frontMaxEdge: frontBaseTextureLimits?.frontMaxEdge,
            maskMaxEdge: frontBaseTextureLimits?.maskMaxEdge
          })
        : Promise.resolve(null),
    tuneMeshes: tuneCardBagMaterials,
    update(cameraPosition: Vector3) {
      frontSurfaceMaterial?.setVector3("cameraPosition", cameraPosition);
      backSurfaceMaterial?.setVector3("cameraPosition", cameraPosition);
      pinSurfaceMaterial?.setVector3("cameraPosition", cameraPosition);
      smoothSurfaceMaterial?.setVector3("cameraPosition", cameraPosition);
      customHardwareMaterials.forEach((slot) => slot.material.setVector3("cameraPosition", cameraPosition));
      if (frontSurfaceMaterial) {
        applyUnityShadowUniforms(frontSurfaceMaterial);
      }
      if (backSurfaceMaterial) {
        applyUnityShadowUniforms(backSurfaceMaterial);
      }
      if (pinSurfaceMaterial) {
        applyUnityShadowUniforms(pinSurfaceMaterial);
      }
      if (smoothSurfaceMaterial) {
        applyUnityShadowUniforms(smoothSurfaceMaterial);
      }
      customHardwareMaterials.forEach((slot) => applyUnityShadowUniforms(slot.material));
    }
  };
}
