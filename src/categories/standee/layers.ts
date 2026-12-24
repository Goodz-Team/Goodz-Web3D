import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type {
  AcrylicMaterialGlassLayer,
  AcrylicMaterialLayerSet,
  AcrylicMaterialStickerLayer
} from "../acrylic/material/factory";
import {
  UNITY_STANDEE_GLASS_BOTTOM_CIRCLE_BACK,
  UNITY_STANDEE_GLASS_BOTTOM_CIRCLE_FACE,
  UNITY_STANDEE_GLASS_MAIN_BACK,
  UNITY_STANDEE_GLASS_MAIN_FRONT,
  UNITY_STANDEE_GLASS_STAND_CIRCLE_BACK,
  UNITY_STANDEE_GLASS_STAND_CIRCLE_FACE,
  UNITY_STANDEE_STICKER_BACK_BACK,
  UNITY_STANDEE_STICKER_BACK_FRONT,
  UNITY_STANDEE_STICKER_BOTTOM_BACK_BACK,
  UNITY_STANDEE_STICKER_BOTTOM_BACK_FRONT,
  UNITY_STANDEE_STICKER_BOTTOM_FACE_BACK,
  UNITY_STANDEE_STICKER_BOTTOM_FACE_FRONT,
  UNITY_STANDEE_STICKER_FACE_BACK,
  UNITY_STANDEE_STICKER_FACE_FRONT
} from "./presets";

export type StandeeRuntimePassName = "GrabPass" | "GlassForwardPass" | "GlassRefractionPass";

export type StandeeGlassLayer = AcrylicMaterialGlassLayer & {
  unityMeshName: string;
  materialSlot: number;
  unitySurface: string;
};

export type StandeeStickerLayer = AcrylicMaterialStickerLayer & {
  unityMeshName: string;
  materialSlot: number;
  unitySurface: string;
};

export const STANDEE_GLASS_LAYERS: readonly StandeeGlassLayer[] = [
  {
    materialName: "Mat_Acrylic_009",
    unityMeshName: "stand_Main",
    unitySurface: "stand-main-backface",
    materialSlot: 0,
    config: UNITY_STANDEE_GLASS_MAIN_BACK
  },
  {
    materialName: "Mat_Acrylic_009_Front",
    unityMeshName: "stand_Main",
    unitySurface: "stand-main-frontface",
    materialSlot: 1,
    config: UNITY_STANDEE_GLASS_MAIN_FRONT
  },
  {
    materialName: "Mat_Acrylic_Circle_Back_007",
    unityMeshName: "stand_Circle",
    unitySurface: "stand-circle-backface",
    materialSlot: 0,
    config: UNITY_STANDEE_GLASS_STAND_CIRCLE_BACK
  },
  {
    materialName: "Mat_Acrylic_Circle_Face_007",
    unityMeshName: "stand_Circle",
    unitySurface: "stand-circle-frontface",
    materialSlot: 1,
    config: UNITY_STANDEE_GLASS_STAND_CIRCLE_FACE
  },
  {
    materialName: "Mat_Acrylic_009",
    unityMeshName: "bottom_Main",
    unitySurface: "bottom-main-backface",
    materialSlot: 0,
    config: UNITY_STANDEE_GLASS_MAIN_BACK
  },
  {
    materialName: "Mat_Acrylic_009_Front",
    unityMeshName: "bottom_Main",
    unitySurface: "bottom-main-frontface",
    materialSlot: 1,
    config: UNITY_STANDEE_GLASS_MAIN_FRONT
  },
  {
    materialName: "Mat_Acrylic_Circle_Back_006",
    unityMeshName: "bottom_Circle",
    unitySurface: "bottom-circle-backface",
    materialSlot: 0,
    config: UNITY_STANDEE_GLASS_BOTTOM_CIRCLE_BACK
  },
  {
    materialName: "Mat_Acrylic_Circle_Face_006",
    unityMeshName: "bottom_Circle",
    unitySurface: "bottom-circle-frontface",
    materialSlot: 1,
    config: UNITY_STANDEE_GLASS_BOTTOM_CIRCLE_FACE
  }
] as const;

export const STANDEE_STICKER_LAYERS: readonly StandeeStickerLayer[] = [
  {
    materialName: "Mat_StandPattern_Back_Back_BA_001",
    unityMeshName: "stand_Back",
    unitySurface: "stand-back-backface",
    materialSlot: 0,
    textureSide: "stand",
    config: UNITY_STANDEE_STICKER_BACK_BACK
  },
  {
    materialName: "Mat_StandPattern_Back_Front_BA_001",
    unityMeshName: "stand_Back",
    unitySurface: "stand-back-frontface",
    materialSlot: 1,
    textureSide: "stand",
    config: UNITY_STANDEE_STICKER_BACK_FRONT
  },
  {
    materialName: "Mat_StandPattern_Face_Back_BA_001",
    unityMeshName: "stand_Face",
    unitySurface: "stand-face-backface",
    materialSlot: 0,
    textureSide: "stand",
    config: UNITY_STANDEE_STICKER_FACE_BACK
  },
  {
    materialName: "Mat_StandPattern_Face_Front_BA_001",
    unityMeshName: "stand_Face",
    unitySurface: "stand-face-frontface",
    materialSlot: 1,
    textureSide: "stand",
    config: UNITY_STANDEE_STICKER_FACE_FRONT
  },
  {
    materialName: "Mat_StandPattern_Back_Back_BA_002",
    unityMeshName: "bottom_Back",
    unitySurface: "bottom-back-backface",
    materialSlot: 0,
    textureSide: "bottomBack",
    config: UNITY_STANDEE_STICKER_BOTTOM_BACK_BACK
  },
  {
    materialName: "Mat_StandPattern_Back_Front_BA_002",
    unityMeshName: "bottom_Back",
    unitySurface: "bottom-back-frontface",
    materialSlot: 1,
    textureSide: "bottomBack",
    config: UNITY_STANDEE_STICKER_BOTTOM_BACK_FRONT
  },
  {
    materialName: "Mat_StandPattern_Face_Back_BA_002",
    unityMeshName: "bottom_Face",
    unitySurface: "bottom-face-backface",
    materialSlot: 0,
    textureSide: "bottomFace",
    config: UNITY_STANDEE_STICKER_BOTTOM_FACE_BACK
  },
  {
    materialName: "Mat_StandPattern_Face_Front_BA_002",
    unityMeshName: "bottom_Face",
    unitySurface: "bottom-face-frontface",
    materialSlot: 1,
    textureSide: "bottomFace",
    config: UNITY_STANDEE_STICKER_BOTTOM_FACE_FRONT
  }
] as const;

const STANDEE_VISIBLE_UNITY_MESH_NAMES = new Set([
  "stand_Face",
  "stand_Back",
  "stand_Main",
  "stand_Circle",
  "bottom_Face",
  "bottom_Back",
  "bottom_Main",
  "bottom_Circle"
]);

function isStandeeRuntimeLayerVisible(layer: StandeeGlassLayer | StandeeStickerLayer) {
  return STANDEE_VISIBLE_UNITY_MESH_NAMES.has(layer.unityMeshName);
}

export const STANDEE_RUNTIME_GLASS_LAYERS = STANDEE_GLASS_LAYERS.filter(isStandeeRuntimeLayerVisible);
export const STANDEE_RUNTIME_STICKER_LAYERS = STANDEE_STICKER_LAYERS.filter(isStandeeRuntimeLayerVisible);

function uniqueMaterialLayers<TLayer extends AcrylicMaterialGlassLayer | AcrylicMaterialStickerLayer>(
  layers: readonly TLayer[]
): TLayer[] {
  const seen = new Set<string>();
  return layers.filter((layer) => {
    if (seen.has(layer.materialName)) {
      return false;
    }

    seen.add(layer.materialName);
    return true;
  });
}

export const STANDEE_MATERIAL_LAYER_SET: AcrylicMaterialLayerSet = {
  glass: uniqueMaterialLayers(STANDEE_RUNTIME_GLASS_LAYERS),
  stickers: uniqueMaterialLayers(STANDEE_RUNTIME_STICKER_LAYERS)
};

export function matchesUnityStandeeMeshName(meshName: string, unityMeshName: string) {
  const normalizedMeshName = meshName.toLowerCase();
  const normalizedUnityName = unityMeshName.toLowerCase();

  return normalizedMeshName === normalizedUnityName ||
    normalizedMeshName.startsWith(`${normalizedUnityName}_`) ||
    normalizedMeshName.startsWith(`${normalizedUnityName}.`);
}

export function setStandeeRuntimeMeshMetadata(
  mesh: AbstractMesh,
  layer: StandeeGlassLayer | StandeeStickerLayer,
  runtimePassName: StandeeRuntimePassName
) {
  mesh.metadata = {
    ...mesh.metadata,
    unityAcrylic: {
      unityMeshName: layer.unityMeshName,
      unityMaterialName: layer.materialName,
      unitySurface: layer.unitySurface,
      unityMaterialSlot: layer.materialSlot,
      runtimePassName
    }
  };
}

export function materialAlphaIndex(material: ShaderMaterial) {
  return (material as ShaderMaterial & { alphaIndex?: number }).alphaIndex ?? 0;
}
