import { DEFAULT_IMAGE_MAX_EDGE, ITEM_MAIN_IMAGE_MAX_EDGE } from "../../platform/imageLimits";
import { UNITY_PRE_REFLECTION_PROBE_002 } from "../../rendering/reflectionProbe";
import { createCardBagViewer } from "../../runtime/cardBagViewer";
import type { ViewerRuntime } from "../../runtime/viewerTypes";
import { assetUrl } from "../assetUrl";
import type { CategoryViewerOptions } from "../types";
import { createClearCardMesh, resolveClearCardGeometry } from "./clearCardGeometry";
import {
  createClearCardMaterialSystem,
  loadClearCardBitmap,
  type ClearCardDecodedBitmaps,
  type ClearCardMaterialController
} from "./clearCardMaterial";
import {
  CLEAR_CARD_CAMERA_H,
  CLEAR_CARD_CAMERA_V,
  CLEAR_CARD_LIGHTS,
  CLEAR_CARD_POST_PROCESSING,
  CLEAR_CARD_SCENE,
  CLEAR_CARD_SHADOWS
} from "./scene";
import type { ClearCardItem, ClearCardSharedAssets } from "./types";

export async function createClearCardViewer(
  canvas: HTMLCanvasElement,
  item: ClearCardItem,
  sharedAssets: ClearCardSharedAssets,
  options: CategoryViewerOptions = {}
): Promise<ViewerRuntime> {
  const resolveAssetUrl = options.assetUrl ?? assetUrl;
  const reflectionProbeUrl = resolveAssetUrl(
    item.reflectionProbeUrl ?? sharedAssets.textures.reflectionProbeUrl
  );
  const causticPoolUrl = resolveAssetUrl(
    item.causticPoolUrl ?? sharedAssets.textures.causticPoolUrl
  );
  const customModelUrl = item.modelUrl ? resolveAssetUrl(item.modelUrl) : undefined;
  const geom = resolveClearCardGeometry(item.clearCardConfig);
  const usesStandardSlabGeometry =
    !geom.hasCustomSilhouette &&
    Math.abs(geom.halfWidth - 0.5) < 1e-4 &&
    Math.abs(geom.halfHeight - 1.2) < 1e-4 &&
    Math.abs(geom.halfThickness - 0.015) < 1e-4 &&
    Math.abs(geom.cornerRadius - 0.074) < 1e-4;
  const sharedSlabModelUrl = sharedAssets.models?.slabModelUrl
    ? resolveAssetUrl(sharedAssets.models.slabModelUrl)
    : undefined;
  const resolvedModelUrl =
    customModelUrl ?? (usesStandardSlabGeometry ? sharedSlabModelUrl : undefined);
  const usesGlbModel = Boolean(resolvedModelUrl);
  const mouldTextureUrl = item.mouldTextureUrl ? resolveAssetUrl(item.mouldTextureUrl) : undefined;
  const figureTextureUrl = resolveAssetUrl(item.figureTextureUrl);
  const backFigureTextureUrl = item.backFigureTextureUrl
    ? resolveAssetUrl(item.backFigureTextureUrl)
    : undefined;
  const effectMaskTextureUrl = item.effectMaskTextureUrl
    ? resolveAssetUrl(item.effectMaskTextureUrl)
    : undefined;
  const tintMapTextureUrl = item.tintMapTextureUrl
    ? resolveAssetUrl(item.tintMapTextureUrl)
    : undefined;

  const imageTextureLimits = [
    ...(mouldTextureUrl
      ? [{ url: mouldTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "透卡浮雕金属遮罩图" }]
      : []),
    ...(figureTextureUrl
      ? [{ url: figureTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "透卡正面插画图" }]
      : []),
    ...(backFigureTextureUrl
      ? [{ url: backFigureTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "透卡背面插画图" }]
      : []),
    ...(effectMaskTextureUrl
      ? [{ url: effectMaskTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "透卡工艺遮罩图" }]
      : []),
    ...(tintMapTextureUrl
      ? [{ url: tintMapTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "透卡彩透染色图" }]
      : []),
    ...(causticPoolUrl
      ? [{ url: causticPoolUrl, maxEdge: DEFAULT_IMAGE_MAX_EDGE, label: "透卡水波焦散贴图" }]
      : [])
  ];

  const controllerRef: { current: ClearCardMaterialController | null } = { current: null };

  const defaultRenderDpr =
    typeof window !== "undefined"
      ? Math.min(2.25, Math.max(1.5, window.devicePixelRatio || 1))
      : undefined;

  return createCardBagViewer({
    canvas,
    item,
    renderDevicePixelRatio: options.renderDevicePixelRatio ?? defaultRenderDpr,
    loadingTimeline: options.loadingTimeline,
    signal: options.signal,
    displayRegion: options.displayRegion,
    displayRegionFitRatio: 0.84,
    transparentBackground: options.transparentBackground,
    debugPrefix: "clear-card.",
    cameraName: "ClearCardCamera",
    stageRootName: "clear-card-stage-root",
    objectRootName: "clear-card-root",
    visualRootName: "clear-card-visual-root",
    assetRootName: "clear-card-asset-root",
    ...(resolvedModelUrl
      ? { modelUrl: resolvedModelUrl, centerImportedAsset: Boolean(customModelUrl) }
      : {
          createProceduralMeshes: (scene) => [createClearCardMesh(scene, item.clearCardConfig)],
          centerImportedAsset: false
        }),
    visualRootYawDegrees: usesGlbModel ? 180 : 0,
    mobileFramingCentering: false,
    engineAntialias: true,
    scene: CLEAR_CARD_SCENE,
    cameraByOrientation: {
      vertical: CLEAR_CARD_CAMERA_V,
      horizontal: CLEAR_CARD_CAMERA_H
    },
    reflectionProbe: {
      textureUrl: reflectionProbeUrl,
      definition: {
        ...UNITY_PRE_REFLECTION_PROBE_002,
        name: "Pre_ReflectionProbe_ClearCardStudio",
        texture: reflectionProbeUrl,
        cubeFaceInvertY: true,
        specularSeamBlendPixels: 0
      }
    },
    lights: {
      directional: [
        {
          id: "key",
          name: "clear-card-directional-key",
          config: CLEAR_CARD_LIGHTS.directionalKey
        },
        {
          id: "violet",
          name: "clear-card-directional-violet",
          config: CLEAR_CARD_LIGHTS.directionalViolet
        }
      ],
      material: {
        directionalKeyId: "key",
        directionalVioletId: "violet"
      },
      shadow: {
        keyLightId: "key",
        keySettings: CLEAR_CARD_SHADOWS.keySettings,
        shouldCastMesh: () => false,
        shouldMarkMeshShadowReceiver: () => false
      }
    },
    postProcessing: CLEAR_CARD_POST_PROCESSING,
    imageTextureLimits,
    materials: null,
    afterTuneMeshes: async ({ scene, engine, meshes, postProcessing }) => {
      const [mould, figure, backFigure, pool, effectMask, tintMap] = await Promise.all([
        mouldTextureUrl ? loadClearCardBitmap(mouldTextureUrl, options.signal) : Promise.resolve(undefined),
        figureTextureUrl ? loadClearCardBitmap(figureTextureUrl, options.signal) : Promise.resolve(undefined),
        backFigureTextureUrl
          ? loadClearCardBitmap(backFigureTextureUrl, options.signal)
          : Promise.resolve(undefined),
        causticPoolUrl ? loadClearCardBitmap(causticPoolUrl, options.signal) : Promise.resolve(undefined),
        effectMaskTextureUrl
          ? loadClearCardBitmap(effectMaskTextureUrl, options.signal)
          : Promise.resolve(undefined),
        tintMapTextureUrl ? loadClearCardBitmap(tintMapTextureUrl, options.signal) : Promise.resolve(undefined)
      ]);
      const bitmaps: ClearCardDecodedBitmaps = {
        mould,
        figure,
        backFigure,
        pool,
        effectMask,
        tintMap
      };

      try {
        options.signal?.throwIfAborted();
        controllerRef.current = createClearCardMaterialSystem({
          scene,
          engine,
          textures: {
            mouldTextureUrl,
            figureTextureUrl,
            backFigureTextureUrl,
            causticPoolUrl,
            effectMaskTextureUrl,
            tintMapTextureUrl
          },
          bitmaps,
          config: item.clearCardConfig,
          postProcessing,
          transparentBackground: options.transparentBackground,
          isExternalModel: Boolean(customModelUrl)
        });
      } catch (error) {
        bitmaps.mould?.close();
        bitmaps.figure?.close();
        bitmaps.backFigure?.close();
        bitmaps.pool?.close();
        bitmaps.effectMask?.close();
        bitmaps.tintMap?.close();
        throw error;
      }

      controllerRef.current.bindMeshes(meshes);

      scene.onDisposeObservable.addOnce(() => {
        controllerRef.current?.dispose();
        controllerRef.current = null;
      });

      return {
        update(elapsed, cameraPosition) {
          controllerRef.current?.update(cameraPosition, elapsed);
        }
      };
    }
  });
}
