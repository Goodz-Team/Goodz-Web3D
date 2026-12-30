import assert from "node:assert/strict";
import test from "node:test";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera.js";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Scene } from "@babylonjs/core/scene.js";
import { createUnityCardBagShadowSystem } from "./unityShadows.ts";

test("shadow maps respect both GPU limits and the viewer opt-out", t => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  t.after(() => {
    scene.dispose();
    engine.dispose();
  });
  const camera = new FreeCamera("camera", Vector3.Zero(), scene);
  for (const [maxTextureSize, maxRenderTextureSize, expected] of [
    [8192, 8192, 4096], [2048, 4096, 2048], [4096, 1024, 1024]
  ]) {
    Object.assign(engine.getCaps(), { maxTextureSize, maxRenderTextureSize });
    const keyLight = new DirectionalLight("key", Vector3.Down(), scene);
    const violetLight = new DirectionalLight("violet", Vector3.Down(), scene);
    const lights = { scene, camera, keyLight, violetLight };
    const off = createUnityCardBagShadowSystem({ ...lights, enabled: false });
    assert.equal(off.getDebugState().keyMapSize, 0);
    assert.equal(keyLight.getShadowGenerator(camera), null);
    assert.equal(violetLight.getShadowGenerator(camera), null);

    const on = createUnityCardBagShadowSystem({ ...lights, enabled: true });
    assert.equal(on.binding.key.texture.getSize().width, expected);
    assert.equal(on.binding.key.texelSize.x, 1 / expected);
    assert.equal(on.getDebugState().keyMapSize, expected);
    assert.equal(on.binding.violet.texture.getSize().width, 512);
  }
});
