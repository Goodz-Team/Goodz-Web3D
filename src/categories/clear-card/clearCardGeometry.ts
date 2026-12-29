import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import type { ClearCardConfig } from "./types";

export const CLEAR_CARD_MESH_NAME = "ClearCard_Slab";

/**
 * Scales card local units (default 1.0 × 2.4 × 0.03) into Goodz-Web3D world space
 * (~0.32 × 0.768 × 0.0096 scene units) so framing matches studio collectibles cleanly.
 */
export const CLEAR_CARD_UNIT_SCALE = 0.32;

export type ResolvedClearCardGeometry = {
  halfWidth: number;
  halfHeight: number;
  halfThickness: number;
  cornerRadius: number;
  cornerSegments: number;
};

export function resolveClearCardGeometry(config?: ClearCardConfig): ResolvedClearCardGeometry {
  const halfWidth = Math.max(0.05, config?.halfWidth ?? 0.5);
  const halfHeight = Math.max(0.05, config?.halfHeight ?? 1.2);
  const halfThickness = Math.max(0.002, config?.halfThickness ?? 0.015);
  const maxRadius = Math.max(0, Math.min(halfWidth, halfHeight) - 0.001);
  const cornerRadius = Math.min(Math.max(0.002, config?.cornerRadius ?? 0.074), maxRadius);
  return {
    halfWidth,
    halfHeight,
    halfThickness,
    cornerRadius,
    cornerSegments: 20
  };
}

/**
 * Builds a watertight, manifold 3D rounded-rectangle resin slab mesh in Babylon left-handed space
 * (+X right, +Y up, -Z front facing camera, +Z back) with outward vertex normals and UVs.
 */
export function createClearCardMesh(scene: Scene, config?: ClearCardConfig): Mesh {
  const geom = resolveClearCardGeometry(config);
  const { halfWidth: bx, halfHeight: by, halfThickness: hz, cornerRadius: r, cornerSegments } = geom;

  // Build CCW perimeter points & outward 2D normals in card local XY.
  const perimeter: Array<{ x: number; y: number; nx: number; ny: number }> = [];
  const corners = [
    { cx: bx - r, cy: by - r, startAngle: 0, endAngle: Math.PI * 0.5 },
    { cx: -bx + r, cy: by - r, startAngle: Math.PI * 0.5, endAngle: Math.PI },
    { cx: -bx + r, cy: -by + r, startAngle: Math.PI, endAngle: Math.PI * 1.5 },
    { cx: bx - r, cy: -by + r, startAngle: Math.PI * 1.5, endAngle: Math.PI * 2 }
  ];

  for (const corner of corners) {
    for (let s = 0; s <= cornerSegments; s += 1) {
      const t = s / cornerSegments;
      const a = corner.startAngle + (corner.endAngle - corner.startAngle) * t;
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      perimeter.push({
        x: corner.cx + nx * r,
        y: corner.cy + ny * r,
        nx,
        ny
      });
    }
  }

  const ringCount = perimeter.length;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const invW = 0.5 / bx;
  const invH = 0.5 / by;
  const pushVertex = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    positions.push(x * CLEAR_CARD_UNIT_SCALE, y * CLEAR_CARD_UNIT_SCALE, z * CLEAR_CARD_UNIT_SCALE);
    normals.push(nx, ny, nz);
    uvs.push(0.5 + x * invW, 0.5 - y * invH);
    return positions.length / 3 - 1;
  };

  // Front cap (-Z outward)
  const frontCenter = pushVertex(0, 0, -hz, 0, 0, -1);
  const frontRingStart = positions.length / 3;
  for (let i = 0; i < ringCount; i += 1) {
    const p = perimeter[i];
    pushVertex(p.x, p.y, -hz, 0, 0, -1);
  }
  for (let i = 0; i < ringCount; i += 1) {
    const next = (i + 1) % ringCount;
    indices.push(frontCenter, frontRingStart + i, frontRingStart + next);
  }

  // Back cap (+Z outward)
  const backCenter = pushVertex(0, 0, hz, 0, 0, 1);
  const backRingStart = positions.length / 3;
  for (let i = 0; i < ringCount; i += 1) {
    const p = perimeter[i];
    pushVertex(p.x, p.y, hz, 0, 0, 1);
  }
  for (let i = 0; i < ringCount; i += 1) {
    const next = (i + 1) % ringCount;
    indices.push(backCenter, backRingStart + next, backRingStart + i);
  }

  // Side wall (separate vertices for crisp hard-edge outward side normals;
  // welded positions remain 100% watertight manifold with front & back caps)
  const sideFrontStart = positions.length / 3;
  for (let i = 0; i < ringCount; i += 1) {
    const p = perimeter[i];
    pushVertex(p.x, p.y, -hz, p.nx, p.ny, 0);
  }
  const sideBackStart = positions.length / 3;
  for (let i = 0; i < ringCount; i += 1) {
    const p = perimeter[i];
    pushVertex(p.x, p.y, hz, p.nx, p.ny, 0);
  }
  for (let i = 0; i < ringCount; i += 1) {
    const next = (i + 1) % ringCount;
    const f0 = sideFrontStart + i;
    const f1 = sideFrontStart + next;
    const b0 = sideBackStart + i;
    const b1 = sideBackStart + next;
    indices.push(f0, b0, b1);
    indices.push(f0, b1, f1);
  }

  const mesh = new Mesh(CLEAR_CARD_MESH_NAME, scene);
  const vertexData = new VertexData();
  vertexData.positions = new Float32Array(positions);
  vertexData.normals = new Float32Array(normals);
  vertexData.uvs = new Float32Array(uvs);
  vertexData.indices = new Uint16Array(indices);
  vertexData.applyToMesh(mesh, false);
  mesh.metadata = { clearCardRole: "slab" };
  return mesh;
}
