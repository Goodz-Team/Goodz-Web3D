import assert from "node:assert/strict";
import test from "node:test";
import { angleSignalForDegrees, frameBlend, viewAngleSignal } from "./viewAngleFrame.ts";

test("horizontal signal preserves direction and normalizes the tangent", () => {
  assert.ok(Math.abs(angleSignalForDegrees(30) - 0.5) < 1e-12);
  assert.equal(viewAngleSignal([0, 0, 2], [-1, 0, 2], [3, 0, 0], 1), -0.5);
  assert.equal(viewAngleSignal([0, 0, 2], [1, 0, 2], [3, 0, 0], 1), 0.5);
  assert.equal(viewAngleSignal([0, 0, 2], [1, 0, 2], [3, 0, 0], 0), 0);
});

test("frame blend is smooth inside its thresholds and exact at either end", () => {
  const low = angleSignalForDegrees(11);
  const high = angleSignalForDegrees(13);
  assert.equal(frameBlend(0, low, high), 0);
  assert.equal(frameBlend(low, low, high), 0);
  assert.equal(frameBlend(0.25, 0, 1), 0.15625);
  assert.equal(frameBlend(high, low, high), 1);
  assert.equal(frameBlend(1, low, high), 1);
  assert.equal(frameBlend(0, low, low), 0);
  assert.equal(frameBlend(low, low, low), 1);
});
