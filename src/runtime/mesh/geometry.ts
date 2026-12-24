import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MultiMaterial } from "@babylonjs/core/Materials/multiMaterial";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";

// Geometry helpers shared by model loading, mobile framing and shader tangent setup.
export function getHierarchyBounds(meshes: AbstractMesh[]) {
  const renderable = meshes.filter((mesh) => mesh.getTotalVertices() > 0);
  const first = renderable[0];
  if (!first) {
    return { min: Vector3.Zero(), max: Vector3.One() };
  }

  renderable.forEach((mesh) => mesh.computeWorldMatrix(true));

  let min = first.getBoundingInfo().boundingBox.minimumWorld.clone();
  let max = first.getBoundingInfo().boundingBox.maximumWorld.clone();

  renderable.forEach((mesh) => {
    const box = mesh.getBoundingInfo().boundingBox;
    min = Vector3.Minimize(min, box.minimumWorld);
    max = Vector3.Maximize(max, box.maximumWorld);
  });

  return { min, max };
}

export function generateBadgeBacksideUvs(meshes: AbstractMesh[]) {
  // Fallback for builds missing the badge UV sidecar; keeps backside materials from sampling random UVs.
  meshes.forEach((mesh) => {
    const material = mesh.material;

    if (!(mesh instanceof Mesh) || !material) {
      return;
    }

    const positions = mesh.getVerticesData("position");
    const existingUvs = mesh.getVerticesData("uv");

    if (!positions) {
      return;
    }

    const vertexCount = positions.length / 3;
    const uvs = new Float32Array(vertexCount * 2);

    if (existingUvs) {
      uvs.set(existingUvs);
    }

    const backsideRanges: Array<{ start: number; end: number }> = [];

    if (material instanceof MultiMaterial) {
      mesh.subMeshes.forEach((subMesh) => {
        const subMaterial = material.subMaterials[subMesh.materialIndex];
        const materialName = subMaterial?.name.toLowerCase();

        if (
          !materialName?.includes("back") &&
          !materialName?.includes("pin") &&
          !materialName?.includes("smooth")
        ) {
          return;
        }

        backsideRanges.push({
          start: subMesh.verticesStart,
          end: subMesh.verticesStart + subMesh.verticesCount
        });
      });
    } else {
      const materialName = material.name.toLowerCase();

      if (materialName.includes("back") || materialName.includes("pin") || materialName.includes("smooth")) {
        backsideRanges.push({ start: 0, end: vertexCount });
      }
    }

    if (backsideRanges.length === 0) {
      return;
    }

    backsideRanges.forEach(({ start, end }) => {
      let minX = Number.POSITIVE_INFINITY;
      let minY = Number.POSITIVE_INFINITY;
      let maxX = Number.NEGATIVE_INFINITY;
      let maxY = Number.NEGATIVE_INFINITY;

      for (let vertex = start; vertex < end; vertex += 1) {
        const x = positions[vertex * 3];
        const y = positions[vertex * 3 + 1];
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }

      const spanX = Math.max(maxX - minX, 1e-5);
      const spanY = Math.max(maxY - minY, 1e-5);

      for (let vertex = start; vertex < end; vertex += 1) {
        const x = positions[vertex * 3];
        const y = positions[vertex * 3 + 1];
        uvs[vertex * 2] = (x - minX) / spanX;
        uvs[vertex * 2 + 1] = 1 - (y - minY) / spanY;
      }
    });

    mesh.setVerticesData("uv", uvs, true);
  });
}

function normalizeTuple(x: number, y: number, z: number, fallback: [number, number, number]): [number, number, number] {
  const length = Math.hypot(x, y, z);
  if (length < 1e-6) {
    return fallback;
  }

  return [x / length, y / length, z / length];
}

function tangentFallbackForNormal(nx: number, ny: number, nz: number): [number, number, number] {
  if (Math.abs(nz) < 0.999) {
    return normalizeTuple(-ny, nx, 0, [1, 0, 0]);
  }

  return normalizeTuple(0, -nz, ny, [1, 0, 0]);
}

export function ensureUnityTangents(meshes: AbstractMesh[]) {
  // The custom badge shaders require tangent.w handedness for normal-map and laser distortion orientation.
  meshes.forEach((mesh) => ensureMeshTangents(mesh));
}

function ensureMeshTangents(mesh: AbstractMesh) {
  if (!(mesh instanceof Mesh)) {
    return;
  }

  const positions = mesh.getVerticesData("position");
  const normals = mesh.getVerticesData("normal");
  const uvs = mesh.getVerticesData("uv");

  if (!positions || !normals || !uvs) {
    return;
  }

  const vertexCount = Math.floor(positions.length / 3);
  const indices = mesh.getIndices();
  const tan1 = new Float32Array(vertexCount * 3);
  const tan2 = new Float32Array(vertexCount * 3);
  const triangleCount = indices ? Math.floor(indices.length / 3) : Math.floor(vertexCount / 3);

  for (let triangle = 0; triangle < triangleCount; triangle += 1) {
    const offset = triangle * 3;
    const i0 = indices ? indices[offset] : offset;
    const i1 = indices ? indices[offset + 1] : offset + 1;
    const i2 = indices ? indices[offset + 2] : offset + 2;

    if (i0 >= vertexCount || i1 >= vertexCount || i2 >= vertexCount) {
      continue;
    }

    const p0 = i0 * 3;
    const p1 = i1 * 3;
    const p2 = i2 * 3;
    const uv0 = i0 * 2;
    const uv1 = i1 * 2;
    const uv2 = i2 * 2;
    const x1 = positions[p1] - positions[p0];
    const x2 = positions[p2] - positions[p0];
    const y1 = positions[p1 + 1] - positions[p0 + 1];
    const y2 = positions[p2 + 1] - positions[p0 + 1];
    const z1 = positions[p1 + 2] - positions[p0 + 2];
    const z2 = positions[p2 + 2] - positions[p0 + 2];
    const s1 = uvs[uv1] - uvs[uv0];
    const s2 = uvs[uv2] - uvs[uv0];
    const t1 = uvs[uv1 + 1] - uvs[uv0 + 1];
    const t2 = uvs[uv2 + 1] - uvs[uv0 + 1];
    const denominator = s1 * t2 - s2 * t1;

    if (Math.abs(denominator) < 1e-6) {
      continue;
    }

    const r = 1 / denominator;
    const sdir = [(t2 * x1 - t1 * x2) * r, (t2 * y1 - t1 * y2) * r, (t2 * z1 - t1 * z2) * r];
    const tdir = [(s1 * x2 - s2 * x1) * r, (s1 * y2 - s2 * y1) * r, (s1 * z2 - s2 * z1) * r];

    [i0, i1, i2].forEach((vertex) => {
      const tangentOffset = vertex * 3;
      tan1[tangentOffset] += sdir[0];
      tan1[tangentOffset + 1] += sdir[1];
      tan1[tangentOffset + 2] += sdir[2];
      tan2[tangentOffset] += tdir[0];
      tan2[tangentOffset + 1] += tdir[1];
      tan2[tangentOffset + 2] += tdir[2];
    });
  }

  const tangents = new Float32Array(vertexCount * 4);

  for (let vertex = 0; vertex < vertexCount; vertex += 1) {
    const positionOffset = vertex * 3;
    const tangentOffset = vertex * 4;
    const normal = normalizeTuple(
      normals[positionOffset],
      normals[positionOffset + 1],
      normals[positionOffset + 2],
      [0, 0, 1]
    );
    const accumulatedTangent = [
      tan1[positionOffset],
      tan1[positionOffset + 1],
      tan1[positionOffset + 2]
    ];
    const normalDotTangent =
      normal[0] * accumulatedTangent[0] + normal[1] * accumulatedTangent[1] + normal[2] * accumulatedTangent[2];
    let tangent = normalizeTuple(
      accumulatedTangent[0] - normal[0] * normalDotTangent,
      accumulatedTangent[1] - normal[1] * normalDotTangent,
      accumulatedTangent[2] - normal[2] * normalDotTangent,
      tangentFallbackForNormal(normal[0], normal[1], normal[2])
    );

    if (Math.hypot(accumulatedTangent[0], accumulatedTangent[1], accumulatedTangent[2]) < 1e-6) {
      tangent = tangentFallbackForNormal(normal[0], normal[1], normal[2]);
    }

    const bitangent = [tan2[positionOffset], tan2[positionOffset + 1], tan2[positionOffset + 2]];
    const crossNormalTangent = [
      normal[1] * tangent[2] - normal[2] * tangent[1],
      normal[2] * tangent[0] - normal[0] * tangent[2],
      normal[0] * tangent[1] - normal[1] * tangent[0]
    ];
    const handedness =
      crossNormalTangent[0] * bitangent[0] + crossNormalTangent[1] * bitangent[1] + crossNormalTangent[2] * bitangent[2] <
      0
        ? -1
        : 1;

    tangents[tangentOffset] = tangent[0];
    tangents[tangentOffset + 1] = tangent[1];
    tangents[tangentOffset + 2] = tangent[2];
    tangents[tangentOffset + 3] = handedness;
  }

  mesh.setVerticesData("tangent", tangents, false);
}
