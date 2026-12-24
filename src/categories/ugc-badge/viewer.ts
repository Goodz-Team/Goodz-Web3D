import { createCardBagViewer } from "../../runtime/cardBagViewer";
import { writeDebugLog } from "../../debug/log";
import { ITEM_MAIN_IMAGE_MAX_EDGE } from "../../platform/imageLimits";
import { generateBadgeBacksideUvs } from "../../runtime/mesh/geometry";
import { UNITY_PRE_REFLECTION_PROBE_002 } from "../../rendering/reflectionProbe";
import type { ViewerRuntime } from "../../runtime/viewerTypes";
import { assetUrl, resolveViewerAssetUrls } from "../assetUrl";
import { applyUnityBacksideFbxUvs, loadUnityFbxUvs } from "../bathi/fbxUvs";
import type { CategoryViewerOptions } from "../types";
import {
  resolveUgcBadgeFrontMaterial,
  type UgcBadgeItem,
  type UgcBadgeSharedAssets
} from "./catalog";
import {
  UNITY_UGC_BADGE_CARD_BACK,
  UNITY_UGC_BADGE_FRONT_LASER_MASK_LAYER_ENABLED,
  UNITY_UGC_BADGE_PIN,
  UNITY_UGC_BADGE_SMOOTH
} from "./materials";
import { UGC_BADGE_LIGHTS, UGC_BADGE_SCENE } from "./scene";

export async function createUgcBadgeViewer(
  canvas: HTMLCanvasElement,
  item: UgcBadgeItem,
  sharedAssets: UgcBadgeSharedAssets,
  options: CategoryViewerOptions = {}
): Promise<ViewerRuntime> {
  const frontMaterial = resolveUgcBadgeFrontMaterial(item);

  return createCardBagViewer({
    canvas,
    item,
    renderDevicePixelRatio: options.renderDevicePixelRatio,
    loadingTimeline: options.loadingTimeline,
    signal: options.signal,
    displayRegion: options.displayRegion,
    displayRegionFitRatio: 0.72,
    transparentBackground: options.transparentBackground,
    debugPrefix: "ugc-badge.",
    cameraName: "UgcBadgeCamera",
    stageRootName: "ugc-badge-stage-root",
    objectRootName: "ugc-badge-root",
    visualRootName: "ugc-badge-unity-import-correction",
    assetRootName: "ugc-badge-asset-root",
    modelUrl: sharedAssets.models.badgeModelUrl,
    scene: UGC_BADGE_SCENE,
    reflectionProbe: {
      textureUrl: sharedAssets.textures.reflectionProbeUrl,
      definition: UNITY_PRE_REFLECTION_PROBE_002
    },
    lights: {
      directional: [
        {
          id: "key",
          name: "ugc-badge-directional-key",
          config: UGC_BADGE_LIGHTS.directionalKey
        },
        {
          id: "violet",
          name: "ugc-badge-directional-violet",
          config: UGC_BADGE_LIGHTS.directionalViolet
        }
      ],
      point: {
        name: "ugc-badge-point-cool",
        config: UGC_BADGE_LIGHTS.point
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
    postProcessing: {
      bloomAlphaMask: false
    },
    imageTextureLimits: [
      {
        url: item.frontTextureUrl,
        maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE,
        label: "UGC吧唧主图"
      },
      ...(item.backTextureUrl
        ? [
            {
              url: item.backTextureUrl,
              maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE,
              label: "UGC吧唧背面图"
            }
          ]
        : [])
    ],
    materials: {
      assets: {
        frontTexture: item.frontTextureUrl,
        ...resolveViewerAssetUrls(frontMaterial.assets, options.assetUrl ?? assetUrl),
        laserEnvCubemapOptions: { sourceMapping: "singleFace", generateMipMaps: false },
        frontNormalTexture: sharedAssets.textures.frontNormalTexture,
        frontMultipleTexture: sharedAssets.textures.frontMultipleTexture,
        frontLaserCubemap: sharedAssets.textures.frontLaserCubemap,
        backBaseTexture: item.backTextureUrl ?? sharedAssets.textures.backBaseTexture,
        backNormalTexture: sharedAssets.textures.backNormalTexture,
        backMultipleTexture: sharedAssets.textures.backMultipleTexture,
        hardwareNormalTexture: sharedAssets.textures.hardwareNormalTexture
      },
      frontConfig: frontMaterial.config,
      backConfig: UNITY_UGC_BADGE_CARD_BACK,
      frontLaserMaskLayerEnabled: UNITY_UGC_BADGE_FRONT_LASER_MASK_LAYER_ENABLED,
      pinConfig: UNITY_UGC_BADGE_PIN,
      smoothConfig: UNITY_UGC_BADGE_SMOOTH
    },
    async beforeTuneMeshes({ meshes }) {
      const unityFbxUvs = await loadUnityFbxUvs(sharedAssets.models.badgeUvUrl, options.signal).catch((error) => {
        if (options.signal?.aborted) {
          throw error;
        }
        writeDebugLog("warn", "ugc-badge.fbxUvs.generatedFallback", error);
        return null;
      });

      if (unityFbxUvs) {
        applyUnityBacksideFbxUvs(meshes, unityFbxUvs);
      } else {
        generateBadgeBacksideUvs(meshes);
      }
    }
  });
}
