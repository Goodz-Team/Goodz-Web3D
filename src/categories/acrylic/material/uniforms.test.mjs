import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";

globalThis.window = { location: { search: "" } };
const { updateAcrylicRuntimeUniforms } = await import("./uniforms.ts");

function createMaterial() {
  const floats = new Map();
  return {
    floats,
    setVector3() {},
    setFloat(name, value) { floats.set(name, value); }
  };
}

test("acrylic runtime uniforms use the owning viewer post-processing state", () => {
  const linearMaterial = createMaterial();
  const srgbMaterial = createMaterial();

  updateAcrylicRuntimeUniforms(linearMaterial, Vector3.Zero(), { linearOutputActive: true });
  updateAcrylicRuntimeUniforms(srgbMaterial, Vector3.Zero(), { linearOutputActive: false });

  assert.equal(linearMaterial.floats.get("outputLinear"), 1);
  assert.equal(srgbMaterial.floats.get("outputLinear"), 0);
});
