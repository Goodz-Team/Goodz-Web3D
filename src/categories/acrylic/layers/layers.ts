import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Material } from "@babylonjs/core/Materials/material";
import { MultiMaterial } from "@babylonjs/core/Materials/multiMaterial";
import {
  UNITY_ACRYLIC_GLASS_CIRCLE_BACK,
  UNITY_ACRYLIC_GLASS_CIRCLE_FACE,
  UNITY_ACRYLIC_GLASS_MAIN,
  UNITY_ACRYLIC_STICKER_BACK_BACK,
  UNITY_ACRYLIC_STICKER_BACK_FRONT,
  UNITY_ACRYLIC_STICKER_FACE_BACK,
  UNITY_ACRYLIC_STICKER_FACE_FRONT,
  type UnityAcrylicGlassConfig,
  type UnityAcrylicStickerConfig
} from "../material/presets";

export type UnityAcrylicStickerTextureSide = "front" | "back";

export const ACRYLIC_GRAB_RENDERING_GROUP = 0;
export const ACRYLIC_VISIBLE_RENDERING_GROUP = 1;

export type UnityAcrylicGlassLayer = {
  materialName: string;
  unityMeshName: string;
  unitySurface: "body" | "circle-front" | "circle-back";
  config: UnityAcrylicGlassConfig;
};

export type UnityAcrylicStickerLayer = {
  materialName: string;
  unityMeshName: string;
  unitySurface: "front-backface" | "front-frontface" | "back-backface" | "back-frontface";
  materialSlot: number;
  textureSide: UnityAcrylicStickerTextureSide;
  config: UnityAcrylicStickerConfig;
};

export type UnityAcrylicRuntimePassName = "GrabPass" | "GlassForwardPass" | "GlassRefractionPass";

export type UnityAcrylicRuntimeMeshMetadata = {
  unityAcrylic: {
    unityMeshName: string;
    unityMaterialName: string;
    unitySurface: UnityAcrylicGlassLayer["unitySurface"] | UnityAcrylicStickerLayer["unitySurface"];
    unityMaterialSlot?: number;
    runtimePassName: UnityAcrylicRuntimePassName;
  };
};

export const UNITY_ACRYLIC_GLASS_LAYERS: readonly UnityAcrylicGlassLayer[] = [
  {
    materialName: "Mat_Acrylic_002",
    unityMeshName: "Pre_Acrylic_002",
    unitySurface: "body",
    config: UNITY_ACRYLIC_GLASS_MAIN
  },
  {
    materialName: "Mat_Acrylic_Circle_Face_002",
    unityMeshName: "Acrylic_Circle_Face",
    unitySurface: "circle-front",
    config: UNITY_ACRYLIC_GLASS_CIRCLE_FACE
  },
  {
    materialName: "Mat_Acrylic_Circle_Back_002",
    unityMeshName: "Acrylic_Circle_Back",
    unitySurface: "circle-back",
    config: UNITY_ACRYLIC_GLASS_CIRCLE_BACK
  }
] as const;

export const UNITY_ACRYLIC_STICKER_LAYERS: readonly UnityAcrylicStickerLayer[] = [
  {
    materialName: "Mat_Pattern_Face_Back_002",
    unityMeshName: "Pattern_Face",
    unitySurface: "front-backface",
    materialSlot: 0,
    textureSide: "front",
    config: UNITY_ACRYLIC_STICKER_FACE_BACK
  },
  {
    materialName: "Mat_Pattern_Face_Front_002",
    unityMeshName: "Pattern_Face",
    unitySurface: "front-frontface",
    materialSlot: 1,
    textureSide: "front",
    config: UNITY_ACRYLIC_STICKER_FACE_FRONT
  },
  {
    materialName: "Mat_Pattern_Back_Back_002",
    unityMeshName: "Pattern_Back",
    unitySurface: "back-backface",
    materialSlot: 0,
    textureSide: "back",
    config: UNITY_ACRYLIC_STICKER_BACK_BACK
  },
  {
    materialName: "Mat_Pattern_Back_Front_002",
    unityMeshName: "Pattern_Back",
    unitySurface: "back-frontface",
    materialSlot: 1,
    textureSide: "back",
    config: UNITY_ACRYLIC_STICKER_BACK_FRONT
  }
] as const;

export function unityRenderQueueToAlphaIndex(renderQueue: number) {
  return renderQueue - 3000;
}

const UNITY_ACRYLIC_RENDERABLE_LAYER_MESHES = new Set([
  "pattern_face",
  "pattern_back",
  "pre_acrylic_002",
  "acrylic_circle_face",
  "acrylic_circle_back"
]);

export function isAcrylicKeyringMesh(meshName: string) {
  const normalizedName = meshName.toLowerCase();
  return normalizedName === "keyring_001" ||
    normalizedName.startsWith("keyring_001_") ||
    normalizedName.startsWith("keyring_001.");
}

export function isAcrylicGlassMesh(meshName: string) {
  return UNITY_ACRYLIC_GLASS_LAYERS.some((layer) =>
    matchesUnityAcrylicMeshName(meshName, layer.unityMeshName)
  );
}

export function isAcrylicBackOfGlassMesh(mesh: AbstractMesh) {
  if (!mesh.isEnabled() || !mesh.isVisible) {
    return false;
  }
  // 玻璃本体不能进入 RTT，否则折射会采样到玻璃自身。
  // 钥匙链、贴纸、Pattern 等全部作为背景渲染。
  if (isAcrylicGlassMesh(mesh.name)) {
    return false;
  }
  return mesh.getTotalVertices() > 0;
}

function isAcrylicKeyringMaterial(material: Material | null | undefined): boolean {
  if (!material) {
    return false;
  }

  if (material instanceof MultiMaterial) {
    return material.subMaterials.some((subMaterial) => isAcrylicKeyringMaterial(subMaterial));
  }

  return material.name.toLowerCase().includes("keyring");
}

export function isAcrylicKeyringRenderableMesh(mesh: AbstractMesh) {
  return isAcrylicKeyringMesh(mesh.name) || isAcrylicKeyringMaterial(mesh.material);
}

export function matchesUnityAcrylicMeshName(meshName: string, unityMeshName: string) {
  const normalizedMeshName = meshName.toLowerCase();
  const normalizedUnityName = unityMeshName.toLowerCase();

  return normalizedMeshName === normalizedUnityName ||
    normalizedMeshName.startsWith(`${normalizedUnityName}_`) ||
    normalizedMeshName.startsWith(`${normalizedUnityName}.`);
}

export function setUnityAcrylicRuntimeMeshMetadata(
  mesh: AbstractMesh,
  metadata: UnityAcrylicRuntimeMeshMetadata["unityAcrylic"]
) {
  mesh.metadata = {
    ...mesh.metadata,
    unityAcrylic: metadata
  };
}

export function getUnityAcrylicRuntimeMeshMetadata(mesh: AbstractMesh) {
  const metadata = mesh.metadata as Partial<UnityAcrylicRuntimeMeshMetadata> | undefined;
  return metadata?.unityAcrylic ?? null;
}

function isAcrylicRenderableMesh(meshName: string) {
  const normalizedName = meshName.toLowerCase();

  if (isAcrylicKeyringMesh(normalizedName)) {
    return true;
  }

  if (UNITY_ACRYLIC_RENDERABLE_LAYER_MESHES.has(normalizedName)) {
    return true;
  }

  for (const layerName of UNITY_ACRYLIC_RENDERABLE_LAYER_MESHES) {
    if (matchesUnityAcrylicMeshName(normalizedName, layerName)) {
      return true;
    }
  }

  return false;
}

function isAcrylicRenderableLayerMesh(mesh: AbstractMesh) {
  return isAcrylicKeyringRenderableMesh(mesh) || isAcrylicRenderableMesh(mesh.name);
}

function hideAcrylicMesh(mesh: AbstractMesh) {
  mesh.setEnabled(false);
  mesh.isVisible = false;
  mesh.receiveShadows = false;
}

export function hideAcrylicMeshesExceptRenderableLayers(meshes: AbstractMesh[]) {
  const hiddenMeshNames: string[] = [];

  for (let index = meshes.length - 1; index >= 0; index -= 1) {
    const mesh = meshes[index];

    if (mesh.getTotalVertices() <= 0 || isAcrylicRenderableLayerMesh(mesh)) {
      continue;
    }

    hideAcrylicMesh(mesh);
    hiddenMeshNames.unshift(mesh.name);
    meshes.splice(index, 1);
  }

  return hiddenMeshNames;
}
