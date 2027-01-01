import assert from "node:assert/strict";
import test from "node:test";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { Scene } from "@babylonjs/core/scene.js";
import { createAcrylicGrabTexture } from "./grabScreen.ts";
import { ACRYLIC_GRAB_RENDERING_GROUP } from "../layers/layers.ts";

test("the glass background ignores shadow maps but still runs for color targets", (t) => {
  const headless = new NullEngine();
  const scene = new Scene(headless);
  t.after(() => headless.dispose());
  const engine = { currentRenderPassId: 7, getRenderWidth: () => 256, getRenderHeight: () => 256 };
  const texture = createAcrylicGrabTexture(scene, engine);
  const read = t.mock.method(texture, "getInternalTexture");
  const shadow = { getShadowMap: () => ({ renderPassIds: [6, 7] }) };
  const light = { getShadowGenerator: () => shadow };
  scene.lights.push(light);
  const frame = () => scene.onAfterRenderingGroupObservable.notifyObservers({
    renderingGroupId: ACRYLIC_GRAB_RENDERING_GROUP, camera: scene.activeCamera
  });
  try {
    frame();
    assert.equal(read.mock.callCount(), 0);
    engine.currentRenderPassId = 8;
    frame();
    assert.equal(read.mock.callCount(), 1);
  } finally {
    scene.lights.pop();
  }
});
