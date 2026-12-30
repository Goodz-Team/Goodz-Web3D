import assert from "node:assert/strict";
import test from "node:test";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture.js";
import { Scene } from "@babylonjs/core/scene.js";
import { createApetSheet, APET_CLEAR, APET_SIZE } from "./index.ts";

function createScene(t) {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  t.after(() => {
    scene.dispose();
    engine.dispose();
  });
  return scene;
}

function assertDimensions(sheet, width, height, corner, thickness) {
  assert.equal(sheet.thickness, thickness);
  const { minimum, maximum } = sheet.mesh.getBoundingInfo().boundingBox;
  for (const [axis, size] of [["x", width], ["y", height], ["z", thickness]]) {
    assert.ok(Math.abs(minimum[axis] + size / 2) < 1e-6);
    assert.ok(Math.abs(maximum[axis] - size / 2) < 1e-6);
  }
  // 片内光程使用着色器里的实际厚度，必须与几何同步。
  assert.deepEqual(sheet.shader.serialize().vectors4.dimensions, [width, height, corner, thickness]);
}

test("两张 APET 片独立调厚，包围盒、光程和各自的宽高保持一致", t => {
  const scene = createScene(t);
  const a = createApetSheet(scene, { name: "a" });
  const b = createApetSheet(scene, {
    name: "b", width: 90, height: 60, corner: 3, profile: { thickness: 0.8, ior: 1.55 }
  });
  assert.notEqual(a.mesh, b.mesh);
  assert.notEqual(a.shader, b.shader);
  assert.equal(a.mesh.material, a.shader);
  assert.equal(b.mesh.material, b.shader);
  assert.equal(a.shader.serialize().floats.ior, APET_CLEAR.ior);
  assert.equal(b.shader.serialize().floats.ior, 1.55);
  assert.deepEqual(APET_SIZE, { width: 88, height: 63.5, corner: 2.1 });
  assertDimensions(a, 88, 63.5, 2.1, 0.65);
  assertDimensions(b, 90, 60, 3, 0.8);
  const mesh = a.mesh;
  const shader = a.shader;
  const initialNormals = Float32Array.from(mesh.getVerticesData("normal"));
  const initialUvs = Float32Array.from(mesh.getVerticesData("uv"));
  for (const mm of [1.2, 0.2, APET_CLEAR.thickness]) {
    a.setThickness(mm);
    assert.equal(a.mesh, mesh);
    assert.equal(a.shader, shader);
    assert.deepEqual(Float32Array.from(mesh.getVerticesData("normal")), initialNormals);
    assert.deepEqual(Float32Array.from(mesh.getVerticesData("uv")), initialUvs);
    assertDimensions(a, 88, 63.5, 2.1, mm);
    assertDimensions(b, 90, 60, 3, 0.8);
  }
  assert.equal(scene.meshes.length, 2);
});

test("默认可透见不透明场景中的物体，透明宿主或自定义背景走单次合成", t => {
  const scene = createScene(t);
  const sheet = createApetSheet(scene);
  assert.ok(sheet.shader.needAlphaBlending());
  const board = createApetSheet(scene, { surroundings: {
    background: "vec4 apetBackground(vec3 p,vec3 d){return vec4(1.0);}"
  } });
  assert.equal(board.shader.needAlphaBlending(), false);
  scene.clearColor.a = 0;
  assert.equal(createApetSheet(scene).shader.needAlphaBlending(), false);
});

test("无效光学参数、厚度或轮廓尺寸不会在场景中留下资源", t => {
  const scene = createScene(t);
  for (const options of [
    { profile: { ior: 1 } }, { profile: { absorption: -1 } },
    { profile: { thickness: NaN } }, { profile: { thickness: 0.2, bevel: 0.1 } },
    { width: 0 }, { height: Infinity }, { width: 40, corner: 20 },
    { corner: APET_CLEAR.bevel }
  ]) {
    assert.throws(() => createApetSheet(scene, options), RangeError);
    assert.equal(scene.meshes.length, 0);
    assert.equal(scene.geometries.length, 0);
    assert.equal(scene.materials.length, 0);
  }
});

test("非法厚度不会改变已创建片材，之后仍能正常调厚", t => {
  const scene = createScene(t);
  const sheet = createApetSheet(scene, { width: 60, height: 90, corner: 2, profile: { bevel: 0.08 } });
  sheet.setThickness(0.5);
  for (const mm of [NaN, Infinity, -0.1, 0, 0.16]) {
    assert.throws(() => sheet.setThickness(mm), RangeError);
    assertDimensions(sheet, 60, 90, 2, 0.5);
  }
  sheet.setThickness(0.2);
  assertDimensions(sheet, 60, 90, 2, 0.2);
  assert.equal(scene.meshes.length, 1);
});

test("释放 APET 片会移除网格和着色器，保留调用方共享的微法线纹理", t => {
  const scene = createScene(t);
  const pixels = new Uint8Array([128, 128, 255, 255]);
  const microNormal = RawTexture.CreateRGBATexture(pixels, 1, 1, scene, false);
  const internal = microNormal.getInternalTexture();
  const a = createApetSheet(scene, { microNormal });
  const b = createApetSheet(scene, { microNormal });
  assert.ok(a.shader.hasTexture(microNormal));
  let shaderDisposed = false;
  a.shader.onDisposeObservable.add(() => { shaderDisposed = true; });
  a.dispose();
  assert.ok(a.mesh.isDisposed());
  assert.ok(shaderDisposed);
  assert.ok(!scene.meshes.includes(a.mesh));
  assert.ok(!scene.materials.includes(a.shader));
  assert.ok(!b.mesh.isDisposed());
  assert.ok(b.shader.hasTexture(microNormal));
  b.dispose();
  assert.ok(scene.textures.includes(microNormal));
  assert.equal(microNormal.getInternalTexture(), internal);
  microNormal.dispose();
  assert.ok(!scene.textures.includes(microNormal));
});
