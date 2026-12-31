import assert from "node:assert/strict";
import test from "node:test";
import { sheetGeometry } from "./geometry.ts";
import { APET_SIZE } from "./profile.ts";

function near(value, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(value - expected) < tolerance, `${value} ≠ ${expected}`);
}

test("片材按毫米居中，卡面投影左上为原点，正反平面均保持平整", () => {
  const width = 63.5, height = 88, thickness = 0.6, bevel = 0.06;
  const { positions, normals, uvs } = sheetGeometry(width, height, thickness, 2.1, bevel);
  assert.equal(normals.length, positions.length);
  assert.equal(uvs.length, positions.length / 3 * 2);
  for (const [axis, size] of [width, height, thickness].entries()) {
    const values = positions.filter((_, i) => i % 3 === axis);
    near(Math.max(...values), size / 2);
    near(Math.min(...values), -size / 2);
  }
  const faces = new Set();
  for (let i = 0; i < positions.length / 3; i++) {
    const [x, y, z] = positions.slice(i * 3, i * 3 + 3);
    const [nx, ny, nz] = normals.slice(i * 3, i * 3 + 3);
    near(uvs[2 * i], 0.5 + x / width);
    near(uvs[2 * i + 1], 0.5 - y / height);
    near(Math.hypot(nx, ny, nz), 1);
    if (Math.abs(z) === thickness / 2) {
      near(nz, Math.sign(z));
      near(Math.hypot(nx, ny), 0);
      if (x === 0 && y === 0) faces.add(Math.sign(z));
    }
  }
  assert.equal(faces.size, 2);
});

test("正反倒圆的截面为相切圆弧，直侧壁保留厚度，角部平滑过渡", () => {
  const w = 90, h = 60, t = 0.8, radius = 3, bevel = 0.1;
  const { positions, normals } = sheetGeometry(w, h, t, radius, bevel);
  const wall = new Set(), slopes = new Set();
  for (let i = 0; i < positions.length; i += 3) {
    const [x, y, z] = positions.slice(i, i + 3);
    if (x === 0 && y === 0) continue;
    const [nx, ny, nz] = normals.slice(i, i + 3);
    const dx = x - Math.sign(x) * (w / 2 - radius);
    const dy = y - Math.sign(y) * (h / 2 - radius);
    const r = Math.hypot(dx, dy);
    const dr = r - (radius - bevel);
    const dz = z - Math.sign(z) * (t / 2 - bevel);
    near(Math.hypot(dr, dz), bevel);
    near(nx, dx / r * dr / bevel);
    near(ny, dy / r * dr / bevel);
    near(nz, dz / bevel);
    if (nz === 0) wall.add(z);
    if (Math.abs(nz) < 1) slopes.add(nz);
  }
  assert.deepEqual(wall, new Set([bevel - t / 2, t / 2 - bevel]));
  assert.ok(slopes.size >= 7);
});

function assertClosedMesh(p, normals, indices) {
  const directed = new Set();
  const used = new Set();
  const count = p.length / 3;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = indices.slice(i, i + 3);
    for (const [from, to] of [[a, b], [b, c], [c, a]]) {
      assert.ok(Number.isInteger(from) && from >= 0 && from < count);
      used.add(from);
      const edge = from * count + to;
      assert.ok(!directed.has(edge));
      directed.add(edge);
    }
    const [x, y, z] = [0, 1, 2].map(k => p[3 * b + k] - p[3 * a + k]);
    const [u, v, w] = [0, 1, 2].map(k => p[3 * c + k] - p[3 * a + k]);
    const cross = [y * w - z * v, z * u - x * w, x * v - y * u];
    assert.ok(Math.hypot(...cross) > 1e-9);
    for (const j of [a, b, c]) {
      assert.ok(cross.reduce((sum, value, k) => sum + value * normals[3 * j + k], 0) > 0);
    }
  }
  assert.equal(used.size, count);
  for (const edge of directed) {
    const reverse = (edge % count) * count + Math.floor(edge / count);
    assert.ok(directed.has(reverse));
  }
  assert.equal(count - directed.size / 2 + indices.length / 3, 2);
}

for (const [thickness, bevel] of [[0.20, 0.025], [0.33, 0.045], [0.592858, 0.035], [0.65, 0.045], [0.8, 0.08], [1.2, 0.12]]) {
  test(`${thickness} mm 片材转为 Float32 后四角平滑、网格闭合、三角形无退化且朝外`, () => {
    const { width, height, corner: radius } = APET_SIZE;
    const mesh = sheetGeometry(width, height, thickness, radius, bevel);
    const positions = Float32Array.from(mesh.positions);
    const normals = Float32Array.from(mesh.normals);
    assertClosedMesh(positions, normals, mesh.indices);

    const corners = new Set();
    for (let i = 0; i < positions.length; i += 3) {
      const [x, y, z] = positions.subarray(i, i + 3);
      const [nx, ny, nz] = normals.subarray(i, i + 3);
      near(Math.hypot(nx, ny, nz), 1, 1e-7);
      near(Math.abs(z), thickness / 2 - bevel * (1 - Math.abs(nz)), 1e-7);
      if (x === 0 && y === 0) continue;

      // 沿法线回退倒圆半径，应落在对应的内轮廓圆上。坐标以 mm 计，允许 Float32 舍入。
      const dx = x - bevel * nx - Math.sign(x) * (width / 2 - radius);
      const dy = y - bevel * ny - Math.sign(y) * (height / 2 - radius);
      near(Math.hypot(dx, dy), radius - bevel, 3e-6);
      if (Math.abs(nx) > 0.2 && Math.abs(ny) > 0.2 && Math.abs(nz) > 0.2) {
        assert.ok(dx * nx > 0 && dy * ny > 0 && z * nz > 0);
        corners.add([Math.sign(x), Math.sign(y), Math.sign(z)].join(","));
      }
    }
    assert.equal(corners.size, 8);
  });
}

test("拒绝会让圆角、倒圆或直侧壁塌缩的尺寸", () => {
  for (const args of [
    [63.5, 88, 0.6, 2.1, 0], [63.5, 88, 0.6, 2.1, 0.3],
    [63.5, 88, 0.6, 0.05, 0.05], [63.5, 88, 0.6, 32, 0.05],
    [63.5, 0, 0.6, 2.1, 0.05], [NaN, 88, 0.6, 2.1, 0.05]
  ]) assert.throws(() => sheetGeometry(...args), RangeError);
});
