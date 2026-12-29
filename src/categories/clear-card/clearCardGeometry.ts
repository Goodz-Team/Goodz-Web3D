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
  bevelWidth: number;
  cornerSegments: number;
  hasCustomSilhouette: boolean;
};

type Point2D = { x: number; y: number };

function signedPolygonArea2D(pts: readonly Point2D[]): number {
  let area2 = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area2 += a.x * b.y - b.x * a.y;
  }
  return area2 * 0.5;
}

function normalizeSilhouettePolygon(raw: readonly (readonly [number, number])[]): Point2D[] {
  const cleaned: Point2D[] = [];
  for (const pt of raw) {
    if (!Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) continue;
    const prev = cleaned[cleaned.length - 1];
    if (prev && Math.hypot(pt[0] - prev.x, pt[1] - prev.y) < 1e-5) continue;
    cleaned.push({ x: pt[0], y: pt[1] });
  }
  if (
    cleaned.length > 2 &&
    Math.hypot(
      cleaned[0].x - cleaned[cleaned.length - 1].x,
      cleaned[0].y - cleaned[cleaned.length - 1].y
    ) < 1e-5
  ) {
    cleaned.pop();
  }
  if (cleaned.length < 3) {
    return [];
  }
  // Ensure counter-clockwise orientation in XY so Babylon LH caps & side walls face outward.
  if (signedPolygonArea2D(cleaned) < 0) {
    cleaned.reverse();
  }
  return cleaned;
}

function cross2D(a: Point2D, b: Point2D, c: Point2D): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function pointInTriangle2D(p: Point2D, a: Point2D, b: Point2D, c: Point2D): boolean {
  const c1 = cross2D(a, b, p);
  const c2 = cross2D(b, c, p);
  const c3 = cross2D(c, a, p);
  return c1 >= -1e-9 && c2 >= -1e-9 && c3 >= -1e-9;
}

/**
 * Ear-clipping triangulator for arbitrary simple CCW 2D polygons (both convex and concave).
 * Returns flat triples of vertex indices into `pts`.
 */
export function triangulatePolygon2D(pts: readonly Point2D[]): number[] {
  const n = pts.length;
  if (n < 3) return [];
  if (n === 3) return [0, 1, 2];

  const remaining: number[] = [];
  for (let i = 0; i < n; i += 1) {
    remaining.push(i);
  }

  const tris: number[] = [];
  let guard = n * n + n;

  while (remaining.length > 3 && guard > 0) {
    guard -= 1;
    let clipped = false;
    const m = remaining.length;

    for (let i = 0; i < m; i += 1) {
      const iPrev = remaining[(i + m - 1) % m];
      const iCurr = remaining[i];
      const iNext = remaining[(i + 1) % m];
      const a = pts[iPrev];
      const b = pts[iCurr];
      const c = pts[iNext];

      if (cross2D(a, b, c) <= 1e-10) {
        continue;
      }

      let containsOther = false;
      for (let j = 0; j < m; j += 1) {
        const idx = remaining[j];
        if (idx === iPrev || idx === iCurr || idx === iNext) continue;
        if (pointInTriangle2D(pts[idx], a, b, c)) {
          containsOther = true;
          break;
        }
      }

      if (!containsOther) {
        tris.push(iPrev, iCurr, iNext);
        remaining.splice(i, 1);
        clipped = true;
        break;
      }
    }

    if (!clipped) {
      // Degenerate/collinear fallback: clip the smallest positive-area ear so triangulation always terminates.
      let bestIdx = 0;
      let bestArea = -Infinity;
      for (let i = 0; i < m; i += 1) {
        const area = cross2D(
          pts[remaining[(i + m - 1) % m]],
          pts[remaining[i]],
          pts[remaining[(i + 1) % m]]
        );
        if (area > bestArea) {
          bestArea = area;
          bestIdx = i;
        }
      }
      tris.push(
        remaining[(bestIdx + m - 1) % m],
        remaining[bestIdx],
        remaining[(bestIdx + 1) % m]
      );
      remaining.splice(bestIdx, 1);
    }
  }

  if (remaining.length === 3) {
    tris.push(remaining[0], remaining[1], remaining[2]);
  }
  return tris;
}

export function resolveClearCardGeometry(config?: ClearCardConfig): ResolvedClearCardGeometry {
  const customPoly = config?.silhouettePoints
    ? normalizeSilhouettePolygon(config.silhouettePoints)
    : [];
  const hasCustomSilhouette = customPoly.length >= 3;

  let halfWidth = Math.max(0.05, config?.halfWidth ?? 0.5);
  let halfHeight = Math.max(0.05, config?.halfHeight ?? 1.2);
  if (hasCustomSilhouette && config?.halfWidth === undefined && config?.halfHeight === undefined) {
    let maxAbsX = 0.05;
    let maxAbsY = 0.05;
    for (const p of customPoly) {
      maxAbsX = Math.max(maxAbsX, Math.abs(p.x));
      maxAbsY = Math.max(maxAbsY, Math.abs(p.y));
    }
    halfWidth = maxAbsX;
    halfHeight = maxAbsY;
  }

  const halfThickness = Math.max(0.002, config?.halfThickness ?? 0.015);
  const maxRadius = Math.max(0, Math.min(halfWidth, halfHeight) - 0.001);
  const cornerRadius = Math.min(Math.max(0.002, config?.cornerRadius ?? 0.074), maxRadius);
  const bevelWidth = Math.max(0.0005, config?.bevelWidth ?? 0.005);

  return {
    halfWidth,
    halfHeight,
    halfThickness,
    cornerRadius,
    bevelWidth,
    cornerSegments: 20,
    hasCustomSilhouette
  };
}

function buildDieCutSilhouetteMesh(
  scene: Scene,
  poly: readonly Point2D[],
  geom: ResolvedClearCardGeometry
): Mesh {
  const { halfWidth: bx, halfHeight: by, halfThickness: hz, bevelWidth } = geom;
  const ringCount = poly.length;
  const capTris = triangulatePolygon2D(poly);

  // Compute smooth outward vertex normals along the perimeter (creased on sharp corners < 135 deg).
  const edgeNormals: Point2D[] = [];
  for (let i = 0; i < ringCount; i += 1) {
    const a = poly[i];
    const b = poly[(i + 1) % ringCount];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    // CCW edge tangent (dx, dy) -> outward right-hand normal is (dy, -dx)
    edgeNormals.push({ x: dy / len, y: -dx / len });
  }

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
  const frontStart = positions.length / 3;
  for (let i = 0; i < ringCount; i += 1) {
    pushVertex(poly[i].x, poly[i].y, -hz, 0, 0, -1);
  }
  for (let t = 0; t < capTris.length; t += 3) {
    indices.push(frontStart + capTris[t], frontStart + capTris[t + 1], frontStart + capTris[t + 2]);
  }

  // Back cap (+Z outward)
  const backStart = positions.length / 3;
  for (let i = 0; i < ringCount; i += 1) {
    pushVertex(poly[i].x, poly[i].y, hz, 0, 0, 1);
  }
  for (let t = 0; t < capTris.length; t += 3) {
    indices.push(backStart + capTris[t], backStart + capTris[t + 2], backStart + capTris[t + 1]);
  }

  // 3-band beveled side wall (top bevel -> vertical wall -> bottom bevel) for smooth edge speculars
  // without ever self-intersecting concave corners.
  const bZ = Math.min(bevelWidth, hz * 0.42);
  const zRings = [-hz, -(hz - bZ), hz - bZ, hz];
  const nzMix = [-0.62, 0, 0, 0.62];

  for (let i = 0; i < ringCount; i += 1) {
    const next = (i + 1) % ringCount;
    const p0 = poly[i];
    const p1 = poly[next];
    const ePrev = edgeNormals[(i + ringCount - 1) % ringCount];
    const eCurr = edgeNormals[i];
    const eNext = edgeNormals[next];

    const smooth0 = ePrev.x * eCurr.x + ePrev.y * eCurr.y > 0.72;
    const smooth1 = eCurr.x * eNext.x + eCurr.y * eNext.y > 0.72;

    const n0xRaw = smooth0 ? ePrev.x + eCurr.x : eCurr.x;
    const n0yRaw = smooth0 ? ePrev.y + eCurr.y : eCurr.y;
    const n0Len = Math.hypot(n0xRaw, n0yRaw) || 1;
    const n0x = n0xRaw / n0Len;
    const n0y = n0yRaw / n0Len;

    const n1xRaw = smooth1 ? eCurr.x + eNext.x : eCurr.x;
    const n1yRaw = smooth1 ? eCurr.y + eNext.y : eCurr.y;
    const n1Len = Math.hypot(n1xRaw, n1yRaw) || 1;
    const n1x = n1xRaw / n1Len;
    const n1y = n1yRaw / n1Len;

    const col0: number[] = [];
    const col1: number[] = [];
    for (let r = 0; r < zRings.length; r += 1) {
      const nz = nzMix[r];
      const xyScale = Math.sqrt(Math.max(0.01, 1 - nz * nz));
      col0.push(pushVertex(p0.x, p0.y, zRings[r], n0x * xyScale, n0y * xyScale, nz));
      col1.push(pushVertex(p1.x, p1.y, zRings[r], n1x * xyScale, n1y * xyScale, nz));
    }

    for (let r = 0; r < zRings.length - 1; r += 1) {
      indices.push(col0[r], col0[r + 1], col1[r + 1]);
      indices.push(col0[r], col1[r + 1], col1[r]);
    }
  }

  const mesh = new Mesh(CLEAR_CARD_MESH_NAME, scene);
  const vertexData = new VertexData();
  vertexData.positions = new Float32Array(positions);
  vertexData.normals = new Float32Array(normals);
  vertexData.uvs = new Float32Array(uvs);
  vertexData.indices = new Uint32Array(indices);
  vertexData.applyToMesh(mesh, false);
  mesh.metadata = { clearCardRole: "slab", clearCardCustomSilhouette: true };
  return mesh;
}

/**
 * Builds a watertight, manifold 3D resin slab mesh in Babylon left-handed space
 * (+X right, +Y up, -Z front facing camera, +Z back) with outward vertex normals and UVs.
 * Supports both analytical rounded rectangles (default) and arbitrary convex/concave die-cut silhouettes.
 */
export function createClearCardMesh(scene: Scene, config?: ClearCardConfig): Mesh {
  const geom = resolveClearCardGeometry(config);
  if (geom.hasCustomSilhouette && config?.silhouettePoints) {
    const poly = normalizeSilhouettePolygon(config.silhouettePoints);
    if (poly.length >= 3) {
      return buildDieCutSilhouetteMesh(scene, poly, geom);
    }
  }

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
  mesh.metadata = { clearCardRole: "slab", clearCardCustomSilhouette: false };
  return mesh;
}
