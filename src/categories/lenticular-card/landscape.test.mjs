import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { ImportMeshAsync } from "@babylonjs/core/Loading/sceneLoader.js";
import { Matrix } from "@babylonjs/core/Maths/math.vector.js";
import { Scene } from "@babylonjs/core/scene.js";
import "@babylonjs/loaders/glTF/index.js";
import { orientCardLandscape } from "./landscape.ts";

async function loadCard(t) {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  t.after(() => {
    scene.dispose();
    engine.dispose();
  });
  const file = new URL("../../../public/assets/shared/textures/bases/Mod_Ugc_Card.glb", import.meta.url);
  const bytes = new Uint8Array(await readFile(file));
  const { meshes } = await ImportMeshAsync(bytes, scene, { pluginExtension: ".glb" });
  const parts = [0, 1, 2].map(i => meshes.find(mesh => mesh.name === `Mod_Card_primitive${i}`));
  assert.deepEqual(parts.map(m => m.material.name), ["CardBack", "CardFace", "CardBack"]);
  return { meshes, parts };
}

function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 0.00002, `${actual} ≠ ${expected}`);
}

test("共享卡模型绕原中心转为横版，保持圆角、厚度、法线和世界横轴", async t => {
  const { meshes, parts } = await loadCard(t);
  const [rim] = parts;
  const uv = rim.getVerticesData("uv").slice();
  const tangent = rim.getVerticesData("tangent").slice();
  const original = parts.map(mesh => {
    mesh.computeWorldMatrix(true);
    const { center, extendSize } = mesh.getBoundingInfo().boundingBox;
    near(2 * extendSize.x, 63.5);
    near(2 * extendSize.y, 88);
    near(center.x, 0);
    near(center.y, 44);
    return { p: mesh.getVerticesData("position").slice(), n: mesh.getVerticesData("normal").slice() };
  });
  orientCardLandscape(meshes);
  parts.forEach((mesh, index) => {
    const box = mesh.getBoundingInfo().boundingBox;
    near(box.center.x, 0);
    near(box.center.y, 44);
    near(2 * box.extendSize.x, 88);
    near(2 * box.extendSize.y, 63.5);
    near(2 * box.extendSizeWorld.x, 88);
    near(2 * box.extendSizeWorld.y, 63.5);
    near(Math.abs(mesh.getWorldMatrix().m[0]), 1);
    near(mesh.getWorldMatrix().m[1], 0);
    const { p, n } = original[index];
    const positions = mesh.getVerticesData("position");
    const normals = mesh.getVerticesData("normal");
    for (let i = 0; i < p.length; i += 3) {
      near(positions[i], 44 - p[i + 1]);
      near(positions[i + 1], 44 + p[i]);
      near(positions[i + 2], p[i + 2]);
      near(normals[i], -n[i + 1]);
      near(normals[i + 1], n[i]);
      near(normals[i + 2], n[i + 2]);
    }
  });
  assert.deepEqual(rim.getVerticesData("uv"), uv);
  const rotated = rim.getVerticesData("tangent");
  for (let i = 0; i < tangent.length; i += 4) {
    near(rotated[i], -tangent[i + 1]);
    near(rotated[i + 1], tangent[i]);
    near(rotated[i + 2], tangent[i + 2]);
    assert.equal(rotated[i + 3], tangent[i + 3]);
  }
});

test("默认竖版卡背的图案及工艺遮罩随卡片一起旋转，保留原比例", async t => {
  const { meshes, parts: [, , back] } = await loadCard(t);
  const uv = back.getVerticesData("uv").slice();
  orientCardLandscape(meshes, true);
  assert.deepEqual(back.getVerticesData("uv"), uv);
});

test("正背图像各自朝上，V 向下，正面 U 沿水平长边，背面反向", async t => {
  const { meshes, parts: [, front, back] } = await loadCard(t);
  orientCardLandscape(meshes);
  for (const [mesh, side] of [[front, 1], [back, -1]]) {
    const p = mesh.getVerticesData("position");
    const uv = mesh.getVerticesData("uv");
    const normal = mesh.getVerticesData("normal");
    const tangent = mesh.getVerticesData("tangent");
    for (let i = 0; i < mesh.getTotalVertices(); i++) {
      near(uv[2 * i], 0.5 + side * p[3 * i] / 88);
      near(uv[2 * i + 1], 0.5 - (p[3 * i + 1] - 44) / 63.5);
      near(normal[3 * i + 2], side);
      assert.deepEqual(Array.from(tangent.slice(4 * i, 4 * i + 4)), [side, 0, 0, -1]);
    }
  }
});

test("以模型实际中心及尺寸为准，重复调用不再转动，其他网格共享的几何保持原样", async t => {
  const { meshes, parts } = await loadCard(t);
  const transform = Matrix.Scaling(0.5, 0.5, 1).multiply(Matrix.Translation(7, -13, 0));
  for (const mesh of parts) mesh.bakeTransformIntoVertices(transform).refreshBoundingInfo();
  const front = parts[1];
  const copy = front.clone("other-card");
  const saved = copy.getVerticesData("position").slice();
  const savedUV = copy.getVerticesData("uv").slice();
  orientCardLandscape([...meshes, copy]);
  orientCardLandscape(meshes);
  const box = front.getBoundingInfo().boundingBox;
  near(box.center.x, 7);
  near(box.center.y, 9);
  near(2 * box.extendSize.x, 44);
  near(2 * box.extendSize.y, 31.75);
  assert.deepEqual(copy.getVerticesData("position"), saved);
  assert.deepEqual(copy.getVerticesData("uv"), savedUV);
});
