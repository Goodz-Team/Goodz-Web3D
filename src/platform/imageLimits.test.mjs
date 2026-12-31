import assert from "node:assert/strict";
import test from "node:test";
import { loadSharedImageElement, validateImageSourceLimits } from "./imageLimits.ts";

test("aborting validation releases the viewer before a shared image finishes loading", async (t) => {
  const originalImage = globalThis.Image;
  t.after(() => { globalThis.Image = originalImage; });
  const requests = [];
  globalThis.Image = class {
    set src(url) {
      this.url = url;
      requests.push(this);
    }
  };

  const source = { url: "https://viewer.example/pending.png" };
  const controller = new AbortController();
  const cancelled = validateImageSourceLimits([source], controller.signal);
  const active = validateImageSourceLimits([source]);
  controller.abort();
  const nextTurn = new Promise((resolve) => setImmediate(resolve));
  await assert.rejects(Promise.race([cancelled, nextTurn]), (error) => error === controller.signal.reason);

  assert.equal(requests.length, 1);
  const [image] = requests;
  image.naturalWidth = image.naturalHeight = 256;
  image.onload();
  await active;
  assert.equal(await loadSharedImageElement(source.url), image);
});

test("successful fallback image loading revokes its blob URL", async () => {
  const originalFetch = globalThis.fetch;
  const originalImage = globalThis.Image;
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  const revoked = [];

  class FakeImage {
    set src(value) {
      if (value.startsWith("blob:")) queueMicrotask(() => this.onload?.());
      else queueMicrotask(() => this.onerror?.(new Error("CORS")));
    }
  }

  try {
    globalThis.Image = FakeImage;
    globalThis.fetch = async () => new Response(new Blob(["image"]), { status: 200 });
    URL.createObjectURL = () => "blob:viewer-test";
    URL.revokeObjectURL = (url) => revoked.push(url);

    const image = await loadSharedImageElement("https://viewer.example/revoke-test.png");
    assert.ok(image instanceof FakeImage);
    assert.deepEqual(revoked, ["blob:viewer-test"]);
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.Image = originalImage;
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
  }
});
