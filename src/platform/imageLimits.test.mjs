import assert from "node:assert/strict";
import test from "node:test";
import { loadSharedImageElement } from "./imageLimits.ts";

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
