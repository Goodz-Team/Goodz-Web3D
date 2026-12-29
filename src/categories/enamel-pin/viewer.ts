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
      : [])
  ];

  const broochControllerRef: { current: BroochMaterialController | null } = { current: null };

  const runtime = await createCardBagViewer({
    canvas,
    item,
    renderDevicePixelRatio: options.renderDevicePixelRatio,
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
    scene: ENAMEL_PIN_SCENE,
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
        specularSeamBlendPixels: 0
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
    afterTuneMeshes: async ({ scene, meshes, reflectionProbe, postProcessing }) => {
      const pliqueInkUrl = item.pliqueInkTextureUrl ? resolveAssetUrl(item.pliqueInkTextureUrl) : undefined;
      const pliqueFrontUrl = item.pliqueFrontTextureUrl ? resolveAssetUrl(item.pliqueFrontTextureUrl) : undefined;
      const pliqueBackUrl = item.pliqueBackTextureUrl ? resolveAssetUrl(item.pliqueBackTextureUrl) : undefined;
      const pliqueDataUrl = item.pliqueDataTextureUrl ? resolveAssetUrl(item.pliqueDataTextureUrl) : undefined;
      const pliqueGlassUrl = item.pliqueGlassTextureUrl ? resolveAssetUrl(item.pliqueGlassTextureUrl) : undefined;

      let pliqueBitmaps: PliqueDecodedBitmaps | undefined;
      if (item.shaderStyle === "plique-a-jour") {
        const [ink, front, back, data, glass] = await Promise.all([
          pliqueInkUrl ? loadUnpremultipliedBitmap(pliqueInkUrl, options.signal) : Promise.resolve(undefined),
          pliqueFrontUrl ? loadUnpremultipliedBitmap(pliqueFrontUrl, options.signal) : Promise.resolve(undefined),
          pliqueBackUrl ? loadUnpremultipliedBitmap(pliqueBackUrl, options.signal) : Promise.resolve(undefined),
          pliqueDataUrl ? loadUnpremultipliedBitmap(pliqueDataUrl, options.signal) : Promise.resolve(undefined),
          pliqueGlassUrl ? loadUnpremultipliedBitmap(pliqueGlassUrl, options.signal) : Promise.resolve(undefined)
        ]);
        pliqueBitmaps = { ink, front, back, data, glass };
      }

      try {
        options.signal?.throwIfAborted();
        broochControllerRef.current = createBroochMaterialSystem({
          scene,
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
            pliqueGlassTextureUrl: pliqueGlassUrl
          },
          pliqueBitmaps,
          pliqueConfig: item.pliqueConfig,
          reflectionProbe,
          postProcessing,
          shaderStyle: item.shaderStyle
        });
      } catch (error) {
        pliqueBitmaps?.ink?.close();
        pliqueBitmaps?.front?.close();
        pliqueBitmaps?.back?.close();
        pliqueBitmaps?.data?.close();
        pliqueBitmaps?.glass?.close();
        throw error;
      }
      broochControllerRef.current.bindMeshes(meshes);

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

  return runtime;
}
