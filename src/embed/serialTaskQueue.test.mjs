import assert from "node:assert/strict";
import test from "node:test";
import { createSerialTaskQueue } from "./serialTaskQueue.ts";

test("serial task queue runs tasks one at a time in call order", async () => {
  const enqueue = createSerialTaskQueue();
  let active = 0;
  let maxActive = 0;
  let releaseFirst;
  const first = enqueue(async () => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise((resolve) => { releaseFirst = resolve; });
    active -= 1;
    return "first";
  });
  const second = enqueue(async () => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    active -= 1;
    return "second";
  });

  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(maxActive, 1);
  releaseFirst();
  assert.deepEqual(await Promise.all([first, second]), ["first", "second"]);
  assert.equal(maxActive, 1);
});

test("serial task queue continues after an aborted or failed task", async () => {
  const enqueue = createSerialTaskQueue();
  const first = enqueue(async () => {
    throw new DOMException("Cancelled", "AbortError");
  });
  const second = enqueue(async () => "completed");

  await assert.rejects(first, { name: "AbortError" });
  assert.equal(await second, "completed");
});
