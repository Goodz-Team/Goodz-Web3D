import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { matchesUnityAcrylicMeshName } from "../layers/layers";

const UNITY_ACRYLIC_PATTERN_MESH_NAMES = ["Pattern_Face", "Pattern_Back"] as const;
const RESTORED_METADATA_KEY = "unityAcrylicPatternObjGeometryRestored";

function isUnityAcrylicPatternMesh(meshName: string) {
  return UNITY_ACRYLIC_PATTERN_MESH_NAMES.some((unityMeshName) => matchesUnityAcrylicMeshName(meshName, unityMeshName));
}

function flipVertexDataComponent(mesh: Mesh, kind: string, componentIndex: number) {
  const data = mesh.getVerticesData(kind);
  const tupleSize = mesh.getVertexBuffer(kind)?.getSize();

  if (!data || !tupleSize || componentIndex >= tupleSize) {
    return;
  }

  for (let offset = componentIndex; offset < data.length; offset += tupleSize) {
    data[offset] *= -1;
  }

  mesh.setVerticesData(kind, data, true);
}

function swapVertexTuples(data: ReturnType<Mesh["getVerticesData"]>, tupleSize: number, leftVertex: number, rightVertex: number) {
  if (!data) {
    return;
  }

  const leftOffset = leftVertex * tupleSize;
  const rightOffset = rightVertex * tupleSize;

  for (let component = 0; component < tupleSize; component += 1) {
    const leftValue = data[leftOffset + component];
    data[leftOffset + component] = data[rightOffset + component];
    data[rightOffset + component] = leftValue;
  }
}

function reverseUnindexedTriangleWinding(mesh: Mesh) {
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
  if (!positions) {
    return;
  }

  const vertexCount = positions.length / 3;
  const dataKinds = mesh.getVerticesDataKinds();

  for (let triangleStart = 0; triangleStart + 2 < vertexCount; triangleStart += 3) {
    dataKinds.forEach((kind) => {
      const data = mesh.getVerticesData(kind);
      const tupleSize = mesh.getVertexBuffer(kind)?.getSize();

      if (!data || !tupleSize) {
        return;
      }

      swapVertexTuples(data, tupleSize, triangleStart + 1, triangleStart + 2);
      mesh.setVerticesData(kind, data, true);
    });
  }
}

function reverseIndexedTriangleWinding(mesh: Mesh) {
  const indices = mesh.getIndices();
  if (!indices) {
    reverseUnindexedTriangleWinding(mesh);
    return;
  }

  const nextIndices = indices.slice();
  for (let index = 0; index + 2 < nextIndices.length; index += 3) {
    const temp = nextIndices[index + 1];
    nextIndices[index + 1] = nextIndices[index + 2];
    nextIndices[index + 2] = temp;
  }

  mesh.setIndices(nextIndices);
}

function restoreUnityPatternObjGeometry(mesh: Mesh) {
  const metadata = (mesh.metadata ?? {}) as Record<string, unknown>;
  if (metadata[RESTORED_METADATA_KEY]) {
    return false;
  }

  flipVertexDataComponent(mesh, VertexBuffer.PositionKind, 2);
  flipVertexDataComponent(mesh, VertexBuffer.NormalKind, 2);
  flipVertexDataComponent(mesh, VertexBuffer.TangentKind, 2);
  reverseIndexedTriangleWinding(mesh);
  mesh.refreshBoundingInfo();
  mesh.computeWorldMatrix(true);
  mesh.metadata = {
    ...metadata,
    [RESTORED_METADATA_KEY]: true
  };

  return true;
}

export function restoreUnityAcrylicPatternObjGeometry(meshes: readonly AbstractMesh[]) {
  const restoredMeshNames: string[] = [];

  meshes.forEach((mesh) => {
    if (!(mesh instanceof Mesh) || !isUnityAcrylicPatternMesh(mesh.name)) {
      return;
    }

    if (restoreUnityPatternObjGeometry(mesh)) {
      restoredMeshNames.push(mesh.name);
    }
  });

  return restoredMeshNames;
}
