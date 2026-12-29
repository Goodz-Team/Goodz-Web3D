import { DEFAULT_IMAGE_MAX_EDGE, ITEM_MAIN_IMAGE_MAX_EDGE } from "../../platform/imageLimits";
import { UNITY_PRE_REFLECTION_PROBE_002 } from "../../rendering/reflectionProbe";
import { createCardBagViewer } from "../../runtime/cardBagViewer";
import type { ViewerRuntime } from "../../runtime/viewerTypes";
import { assetUrl } from "../assetUrl";
import type { CategoryViewerOptions } from "../types";
import { createClearCardMesh } from "./clearCardGeometry";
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
  const mouldTextureUrl = resolveAssetUrl(item.mouldTextureUrl);
  const figureTextureUrl = resolveAssetUrl(item.figureTextureUrl);

  const imageTextureLimits = [
    ...(mouldTextureUrl
      ? [{ url: mouldTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "透卡浮雕金边遮罩图" }]
      : []),
    ...(figureTextureUrl
      ? [{ url: figureTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "透卡插画主体图" }]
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
    createProceduralMeshes: (scene) => [createClearCardMesh(scene, item.clearCardConfig)],
    centerImportedAsset: false,
    visualRootYawDegrees: 0,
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
      const [mould, figure, pool] = await Promise.all([
        mouldTextureUrl ? loadClearCardBitmap(mouldTextureUrl, options.signal) : Promise.resolve(undefined),
        figureTextureUrl ? loadClearCardBitmap(figureTextureUrl, options.signal) : Promise.resolve(undefined),
        causticPoolUrl ? loadClearCardBitmap(causticPoolUrl, options.signal) : Promise.resolve(undefined)
      ]);
      const bitmaps: ClearCardDecodedBitmaps = { mould, figure, pool };

      try {
        options.signal?.throwIfAborted();
        controllerRef.current = createClearCardMaterialSystem({
          scene,
          engine,
          textures: {
            mouldTextureUrl,
            figureTextureUrl,
            causticPoolUrl
          },
          bitmaps,
          config: item.clearCardConfig,
          postProcessing,
          transparentBackground: options.transparentBackground
        });
      } catch (error) {
        bitmaps.mould?.close();
        bitmaps.figure?.close();
        bitmaps.pool?.close();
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
