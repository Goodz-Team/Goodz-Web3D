import { ITEM_MAIN_IMAGE_MAX_EDGE } from "../../platform/imageLimits";
import { UNITY_PRE_REFLECTION_PROBE_002 } from "../../rendering/reflectionProbe";
import { createCardBagViewer } from "../../runtime/cardBagViewer";
import type { ViewerRuntime } from "../../runtime/viewerTypes";
import { assetUrl } from "../assetUrl";
import type { CategoryViewerOptions } from "../types";
import {
  SHIKISHI_CAMERA_H,
  SHIKISHI_CAMERA_V,
  SHIKISHI_LIGHTS,
  SHIKISHI_POST_PROCESSING,
  SHIKISHI_SCENE,
  SHIKISHI_SHADOWS
} from "./scene";
import {
  createShikishiMesh,
  DEFAULT_SHIKISHI_DIMENSIONS,
  resolveShikishiDimensions
} from "./shikishiGeometry";
import {
  createShikishiMaterialSystem,
  loadShikishiBitmap,
  type ShikishiDecodedBitmaps,
  type ShikishiMaterialController
} from "./shikishiMaterial";
import type { ShikishiItem, ShikishiSharedAssets } from "./types";

export async function createShikishiViewer(
  canvas: HTMLCanvasElement,
  item: ShikishiItem,
  sharedAssets: ShikishiSharedAssets,
  options: CategoryViewerOptions = {}
): Promise<ViewerRuntime> {
  const resolveAssetUrl = options.assetUrl ?? assetUrl;
  const reflectionProbeUrl = resolveAssetUrl(
    item.reflectionProbeUrl ?? sharedAssets.textures.reflectionProbeUrl
  );
  const customModelUrl = item.modelUrl ? resolveAssetUrl(item.modelUrl) : undefined;
  const dims = resolveShikishiDimensions(item.shikishiConfig);
  const usesStandardBoardGeometry =
    Math.abs(dims.widthMm - DEFAULT_SHIKISHI_DIMENSIONS.widthMm) < 1e-3 &&
    Math.abs(dims.heightMm - DEFAULT_SHIKISHI_DIMENSIONS.heightMm) < 1e-3 &&
    Math.abs(dims.depthMm - DEFAULT_SHIKISHI_DIMENSIONS.depthMm) < 1e-3 &&
    Math.abs(dims.foilMm - DEFAULT_SHIKISHI_DIMENSIONS.foilMm) < 1e-3;
  const sharedBoardModelUrl = sharedAssets.models?.boardModelUrl
    ? resolveAssetUrl(sharedAssets.models.boardModelUrl)
    : undefined;
  const resolvedModelUrl =
    customModelUrl ?? (usesStandardBoardGeometry ? sharedBoardModelUrl : undefined);
  const usesGlbModel = Boolean(resolvedModelUrl);

  const frontTextureUrl = resolveAssetUrl(item.frontTextureUrl);
  const signatureText = item.signatureText?.trim() || item.shikishiConfig?.signatureText?.trim() || undefined;
  const signatureTextureUrl =
    !signatureText && item.signatureTextureUrl
      ? resolveAssetUrl(item.signatureTextureUrl)
      : undefined;
  const goldFlakesTextureUrl = resolveAssetUrl(
    item.goldFlakesTextureUrl ?? sharedAssets.textures.goldFlakesUrl
  );

  const imageTextureLimits = [
    ...(frontTextureUrl
      ? [{ url: frontTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "色纸正面插画图" }]
      : []),
    ...(signatureTextureUrl
      ? [{ url: signatureTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "色纸金笔签名遮罩图" }]
      : []),
    ...(goldFlakesTextureUrl
      ? [{ url: goldFlakesTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "色纸背面金箔洒金图" }]
      : [])
  ];

  const controllerRef: { current: ShikishiMaterialController | null } = { current: null };

  const defaultRenderDpr =
    typeof window !== "undefined"
      ? Math.min(2.25, Math.max(1.7, window.devicePixelRatio || 1))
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
    debugPrefix: "shikishi.",
    cameraName: "ShikishiCamera",
    stageRootName: "shikishi-stage-root",
    objectRootName: "shikishi-root",
    visualRootName: "shikishi-visual-root",
    assetRootName: "shikishi-asset-root",
    ...(resolvedModelUrl
      ? { modelUrl: resolvedModelUrl, centerImportedAsset: Boolean(customModelUrl) }
      : {
          createProceduralMeshes: (scene) => [createShikishiMesh(scene, item.shikishiConfig)],
          centerImportedAsset: false
        }),
    visualRootYawDegrees: usesGlbModel ? 180 : 0,
    mobileFramingCentering: false,
    engineAntialias: true,
    scene: SHIKISHI_SCENE,
    cameraByOrientation: {
      vertical: SHIKISHI_CAMERA_V,
      horizontal: SHIKISHI_CAMERA_H
    },
    reflectionProbe: {
      textureUrl: reflectionProbeUrl,
      definition: {
        ...UNITY_PRE_REFLECTION_PROBE_002,
        name: "Pre_ReflectionProbe_ShikishiStudio",
        texture: reflectionProbeUrl,
        cubeFaceInvertY: true,
        specularSeamBlendPixels: 0
      }
    },
    lights: {
      directional: [
        {
          id: "key",
          name: "shikishi-directional-key",
          config: SHIKISHI_LIGHTS.directionalKey
        },
        {
          id: "violet",
          name: "shikishi-directional-violet",
          config: SHIKISHI_LIGHTS.directionalViolet
        }
      ],
      material: {
        directionalKeyId: "key",
        directionalVioletId: "violet"
      },
      shadow: {
        keyLightId: "key",
        keySettings: SHIKISHI_SHADOWS.keySettings,
        shouldCastMesh: () => false,
        shouldMarkMeshShadowReceiver: () => false
      }
    },
    postProcessing: SHIKISHI_POST_PROCESSING,
    imageTextureLimits,
    materials: null,
    afterTuneMeshes: async ({ scene, engine, camera, meshes, postProcessing }) => {
      const [front, signature, flakes] = await Promise.all([
        frontTextureUrl ? loadShikishiBitmap(frontTextureUrl, options.signal) : Promise.resolve(undefined),
        signatureTextureUrl
          ? loadShikishiBitmap(signatureTextureUrl, options.signal)
          : Promise.resolve(undefined),
        goldFlakesTextureUrl
          ? loadShikishiBitmap(goldFlakesTextureUrl, options.signal)
          : Promise.resolve(undefined)
      ]);
      const bitmaps: ShikishiDecodedBitmaps = {
        front,
        signature,
        flakes
      };

      try {
        options.signal?.throwIfAborted();
        controllerRef.current = createShikishiMaterialSystem({
          scene,
          engine,
          camera,
          textures: {
            frontTextureUrl,
            signatureTextureUrl,
            goldFlakesTextureUrl
          },
          bitmaps,
          signatureText,
          config: item.shikishiConfig,
          postProcessing,
          transparentBackground: options.transparentBackground
        });
      } catch (error) {
        bitmaps.front?.close();
        bitmaps.signature?.close();
        bitmaps.flakes?.close();
        throw error;
      }

      controllerRef.current.bindMeshes(meshes);

      scene.onDisposeObservable.addOnce(() => {
        controllerRef.current?.dispose();
        controllerRef.current = null;
      });

      return {
        update(_elapsed, cameraPosition) {
          controllerRef.current?.update(cameraPosition);
        }
      };
    }
  });
}
