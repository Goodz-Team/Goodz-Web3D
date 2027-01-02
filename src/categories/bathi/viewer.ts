import { createCardBagViewer } from "../../runtime/cardBagViewer";
import { writeDebugLog } from "../../debug/log";
import { collectImageSourceLimits } from "../../platform/imageLimits";
import { bindLayeredFront } from "./layeredFront";
import { assetUrl } from "../assetUrl";
import { ITEM_MAIN_IMAGE_MAX_EDGE } from "../../platform/imageLimits";
import { generateBadgeBacksideUvs } from "../../runtime/mesh/geometry";
import type { ViewerRuntime } from "../../runtime/viewerTypes";
import type { CategoryViewerOptions } from "../types";
import type { BathiItem, BathiSharedAssets } from "./catalog";
import { applyUnityBacksideFbxUvs, loadUnityFbxUvs } from "./fbxUvs";
import {
  UNITY_BADGE_CARD_BACK,
  UNITY_BADGE_CARD_BACK_001,
  UNITY_BADGE_CARD_FRONT,
  UNITY_BADGE_CARD_FRONT_001,
  UNITY_BADGE_CARD_FRONT_002,
  UNITY_BADGE_CARD_FRONT_BA_SHIROKO,
  UNITY_BADGE_FRONT_LASER_MASK_LAYER_ENABLED,
  UNITY_BADGE_PIN,
  UNITY_BADGE_PIN_001,
  UNITY_BADGE_PIN_002,
  UNITY_BADGE_SMOOTH,
  UNITY_BADGE_SMOOTH_001
} from "./materials";
import {
  resolveBadgeBackMaterialId,
  resolveBadgeFrontMaterialId,
  resolveBadgeMiddleMaterialIds,
  resolveBadgeModelVariant,
  resolveBadgeReflectionProbeName
} from "./materialConfig";
import {
  BATHI_BADGE_004_CAMERA_H,
  BATHI_BADGE_004_CAMERA_V,
  BATHI_CAMERA_H,
  BATHI_CAMERA_V,
  BATHI_FRONT_002_BLOOM,
  BATHI_LIGHTS,
  BATHI_SCENE
} from "./scene";
import {
  UNITY_PRE_REFLECTION_PROBE_001,
  UNITY_PRE_REFLECTION_PROBE_002
} from "../../rendering/reflectionProbe";

export async function createBathiViewer(
  canvas: HTMLCanvasElement,
  item: BathiItem,
  sharedAssets: BathiSharedAssets,
  options: CategoryViewerOptions = {}
): Promise<ViewerRuntime> {
  const resolveAssetUrl = options.assetUrl ?? assetUrl;
  const frontMaterialId = resolveBadgeFrontMaterialId(item.materialCollection);
  const layered = frontMaterialId === "Mat_BadgeFront_Layered";
  const frontConfig = frontMaterialId === "Mat_BadgeFront_001"
    ? UNITY_BADGE_CARD_FRONT_001
    : frontMaterialId === "Mat_BadgeFront_002"
      ? UNITY_BADGE_CARD_FRONT_002
      : frontMaterialId === "Mat_BadgeFront_BA_Shiroko"
        ? UNITY_BADGE_CARD_FRONT_BA_SHIROKO
        : UNITY_BADGE_CARD_FRONT;
  const usesBadgeChouKa002Scene = frontMaterialId !== "Mat_BadgeFront";
  const reflectionProbe = resolveBadgeReflectionProbeName(item.materialCollection) === "Pre_ReflectionProbe_002"
    ? UNITY_PRE_REFLECTION_PROBE_002
    : UNITY_PRE_REFLECTION_PROBE_001;
  const modelVariant = resolveBadgeModelVariant(item.materialCollection);
  const usesBadge004 = modelVariant === "Mod_Badge_004";
  const modelUrl = usesBadge004 ? sharedAssets.models.badge004ModelUrl : sharedAssets.models.badgeModelUrl;
  const modelUvUrl = usesBadge004 ? sharedAssets.models.badge004UvUrl : sharedAssets.models.badgeUvUrl;
  const usesBadgeBack001 = resolveBadgeBackMaterialId(item.materialCollection) === "Mat_BadgeBack_001";
  const middleMaterialIds = resolveBadgeMiddleMaterialIds(item.materialCollection);
  const backConfig = usesBadgeBack001 ? UNITY_BADGE_CARD_BACK_001 : UNITY_BADGE_CARD_BACK;
  const pinConfig = middleMaterialIds.pin === "Mat_BadgePin_001"
    ? UNITY_BADGE_PIN_001
    : middleMaterialIds.pin === "Mat_BadgePin_002"
      ? UNITY_BADGE_PIN_002
      : UNITY_BADGE_PIN;
  const smoothConfig = middleMaterialIds.smooth === "Mat_BadgeSmooth_001"
    ? UNITY_BADGE_SMOOTH_001
    : UNITY_BADGE_SMOOTH;
  const secondaryPinConfig = middleMaterialIds.secondaryPin === "Mat_BadgePin_001"
    ? UNITY_BADGE_PIN_001
    : middleMaterialIds.secondaryPin === "Mat_BadgePin_002"
      ? UNITY_BADGE_PIN_002
      : null;

  let setSparkleEnabled: ViewerRuntime["setSparkleEnabled"];
  const runtime = await createCardBagViewer({
    canvas,
    item,
    renderDevicePixelRatio: options.renderDevicePixelRatio,
    loadingTimeline: options.loadingTimeline,
    signal: options.signal,
    displayRegion: options.displayRegion,
    displayRegionFitRatio: 0.72,
    transparentBackground: options.transparentBackground,
    cameraName: "BadgeCamera",
    stageRootName: "stage-root",
    objectRootName: "badge-root",
    visualRootName: "badge-unity-import-correction",
    assetRootName: "badge-asset-root",
    // Unity 场景中的相机和物体位置已修正为 Camera_V，无需再做几何居中适配；
    // GLB 模型默认朝向是背面对相机，仍需 180° 翻转
    centerImportedAsset: false,
    visualRootYawDegrees: 180,
    mobileFramingCentering: false,
    frameWithProjection: usesBadge004,
    modelUrl,
    scene: {
      ...BATHI_SCENE,
      renderSettings: {
        ...BATHI_SCENE.renderSettings,
        reflectionIntensity: reflectionProbe.intensityMultiplier
      }
    },
    cameraByOrientation: {
      vertical: usesBadge004 ? BATHI_BADGE_004_CAMERA_V : BATHI_CAMERA_V,
      horizontal: usesBadge004 ? BATHI_BADGE_004_CAMERA_H : BATHI_CAMERA_H
    },
    reflectionProbe: {
      textureUrl: resolveAssetUrl(reflectionProbe.texture),
      definition: {
        ...reflectionProbe,
        texture: resolveAssetUrl(reflectionProbe.texture)
      }
    },
    postProcessing: usesBadgeChouKa002Scene
      ? {
          bloom: {
            ...BATHI_FRONT_002_BLOOM,
            dirtTextureUrl: resolveAssetUrl("assets/post/lens-dirt.webp")
          }
        }
      : undefined,
    ...(layered && {
      postProcessing: { bloom: { intensity: 0 }, liftGammaGain: { gamma: 0 } },
      afterTuneMeshes: context => bindLayeredFront(context, item, sharedAssets.textures.laserNormalTexture)
    }),
    lights: {
      directional: [
        {
          id: "key",
          name: "unity-directional-key",
          config: BATHI_LIGHTS.directionalKey
        },
        {
          id: "violet",
          name: "unity-directional-violet",
          config: BATHI_LIGHTS.directionalViolet
        }
      ],
      point: {
        name: "unity-point-cool",
        config: BATHI_LIGHTS.point
      },
      material: {
        directionalKeyId: "key",
        directionalVioletId: "violet"
      },
      shadow: {
        keyLightId: "key",
        violetLightId: "violet"
      }
    },
    imageTextureLimits: [
      {
        url: item.frontTextureUrl,
        maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE,
        label: "3D 谷子主图"
      },
      ...(layered ? collectImageSourceLimits([
        item.hotStampingMaskTextureUrl, item.glossOilMaskTextureUrl, item.normalTextureUrl, item.laserNormalTextureUrl
      ]) : []),
      ...(usesBadge004
        && !layered
        ? [{
            url: sharedAssets.textures.front004HotStampingCubemap,
            maxEdge: 2048,
            label: "Shiroko 烫金 Cubemap 源图"
          }]
        : [])
    ],
    materials: {
      ...(layered && { frontSurfaceMode: "external" }),
      assets: {
        frontTexture: item.frontTextureUrl,
        laserMaskTexture: item.laserMaskTextureUrl,
        laserMaskTextureSrgbMipMaps: usesBadge004,
        laserDistortTexture: sharedAssets.textures.laserDistortTexture,
        laserNormalTexture: sharedAssets.textures.laserNormalTexture,
        // Shiroko 的 Unity 细闪法线只使用第 0 级贴图。
        laserNormalTextureMipMaps: usesBadge004 ? false : undefined,
        laserEnvTexture: usesBadge004
          ? sharedAssets.textures.front004LaserEnvTexture
          : sharedAssets.textures.laserEnvTexture,
        laserEnvCubemapOptions: {
          sourceMapping: "singleFace",
          faceSize: usesBadge004 ? 1024 : 256,
          // Unity 导入的 NoiseCell03 六面是源图的纵向翻转，与热烫金 cube 一致。
          cubeFaceInvertY: true,
          generateMipMaps: false
        },
        frontNormalTexture: usesBadge004
          ? sharedAssets.textures.front004NormalTexture
          : sharedAssets.textures.frontNormalTexture,
        frontMultipleTexture: sharedAssets.textures.frontMultipleTexture,
        frontLaserCubemap: sharedAssets.textures.frontLaserCubemap,
        frontHotStampingMaskTexture: usesBadge004
          && !layered
          ? item.hotStampingMaskTextureUrl ?? sharedAssets.textures.front004HotStampingMaskTexture
          : undefined,
        frontHotStampingDistortTexture: usesBadge004
          && !layered
          ? sharedAssets.textures.front004HotStampingDistortTexture
          : undefined,
        frontHotStampingCubemap: usesBadge004
          && !layered
          ? sharedAssets.textures.front004HotStampingCubemap
          : undefined,
        frontHotStampingCubemapOptions: {
          sourceMapping: "singleFace",
          // Unity 导入的色带在 WebGL 六面上传时需要翻转纵向。
          cubeFaceInvertY: true,
          generateMipMaps: false
        },
        backBaseTexture: usesBadgeBack001
          ? sharedAssets.textures.back004BaseTexture
          : sharedAssets.textures.backBaseTexture,
        backAddTexture: usesBadgeBack001
          ? item.backAddTextureUrl ?? sharedAssets.textures.back004AddTexture
          : undefined,
        backNormalTexture: sharedAssets.textures.backNormalTexture,
        backMultipleTexture: sharedAssets.textures.backMultipleTexture,
        hardwareNormalTexture: sharedAssets.textures.hardwareNormalTexture
      },
      frontConfig,
      backConfig,
      frontLaserMaskLayerEnabled: UNITY_BADGE_FRONT_LASER_MASK_LAYER_ENABLED,
      onFrontLaserMaskLayerReady(setEnabled) {
        if (usesBadge004) setSparkleEnabled = setEnabled;
      },
      pinConfig,
      smoothConfig,
      hardwareMaterialSlots: secondaryPinConfig
        ? [
            {
              materialNameIncludes: "pin_02",
              materialName: "unity-cardbag-secondary-pin",
              config: secondaryPinConfig
            }
          ]
        : []
    },
    async beforeTuneMeshes({ meshes }) {
      const unityFbxUvs = await loadUnityFbxUvs(modelUvUrl, options.signal).catch((error) => {
        if (options.signal?.aborted) {
          throw error;
        }
        writeDebugLog("warn", "bathi.fbxUvs.generatedFallback", error);
        return null;
      });

      if (unityFbxUvs) {
        applyUnityBacksideFbxUvs(meshes, unityFbxUvs);
      } else {
        generateBadgeBacksideUvs(meshes);
      }
    }
  });
  if (setSparkleEnabled) runtime.setSparkleEnabled = setSparkleEnabled;
  return runtime;
}
