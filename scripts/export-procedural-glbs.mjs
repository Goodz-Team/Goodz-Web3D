#!/usr/bin/env node
/**
 * Exports the procedural 3D meshes for Shikishi (色纸) and Clear Card (透卡)
 * into standards-compliant glTF 2.0 binary (.glb) models:
 *
 *  1. public/assets/shikishi/shared/models/shikishi-182x212.glb
 *     Laminated 182×212×2 mm Copic Shikishi board with 4 folded gold-foil strips,
 *     corner overlaps, raised inner lips, and material-kind IDs packed in TEXCOORD_1.
 *
 *  2. public/assets/clear-card/shared/models/clear-card-slab.glb
 *     Watertight rounded-rectangle 1:2.4 clear resin card slab (0.32 × 0.768 × 0.0096).
 *
 * Coordinates are converted from Babylon LH (+X right, +Y up, -Z front) back to standard
 * glTF 2.0 right-handed space (+X right, +Y up, +Z front, CCW outward winding), with
 * identical (position, normal, uv, uv2) vertices welded for compact GPU buffers.
 *
 * Usage:
 *   node --import tsx scripts/export-procedural-glbs.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { createClearCardMesh } from "../src/categories/clear-card/clearCardGeometry.ts";
import { createShikishiMesh } from "../src/categories/shikishi/shikishiGeometry.ts";

function padTo4(buf, fill = 0) {
  const rem = buf.length % 4;
  if (rem === 0) return buf;
  return Buffer.concat([buf, Buffer.alloc(4 - rem, fill)]);
}

/**
 * Converts a Babylon LH mesh into welded glTF 2.0 RH geometry buffers.
 */
function extractGltfRightHandedGeometry(mesh) {
  const srcPos = mesh.getVerticesData("position");
  const srcNor = mesh.getVerticesData("normal");
  const srcUv = mesh.getVerticesData("uv");
  const srcUv2 = mesh.getVerticesData("uv2");
  const srcIdx = mesh.getIndices();

  if (!srcPos || !srcNor || !srcIdx) {
    throw new Error(`Mesh ${mesh.name} is missing required vertex buffers`);
  }

  const hasUv = Boolean(srcUv && srcUv.length > 0);
  const hasUv2 = Boolean(srcUv2 && srcUv2.length > 0);

  const positions = [];
  const normals = [];
  const uvs = [];
  const uv2s = [];
  const indices = [];
  const vertexMap = new Map();

  const quant = (v, scale) => Math.round(v * scale);

  const addVertex = (srcIndex) => {
    const p3 = srcIndex * 3;
    const p2 = srcIndex * 2;
    // Babylon LH (-Z front) -> glTF 2.0 RH (+Z front)
    const px = srcPos[p3];
    const py = srcPos[p3 + 1];
    const pz = -srcPos[p3 + 2];
    const nx = srcNor[p3];
    const ny = srcNor[p3 + 1];
    const nz = -srcNor[p3 + 2];
    const u = hasUv ? srcUv[p2] : 0;
    const v = hasUv ? srcUv[p2 + 1] : 0;
    const u2 = hasUv2 ? srcUv2[p2] : 0;
    const v2 = hasUv2 ? srcUv2[p2 + 1] : 0;

    const key = [
      quant(px, 1e6),
      quant(py, 1e6),
      quant(pz, 1e6),
      quant(nx, 1e4),
      quant(ny, 1e4),
      quant(nz, 1e4),
      hasUv ? quant(u, 1e5) : 0,
      hasUv ? quant(v, 1e5) : 0,
      hasUv2 ? quant(u2, 1e3) : 0,
      hasUv2 ? quant(v2, 1e3) : 0
    ].join(",");

    let id = vertexMap.get(key);
    if (id === undefined) {
      id = positions.length / 3;
      vertexMap.set(key, id);
      positions.push(px, py, pz);
      normals.push(nx, ny, nz);
      if (hasUv) uvs.push(u, v);
      if (hasUv2) uv2s.push(u2, v2);
    }
    return id;
  };

  for (let i = 0; i < srcIdx.length; i += 3) {
    const ia = addVertex(srcIdx[i]);
    const ib = addVertex(srcIdx[i + 1]);
    const ic = addVertex(srcIdx[i + 2]);
    if (ia === ib || ib === ic || ic === ia) continue;

    // Enforce glTF 2.0 right-handed CCW outward winding: dot(crossRH(B-A, C-A), outwardNormal) > 0
    const ax = positions[ia * 3];
    const ay = positions[ia * 3 + 1];
    const az = positions[ia * 3 + 2];
    const abx = positions[ib * 3] - ax;
    const aby = positions[ib * 3 + 1] - ay;
    const abz = positions[ib * 3 + 2] - az;
    const acx = positions[ic * 3] - ax;
    const acy = positions[ic * 3 + 1] - ay;
    const acz = positions[ic * 3 + 2] - az;

    const cx = aby * acz - abz * acy;
    const cy = abz * acx - abx * acz;
    const cz = abx * acy - aby * acx;
    const nx = normals[ia * 3] + normals[ib * 3] + normals[ic * 3];
    const ny = normals[ia * 3 + 1] + normals[ib * 3 + 1] + normals[ic * 3 + 1];
    const nz = normals[ia * 3 + 2] + normals[ib * 3 + 2] + normals[ic * 3 + 2];

    if (cx * nx + cy * ny + cz * nz < 0) {
      indices.push(ia, ic, ib);
    } else {
      indices.push(ia, ib, ic);
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: hasUv ? new Float32Array(uvs) : null,
    uv2s: hasUv2 ? new Float32Array(uv2s) : null,
    indices:
      positions.length / 3 <= 65535
        ? new Uint16Array(indices)
        : new Uint32Array(indices)
  };
}

/**
 * Serializes a single welded RH mesh into a standalone glTF 2.0 binary (.glb) Buffer.
 */
function buildGlbBuffer({ name, geometry, pbrMaterial }) {
  const chunks = [];
  const bufferViews = [];
  const accessors = [];
  let byteOffset = 0;

  const appendTypedArray = (typedArray, target) => {
    const raw = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
    const aligned = padTo4(raw, 0);
    const viewIndex = bufferViews.length;
    bufferViews.push({
      buffer: 0,
      byteOffset,
      byteLength: raw.length,
      ...(target ? { target } : {})
    });
    chunks.push(aligned);
    byteOffset += aligned.length;
    return viewIndex;
  };

  // POSITION min/max (required by glTF 2.0 spec)
  const minPos = [Infinity, Infinity, Infinity];
  const maxPos = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < geometry.positions.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      const v = geometry.positions[i + k];
      if (v < minPos[k]) minPos[k] = v;
      if (v > maxPos[k]) maxPos[k] = v;
    }
  }

  const posView = appendTypedArray(geometry.positions, 34962);
  const posAccessor = accessors.length;
  accessors.push({
    bufferView: posView,
    componentType: 5126, // FLOAT
    count: geometry.positions.length / 3,
    type: "VEC3",
    min: minPos,
    max: maxPos
  });

  const norView = appendTypedArray(geometry.normals, 34962);
  const norAccessor = accessors.length;
  accessors.push({
    bufferView: norView,
    componentType: 5126,
    count: geometry.normals.length / 3,
    type: "VEC3"
  });

  const attributes = {
    POSITION: posAccessor,
    NORMAL: norAccessor
  };

  if (geometry.uvs) {
    const uvView = appendTypedArray(geometry.uvs, 34962);
    const uvAccessor = accessors.length;
    accessors.push({
      bufferView: uvView,
      componentType: 5126,
      count: geometry.uvs.length / 2,
      type: "VEC2"
    });
    attributes.TEXCOORD_0 = uvAccessor;
  }

  if (geometry.uv2s) {
    const uv2View = appendTypedArray(geometry.uv2s, 34962);
    const uv2Accessor = accessors.length;
    accessors.push({
      bufferView: uv2View,
      componentType: 5126,
      count: geometry.uv2s.length / 2,
      type: "VEC2"
    });
    attributes.TEXCOORD_1 = uv2Accessor;
  }

  const idxView = appendTypedArray(geometry.indices, 34963);
  const idxAccessor = accessors.length;
  accessors.push({
    bufferView: idxView,
    componentType: geometry.indices instanceof Uint16Array ? 5123 : 5125,
    count: geometry.indices.length,
    type: "SCALAR"
  });

  const binBuffer = Buffer.concat(chunks);
  const gltf = {
    asset: {
      version: "2.0",
      generator: "Goodz-Web3D Procedural GLB Exporter"
    },
    scene: 0,
    scenes: [{ name: `${name}_Scene`, nodes: [0] }],
    nodes: [{ name, mesh: 0 }],
    materials: [pbrMaterial],
    meshes: [
      {
        name,
        primitives: [
          {
            attributes,
            indices: idxAccessor,
            material: 0
          }
        ]
      }
    ],
    accessors,
    bufferViews,
    buffers: [{ byteLength: binBuffer.length }]
  };

  const jsonBuffer = padTo4(Buffer.from(JSON.stringify(gltf), "utf8"), 0x20);
  const totalLength = 12 + 8 + jsonBuffer.length + 8 + binBuffer.length;

  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // "glTF"
  header.writeUInt32LE(2, 4); // version 2
  header.writeUInt32LE(totalLength, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonBuffer.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // "JSON"

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binBuffer.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // "BIN\0"

  return Buffer.concat([header, jsonHeader, jsonBuffer, binHeader, binBuffer]);
}

function exportMeshToGlb(mesh, outPath, pbrMaterial) {
  const geometry = extractGltfRightHandedGeometry(mesh);
  const glb = buildGlbBuffer({
    name: mesh.name,
    geometry,
    pbrMaterial
  });
  const absOut = resolve(outPath);
  mkdirSync(dirname(absOut), { recursive: true });
  writeFileSync(absOut, glb);
  const verts = geometry.positions.length / 3;
  const tris = geometry.indices.length / 3;
  console.log(
    `wrote ${absOut}: ${verts} verts, ${tris} tris, uv2=${Boolean(geometry.uv2s)} (${glb.length} bytes)`
  );
}

const engine = new NullEngine();
try {
  const scene = new Scene(engine);

  const shikishiMesh = createShikishiMesh(scene);
  exportMeshToGlb(shikishiMesh, "public/assets/shikishi/shared/models/shikishi-182x212.glb", {
    name: "Shikishi_Board_Default",
    pbrMetallicRoughness: {
      baseColorFactor: [0.98, 0.96, 0.92, 1.0],
      metallicFactor: 0.15,
      roughnessFactor: 0.65
    }
  });

  const clearCardMesh = createClearCardMesh(scene);
  exportMeshToGlb(clearCardMesh, "public/assets/clear-card/shared/models/clear-card-slab.glb", {
    name: "ClearCard_Slab_Default",
    alphaMode: "BLEND",
    pbrMetallicRoughness: {
      baseColorFactor: [0.85, 0.88, 0.98, 0.45],
      metallicFactor: 0.1,
      roughnessFactor: 0.08
    }
  });

  scene.dispose();
} finally {
  engine.dispose();
}
