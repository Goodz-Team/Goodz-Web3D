import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";

export const BROOCH_MESH_NAME = "EnamelBrooch_Body";

const BROOCH_TARGET_RADIUS = 0.36;

/**
 * Matches the medallion vertical span ([-2.490, +1.880] Blender units, half-height 2.185)
 * to the standard enamel-pin diameter (~0.73 scene units).
 */
export const BROOCH_CENTER_Z_OFFSET = 0.305;
export const BROOCH_UNIT_SCALE = (BROOCH_TARGET_RADIUS * 1.015) / 2.185;

/** Relief map world-space domain in Blender (x, z) coordinates matching `nmcn-brooch-relief.png`. */
export const BROOCH_RELIEF_DOMAIN = {
  centerX: 0.0,
  centerZ: -0.305,
  span: 4.4,
  resolution: 2048
} as const;

const ENBP_MAGIC = 0x50424e45; // "ENBP" little-endian
const ENBP_VERSION = 1;
const VERTEX_STRIDE_BYTES = 16;

export type ParsedBroochPart = {
  partId: number;
  vertexCount: number;
  indexCount: number;
  /** Packed int16 vertex tuples (8 int16s = 16 bytes per vertex: x,y,z, nx,ny,nz, matId, pad). */
  rawVertices: Int16Array;
  indices: Uint16Array;
};

export type ParsedBroochBinary = {
  posScale: number;
  parts: ParsedBroochPart[];
};

/** Parses an `ENBP` v1 quantized static brooch mesh binary. */
export function parseBroochMeshBinary(buffer: ArrayBuffer): ParsedBroochBinary {
  if (buffer.byteLength < 16) {
    throw new Error(`Brooch binary too small (${buffer.byteLength} bytes)`);
  }
  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  if (magic !== ENBP_MAGIC) {
    throw new Error(`Invalid brooch binary magic: 0x${magic.toString(16)}`);
  }
  const version = view.getUint32(4, true);
  if (version !== ENBP_VERSION) {
    throw new Error(`Unsupported brooch binary version: ${version}`);
  }
  const partCount = view.getUint32(8, true);
  const posScale = view.getFloat32(12, true);
  if (!Number.isFinite(posScale) || posScale <= 0) {
    throw new Error(`Invalid brooch binary posScale: ${posScale}`);
  }

  const tableEnd = 16 + partCount * 16;
  if (buffer.byteLength < tableEnd) {
    throw new Error("Truncated brooch part table");
  }

  const headers: Array<{ partId: number; vertexCount: number; indexCount: number }> = [];
  for (let i = 0; i < partCount; i += 1) {
    const o = 16 + i * 16;
    headers.push({
      partId: view.getUint32(o, true),
      vertexCount: view.getUint32(o + 4, true),
      indexCount: view.getUint32(o + 8, true)
    });
  }

  const parts: ParsedBroochPart[] = [];
  let cursor = tableEnd;
  for (const h of headers) {
    const vertBytes = h.vertexCount * VERTEX_STRIDE_BYTES;
    const idxBytes = h.indexCount * 2;
    const padBytes = h.indexCount % 2 === 1 ? 2 : 0;
    if (cursor + vertBytes + idxBytes + padBytes > buffer.byteLength) {
      throw new Error(`Truncated payload for brooch part ${h.partId}`);
    }

    const rawVertices = new Int16Array(buffer.slice(cursor, cursor + vertBytes));
    cursor += vertBytes;
    const indices = new Uint16Array(buffer.slice(cursor, cursor + idxBytes));
    cursor += idxBytes + padBytes;

    parts.push({
      partId: h.partId,
      vertexCount: h.vertexCount,
      indexCount: h.indexCount,
      rawVertices,
      indices
    });
  }

  return { posScale, parts };
}

function buildStaticPartMesh(
  name: string,
  part: ParsedBroochPart,
  posScale: number,
  scene: Scene
): Mesh {
  const { vertexCount, rawVertices, indices } = part;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uv2 = new Float32Array(vertexCount * 2);

  const invPosScale = 1 / posScale;
  const invNormScale = 1 / 32767;

  for (let i = 0; i < vertexCount; i += 1) {
    const src = i * 8;
    const bx = rawVertices[src] * invPosScale;
    const by = rawVertices[src + 1] * invPosScale;
    const bz = rawVertices[src + 2] * invPosScale;

    // Blender (X right, Y back, Z up) -> Babylon left-handed (X right, Y up, Z back).
    // Determinant = -1 maps RH CCW winding cleanly into Babylon LH front-facing winding.
    const dst = i * 3;
    positions[dst] = bx * BROOCH_UNIT_SCALE;
    positions[dst + 1] = (bz + BROOCH_CENTER_Z_OFFSET) * BROOCH_UNIT_SCALE;
    positions[dst + 2] = by * BROOCH_UNIT_SCALE;

    const bnx = rawVertices[src + 3] * invNormScale;
    const bny = rawVertices[src + 4] * invNormScale;
    const bnz = rawVertices[src + 5] * invNormScale;
    const nLen = Math.hypot(bnx, bny, bnz) || 1;
    normals[dst] = bnx / nLen;
    normals[dst + 1] = bnz / nLen;
    normals[dst + 2] = bny / nLen;

    // Encode material kind in uv2.x and optional part/item group in uv2.y (0 for legacy single-item meshes)
    uv2[i * 2] = rawVertices[src + 6] & 0xffff;
    uv2[i * 2 + 1] = rawVertices[src + 7] & 0xffff;
  }

  const mesh = new Mesh(name, scene);
  const vertexData = new VertexData();
  vertexData.positions = positions;
  vertexData.normals = normals;
  vertexData.uvs2 = uv2;
  vertexData.indices = indices;
  vertexData.applyToMesh(mesh, false);
  mesh.metadata = { enamelRole: "broochBody" };
  return mesh;
}

/** Builds static Babylon mesh(es) from an already-fetched `ENBP` brooch binary buffer. */
export function buildBroochMeshesFromBuffer(scene: Scene, buffer: ArrayBuffer): Mesh[] {
  const parsed = parseBroochMeshBinary(buffer);
  if (parsed.parts.length === 0) {
    throw new Error("Brooch binary contains no geometry parts");
  }
  return parsed.parts.map((part, idx) =>
    buildStaticPartMesh(
      idx === 0 ? BROOCH_MESH_NAME : `${BROOCH_MESH_NAME}_${part.partId}`,
      part,
      parsed.posScale,
      scene
    )
  );
}

/** Fetches an `ENBP` static brooch binary mesh and builds its Babylon mesh hierarchy. */
export async function createBroochMeshesFromBinary(
  scene: Scene,
  broochMeshUrl: string,
  signal?: AbortSignal
): Promise<AbstractMesh[]> {
  signal?.throwIfAborted();
  const response = await fetch(broochMeshUrl, { signal });
  if (!response.ok) {
    throw new Error(`Failed to fetch brooch mesh ${broochMeshUrl}: ${response.status}`);
  }
  const buffer = await response.arrayBuffer();
  signal?.throwIfAborted();
  return buildBroochMeshesFromBuffer(scene, buffer);
}
