import assert from "node:assert/strict";
import test from "node:test";
import { disposeBabylonRuntimeResourcesAfterModelImport } from "./viewerResourceLifecycle.ts";

test("initialization disposal waits for a late model import before releasing the scene", async () => {
  let settleModel;
  const modelImport = new Promise((resolve) => { settleModel = resolve; });
  const events = [];
  const disposal = disposeBabylonRuntimeResourcesAfterModelImport({
    modelImport,
    engine: {
      stopRenderLoop() { events.push("stop-render-loop"); },
      dispose() { events.push("engine-disposed"); }
    },
    scene: { dispose() { events.push("scene-disposed"); } }
  });

  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(events, []);
  settleModel();
  await disposal;
  assert.deepEqual(events, ["stop-render-loop", "scene-disposed", "engine-disposed"]);
});
