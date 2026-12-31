import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { createRequire } from "node:module";
import test from "node:test";
import { Observable } from "@babylonjs/core/Misc/observable.js";
import {
  disableBabylonParallelShaderCompilation, getParallelShaderCompileScope
} from "../platform/babylonShaderCompileGuard.ts";
import { warmupShaderMaterials } from "./shaderWarmup.ts";

const { getStateObject } = createRequire(import.meta.url)("@babylonjs/core/Engines/thinEngine.functions.js");

function fixture() {
  const ext = { COMPLETION_STATUS_KHR: 0x91b1 };
  const caps = { parallelShaderCompile: ext };
  const canvas = { isConnected: true };
  const gl = {
    getExtension: name => name === "KHR_parallel_shader_compile" ? ext : null,
    isContextLost: () => false
  };
  const engine = {
    _gl: gl,
    getCaps: () => caps,
    getRenderingCanvas: () => canvas,
    areAllEffectsReady: () => true,
    onEffectErrorObservable: new Observable(),
    onContextLostObservable: new Observable()
  };
  disableBabylonParallelShaderCompilation(engine);
  const state = getStateObject(gl);
  const controller = new AbortController();
  const scope = getParallelShaderCompileScope(engine);
  const run = (meshes, filter) => scope(() => warmupShaderMaterials(engine, meshes, filter, controller.signal));
  const checkCleanup = () => {
    assert.equal(caps.parallelShaderCompile, undefined);
    assert.equal(state.parallelShaderCompile, undefined);
    assert.equal(state.disableParallelShaderCompile, true);
    assert.equal(engine.onEffectErrorObservable.hasObservers(), false);
    assert.equal(engine.onContextLostObservable.hasObservers(), false);
    assert.deepEqual(getEventListeners(controller.signal, "abort"), []);
  };
  return { caps, gl, canvas, engine, ext, state, controller, run, checkCleanup };
}

function mesh(isReady) {
  return {
    isVisible: true, isEnabled: () => true, getTotalVertices: () => 3, subMeshes: [{}],
    material: { isReadyForSubMesh: isReady, getActiveTextures: () => [] }
  };
}

test("no WebGL or KHR leaves the original first-frame path intact", () => {
  const { engine, gl, checkCleanup } = fixture();
  gl.getExtension = () => null;
  assert.equal(getParallelShaderCompileScope(engine), undefined);
  assert.equal(getParallelShaderCompileScope({}), undefined);
  checkCleanup();
});

test("warmup submits all visible shaders together, waits for HDR and pending effects, then restores the guard", async () => {
  const { run, caps, state, ext, engine, checkCleanup } = fixture();
  const order = [];
  let filtered = false;
  let checks = 0;
  const lens = mesh((m, subMesh, instances) => {
    assert.equal(m, lens);
    assert.equal(subMesh, lens.subMeshes[0]);
    assert.equal(instances, false);
    assert.equal(state.parallelShaderCompile, ext);
    assert.equal(state.disableParallelShaderCompile, false);
    order.push("lens");
    return order.length > 2;
  });
  const paper = mesh(() => { order.push("paper"); return true; });
  const hidden = { ...mesh(() => assert.fail("hidden GLB")), isVisible: false };
  engine.areAllEffectsReady = () => {
    assert.ok(filtered);
    assert.equal(caps.parallelShaderCompile, ext);
    return ++checks === 2;
  };
  let finish;
  const pending = run([lens, hidden, paper], () => new Promise(resolve => {
    order.push("HDR");
    finish = () => { filtered = true; resolve(); };
  }));
  assert.deepEqual(order, ["HDR", "lens", "paper"]);
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(checks, 0);
  finish();
  await pending;
  assert.equal(checks, 2);
  checkCleanup();
});

test("abort, disposal, context loss, canvas removal and shader failure end pending warmup", async () => {
  for (const [interrupt, reason] of [
    [f => f.controller.abort(), { name: "AbortError" }],
    [f => { f.engine.isDisposed = true; }, /disposed/],
    [f => f.engine.onContextLostObservable.notifyObservers(f.engine), /context lost/],
    [f => { f.canvas.isConnected = false; }, /detached/],
    [f => f.engine.onEffectErrorObservable.notifyObservers({ errors: "bad program" }), /bad program/]
  ]) {
    const f = fixture();
    const pending = f.run([mesh(() => false)], () => new Promise(() => {}));
    interrupt(f);
    await assert.rejects(pending, reason);
    f.checkCleanup();
  }
});

test("missing textures and a stalled driver cannot leave the loader waiting forever", async t => {
  const f = fixture();
  const target = mesh(() => false);
  target.material.getActiveTextures = () => [{ loadingError: true, name: "ink" }];
  await assert.rejects(f.run([target]), /ink/);
  f.checkCleanup();
  let clock = 0;
  t.mock.method(performance, "now", () => clock);
  const pending = f.run([mesh(() => false)]);
  clock = 31_000;
  await assert.rejects(pending, /timed out/);
  f.checkCleanup();
});

test("handling an optional filter failure cannot hide a second shader error", async () => {
  const f = fixture();
  const optional = {};
  const pending = f.run([mesh(() => false)], async register => {
    register(optional);
    f.engine.onEffectErrorObservable.notifyObservers({ effect: {}, errors: "lens failed" });
    f.engine.onEffectErrorObservable.notifyObservers({ effect: optional, errors: "filter failed" });
  });
  await assert.rejects(pending, /lens failed/);
  f.checkCleanup();
});
