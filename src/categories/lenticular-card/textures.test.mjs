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

test("75 线双变到四变按原始顺序返回全部原画并保留取景参数", async t => {
  const urls = ["plateA", "plateB", "plateC", "plateD"];
  mockImages(t, Object.fromEntries(urls.map(url => [url, [1500, 2048]])));
  for (const count of [2, 3, 4]) {
    const frameTextureUrls = urls.slice(0, count);
    const result = await loadLenticularFrames({ kind: "print", frameTextureUrls, artworkCenterY: 0.3 });
    assert.equal(result.kind, "print");
    assert.equal(result.artworkCenterY, 0.3);
    assert.deepEqual(result.frames.map(frame => frame.url), frameTextureUrls);
  }
});

test("75 线印版逐帧报告缺图、尺寸不符、超限和加载错误", async t => {
  mockImages(t, {
    printA: [750, 1039], printB: [750, 1039], printC: [750, 1039],
    mismatch: [750, 1040], wider: [751, 1039], tooLarge: [750, 2049]
  });
  const load = (...frameTextureUrls) => loadLenticularFrames({ kind: "print", frameTextureUrls });
  await assert.rejects(load("printA"), /frame_textures\[0\]/);
  await assert.rejects(load("printA", "printB", "", "printD"), /frame_textures\[1\]/);
  await assert.rejects(load("printA", "mismatch"), /frame_textures\[0\].*尺寸一致/);
  await assert.rejects(load("printA", "printB", "wider"), /frame_textures\[1\].*尺寸一致/);
  await assert.rejects(load("printA", "printB", "printC", "tooLarge"), {
    name: "ImageDimensionLimitError", label: "光栅卡第 4 帧（frame_textures[2]）", maxEdge: 2048
  });
  await assert.rejects(load("printA", "printB", "printC", "brokenPrint"), /frame_textures\[2\].*HTTP 404/);
  const corsError = new TypeError("Failed to fetch");
  globalThis.fetch = async () => { throw corsError; };
  await assert.rejects(load("printA", "corsPrint"), (error) => error.cause === corsError);
});

test("四变卡取消等待不影响另一张共享原画的卡", async t => {
  const pending = Promise.withResolvers();
  mockImages(t, { a: [80, 120], b: [80, 120], c: pending.promise, d: [80, 120] });
  const item = { kind: "print", frameTextureUrls: ["a", "b", "c", "d"] };
  const controller = new AbortController();
  const cancelled = loadLenticularFrames(item, controller.signal);
  const active = loadLenticularFrames(item);
  controller.abort();
  await assert.rejects(cancelled, { name: "AbortError" });
  pending.resolve([80, 120]);
  assert.deepEqual((await active).frames.map(frame => frame.url), item.frameTextureUrls);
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
