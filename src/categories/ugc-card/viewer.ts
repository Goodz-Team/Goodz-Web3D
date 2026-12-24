import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { createCardBagViewer } from "../../runtime/cardBagViewer";
import type { ViewerRuntime } from "../../runtime/viewerTypes";
import { UNITY_PRE_REFLECTION_PROBE_002 } from "../../rendering/reflectionProbe";
import type { CategoryViewerOptions } from "../types";
import { assetUrl, resolveViewerAssetUrls } from "../assetUrl";
import { createUnityCardLitBackMaterial } from "./cardLit/material";
import { createUnityCardLitFaceMaterial, preloadCardLitFaceImages } from "./cardLit/faceMaterial";
import {
  resolveUgcCardBackAssets,
  resolveUgcCardFrontCardLitMaterial,
  resolveUgcCardFrontMaterial,
  type UgcCardItem,
  type UgcCardSharedAssets
} from "./catalog";
import { collectUgcCardImageTextureLimits } from "./imageLimits";
import { loadUgcCardItem } from "./data";
import {
  UNITY_UGC_CARD_LIT_BACK,
  UNITY_UGC_CARD_LIT_BACK_TIKTOK,
  UNITY_UGC_CARD_TIKTOK_MID
} from "./materials";
import {
  UGC_CARD_DIRECTIONAL_SHADOW_SOURCES,
  UGC_CARD_LIGHTS,
  UGC_CARD_SCENE,
  UGC_CARD_SHADOWS,
  UGC_CARD_TIKTOK_POST_PROCESSING
} from "./scene";

export { resolveUgcCardBackAssets } from "./catalog";

export async function createUgcCardViewer(
  canvas: HTMLCanvasElement,
  item: UgcCardItem,
  sharedAssets: UgcCardSharedAssets,
  options: CategoryViewerOptions = {}
): Promise<ViewerRuntime> {
  item = await loadUgcCardItem(item);
  const resolveAssetUrl = options.assetUrl ?? assetUrl;
  const frontMaterial = resolveViewerAssetUrls(resolveUgcCardFrontMaterial(item), resolveAssetUrl);
  const frontCardLitMaterial = resolveViewerAssetUrls(resolveUgcCardFrontCardLitMaterial(item), resolveAssetUrl);
  const isTiktok = frontCardLitMaterial?.unityMaterialName === "Mat_CardFace_Tiktok_001";
  // Card_Lit 正面命中时立刻并发预加载贴图,让网络/解码与后续模型加载、shader 编译重叠
  const cardLitFaceAssets = frontCardLitMaterial
    ? { ...frontCardLitMaterial.assets, mainTexture: item.frontTextureUrl }
    : null;
  const cardLitFaceImages = cardLitFaceAssets
    ? preloadCardLitFaceImages(cardLitFaceAssets)
    : undefined;

  return createCardBagViewer({
    canvas,
    item,
    // Azur 的细镭射纹在低 DPR 下会混叠；显式传入的分辨率仍由调用方决定。
    renderDevicePixelRatio: options.renderDevicePixelRatio
      ?? (frontCardLitMaterial ? Math.max(window.devicePixelRatio || 1, 2) : undefined),
    loadingTimeline: options.loadingTimeline,
    signal: options.signal,
    displayRegion: options.displayRegion,
    displayRegionFitRatio: 0.82,
    transparentBackground: options.transparentBackground,
    debugPrefix: "ugc-card.",
    cameraName: "UgcCardCamera",
    stageRootName: "ugc-card-stage-root",
    objectRootName: "ugc-card-root",
    visualRootName: "ugc-card-unity-import-correction",
    assetRootName: "ugc-card-asset-root",
    modelUrl: sharedAssets.models.cardModelUrl,
    scene: {
      ...UGC_CARD_SCENE,
      object: UGC_CARD_SCENE.card
    },
    reflectionProbe: {
      textureUrl: sharedAssets.textures.reflectionProbeUrl,
      definition: UNITY_PRE_REFLECTION_PROBE_002
    },
    lights: {
      directional: [
        {
          id: "key",
          name: "ugc-card-directional-key",
          config: UGC_CARD_LIGHTS.directionalKey
        },
        {
          id: "violet",
          name: "ugc-card-directional-violet",
          config: UGC_CARD_LIGHTS.directionalViolet
        }
      ],
      material: {
        directionalKeyId: "key",
        directionalVioletId: "violet",
        shadowSources: UGC_CARD_DIRECTIONAL_SHADOW_SOURCES
      },
      shadow: {
        keyLightId: "key",
        violetLightId: "violet",
        keySettings: UGC_CARD_SHADOWS.directionalKey,
        violetSettings: UGC_CARD_SHADOWS.directionalViolet,
        meshSource: "loaded",
        transparentCasters: false
      }
    },
    imageTextureLimits: resolveViewerAssetUrls(collectUgcCardImageTextureLimits(item, sharedAssets), resolveAssetUrl),
    // Tiktok 使用当前 Card_UGC Volume，其余条目保留原来的后处理设置。
    postProcessing: isTiktok
      ? UGC_CARD_TIKTOK_POST_PROCESSING
      : { bloom: { intensity: 0 }, liftGammaGain: { gamma: 0 } },
    materials: {
      assets: {
        frontTexture: item.frontTextureUrl,
        laserMaskTexture: frontCardLitMaterial ? "" : frontMaterial.assets.laserMaskTexture,
        laserDistortTexture: frontCardLitMaterial ? "" : frontMaterial.assets.laserDistortTexture,
        laserNormalTexture: frontCardLitMaterial ? "" : frontMaterial.assets.laserNormalTexture,
        laserEnvTexture: frontMaterial.assets.laserEnvTexture,
        laserEnvCubemapOptions: { sourceMapping: "singleFace", generateMipMaps: false },
        frontNormalTexture: sharedAssets.textures.frontNormalTexture,
        frontMultipleTexture: sharedAssets.textures.frontMultipleTexture,
        frontLaserCubemap: sharedAssets.textures.frontLaserCubemap,
        hardwareNormalTexture: sharedAssets.textures.hardwareNormalTexture
      },
      frontConfig: frontMaterial.config,
      backSurfaceMode: "external",
      // Card_Lit 正面接管 CardFace 槽时跳过 CardBag 正面材质,避免多余的 shader 编译和纹理上传
      frontSurfaceMode: frontCardLitMaterial ? "external" : undefined,
      frontLaserMaskLayerEnabled: frontMaterial.laserMaskLayerEnabled,
      hardwareMaterialSlots: isTiktok ? [{
        materialNameIncludes: "mid",
        materialName: "ugc-card-tiktok-mid",
        config: {
          ...UNITY_UGC_CARD_TIKTOK_MID,
          baseTextureUrl: sharedAssets.textures.tiktokMidBaseTexture
        }
      }] : undefined
    },
    beforeTuneMeshes: isTiktok ? ({ meshes }) => {
      // 共享 GLB 的 primitive0 是 Unity slot0 中框，但导出时也命名成了 CardBack。
      for (const mesh of meshes) {
        if (mesh.name === "Mod_Card_primitive0" && mesh.material) mesh.material.name = "CardMid";
      }
    } : undefined,
    async afterTuneMeshes({ scene, meshes, reflectionProbe, shadows, postProcessing }) {
      const cardLitBack = createUnityCardLitBackMaterial({
        scene,
        assets: resolveUgcCardBackAssets(
          item,
          isTiktok ? sharedAssets.textures.cardLitBackTiktok : sharedAssets.textures.cardLitBack
        ),
        config: isTiktok ? UNITY_UGC_CARD_LIT_BACK_TIKTOK : UNITY_UGC_CARD_LIT_BACK,
        ambientLighting: {
          intensity: UGC_CARD_SCENE.renderSettings.ambientIntensity,
          skyColor: UGC_CARD_SCENE.renderSettings.ambientSkyColor,
          equatorColor: UGC_CARD_SCENE.renderSettings.ambientEquatorColor,
          groundColor: UGC_CARD_SCENE.renderSettings.ambientGroundColor
        },
        reflectionProbe,
        directionalKey: UGC_CARD_LIGHTS.directionalKey,
        directionalViolet: UGC_CARD_LIGHTS.directionalViolet,
        directionalShadowSources: UGC_CARD_DIRECTIONAL_SHADOW_SOURCES,
        shadows,
        postProcessing
      });
      cardLitBack.applyToMeshes(meshes);

      // 数据下发的 Front 命中 Card_Lit 正面材质时,
      // 正面整体替换为 Card_Lit 卡面,不再走 CardBag 正面。
      const cardLitFace = frontCardLitMaterial && cardLitFaceAssets
        ? createUnityCardLitFaceMaterial({
            scene,
            assets: cardLitFaceAssets,
            config: frontCardLitMaterial.config,
            ambientLighting: {
              intensity: UGC_CARD_SCENE.renderSettings.ambientIntensity,
              skyColor: UGC_CARD_SCENE.renderSettings.ambientSkyColor,
              equatorColor: UGC_CARD_SCENE.renderSettings.ambientEquatorColor,
              groundColor: UGC_CARD_SCENE.renderSettings.ambientGroundColor
            },
            reflectionProbe,
            directionalKey: UGC_CARD_LIGHTS.directionalKey,
            directionalViolet: UGC_CARD_LIGHTS.directionalViolet,
            directionalShadowSources: UGC_CARD_DIRECTIONAL_SHADOW_SOURCES,
            shadows,
            postProcessing,
            preloadedImages: cardLitFaceImages
          })
        : undefined;
      cardLitFace?.applyToMeshes(meshes);
      await cardLitFace?.ready;

      return {
        update(_elapsed: number, cameraPosition: Vector3) {
          cardLitBack.update(cameraPosition);
          cardLitFace?.update(cameraPosition);
        }
      };
    }
  });
}
