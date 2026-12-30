import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import type { ShikishiConfig } from "./types";

export const SHIKISHI_MESH_NAME = "Shikishi_Board";

/**
 * Reference Shikishi coordinate system normalizes the board height to 136 units (hy = 68).
 * Scaling by 0.76 / 136 places the 182×212×2 mm board at ~0.652 × 0.760 × 0.0072 world units,
 * matching Goodz-Web3D studio framing cleanly alongside badges, clear cards, and acrylic blocks.
 */
export const SHIKISHI_NORMALIZED_HEIGHT = 136;
export const SHIKISHI_UNIT_SCALE = 0.76 / SHIKISHI_NORMALIZED_HEIGHT;

export type ResolvedShikishiDimensions = {
  widthMm: number;
  heightMm: number;
  depthMm: number;
  foilMm: number;
  /** Conversion factor from millimetres to Shikishi normalized units (136 / heightMm). */
  mm: number;
  /** Half-width in Shikishi normalized units. */
  hx: number;
  /** Half-height in Shikishi normalized units (always 68). */
  hy: number;
  /** Half-thickness in Shikishi normalized units. */
  hz: number;
  /** Foil wrap width in Shikishi normalized units. */
  rim: number;
};

export const DEFAULT_SHIKISHI_DIMENSIONS = {
  widthMm: 182,
  heightMm: 212,
  depthMm: 2.0,
  foilMm: 2.0
} as const;

type Vec3 = readonly [number, number, number];
type VertexPoint = readonly [Vec3, Vec3];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smooth(x: number): number {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

function unit(v: Vec3): Vec3 {
  const s = 1 / (Math.hypot(v[0], v[1], v[2]) || 1);
  return [v[0] * s, v[1] * s, v[2] * s];
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}

export function resolveShikishiDimensions(config?: ShikishiConfig): ResolvedShikishiDimensions {
  const widthMm = clamp(config?.widthMm ?? DEFAULT_SHIKISHI_DIMENSIONS.widthMm, 40, 600);
  const heightMm = clamp(config?.heightMm ?? DEFAULT_SHIKISHI_DIMENSIONS.heightMm, 40, 600);
  const depthMm = clamp(config?.depthMm ?? DEFAULT_SHIKISHI_DIMENSIONS.depthMm, 0.8, 8.0);
  const maxFoilMm = Math.min(10, Math.min(widthMm, heightMm) * 0.2);
  const foilMm = clamp(config?.foilMm ?? DEFAULT_SHIKISHI_DIMENSIONS.foilMm, 0.5, maxFoilMm);

  const mm = SHIKISHI_NORMALIZED_HEIGHT / heightMm;
  const hx = (widthMm * mm) * 0.5;
  const hy = SHIKISHI_NORMALIZED_HEIGHT * 0.5;
  const hz = (depthMm * mm) * 0.5;
  const rim = foilMm * mm;

  return { widthMm, heightMm, depthMm, foilMm, mm, hx, hy, hz, rim };
}

/**
 * Builds the authentic laminated Copic Shikishi 3D geometry in Babylon left-handed space
 * (+X right, +Y up, -Z front facing camera, +Z back):
 *
 *  - Laminated 3-layer paperboard core: front Copic sheet (kind 6), kraft core (kind 4),
 *    washi backing sheet (kind 5), front drawing surface (kind +1), and golden washi back (kind -1).
 *  - Four individual folded gold-foil edge strips (vertical = kind 2, horizontal = kind 0) using
 *    a measured 36-point cross-section profile that reveals subtle compressed paperboard furrows,
 *    organic foil cut/fold ripples, raised 0.048 mm inner foil lips (kind 3), double-thickness
 *    horizontal-over-vertical corner overlaps, and tucked corner return flaps onto the adjacent sides.
 *
 * Material kind IDs are packed into `uv2.x` while planar board UVs are written to `uv`.
 * Every triangle is guaranteed outward Babylon LH winding (`dot(crossRH(B-A, C-A), outwardNormal) < 0`).
 */
export function createShikishiMesh(scene: Scene, config?: ShikishiConfig): Mesh {
  const dims = resolveShikishiDimensions(config);
  const W = dims.widthMm * 0.5;
  const H = dims.heightMm * 0.5;
  const F = dims.foilMm;
  const mm = dims.mm;
  const depthScale = dims.depthMm / 2.0;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const uv2s: number[] = [];
  const indices: number[] = [];

  const invW = 0.5 / dims.hx;
  const invH = 0.5 / dims.hy;

  const pushVertex = (pt: VertexPoint, kind: number): number => {
    const [p, n] = pt;
    const xRh = p[0] * mm;
    const yRh = p[1] * mm;
    const zRh = p[2] * depthScale * mm;

    // Convert right-handed Shikishi coordinates (+Z front) to Babylon left-handed space (-Z front).
    positions.push(
      xRh * SHIKISHI_UNIT_SCALE,
      yRh * SHIKISHI_UNIT_SCALE,
      -zRh * SHIKISHI_UNIT_SCALE
    );
    const nUnit = unit([n[0], n[1], -n[2]]);
    normals.push(nUnit[0], nUnit[1], nUnit[2]);
    uvs.push(0.5 + xRh * invW, 0.5 - yRh * invH);
    uv2s.push(kind, 0);
    return positions.length / 3 - 1;
  };

  const pushTri = (a: VertexPoint, b: VertexPoint, c: VertexPoint, kind: number) => {
    const ia = pushVertex(a, kind);
    const ib = pushVertex(b, kind);
    const ic = pushVertex(c, kind);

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

    // Enforce Babylon LH outward winding: dot(crossRH(B-A, C-A), outwardNormal) < 0.
    if (cx * nx + cy * ny + cz * nz > 0) {
      indices.push(ia, ic, ib);
    } else {
      indices.push(ia, ib, ic);
    }
  };

  const pushQuad = (
    a: VertexPoint,
    b: VertexPoint,
    c: VertexPoint,
    d: VertexPoint,
    kind: number
  ) => {
    pushTri(a, b, c, kind);
    pushTri(c, d, a, kind);
  };

  // 1. Laminated core board & front/back paper sheets.
  const boxW = W - 0.108;
  const boxH = H - 0.108;
  for (const s of [-1, 1] as const) {
    const corners: readonly (readonly [number, number])[] = [
      [-boxW, -boxH],
      [boxW, -boxH],
      [boxW, boxH],
      [-boxW, boxH]
    ];
    const facePts = corners.map<VertexPoint>(([x, y]) => [[x, y, s * 0.895], [0, 0, s]]);
    pushQuad(facePts[0], facePts[1], facePts[2], facePts[3], s);

    for (const [z1, z2, k] of [
      [-0.895, -0.75, 5],
      [-0.75, 0.68, 4],
      [0.68, 0.895, 6]
    ] as const) {
      for (const vertical of [true, false]) {
        const r = vertical ? boxH : boxW;
        const side = (t: number, z: number): VertexPoint =>
          vertical ? [[boxW * s, t, z], [s, 0, 0]] : [[t, boxH * s, z], [0, s, 0]];
        pushQuad(side(-r, z1), side(r, z1), side(r, z2), side(-r, z2), k);
      }
    }
  }

  // 2. Compact 18-point cross-section profile of the wrapped gold-foil edge tape.
  // Preserves the 0.048 mm raised inner lip, rounded front/back shoulders, side-wall
  // paperboard ridges, and corner return folds while cutting redundant collinear rings.
  const section: readonly (readonly [number, number])[] = [
    [F, 0.894],
    [F, 0.942],
    [F - 0.04, 0.946],
    [0.32, 0.937],
    [0.14, 0.908],
    [0.06, 0.855],
    [0.024, 0.73],
    [0.052, 0.61],
    [0.018, 0.24],
    [0.016, -0.4],
    [0.038, -0.72],
    [0.028, -0.79],
    [0.065, -0.865],
    [0.16, -0.922],
    [0.32, -0.938],
    [F - 0.04, -0.946],
    [F, -0.942],
    [F, -0.894]
  ];
  const sideStart = 5;
  const sideEnd = 12;

  // Dense slices around the corner crimp & horizontal-over-vertical lap transition (1.8..2.2 mm),
  // with coarser rings along the straight center span where the shader supplies micro-detail.
  const near = [0, 0.12, 0.42, 0.95, 1.55, 1.82, 2.0, 2.18, 2.65];

  const wrap = (vertical: boolean, sign: -1 | 1) => {
    const halfLen = vertical ? H : W;
    const L = halfLen - (vertical ? 0.097 : 0.007);
    const runs = near.map((x) => x - L);
    const middleStart = 3.6;
    const middleSpan = Math.max(0, 2 * L - middleStart * 2);
    const middleSteps = Math.max(1, Math.ceil(middleSpan / 18));
    for (let i = 0; i <= middleSteps; i += 1) {
      runs.push(middleStart - L + (middleSpan * i) / middleSteps);
    }
    runs.push(...near.slice().reverse().map((x) => L - x));

    const mapPos = (t: number, d: number, z: number): Vec3 =>
      vertical ? [(W - d) * sign, t, z] : [t, (H - d) * sign, z];
    const seed = (vertical ? 9 : 24) + sign * 4.3;

    const geometry: Vec3[][] = runs.map((t) => {
      const end = halfLen - Math.abs(t);
      const g = t + seed;
      // Second thickness of foil where the horizontal strip laps over the vertical strip at each corner.
      const lap = vertical ? 0 : smooth((F + 0.13 - end) / 0.31);
      const crimp = Math.exp(-end * 2.2);

      return section.map(([d, z]) => {
        const sheet = smooth((Math.abs(z) - 0.74) / 0.16);
        const face = smooth((d - 0.015) / 0.22);
        const taper = smooth((F - d) / 0.2);
        const p =
          0.46 * Math.sin(0.87 * g + 0.54 * d) +
          0.28 * Math.sin(2.18 * g + 0.73 * z) +
          0.26 * Math.cos(0.44 * g + 0.55 * z);
        const fold =
          0.53 * Math.sin(4.7 * z + 0.84 * t) +
          0.2 * Math.sin(10.15 * z - 1.2 * g) +
          0.23 * Math.cos(0.32 * t + z);

        // Non-uniform hand-cut edge and a small closed fold at the strip ends.
        const nip = crimp * (0.01 * Math.cos(6 * d + 3 * z) + 0.006 * Math.sin(22 * d + 4.8 * z));
        const cut =
          0.01 * Math.sin(g * 0.38) +
          0.018 * Math.cos(g * 0.112) +
          0.004 * Math.sin(g * 1.88);
        const edge =
          d +
          cut * (1 - taper) +
          0.009 * fold * (1 - face) +
          crimp * 0.02 * Math.sin(z * 9.2 + end * 6.8);
        const h =
          z +
          Math.sign(z) *
            sheet *
            (0.053 * lap +
              (0.011 * p + crimp * 0.012 * fold) * taper -
              0.026 * crimp * (1 - face));
        return mapPos(t + Math.sign(t) * nip, edge, h);
      });
    });

    let prev: VertexPoint[] | undefined;
    for (let i = 0; i < runs.length; i += 1) {
      const row = geometry[i];
      const left = geometry[Math.max(0, i - 1)];
      const right = geometry[Math.min(i + 1, runs.length - 1)];
      const cur: VertexPoint[] = row.map((p, j) => {
        const along = sub(right[j], left[j]);
        const around = sub(row[Math.min(row.length - 2, j + 1)], row[Math.max(1, j - 1)]);
        const rawN = unit(cross(along, around));
        const flip = sign * (vertical ? -1 : 1);
        const n: Vec3 = [rawN[0] * flip, rawN[1] * flip, rawN[2] * flip];
        return [p, n];
      });

      if (prev) {
        for (let j = 1; j < row.length; j += 1) {
          if (j === 1 || j === row.length - 1) {
            const lipN: Vec3 = vertical ? [-sign, 0, 0] : [0, -sign, 0];
            const lipPt = (v: VertexPoint): VertexPoint => [v[0], lipN];
            pushQuad(lipPt(prev[j - 1]), lipPt(cur[j - 1]), lipPt(cur[j]), lipPt(prev[j]), 3);
          } else {
            pushQuad(prev[j - 1], cur[j - 1], cur[j], prev[j], vertical ? 2 : 0);
          }
        }
      }

      // Narrow return flap of each horizontal strip folding onto the adjacent vertical side.
      if (!vertical && (i === 0 || i === runs.length - 1)) {
        const s = Math.sign(runs[i]) || 1;
        const capN: Vec3 = [s, 0, 0];
        const tail: VertexPoint[] = cur.map(([p]) => {
          const a = 0.07 + 0.57 * smooth((0.946 - Math.abs(p[2])) / 0.24);
          const q = 0.03 + 0.025 * Math.sin(2.95 * p[2] + seed);
          const depth = 0.2 + Math.max(0, a + q);
          return [[s * (W + 0.001), sign * (H - depth), p[2] * 0.946], capN];
        });

        for (let j = sideStart; j < sideEnd; j += 1) {
          pushQuad([cur[j][0], capN], [cur[j + 1][0], capN], tail[j + 1], tail[j], 3);
        }

        for (const front of [true, false]) {
          const at = front ? sideStart : sideEnd;
          const step = front ? -1 : 1;
          const anchor: VertexPoint = [[s * (W - 0.009), sign * (H - 0.27), (front ? 1 : -1) * 0.868], capN];
          for (let j = at; j + step >= 0 && j + step < cur.length; j += step) {
            pushTri(anchor, [cur[j][0], capN], [cur[j + step][0], capN], 3);
          }
          pushTri(anchor, tail[at], [cur[at][0], capN], 3);
        }
      }

      prev = cur;
    }
  };

  for (const orientation of [true, false]) {
    for (const sign of [-1, 1] as const) {
      wrap(orientation, sign);
    }
  }

  const mesh = new Mesh(SHIKISHI_MESH_NAME, scene);
  const vertexData = new VertexData();
  vertexData.positions = new Float32Array(positions);
  vertexData.normals = new Float32Array(normals);
  vertexData.uvs = new Float32Array(uvs);
  vertexData.uvs2 = new Float32Array(uv2s);
  vertexData.indices = new Uint32Array(indices);
  vertexData.applyToMesh(mesh, false);
  mesh.metadata = {
    shikishiRole: "board",
    shikishiDimensions: dims
  };
  return mesh;
}
