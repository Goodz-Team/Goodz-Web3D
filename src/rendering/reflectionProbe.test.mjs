import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { InternalTexture, InternalTextureSource } from "@babylonjs/core/Materials/Textures/internalTexture.js";
import { Observable } from "@babylonjs/core/Misc/observable.js";
import { Scene } from "@babylonjs/core/scene.js";
import { warmupShaderMaterials } from "../runtime/shaderWarmup.ts";

globalThis.window = { location: { search: "" }, removeEventListener() {} };
globalThis.Element = class {}; // Browser type used by the fallback warning logger.
// Use the same module instance as the TypeScript loader for the prefilter stub.
const { HDRFiltering } = createRequire(import.meta.url)("@babylonjs/core/Materials/Textures/Filtering/hdrFiltering.js");
const { createUnityReflectionProbe } = await import("./reflectionProbe.ts");

function probeFixture(t) {
  const engine = new NullEngine();
  Object.defineProperty(engine, "webGLVersion", { value: 2 });
  const scene = new Scene(engine);
  t.after(() => {
    scene.dispose();
    engine.dispose();
  });
  const faces = Array.from({ length: 6 }, () => new Float32Array(4));
  const prefetchedData = Promise.resolve({ faceSize: 1, preparedCube: { faces, uploadInvertY: false } });
  engine.createRawCubeTexture = (data, size, format, type) => {
    assert.equal(data, faces);
    assert.equal(type, Constants.TEXTURETYPE_FLOAT);
    const cube = new InternalTexture(engine, InternalTextureSource.CubeRaw);
    return Object.assign(cube, { type, format, width: size, height: size, isCube: true, _bufferViewArray: data });
  };
  return { engine, scene, prefetchedData };
}

test("context restoration uploads float probe faces before rebuilding HDR reflections", async t => {
  const { engine, scene, prefetchedData } = probeFixture(t);
  const filter = t.mock.method(HDRFiltering.prototype, "prefilter", async texture => {
    texture.getInternalTexture().type = Constants.TEXTURETYPE_HALF_FLOAT;
  });
  for (const [disableHdrPrefilter, deferPrefilter] of [[true, "warmup"], [false, false], [false, true], [false, "warmup"]]) {
    filter.mock.resetCalls();
    const { texture, prefilterMode, warmupPrefilter } = await createUnityReflectionProbe(scene, {
      enabled: true, disableHdrPrefilter, prefetchedData, deferPrefilter
    });
    assert.equal(prefilterMode, disableHdrPrefilter ? "generated-mips" : "hdr-filtering");
    if (!disableHdrPrefilter && deferPrefilter === "warmup") {
      assert.equal(filter.mock.callCount(), 0);
      assert.equal(texture.getInternalTexture().type, Constants.TEXTURETYPE_FLOAT);
      await warmupPrefilter();
    } else {
      assert.equal(warmupPrefilter, undefined);
    }
    assert.equal(filter.mock.callCount(), disableHdrPrefilter ? 0 : 1);
    const cube = texture.getInternalTexture();
    for (let pass = 0; pass < 2; pass++) {
      engine.onContextLostObservable.notifyObservers(engine);
      assert.equal(engine.getLoadedTexturesCache().filter(t => t === cube).length, 1);
      cube._rebuild();
      engine.onContextRestoredObservable.notifyObservers(engine);
      assert.equal(cube.type, disableHdrPrefilter ? Constants.TEXTURETYPE_FLOAT : Constants.TEXTURETYPE_HALF_FLOAT);
    }
    texture.dispose();
    engine.onContextRestoredObservable.notifyObservers(engine);
    assert.equal(filter.mock.callCount(), disableHdrPrefilter ? 0 : 3);
  }
});

test("a failed HDR effect releases its resources and warmup continues with the original cube", { timeout: 3000 }, async t => {
  const { engine, scene, prefetchedData } = probeFixture(t);
  const effect = {
    onErrorObservable: new Observable(),
    getCompilationError: () => "HDR compilation failed"
  };
  const renderer = { dispose: t.mock.fn() };
  const wrapper = { effect, dispose: t.mock.fn() };
  engine.areAllEffectsReady = () => wrapper.dispose.mock.callCount() === 1;
  const filter = t.mock.method(HDRFiltering.prototype, "prefilter", function () {
    this._effectRenderer = renderer;
    this._effectWrapper = wrapper;
    // Babylon reports compile errors via both observables. Its success-only promise stays pending.
    queueMicrotask(() => {
      effect.onErrorObservable.notifyObservers(effect);
      engine.onEffectErrorObservable.notifyObservers({ effect, errors: effect.getCompilationError() });
    });
    return new Promise(() => {});
  });
  const probe = await createUnityReflectionProbe(scene, { enabled: true, prefetchedData, deferPrefilter: "warmup" });
  const cube = probe.texture.getInternalTexture();
  await warmupShaderMaterials(engine, [], probe.warmupPrefilter);
  assert.equal(probe.prefilterMode, "generated-mips");
  assert.equal(probe.texture.getInternalTexture(), cube);
  assert.equal(cube.type, Constants.TEXTURETYPE_FLOAT);
  assert.equal(renderer.dispose.mock.callCount(), 1);
  assert.equal(wrapper.dispose.mock.callCount(), 1);
  assert.equal(effect.onErrorObservable.hasObservers(), false);
  engine.onContextLostObservable.notifyObservers(engine);
  cube._rebuild();
  engine.onContextRestoredObservable.notifyObservers(engine);
  assert.equal(filter.mock.callCount(), 1);
});

test("HDR setup failure releases the renderer even if the effect was never created", async t => {
  const { engine, scene, prefetchedData } = probeFixture(t);
  const probe = await createUnityReflectionProbe(scene, { enabled: true, prefetchedData, deferPrefilter: "warmup" });
  const renderer = { dispose: t.mock.fn() };
  t.mock.method(HDRFiltering.prototype, "prefilter", async function () {
    this._effectRenderer = renderer;
    throw new Error("Cannot create effect");
  });
  await warmupShaderMaterials(engine, [], probe.warmupPrefilter);
  assert.equal(probe.prefilterMode, "generated-mips");
  assert.equal(renderer.dispose.mock.callCount(), 1);
});
