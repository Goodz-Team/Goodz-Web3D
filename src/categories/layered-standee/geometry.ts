import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { LayeredStandeeItem, Plate } from "./catalog";

type Point = [number, number];
const BEVEL = 5;

function outline(plate: Plate): Point[] {
  return plate.outline.map(([x, y]) => [
    (x - plate.centerX) * plate.scale,
    (plate.ground - y) * plate.scale
  ]);
}

export function foot(plate: Plate) {
  const ends = outline(plate).filter(([, y]) => y === 0).map(([x]) => x);
  return [Math.min(...ends), Math.max(...ends)];
}

function rectangle(left: number, right: number, low: number, high: number): Point[] {
  return [[left, low], [right, low], [right, high], [left, high]];
}

function roundedBase({ width, depth, radius }: LayeredStandeeItem["base"]) {
  const ring: Point[] = [];
  for (let corner = 0; corner < 4; corner++) {
    const cx = (width / 2 - radius) * (corner === 0 || corner === 3 ? 1 : -1);
    const cy = (depth / 2 - radius) * (corner < 2 ? 1 : -1);
    for (let step = 0; step <= 16; step++) {
      const a = (corner + step / 16) * Math.PI / 2;
      ring.push([cx + radius * Math.cos(a), cy + radius * Math.sin(a)]);
    }
  }
  return ring;
}

// Horizontal strips fill concave silhouettes and leave the slot interiors open.
// A zero normal denotes the single, double-sided print plane inside each slab.
function slab(rings: Point[][], thickness: number, horizontal: boolean) {
  const positions: number[] = [], indices: number[] = [], normals: number[] = [], uvs: number[] = [];
  const edges = rings.flatMap(ring => ring.map((a, i) => ({ a, b: ring[(i + 1) % ring.length] })));
  const levels = [...new Set(edges.map(({ a }) => a[1]))].sort((a, b) => a - b);

  function quad(points: Point[], edgeNormals?: Point[]) {
    const wall = !!edgeNormals;
    const start = positions.length / 3;
    for (const [i, [x, y]] of points.entries()) {
      const t = wall && i < 2 ? 1 : 0;
      const z = t * thickness;
      if (horizontal) positions.push(x, -z, y);
      else positions.push(x, y, wall ? z - thickness / 2 : 0);
      const [nx, ny] = edgeNormals?.[i === 0 || i === 3 ? 0 : 1] ?? [0, 0];
      if (horizontal) normals.push(nx, 0, ny);
      else normals.push(nx, ny, 0);
      uvs.push(t, wall ? 1 : 0);
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }

  // A bevel just inside the cut keeps the silhouette continuous when the wall is edge-on.
  function rim(ring: Point[], outward: Point[]) {
    const start = positions.length / 3, count = ring.length;
    ring.forEach(([x, y], i) => {
      const [px, py] = outward[(i + count - 1) % count], [qx, qy] = outward[i];
      const k = BEVEL / Math.max(.5, 1 + px * qx + py * qy);
      const nx = px + qx, ny = py + qy, length = Math.hypot(nx, ny) || 1;
      positions.push(x, y, 0, x - nx * k, y - ny * k, 0);
      normals.push(nx / length, ny / length, 0, nx / length, ny / length, 0);
      uvs.push(0, .5, 1, .5);
      const a = start + i * 2, b = start + (i + 1) % count * 2;
      indices.push(a, b, b + 1, a, b + 1, a + 1);
    });
  }

  for (let i = 1; i < levels.length; i++) {
    const bottom = levels[i - 1], top = levels[i];
    const sides = edges.filter(({ a, b }) => Math.min(a[1], b[1]) <= bottom && Math.max(a[1], b[1]) >= top)
      .map(({ a, b }) => {
        const at = (y: number) => a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]);
        return [at(bottom), at(top)];
      }).sort(([x, y], [u, v]) => x + y - u - v);
    for (let j = 0; j < sides.length; j += 2) {
      const [l, a] = sides[j], [r, b] = sides[j + 1];
      quad([[l, bottom], [r, bottom], [b, top], [a, top]]);
    }
  }
  // Smooth successive cuts on curves while keeping the slot corners square.
  for (const ring of rings) {
    const outward = ring.map(([x, y], i): Point => {
      const [u, v] = ring[(i + 1) % ring.length];
      const length = Math.hypot(u - x, v - y);
      return [(v - y) / length, (x - u) / length];
    });
    ring.forEach((a, i) => {
      const next = (i + 1) % ring.length;
      const b = ring[next];
      const [x, y] = outward[i];
      const join = ([u, v]: Point): Point => x * u + y * v > .55 ? [(x + u) / 2, (y + v) / 2] : [x, y];
      quad([a, b, b, a], [join(outward[(i + ring.length - 1) % ring.length]), join(outward[next])]);
    });
    if (!horizontal) rim(ring, outward);
  }
  const data = new VertexData();
  Object.assign(data, { positions, indices, normals, uvs });
  return data;
}

export function plateGeometry(plate: Plate, thickness: number) {
  const points = outline(plate);
  const [l, r] = foot(plate);
  const start = points.findIndex(([x, y]) => y === 0 && x === l);
  points.splice(start + 1, 0, [l + 18, 0], [l + 18, -thickness], [r - 18, -thickness], [r - 18, 0]);
  return slab([points], thickness, false);
}

export function baseGeometry({ base, thickness, plates }: LayeredStandeeItem) {
  const holes = plates.map(plate => {
    const [l, r] = foot(plate);
    const half = thickness / 2 + 4;
    return rectangle(l + 12, r - 12, -plate.z - half, -plate.z + half);
  });
  return slab([roundedBase(base), ...holes], base.thickness, true);
}
