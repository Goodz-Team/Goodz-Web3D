import assert from "node:assert/strict";
import test from "node:test";
import "@babylonjs/core/Engines/Extensions/engine.dynamicTexture.js";
import "@babylonjs/core/Materials/standardMaterial.js";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector.js";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder.js";
import { Scene } from "@babylonjs/core/scene.js";
import { createCanvas } from "canvas";
import { sheetGeometry } from "../apet/geometry.ts";
import { PRINT_75 } from "./profile.ts";
import { PRINT_PAPER, printPaperGeometry } from "./paper.ts";
import { createLensInk } from "./ink.ts";

test("75 线纸芯两面正向印刷，翻面后保持上下方向和圆角轮廓", () => {
  const data = printPaperGeometry();
  const { width, height, corner } = PRINT_75;
  const { thickness, bevel } = PRINT_PAPER;
  const plain = sheetGeometry(width, height, thickness, corner, bevel);
  assert.deepEqual(data.positions, plain.positions);
  assert.deepEqual(data.normals, plain.normals);
  assert.equal(data.indices.length, plain.indices.length);
  for (let i = 0; i < data.positions.length / 3; i++) {
    const back = data.normals[3 * i + 2] === -1;
    const u = plain.uvs[2 * i];
    assert.equal(data.uvs[2 * i], back ? 1 - u : u);
    assert.equal(data.uvs[2 * i + 1], plain.uvs[2 * i + 1]);
  }
});

test("75 线印刷卡拒绝缺少第二帧的印版", async () => {
  await assert.rejects(createLensInk(null, { second: null }), /两张尺寸一致/);
});

test("75 线双面成品翻转后柱镜方向一致，两面贴合纸芯、共用印版且总厚度不变", async t => {
  // 场景配置导入时会在 window 注册通用调试日志。
  globalThis.window = { location: { search: "" } };
  const { createPrintedCard } = await import("./printedCard.ts").finally(() => { delete globalThis.window; });
  const engine = new NullEngine();
  engine.getCaps().maxTextureSize = 2048;
  const scene = new Scene(engine);
  const previous = globalThis.document;
  globalThis.document = { createElement: () => createCanvas(1, 1) };
  t.after(() => {
    globalThis.document = previous;
    scene.dispose();
    engine.dispose();
  });

  const face = CreatePlane("face", {}, scene);
  const normal = RawTexture.CreateRGBATexture(new Uint8Array([128, 128, 255, 255]), 1, 1, scene);
  const frames = { front: createCanvas(127, 176), second: createCanvas(127, 176) };
  const meshes = [face];
  const uploads = t.mock.method(engine, "updateDynamicTexture");
  await createPrintedCard(scene, meshes, face, normal, normal, Vector4.Zero(), frames);
  const lens = scene.getMeshByName("apet-lens-75");
  const rear = scene.getMeshByName("apet-lens-75-back");
  const paper = scene.getMeshByName("paper-stock");
  assert.equal(face.isVisible, false);
  assert.deepEqual(meshes.filter(mesh => mesh.isVisible), [lens, rear, paper]);
  assert.equal(lens.geometry, rear.geometry);
  assert.equal(lens.material, rear.material);
  for (const part of [lens, rear, paper]) {
    assert.equal(part.parent, face);
    part.computeWorldMatrix(true);
  }
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);
  const frontBox = lens.getBoundingInfo().boundingBox;
  const backBox = rear.getBoundingInfo().boundingBox;
  const core = paper.getBoundingInfo().boundingBox;
  near(frontBox.minimumWorld.z, core.maximumWorld.z);
  near(backBox.maximumWorld.z, core.minimumWorld.z);
  near(frontBox.maximumWorld.z - backBox.minimumWorld.z, 0.85);
  // 比较偏离中轴和中心高度的点，可以同时识别镜像、上下颠倒和深度错误。
  const point = new Vector3(17, -30, PRINT_75.thickness / 2);
  const frontPoint = Vector3.TransformCoordinates(point, lens.getWorldMatrix());
  face.rotation.y = Math.PI;
  const backPoint = Vector3.TransformCoordinates(point, rear.computeWorldMatrix(true));
  assert.ok(backPoint.equalsWithEpsilon(frontPoint, 1e-6));
  assert.equal(frontBox.extendSize.x * 2, 63.5);
  assert.equal(frontBox.extendSize.y * 2, 88);
  assert.equal(PRINT_75.ior, 1.57);
  assert.equal(PRINT_75.pitch, 25.4 / 75);
  const plate = scene.getTextureByName("ink-75");
  assert.equal(plate.wrapU, Texture.CLAMP_ADDRESSMODE);
  assert.equal(plate.wrapV, Texture.CLAMP_ADDRESSMODE);
  assert.ok(lens.material.hasTexture(plate));
  assert.ok(paper.material.hasTexture(plate));
  assert.equal(scene.textures.filter(texture => texture.name === "ink-75").length, 1);

  // 模拟 WebGL 恢复重建纹理。两次上传应使用同一印版和相同的 Y 轴方向。
  scene._rebuildTextures();
  const plateUploads = uploads.mock.calls.filter(call => call.arguments[0] === plate.getInternalTexture());
  assert.equal(plateUploads.length, 2);
  assert.equal(plateUploads[0].arguments[1], plateUploads[1].arguments[1]);
  assert.equal(plateUploads[0].arguments[2], plateUploads[1].arguments[2]);
});
