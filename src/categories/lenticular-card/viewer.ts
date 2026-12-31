import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { writeDebugLog } from "../../debug/log";
import { collectImageSourceLimits } from "../../platform/imageLimits";
import { UNITY_PRE_REFLECTION_PROBE_002 } from "../../rendering/reflectionProbe";
import { createCardBagViewer, type CardBagViewerSpec } from "../../runtime/cardBagViewer";
import { assertViewerCanvasConnected } from "../../runtime/lifecycle/viewerResourceLifecycle";
import type { ViewerRuntime } from "../../runtime/viewerTypes";
import { assetUrl, resolveViewerAssetUrls } from "../assetUrl";
import type { CategoryViewerOptions, CatalogItemBase } from "../types";
import { CARD_SCENE } from "../card/scene";
import { UGC_CARD_DEFAULT_FRONT_MATERIAL, resolveUgcCardBackAssets } from "../ugc-card/catalog";
import { createUnityCardLitBackMaterial } from "../ugc-card/cardLit/material";
import { UNITY_UGC_CARD_LIT_BACK, UNITY_UGC_CARD_TIKTOK_MID } from "../ugc-card/materials";
import {
  UGC_CARD_DIRECTIONAL_SHADOW_SOURCES, UGC_CARD_LIGHTS, UGC_CARD_SCENE, UGC_CARD_SHADOWS
} from "../ugc-card/scene";
import type { LenticularArtworkItem, LenticularCardItem, LenticularCardSharedAssets } from "./catalog";
import { LENTICULAR_CONFIG } from "./config";
import { orientCardLandscape } from "./landscape";
import { bindLenticularFace, lightNames } from "./materialSystem";
import { loadLenticularFrames } from "./textures";

function lenticularStage(
  canvas: HTMLCanvasElement, item: CatalogItemBase, { models, textures }: LenticularCardSharedAssets,
  options: CategoryViewerOptions, artwork?: LenticularArtworkItem
): CardBagViewerSpec {
  const { signal } = options;
  const { directionalKey, directionalViolet } = UGC_CARD_LIGHTS;
  const { renderSettings } = UGC_CARD_SCENE;
  const { camera, card, autoRotate } = CARD_SCENE;
  const frontDefault = UGC_CARD_DEFAULT_FRONT_MATERIAL;
  return {
    canvas, item, signal,
    renderDevicePixelRatio: options.renderDevicePixelRatio,
    loadingTimeline: options.loadingTimeline,
    displayRegion: options.displayRegion,
    displayRegionFitRatio: 0.82,
    transparentBackground: options.transparentBackground,
    frameWithProjection: true,
    debugPrefix: "lenticular.",
    cameraName: "LenticularCamera",
    stageRootName: "lenticular-stage",
    objectRootName: "lenticular-root",
    visualRootName: "lenticular-visual",
    assetRootName: "lenticular-model",
    modelUrl: models.cardModelUrl,
    // 和「卡片」共用镜头、摆放及导入比例，保留本品类的光照和反射配置。
    scene: { renderSettings, object: card, autoRotate, camera },
    reflectionProbe: { textureUrl: textures.reflectionProbeUrl, definition: UNITY_PRE_REFLECTION_PROBE_002 },
    lights: {
      directional: [
        { id: "key", name: lightNames.key, config: directionalKey },
        { id: "violet", name: lightNames.violet, config: directionalViolet }
      ],
      // 仅用于本品类的近距离柔光灯，固定在场景左上方，不随卡片转动。
      point: {
        name: lightNames.softbox,
        config: {
          position: card.position.add(new Vector3(-0.28, 0.27, -0.98)),
          color: new Color3(1.0, 0.969, 0.92),
          intensity: 0.022,
          range: 3
        }
      },
      material: {
        directionalKeyId: "key", directionalVioletId: "violet",
        shadowSources: UGC_CARD_DIRECTIONAL_SHADOW_SOURCES
      },
      shadow: {
        // 双面印刷卡的柱镜与纸芯直接计算光照，只有普通卡面及预览卡背读取阴影贴图。
        enabled: artwork !== undefined,
        keyLightId: "key", violetLightId: "violet",
        keySettings: UGC_CARD_SHADOWS.directionalKey, violetSettings: UGC_CARD_SHADOWS.directionalViolet,
        meshSource: "loaded", transparentCasters: false
      }
    },
    postProcessing: { bloom: { intensity: 0 }, liftGammaGain: { gamma: 0 } },
    materials: {
      frontSurfaceMode: "external",
      backSurfaceMode: "external",
      frontConfig: frontDefault.config,
      frontLaserMaskLayerEnabled: false,
      assets: {
        frontTexture: artwork?.frontTextureUrl ?? "",
        frontNormalTexture: textures.frontNormalTexture,
        frontMultipleTexture: textures.frontMultipleTexture,
        frontLaserCubemap: textures.frontLaserCubemap,
        hardwareNormalTexture: textures.hardwareNormalTexture,
        laserDistortTexture: "",
        laserNormalTexture: "",
        laserEnvTexture: resolveViewerAssetUrls(frontDefault.assets.laserEnvTexture, options.assetUrl ?? assetUrl),
        laserEnvCubemapOptions: { sourceMapping: "singleFace", generateMipMaps: false }
      },
      hardwareMaterialSlots: artwork ? [{
        materialNameIncludes: "mid",
        materialName: "lenticular-mid",
        config: { ...UNITY_UGC_CARD_TIKTOK_MID, baseTextureUrl: textures.tiktokMidBaseTexture }
      }] : []
    },
    beforeTuneMeshes({ meshes }) {
      // 印刷卡及其单图预览沿用原模型的竖向构图。
      if (artwork && !artwork.portrait) orientCardLandscape(meshes, !artwork.backTextureUrl);
      // 该 GLB 中框与卡背都名为 CardBack，先分离中框，避免背图覆盖它。
      const mid = meshes.find(mesh => mesh.name === "Mod_Card_primitive0");
      if (mid?.material) mid.material.name = "CardMid";
    }
  };
}

function lenticularCardSpec(
  canvas: HTMLCanvasElement, item: LenticularCardItem, assets: LenticularCardSharedAssets, options: CategoryViewerOptions
): CardBagViewerSpec {
  const { signal } = options;
  const { textures } = assets;
  const artwork = item.kind === "print" ? undefined : item;
  const backAssets = artwork ? resolveUgcCardBackAssets(artwork, textures.cardLitBack) : undefined;
  const { directionalKey, directionalViolet } = UGC_CARD_LIGHTS;
  const { renderSettings } = UGC_CARD_SCENE;
  // 与模型和反射探针并行加载。即使模型先失败，也不能留下未处理的拒绝。
  const frames = loadLenticularFrames(item, signal);
  void frames.catch(() => undefined);
  return {
    ...lenticularStage(canvas, item, assets, options, artwork),
    parallelShaderWarmup: item.kind === "print",
    // 印刷卡所有帧和横版附加帧均由 loadLenticularFrames 单独校验。
    imageTextureLimits: [
      ...collectImageSourceLimits([artwork?.frontTextureUrl, artwork?.backTextureUrl], LENTICULAR_CONFIG.maxImageEdge),
      ...(backAssets ? collectImageSourceLimits(backAssets) : [])
    ],
    async afterTuneMeshes(context) {
      const images = await frames;
      assertViewerCanvasConnected(canvas, signal);
      if (images.kind !== "print" && !images.second && artwork?.secondTextureUrl) {
        writeDebugLog("warn", "lenticular.secondFrame.unavailable", { id: item.id });
      }
      const updateFace = await bindLenticularFace(context, textures.frontNormalTexture, images, signal);
      if (!backAssets) return { update: (_elapsed, eye) => updateFace(eye) };
      const back = createUnityCardLitBackMaterial({
        scene: context.scene,
        assets: backAssets,
        config: UNITY_UGC_CARD_LIT_BACK,
        ambientLighting: {
          intensity: renderSettings.ambientIntensity,
          skyColor: renderSettings.ambientSkyColor,
          equatorColor: renderSettings.ambientEquatorColor,
          groundColor: renderSettings.ambientGroundColor
        },
        reflectionProbe: context.reflectionProbe,
        shadows: context.shadows,
        postProcessing: context.postProcessing,
        directionalKey, directionalViolet,
        directionalShadowSources: UGC_CARD_DIRECTIONAL_SHADOW_SOURCES
      });
      back.applyToMeshes(context.meshes);
      return {
        update(_elapsed, eye) {
          updateFace(eye);
          back.update(eye);
        }
      };
    }
  };
}

export function createLenticularCardViewer(
  canvas: HTMLCanvasElement, item: LenticularCardItem, assets: LenticularCardSharedAssets,
  options: CategoryViewerOptions = {}
): Promise<ViewerRuntime> {
  return createCardBagViewer(lenticularCardSpec(canvas, item, assets, options));
}
