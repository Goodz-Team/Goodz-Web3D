import assert from "node:assert/strict";
import test from "node:test";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { applyCardCompositionUniforms } from "./materialUniforms.ts";

function createMaterial() {
  const floats = new Map();
  return {
    floats,
    setColor3() {},
    setFloat(name, value) { floats.set(name, value); }
  };
}

const config = {
  lightColor: new Color3(1, 1, 1),
  allLightPower: 1,
  defaultLightPower: 1,
  lightMainLerp: 0
};

test("card composition uses the owning viewer post-processing state", () => {
  const linearMaterial = createMaterial();
  const srgbMaterial = createMaterial();

  applyCardCompositionUniforms(linearMaterial, config, { linearOutputActive: true });
  applyCardCompositionUniforms(srgbMaterial, config, { linearOutputActive: false });

  assert.equal(linearMaterial.floats.get("outputLinear"), 1);
  assert.equal(srgbMaterial.floats.get("outputLinear"), 0);
});
