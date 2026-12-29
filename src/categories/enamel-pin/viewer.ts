import { ITEM_MAIN_IMAGE_MAX_EDGE } from "../../platform/imageLimits";
import { UNITY_PRE_REFLECTION_PROBE_002 } from "../../rendering/reflectionProbe";
import { createCardBagViewer } from "../../runtime/cardBagViewer";
import type { ViewerRuntime } from "../../runtime/viewerTypes";
import { assetUrl } from "../assetUrl";
import type { CategoryViewerOptions } from "../types";
import { createBroochMeshesFromBinary } from "./broochGeometry";
import { createBroochMaterialSystem, type BroochMaterialController } from "./broochMaterial";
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
  const reflectionProbeUrl = resolveAssetUrl(sharedAssets.textures.reflectionProbeUrl);

  let broochController: BroochMaterialController | null = null;

  return createCardBagViewer({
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
    imageTextureLimits: item.broochReliefTextureUrl
      ? [{ url: item.broochReliefTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "胸针浮雕贴图" }]
      : [],
    materials: null,
    afterTuneMeshes: ({ scene, meshes, reflectionProbe, postProcessing }) => {
      broochController = createBroochMaterialSystem({
        scene,
        textures: {
          sandNormalUrl: resolveAssetUrl(sharedAssets.textures.broochSandNormalUrl),
          sandSparkleUrl: resolveAssetUrl(sharedAssets.textures.broochSandSparkleUrl),
          reliefTextureUrl: item.broochReliefTextureUrl
            ? resolveAssetUrl(item.broochReliefTextureUrl)
            : undefined
        },
        reflectionProbe,
        postProcessing
      });
      broochController.bindMeshes(meshes);

      scene.onDisposeObservable.addOnce(() => {
        broochController?.dispose();
        broochController = null;
      });

      return {
        update(_elapsed, cameraPosition) {
          broochController?.update(cameraPosition);
        }
      };
    }
  });
}
