import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { BLOCK_GLASS, BLOCK_STICKERS } from "./presets.ts";

globalThis.window = { location: { search: "" } };
const { blockScene } = await import("./scene.ts");

const publicRoot = new URL("../../../public/", import.meta.url);

test("方砖贴纸层配置正反双面剔除、法线翻转和深度写入", () => {
  assert.deepEqual(
    BLOCK_STICKERS.map(({ textureSide, config }) => [
      textureSide,
      config.cullMode,
      config.normalFlip,
      config.zWrite
    ]),
    [
      ["front", 2, 0, 1],
      ["front", 1, 1, 1],
      ["back", 2, 0, 1],
      ["back", 1, 1, 1]
    ]
  );
});

test("横竖方砖共享模型保留几何尺寸、三层网格和各自的相机", async () => {
  for (const id of ["cube-001", "cube-002"]) {
    const wide = id === "cube-001";
    const glb = await readFile(new URL(`assets/acrylic-block/${id}.glb`, publicRoot));
    const model = JSON.parse(glb.toString("utf8", 20, 20 + glb.readUInt32LE(12)));
    assert.deepEqual(model.nodes.map((node) => node.name.split("_").at(-1)).sort(), ["Back", "Circle", "Face"]);
    const edge = model.nodes.find((node) => node.name.endsWith("_Circle"));
    const { attributes } = model.meshes[edge.mesh].primitives[0];
    const { min, max } = model.accessors[attributes.POSITION];
    assert.deepEqual(max.map((v, i) => Math.round((v - min[i]) * 100)), wide ? [150, 100, 15] : [100, 150, 15]);
    assert.ok(attributes.TANGENT !== undefined && attributes.TEXCOORD_0 !== undefined);
    const scene = blockScene(id);
    assert.equal(scene.camera.rotationDegrees.x, wide ? 20 : 13);
    assert.equal(scene.autoRotate.initialYawDegrees, -31);
  }
});

test("方砖内外侧壁使用相反剔除和独立折射参数，透明层不写深度", () => {
  assert.deepEqual(
    BLOCK_GLASS.map(({ config }) => [
      config.renderQueue,
      config.cullMode,
      config.zWrite,
      config.refractionPower,
      config.refractionOpacity
    ]),
    [
      [2602, 1, 0, -0.19, 1],
      [2603, 2, 0, -0.002, 0.4]
    ]
  );
});
