import { createCardBagViewer } from "../../runtime/cardBagViewer";
import { writeDebugLog } from "../../debug/log";
import { collectImageSourceLimits, ITEM_MAIN_IMAGE_MAX_EDGE } from "../../platform/imageLimits";
import type { ViewerRuntime } from "../../runtime/viewerTypes";
import { UNITY_PRE_REFLECTION_PROBE_002 } from "../../rendering/reflectionProbe";
import type { CategoryViewerOptions } from "../types";
import type { AcrylicItem, AcrylicSharedAssets } from "./catalog";
import { createAcrylicMaterialExtension } from "./material/extension";
import {
  ACRYLIC_VISIBLE_RENDERING_GROUP,
  hideAcrylicMeshesExceptRenderableLayers,
  isAcrylicKeyringMesh
} from "./layers/layers";
import { applyUnityAcrylicKeyringTransforms } from "./keyring/keyringTransforms";
import { createAcrylicFamilyDummyCardBagMaterials } from "./material/cardBagDummy";
import { UNITY_ACRYLIC_KEYRING } from "./material/presets";
import { restoreUnityAcrylicPatternObjGeometry } from "./geometry/patternGeometry";
import { ACRYLIC_CAMERA_H, ACRYLIC_CAMERA_V, ACRYLIC_LIGHTS, ACRYLIC_SCENE } from "./scene";
import {
  shouldAcrylicMeshCastUnityShadow,
  shouldAcrylicMeshReceiveUnityShadow
} from "./layers/shadows";

export async function createAcrylicViewer(
  canvas: HTMLCanvasElement,
  item: AcrylicItem,
  sharedAssets: AcrylicSharedAssets,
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
    debugPrefix: "acrylic.",
    cameraName: "AcrylicCamera",
    stageRootName: "acrylic-stage-root",
    objectRootName: "acrylic-root",
    visualRootName: "acrylic-unity-import-correction",
    assetRootName: "acrylic-asset-root",
    modelUrl: item.modelUrl,
    centerImportedAsset: false,
    visualRootYawDegrees: 0,
    mobileFramingCentering: false,
    framingMeshFilter(mesh) {
      return !isAcrylicKeyringMesh(mesh.name);
    },
    scene: ACRYLIC_SCENE,
    cameraByOrientation: {
      vertical: ACRYLIC_CAMERA_V,
      horizontal: ACRYLIC_CAMERA_H
    },
    reflectionProbe: {
      textureUrl: sharedAssets.textures.reflectionProbeUrl,
      definition: UNITY_PRE_REFLECTION_PROBE_002
    },
    lights: {
      directional: [
        {
          id: "key",
          name: "acrylic-directional-key",
          config: ACRYLIC_LIGHTS.directionalKey
        },
        {
          id: "violet",
          name: "acrylic-directional-violet",
          config: ACRYLIC_LIGHTS.directionalViolet
        }
      ],
      material: {
        directionalKeyId: "key",
        directionalVioletId: "violet"
      },
      shadow: {
        keyLightId: "key",
        violetLightId: "violet",
        meshSource: "scene",
        transparentCasters: true,
        shouldCastMesh: shouldAcrylicMeshCastUnityShadow,
        shouldMarkMeshShadowReceiver: shouldAcrylicMeshReceiveUnityShadow
      }
    },
    interaction: {
      pitchEnabled: false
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
      {
        url: item.backTextureUrl,
        maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE,
        label: "3D 谷子主图"
      },
      ...collectImageSourceLimits(sharedAssets.textures)
    ],
    materials: createAcrylicFamilyDummyCardBagMaterials({
      textures: sharedAssets.textures,
      hardwareMaterialSlots: [
        {
          materialNameIncludes: "keyring",
          materialName: "unity-acrylic-keyring",
          config: UNITY_ACRYLIC_KEYRING
        }
      ]
    }),
    beforeTuneMeshes({ meshes }) {
      const hiddenMeshNames = hideAcrylicMeshesExceptRenderableLayers(meshes);
      const restoredPatternMeshNames = restoreUnityAcrylicPatternObjGeometry(meshes);
      const transformedKeyringMeshNames = applyUnityAcrylicKeyringTransforms(meshes);
      const keyringMeshes = meshes.filter((mesh) => isAcrylicKeyringMesh(mesh.name));
      keyringMeshes.forEach((mesh) => {
        mesh.renderingGroupId = ACRYLIC_VISIBLE_RENDERING_GROUP;
      });
      writeDebugLog("info", "acrylic.keyringMeshes", keyringMeshes.map((mesh) => mesh.name).join(","));
      writeDebugLog("info", "acrylic.meshFilter.done", {
        hiddenMeshNames,
        restoredPatternMeshNames,
        transformedKeyringMeshNames,
        keyringMeshes: keyringMeshes.map((mesh) => ({
          name: mesh.name,
          renderingGroupId: mesh.renderingGroupId
        }))
      });
    },
    afterTuneMeshes({ scene, engine, meshes, reflectionProbe, shadows, postProcessing }) {
      const materialExtension = createAcrylicMaterialExtension({
        scene,
        engine,
        meshes,
        item,
        sharedAssets,
        reflectionProbe,
        shadows,
        postProcessing
      });
      return materialExtension;
    }
  });
}
