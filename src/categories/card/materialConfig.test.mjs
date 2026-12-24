import assert from "node:assert/strict";
import test from "node:test";
import { loadCardMaterialConfig } from "./materialConfig.ts";

test("one cancelled card config waiter does not cancel another viewer using the same URL", async () => {
  const originalFetch = globalThis.fetch;
  let resolveFetch;
  let fetchCount = 0;
  globalThis.fetch = async () => {
    fetchCount += 1;
    return new Promise((resolve) => { resolveFetch = resolve; });
  };
  const resolve = (path) => `https://viewer.example/${path}`;

  try {
    const controller = new AbortController();
    const cancelled = loadCardMaterialConfig(resolve, controller.signal);
    const active = loadCardMaterialConfig(resolve);
    controller.abort();

    const rejection = assert.rejects(cancelled, { name: "AbortError" });
    resolveFetch(new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } }));
    await rejection;
    assert.deepEqual(await active, []);
    assert.equal(fetchCount, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
