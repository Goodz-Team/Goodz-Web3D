import assert from "node:assert/strict";
import test from "node:test";
import { importModelWithOptionalObjLoader } from "./modelLoader.ts";

test("GLB import does not load the OBJ plugin", async () => {
  const calls = [];
  const scene = {};
  const result = await importModelWithOptionalObjLoader(
    "model.glb",
    scene,
    ".glb",
    async (...args) => {
      calls.push(["import", ...args]);
      return { meshes: [] };
    },
    async () => { calls.push(["obj"]); }
  );

  assert.deepEqual(result, { meshes: [] });
  assert.deepEqual(calls, [["import", "model.glb", scene, { pluginExtension: ".glb" }]]);
});

test("OBJ plugin registration completes before OBJ model import", async () => {
  const calls = [];
  const scene = {};
  await importModelWithOptionalObjLoader(
    "model.obj",
    scene,
    ".obj",
    async (...args) => {
      calls.push(["import", ...args]);
      return { meshes: [] };
    },
    async () => { calls.push(["obj"]); }
  );

  assert.deepEqual(calls, [
    ["obj"],
    ["import", "model.obj", scene, { pluginExtension: ".obj" }]
  ]);
});
