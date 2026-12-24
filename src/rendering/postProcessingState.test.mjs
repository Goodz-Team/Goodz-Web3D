import assert from "node:assert/strict";
import test from "node:test";
import {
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
