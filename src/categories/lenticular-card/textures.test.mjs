import assert from "node:assert/strict";
import test from "node:test";
import { loadLenticularFrames } from "./textures.ts";

function mockImages(t, sizes) {
  const originalImage = globalThis.Image;
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.Image = originalImage;
    globalThis.fetch = originalFetch;
  });
  globalThis.fetch = async () => new Response(null, { status: 404 });
  globalThis.Image = class {
    set src(url) {
      this.url = url;
      Promise.resolve(sizes[url]).then((size) => {
        if (!size) return this.onerror();
        [this.naturalWidth, this.naturalHeight] = size;
        this.onload();
      });
    }
  };
}

test("两张正图都允许长边达到 2048 像素", async (t) => {
  mockImages(t, { primary: [1500, 2048], alternate: [1500, 2048] });
  const frames = await loadLenticularFrames({ frontTextureUrl: "primary", secondTextureUrl: "alternate" });
  assert.equal(frames.front.url, "primary");
  assert.equal(frames.second.url, "alternate");
});

test("附加帧缺失、加载失败、超限、宽高不一致均回退主图", async (t) => {
  mockImages(t, { front: [750, 1039], wide: [751, 1039], short: [750, 1038], huge: [750, 2049] });
  for (const secondTextureUrl of [undefined, "missing", "wide", "short", "huge"]) {
    const frames = await loadLenticularFrames({ frontTextureUrl: "front", secondTextureUrl });
    assert.equal(frames.front.url, "front");
    assert.equal(frames.second, null);
  }
});

test("75 线印版区分第二帧缺失、尺寸不符、超限和加载错误", async (t) => {
  mockImages(t, { printA: [750, 1039], printB: [750, 1039], mismatch: [750, 1040], tooLarge: [750, 2049] });
  const load = (secondTextureUrl) => loadLenticularFrames({ kind: "print", frontTextureUrl: "printA", secondTextureUrl });
  assert.equal((await load("printB")).second.url, "printB");
  await assert.rejects(load(""), /缺少第二帧/);
  await assert.rejects(load("mismatch"), /尺寸一致/);
  await assert.rejects(load("tooLarge"), { name: "ImageDimensionLimitError", label: "光栅卡第二帧", maxEdge: 2048 });
  await assert.rejects(load("brokenPrint"), /HTTP 404/);
  const corsError = new TypeError("Failed to fetch");
  globalThis.fetch = async () => { throw corsError; };
  await assert.rejects(load("corsPrint"), (error) => error === corsError);
});

test("主图缺失、加载失败或超限时保留原错误", async (t) => {
  mockImages(t, { oversized: [2049, 1039] });
  await assert.rejects(loadLenticularFrames({ frontTextureUrl: "" }), /缺少正面主图/);
  await assert.rejects(loadLenticularFrames({ frontTextureUrl: "broken" }), /HTTP 404/);
  await assert.rejects(loadLenticularFrames({ frontTextureUrl: "oversized" }), { name: "ImageDimensionLimitError" });
});

test("附加帧的请求被取消时向上传递取消错误", async (t) => {
  mockImages(t, { initial: [750, 1039] });
  globalThis.fetch = async () => { throw new DOMException("Cancelled", "AbortError"); };
  await assert.rejects(
    loadLenticularFrames({ frontTextureUrl: "initial", secondTextureUrl: "cancelled" }),
    { name: "AbortError" }
  );
});

test("取消不会降级成单帧，也不会中断另一个查看器的共享加载", async (t) => {
  const pending = Promise.withResolvers();
  mockImages(t, { first: [750, 1039], delayed: pending.promise });
  const item = { frontTextureUrl: "first", secondTextureUrl: "delayed" };
  const controller = new AbortController();
  const cancelled = loadLenticularFrames(item, controller.signal);
  const active = loadLenticularFrames(item);
  controller.abort();
  await assert.rejects(cancelled, { name: "AbortError" });
  await assert.rejects(loadLenticularFrames(item, controller.signal), { name: "AbortError" });
  pending.resolve([750, 1039]);
  assert.equal((await active).second.url, "delayed");
});
