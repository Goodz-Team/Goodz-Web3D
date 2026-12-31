import { Constants } from "@babylonjs/core/Engines/constants";
import { ITEM_MAIN_IMAGE_MAX_EDGE } from "../../platform/imageLimits";
import { UNITY_PRE_REFLECTION_PROBE_002 } from "../../rendering/reflectionProbe";
import { createCardBagViewer } from "../../runtime/cardBagViewer";
import type { ViewerRuntime } from "../../runtime/viewerTypes";
import { assetUrl } from "../assetUrl";
import type { CategoryViewerOptions } from "../types";
import { createBroochMeshesFromBinary } from "./broochGeometry";
import {
  createBroochMaterialSystem,
  loadUnpremultipliedBitmap,
  type BroochMaterialController,
  type EnamelCharmDecodedBitmaps,
  type PliqueDecodedBitmaps
} from "./broochMaterial";
import {
  ENAMEL_PIN_CAMERA_H,
  ENAMEL_PIN_CAMERA_V,
  ENAMEL_PIN_LIGHTS,
  ENAMEL_PIN_POST_PROCESSING,
  ENAMEL_PIN_SCENE,
  ENAMEL_PIN_SHADOWS
} from "./scene";
import type { EnamelPinItem, EnamelPinSharedAssets } from "./types";

export async function createEnamelPinViewer(
  canvas: HTMLCanvasElement,
  item: EnamelPinItem,
  sharedAssets: EnamelPinSharedAssets,
  options: CategoryViewerOptions = {}
): Promise<ViewerRuntime> {
  const resolveAssetUrl = options.assetUrl ?? assetUrl;
  const reflectionProbeUrl = resolveAssetUrl(
    item.reflectionProbeUrl ?? sharedAssets.textures.reflectionProbeUrl
  );
  const imageTextureLimits = [
    ...(item.broochReliefTextureUrl
      ? [{ url: item.broochReliefTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "徽章浮雕/遮蔽贴图" }]
      : []),
    ...(item.enamelNormalTextureUrl
      ? [{ url: item.enamelNormalTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "徽章烤漆法线贴图" }]
      : []),
    ...(item.stampNormalTextureUrl
      ? [{ url: item.stampNormalTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "徽章背扣压印法线" }]
      : []),
    ...(item.pliqueInkTextureUrl
      ? [{ url: item.pliqueInkTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "空窗珐琅色浆贴图" }]
      : []),
    ...(item.pliqueFrontTextureUrl
      ? [{ url: item.pliqueFrontTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "空窗珐琅正面法线高度图" }]
      : []),
    ...(item.pliqueBackTextureUrl
      ? [{ url: item.pliqueBackTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "空窗珐琅背面法线深度图" }]
      : []),
    ...(item.pliqueDataTextureUrl
      ? [{ url: item.pliqueDataTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "空窗珐琅窗口距离场贴图" }]
      : []),
    ...(item.pliqueGlassTextureUrl
      ? [{ url: item.pliqueGlassTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "空窗珐琅玻璃曲率贴图" }]
      : []),
    ...(item.charmOpticalTextureUrl
      ? [{ url: item.charmOpticalTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "空窗珐琅主件光学贴图" }]
      : []),
    ...(item.charmSecondaryOpticalTextureUrl
      ? [{ url: item.charmSecondaryOpticalTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "空窗珐琅副件光学贴图" }]
      : [])
  ];

  const broochControllerRef: { current: BroochMaterialController | null } = { current: null };

  // Start fetching & decoding optical textures off-main-thread immediately in parallel with
  // WebGL engine init, EXR probe decode, and ENBP binary mesh download.
  const pliqueInkUrl = item.pliqueInkTextureUrl ? resolveAssetUrl(item.pliqueInkTextureUrl) : undefined;
  const pliqueFrontUrl = item.pliqueFrontTextureUrl ? resolveAssetUrl(item.pliqueFrontTextureUrl) : undefined;
  const pliqueBackUrl = item.pliqueBackTextureUrl ? resolveAssetUrl(item.pliqueBackTextureUrl) : undefined;
  const pliqueDataUrl = item.pliqueDataTextureUrl ? resolveAssetUrl(item.pliqueDataTextureUrl) : undefined;
  const pliqueGlassUrl = item.pliqueGlassTextureUrl ? resolveAssetUrl(item.pliqueGlassTextureUrl) : undefined;
  const charmOpticalUrl = item.charmOpticalTextureUrl
    ? resolveAssetUrl(item.charmOpticalTextureUrl)
    : undefined;
  const charmSecondaryOpticalUrl = item.charmSecondaryOpticalTextureUrl
    ? resolveAssetUrl(item.charmSecondaryOpticalTextureUrl)
    : undefined;

  const prefetchedPliqueBitmapsPromise: Promise<PliqueDecodedBitmaps> | null =
    item.shaderStyle === "plique-a-jour"
      ? Promise.all([
          pliqueInkUrl ? loadUnpremultipliedBitmap(pliqueInkUrl, options.signal) : Promise.resolve(undefined),
          pliqueFrontUrl ? loadUnpremultipliedBitmap(pliqueFrontUrl, options.signal) : Promise.resolve(undefined),
          pliqueBackUrl ? loadUnpremultipliedBitmap(pliqueBackUrl, options.signal) : Promise.resolve(undefined),
          pliqueDataUrl ? loadUnpremultipliedBitmap(pliqueDataUrl, options.signal) : Promise.resolve(undefined),
          pliqueGlassUrl ? loadUnpremultipliedBitmap(pliqueGlassUrl, options.signal) : Promise.resolve(undefined)
        ]).then(([ink, front, back, data, glass]) => ({ ink, front, back, data, glass }))
      : null;

  const prefetchedCharmBitmapsPromise: Promise<EnamelCharmDecodedBitmaps> | null =
    item.shaderStyle === "enamel-charm"
      ? Promise.all([
          charmOpticalUrl
            ? loadUnpremultipliedBitmap(charmOpticalUrl, options.signal)
            : Promise.resolve(undefined),
          charmSecondaryOpticalUrl
            ? loadUnpremultipliedBitmap(charmSecondaryOpticalUrl, options.signal)
            : Promise.resolve(undefined)
        ]).then(([optical, secondaryOptical]) => ({ optical, secondaryOptical }))
      : null;

  let bitmapsConsumed = false;
  const closePrefetchedBitmapsIfUnused = () => {
    if (bitmapsConsumed) return;
    bitmapsConsumed = true;
    void prefetchedPliqueBitmapsPromise
      ?.then((b) => {
        b.ink?.close();
        b.front?.close();
        b.back?.close();
        b.data?.close();
        b.glass?.close();
      })
      .catch(() => {});
    void prefetchedCharmBitmapsPromise
      ?.then((b) => {
        b.optical?.close();
        b.secondaryOptical?.close();
      })
      .catch(() => {});
  };

  const defaultRenderDpr =
    item.shaderStyle === "enamel-charm" && typeof window !== "undefined"
      ? Math.min(2.25, Math.max(1.5, window.devicePixelRatio || 1))
      : undefined;

  const viewerScene =
    item.shaderStyle === "enamel-charm"
      ? {
          ...ENAMEL_PIN_SCENE,
          autoRotate: {
            initialYawDegrees: 0
          }
        }
      : ENAMEL_PIN_SCENE;

  let runtime: ViewerRuntime;
  try {
    runtime = await createCardBagViewer({
    canvas,
    item,
    renderDevicePixelRatio: options.renderDevicePixelRatio ?? defaultRenderDpr,
    loadingTimeline: options.loadingTimeline,
    signal: options.signal,
    displayRegion: options.displayRegion,
    displayRegionFitRatio: 0.74,
    transparentBackground: options.transparentBackground,
    debugPrefix: "enamel-pin.",
    cameraName: "EnamelPinCamera",
    stageRootName: "enamel-pin-stage-root",
    objectRootName: "enamel-pin-root",
    visualRootName: "enamel-pin-visual-root",
    assetRootName: "enamel-pin-asset-root",
    createProceduralMeshes: (scene) =>
      createBroochMeshesFromBinary(scene, resolveAssetUrl(item.broochMeshUrl), options.signal),
    centerImportedAsset: false,
    visualRootYawDegrees: 0,
    mobileFramingCentering: false,
    engineAntialias: true,
    scene: viewerScene,
    cameraByOrientation: {
      vertical: ENAMEL_PIN_CAMERA_V,
      horizontal: ENAMEL_PIN_CAMERA_H
    },
    reflectionProbe: {
      textureUrl: reflectionProbeUrl,
      definition: {
        ...UNITY_PRE_REFLECTION_PROBE_002,
        name: "Pre_ReflectionProbe_BroochStudio",
        texture: reflectionProbeUrl,
        cubeFaceInvertY: true,
        // Analytically continuous across all 12 cube edges; skip seam blur to preserve sharp mullions
        specularSeamBlendPixels: 0,
        // Analytical studio EXR probes filter cleanly at high quality (64 samples) without a 250ms+ offline hitch
        ...(item.shaderStyle === "enamel-charm"
          ? { specularFilteringQuality: Constants.TEXTURE_FILTERING_QUALITY_HIGH }
          : {})
      }
    },
    lights: {
      directional: [
        {
          id: "key",
          name: "enamel-pin-directional-key",
          config: ENAMEL_PIN_LIGHTS.directionalKey
        },
        {
          id: "violet",
          name: "enamel-pin-directional-violet",
          config: ENAMEL_PIN_LIGHTS.directionalViolet
        },
        {
          id: "fill",
          name: "enamel-pin-directional-fill",
          config: ENAMEL_PIN_LIGHTS.directionalFill
        }
      ],
      material: {
        directionalKeyId: "key",
        directionalVioletId: "violet",
        directionalFillId: "fill"
      },
      shadow: {
        keyLightId: "key",
        keySettings: ENAMEL_PIN_SHADOWS.keySettings,
        // Analytical contact AO + bar-pin shadow is computed in-shader
        shouldCastMesh: () => false,
        shouldMarkMeshShadowReceiver: () => false
      }
    },
    postProcessing: ENAMEL_PIN_POST_PROCESSING,
    imageTextureLimits,
    materials: null,
    afterTuneMeshes: async ({ scene, engine, meshes, reflectionProbe, postProcessing }) => {
      const pliqueBitmaps = prefetchedPliqueBitmapsPromise
        ? await prefetchedPliqueBitmapsPromise
        : undefined;
      const charmBitmaps = prefetchedCharmBitmapsPromise
        ? await prefetchedCharmBitmapsPromise
        : undefined;
      bitmapsConsumed = true;

      try {
        options.signal?.throwIfAborted();
        broochControllerRef.current = createBroochMaterialSystem({
          scene,
          engine,
          textures: {
            sandNormalUrl: resolveAssetUrl(sharedAssets.textures.broochSandNormalUrl),
            sandSparkleUrl: resolveAssetUrl(sharedAssets.textures.broochSandSparkleUrl),
            reliefTextureUrl: item.broochReliefTextureUrl
              ? resolveAssetUrl(item.broochReliefTextureUrl)
              : undefined,
            enamelNormalTextureUrl: item.enamelNormalTextureUrl
              ? resolveAssetUrl(item.enamelNormalTextureUrl)
              : undefined,
            stampNormalTextureUrl: item.stampNormalTextureUrl
              ? resolveAssetUrl(item.stampNormalTextureUrl)
              : undefined,
            pliqueInkTextureUrl: pliqueInkUrl,
            pliqueFrontTextureUrl: pliqueFrontUrl,
            pliqueBackTextureUrl: pliqueBackUrl,
            pliqueDataTextureUrl: pliqueDataUrl,
            pliqueGlassTextureUrl: pliqueGlassUrl,
            charmOpticalTextureUrl: charmOpticalUrl,
            charmSecondaryOpticalTextureUrl: charmSecondaryOpticalUrl
          },
          pliqueBitmaps,
          pliqueConfig: item.pliqueConfig,
          charmBitmaps,
          charmConfig: item.charmConfig,
          reflectionProbe,
          postProcessing,
          transparentBackground: options.transparentBackground,
          shaderStyle: item.shaderStyle
        });
      } catch (error) {
        pliqueBitmaps?.ink?.close();
        pliqueBitmaps?.front?.close();
        pliqueBitmaps?.back?.close();
        pliqueBitmaps?.data?.close();
        pliqueBitmaps?.glass?.close();
        charmBitmaps?.optical?.close();
        charmBitmaps?.secondaryOptical?.close();
        throw error;
      }
      broochControllerRef.current.bindMeshes(meshes);
      await broochControllerRef.current.warmupShaders?.(meshes, options.signal);

      scene.onDisposeObservable.addOnce(() => {
        broochControllerRef.current?.dispose();
        broochControllerRef.current = null;
      });

      return {
        update(elapsed, cameraPosition) {
          broochControllerRef.current?.update(cameraPosition, elapsed);
        }
      };
    }
  });
  } catch (error) {
    closePrefetchedBitmapsIfUnused();
    throw error;
  }

  const controller = broochControllerRef.current;
  if (
    item.shaderStyle === "plique-a-jour" &&
    controller?.setBacklightEnabled &&
    controller.setBacklightIntensity &&
    controller.getBacklightState
  ) {
    runtime.backlightControl = {
      get enabled() {
        return controller.getBacklightState?.().enabled ?? true;
      },
      get intensity() {
        return controller.getBacklightState?.().intensity ?? 1;
      },
      setEnabled(enabled: boolean) {
        controller.setBacklightEnabled?.(enabled);
      },
      setIntensity(intensity: number) {
        controller.setBacklightIntensity?.(intensity);
      }
    };
  }
  if (controller?.setSparkleEnabled) {
    runtime.setSparkleEnabled = (enabled: boolean) => {
      controller.setSparkleEnabled?.(enabled);
    };
  }

  return runtime;
}
