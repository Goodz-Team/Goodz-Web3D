import { UNITY_SHADOWS } from "../../config/unityScene";
import { collectImageSourceLimits, ITEM_MAIN_IMAGE_MAX_EDGE } from "../../platform/imageLimits";
import { UNITY_PRE_REFLECTION_PROBE_002_002 } from "../../rendering/reflectionProbe";
import { createCardBagViewer } from "../../runtime/cardBagViewer";
import { createAcrylicFamilyDummyCardBagMaterials } from "../acrylic/material/cardBagDummy";
import type { CategoryViewerOptions } from "../types";
import type { BlockAssets, BlockItem } from "./catalog";
import { bindBlockGlass } from "./material";
import { BLOCK_LIGHTS, blockScene } from "./scene";

export function createBlockViewer(
  canvas: HTMLCanvasElement,
  item: BlockItem,
  assets: BlockAssets,
  options: CategoryViewerOptions = {}
) {
  return createCardBagViewer({
    ...options,
    canvas,
    item,
    modelUrl: item.modelUrl,
    debugPrefix: "acrylic-block.",
    cameraName: "BlockCamera",
    stageRootName: "block-stage",
    objectRootName: "block-rotater",
    visualRootName: "block-visual",
    assetRootName: "block-asset",
    centerImportedAsset: false,
    mobileFramingCentering: false,
    scene: blockScene(item.id),
    reflectionProbe: {
      textureUrl: assets.textures.reflectionProbeUrl,
      definition: UNITY_PRE_REFLECTION_PROBE_002_002
    },
    lights: {
      directional: [
        { id: "key", name: "block-key", config: BLOCK_LIGHTS.directionalKey },
        { id: "violet", name: "block-violet", config: BLOCK_LIGHTS.directionalViolet }
      ],
      material: { directionalKeyId: "key", directionalVioletId: "violet" },
      shadow: {
        keyLightId: "key",
        violetLightId: "violet",
        keySettings: { ...UNITY_SHADOWS.mainDirectional, unityStrength: 0.4, strength: 0.4 },
        violetSettings: { ...UNITY_SHADOWS.additionalDirectional, strength: 1 },
        transparentCasters: true,
        shouldCastMesh: (mesh) => mesh.getTotalVertices() > 0
      }
    },
    postProcessing: { bloomAlphaMask: false },
    imageTextureLimits: [
      ...collectImageSourceLimits([item.frontTextureUrl, item.backTextureUrl], ITEM_MAIN_IMAGE_MAX_EDGE),
      ...collectImageSourceLimits(assets)
    ],
    materials: createAcrylicFamilyDummyCardBagMaterials(assets),
    afterTuneMeshes: (context) => bindBlockGlass(context, assets, item)
  });
}
