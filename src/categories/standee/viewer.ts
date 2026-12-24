import { writeDebugLog } from "../../debug/log";
import { collectImageSourceLimits, ITEM_MAIN_IMAGE_MAX_EDGE } from "../../platform/imageLimits";
import { createCardBagViewer } from "../../runtime/cardBagViewer";
import type { ViewerRuntime } from "../../runtime/viewerTypes";
import { UNITY_PRE_REFLECTION_PROBE_002_002 } from "../../rendering/reflectionProbe";
import { createAcrylicFamilyDummyCardBagMaterials } from "../acrylic/material/cardBagDummy";
import type { CategoryViewerOptions } from "../types";
import type { StandeeItem, StandeeSharedAssets } from "./catalog";
import {
  createStandeeMaterialExtension,
  hideStandeeMeshesExceptRenderableLayers,
  shouldStandeeMeshCastUnityShadow,
  shouldStandeeMeshReceiveUnityShadow
} from "./materialExtension";
import { STANDEE_CAMERA_H, STANDEE_CAMERA_V, STANDEE_LIGHTS, STANDEE_SCENE, STANDEE_SHADOWS } from "./scene";

export async function createStandeeViewer(
  canvas: HTMLCanvasElement,
  item: StandeeItem,
  sharedAssets: StandeeSharedAssets,
  options: CategoryViewerOptions = {}
): Promise<ViewerRuntime> {
  return createCardBagViewer({
    canvas,
    item,
    renderDevicePixelRatio: options.renderDevicePixelRatio,
    loadingTimeline: options.loadingTimeline,
    signal: options.signal,
    displayRegion: options.displayRegion,
    displayRegionFitRatio: 0.75,
    transparentBackground: options.transparentBackground,
    debugPrefix: "standee.",
    cameraName: "StandeeCamera",
    stageRootName: "standee-stage-root",
    objectRootName: "standee-root",
    visualRootName: "standee-unity-import-correction",
    assetRootName: "standee-asset-root",
    modelUrl: item.modelUrl,
    centerImportedAsset: false,
    visualRootYawDegrees: 0,
    mobileFramingCentering: false,
    cameraByOrientation: {
      vertical: STANDEE_CAMERA_V,
      horizontal: STANDEE_CAMERA_H
    },
    scene: STANDEE_SCENE,
    reflectionProbe: {
      textureUrl: sharedAssets.textures.reflectionProbeUrl,
      definition: UNITY_PRE_REFLECTION_PROBE_002_002
    },
    lights: {
      directional: [
        {
          id: "key",
          name: "standee-directional-key",
          config: STANDEE_LIGHTS.directionalKey
        },
        {
          id: "violet",
          name: "standee-directional-fill",
          config: STANDEE_LIGHTS.directionalViolet
        }
      ],
      material: {
        directionalKeyId: "key",
        directionalVioletId: "violet"
      },
      shadow: {
        keyLightId: "key",
        keySettings: STANDEE_SHADOWS.directionalKey,
        meshSource: "scene",
        transparentCasters: true,
        shouldCastMesh: shouldStandeeMeshCastUnityShadow,
        shouldMarkMeshShadowReceiver: shouldStandeeMeshReceiveUnityShadow
      }
    },
    interaction: {
      pitchPivot: "modelBoundsCenter"
    },
    engineAntialias: false,
    postProcessing: {
      bloomAlphaMask: false
    },
    imageTextureLimits: [
      {
        url: item.frontTextureUrl,
        maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE,
        label: "3D 谷子主图"
      },
      ...collectImageSourceLimits(sharedAssets.textures)
    ],
    materials: createAcrylicFamilyDummyCardBagMaterials({
      textures: sharedAssets.textures
    }),
    beforeTuneMeshes({ meshes }) {
      const hiddenMeshNames = hideStandeeMeshesExceptRenderableLayers(meshes);
      writeDebugLog("info", "standee.meshFilter.done", {
        hiddenMeshNames,
        renderableMeshes: meshes.map((mesh) => mesh.name)
      });
    },
    afterTuneMeshes({ scene, engine, meshes, reflectionProbe, shadows, postProcessing }) {
      return createStandeeMaterialExtension({
        scene,
        engine,
        meshes,
        item,
        sharedAssets,
        reflectionProbe,
        shadows,
        postProcessing
      });
    }
  });
}
