import assert from "node:assert/strict";
import test from "node:test";
import { Camera } from "@babylonjs/core/Cameras/camera.js";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import "@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent.js";
import { Scene } from "@babylonjs/core/scene.js";
import {
  applyUnityPostProcessing,
  createUnityPostRuntimeState,
  unityPostBloomAlphaMask,
  unityPostOutputLinear
} from "./postProcessing.ts";

test("post-processing runtime state keeps each viewer output mode independent", () => {
  const enabled = createUnityPostRuntimeState(true);
  const disabled = createUnityPostRuntimeState(false);
  const linear = { ...enabled, linearOutputActive: true };

  assert.equal(unityPostOutputLinear(enabled), 0);
  assert.equal(unityPostBloomAlphaMask(enabled), 1);
  assert.equal(unityPostOutputLinear(linear), 1);
  assert.equal(unityPostBloomAlphaMask(disabled), 0);
});

function buildPipeline(t, { search = "", ...options } = {}) {
  const engine = new NullEngine();
  Object.defineProperty(engine, "webGLVersion", { value: 2 });
  engine.getCaps().maxMSAASamples = 4;
  engine._features.supportMSAA = true;
  // Test the actual pass and texture allocation without loading GPU shader sources in Node.
  engine.createEffect = () => null;
  const scene = new Scene(engine);
  const camera = new Camera("test", Vector3.Zero(), scene);
  t.after(() => {
    scene.dispose();
    engine.dispose();
  });

  const previous = globalThis.window;
  try {
    globalThis.window = { location: { search } };
    const state = applyUnityPostProcessing(scene, camera, engine, { lensDirtScale: 1, ...options });
    const passes = scene.postProcesses.map(pass => pass.name);
    return { state, passes, samples: scene.postProcesses[0].samples, textures: scene.textures.length };
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
}

test("zero bloom skips the pyramid and dirt texture, retaining color grading, MSAA and FXAA", t => {
  const { state, passes, samples, textures } = buildPipeline(t, {
    bloom: { intensity: 0, dirtTextureUrl: "unused.webp" },
    liftGammaGain: { gamma: 0 },
    msaaSamples: 4,
    fxaaEnabled: true
  });
  assert.deepEqual(passes, ["unity-post-scene-copy", "unity-lift-gamma-gain", "unity-post-fxaa"]);
  assert.equal(samples, 4);
  assert.equal(textures, 0);
  assert.equal(unityPostOutputLinear(state), 1);
  assert.equal(unityPostBloomAlphaMask(state), 0);
});

test("bloom uses effective intensity and the debug toggle before allocating any textures", t => {
  for (const options of [{}, { bloom: { intensity: 0 }, search: "?bloomIntensity=1" }]) {
    const { state, passes, textures } = buildPipeline(t, options);
    assert.ok(passes.includes("unity-bloom-prefilter"));
    assert.ok(passes.includes("unity-bloom-merge"));
    assert.equal(textures, 1);
    assert.equal(unityPostBloomAlphaMask(state), 1);
  }
  for (const search of ["?bloomIntensity=0", "?unityPostDebug=1&unityBloom=0&bloomIntensity=2"]) {
    const { state, passes, textures } = buildPipeline(t, { search });
    assert.deepEqual(passes, ["unity-post-scene-copy", "unity-lift-gamma-gain"]);
    assert.equal(textures, 0);
    assert.equal(unityPostBloomAlphaMask(state), 0);
  }
});

test("zero bloom retains the linear-to-sRGB resolve when grading is disabled", t => {
  const { state, passes } = buildPipeline(t, {
    bloom: { intensity: 0 },
    search: "?unityPostDebug=1&unityLiftGammaGain=0"
  });
  assert.deepEqual(passes, ["unity-post-scene-copy", "unity-post-final-resolve"]);
  assert.equal(unityPostOutputLinear(state), 1);
});
