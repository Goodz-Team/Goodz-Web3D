import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MultiMaterial } from "@babylonjs/core/Materials/multiMaterial";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { writeDebugLog } from "../../debug/log";

type UnityFbxUvMaterial = {
  count: number;
  uvs: number[];
};

type UnityFbxUvAsset = {
  source: string;
  materials: Record<string, UnityFbxUvMaterial>;
};

// The GLB import can lose the exact Unity FBX UV split for some sub-materials, so we keep
// the exported Unity UV payload as a small sidecar JSON and reapply it after import.
export async function loadUnityFbxUvs(url: string, signal?: AbortSignal): Promise<UnityFbxUvAsset> {
  const response = await fetch(url, { signal });

  if (!response.ok) {
    throw new Error(`Unable to load Unity FBX UV asset ${url}: ${response.status} ${response.statusText}`);
  }

  return response.json() as Promise<UnityFbxUvAsset>;
}

export function applyUnityBacksideFbxUvs(meshes: AbstractMesh[], uvAsset: UnityFbxUvAsset) {
  const materials = new Map(
    Object.entries(uvAsset.materials).map(([name, value]) => [name.toLowerCase(), value])
  );

  meshes.forEach((mesh) => {
    if (!(mesh instanceof Mesh) || !mesh.material) {
      return;
    }

    const positions = mesh.getVerticesData(VertexBuffer.PositionKind);

    if (!positions) {
      return;
    }

    const vertexCount = positions.length / 3;
    const existingUvs = mesh.getVerticesData(VertexBuffer.UVKind);
    const uvs =
      existingUvs && existingUvs.length === vertexCount * 2
        ? new Float32Array(existingUvs)
        : new Float32Array(vertexCount * 2);
    let changed = false;

    if (mesh.material instanceof MultiMaterial) {
      mesh.subMeshes.forEach((subMesh) => {
        const materialName = mesh.material instanceof MultiMaterial
          ? mesh.material.subMaterials[subMesh.materialIndex]?.name
          : undefined;

        if (!materialName) {
          return;
        }

        changed =
          applyMaterialUvs(materials, materialName, subMesh.verticesStart, subMesh.verticesCount, uvs) ||
          changed;
      });
    } else {
      changed = applyMaterialUvs(materials, mesh.material.name, 0, vertexCount, uvs) || changed;
    }

    if (changed) {
      mesh.setVerticesData(VertexBuffer.UVKind, uvs, true);
    }
  });
}

function applyMaterialUvs(
  materials: Map<string, UnityFbxUvMaterial>,
  materialName: string,
  vertexStart: number,
  vertexCount: number,
  targetUvs: Float32Array
) {
  if (!isBacksideMaterial(materialName)) {
    return false;
  }

  const unityUvs = findUnityMaterialUvs(materials, materialName);

  if (!unityUvs || unityUvs.count !== vertexCount) {
    writeDebugLog("warn", "bathi.fbxUvs.materialSkipped", {
      materialName,
      expectedVertexCount: vertexCount,
      actualVertexCount: unityUvs?.count ?? null
    });
    return false;
  }

  for (let vertex = 0; vertex < vertexCount; vertex += 1) {
    const source = vertex * 2;
    const target = (vertexStart + vertex) * 2;
    targetUvs[target] = unityUvs.uvs[source];
    targetUvs[target + 1] = unityUvs.uvs[source + 1];
  }

  return true;
}

function findUnityMaterialUvs(materials: Map<string, UnityFbxUvMaterial>, materialName: string) {
  const normalizedName = materialName.toLowerCase();
  const exactMatch = materials.get(normalizedName);
  if (exactMatch) {
    return exactMatch;
  }

  for (const [unityName, uvs] of materials) {
    if (normalizedName.includes(unityName) || unityName.includes(normalizedName)) {
      return uvs;
    }
  }

  return null;
}

function isBacksideMaterial(materialName: string) {
  const normalizedName = materialName.toLowerCase();
  return (
    normalizedName.includes("back") ||
    normalizedName.includes("pin") ||
    normalizedName.includes("smooth")
  );
}
