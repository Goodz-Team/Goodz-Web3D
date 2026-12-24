import assert from "node:assert/strict";
import test from "node:test";
import { createCanvas, Image } from "canvas";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { InternalTexture } from "@babylonjs/core/Materials/Textures/internalTexture.js";
import { Scene } from "@babylonjs/core/scene.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";

globalThis.window = { location: { search: "" }, removeEventListener() {} };
const { createImageCubemapTexture } = await import("./texture.ts");

function fixture(action) {
  const previousImage = globalThis.Image, previousDocument = globalThis.document;
  globalThis.Image = Image;
  globalThis.document = { createElement: () => createCanvas(1, 1), removeEventListener() {} };
  const engine = new NullEngine();
  const uploads = [], settings = [];
  engine.createRawCubeTexture = (_data, size, format, type, mipmaps, invertY, samplingMode) => {
    const internal = new InternalTexture(engine, 8);
    internal.width = internal.height = size;
    internal.isCube = internal.isReady = true;
    settings.push({ size, type, mipmaps, invertY, samplingMode });
    return internal;
  };
  engine.updateRawCubeTexture = (_texture, faces, _format, type, invertY) => uploads.push({ faces, type, invertY });
  const scene = new Scene(engine);
  try { action({ scene, engine, uploads, settings }); }
  finally {
    scene.dispose(); engine.dispose();
    globalThis.Image = previousImage; globalThis.document = previousDocument;
  }
}

test("single face converts once, shares CPU data, and preserves shader decoding", () => fixture(({ scene, engine, uploads, settings }) => {
  engine.getCaps().textureFloat = engine.getCaps().textureFloatLinearFiltering = true;
  const canvas = createCanvas(1, 1);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "rgba(128,128,128,1)"; ctx.fillRect(0, 0, 1, 1);
  const texture = createImageCubemapTexture(scene, canvas.toDataURL(), {
    sourceMapping: "singleFace", faceSize: 1, decodeSrgbToLinearBytes: false,
    linearFloatUpload: true, generateMipMaps: false, cubeFaceInvertY: true
  });
  assert.equal(texture.gammaSpace, false);
  assert.deepEqual(settings[0], { size: 1, type: 1, mipmaps: false, invertY: true, samplingMode: Texture.BILINEAR_SAMPLINGMODE });
  assert.equal(uploads.length, 1);
  for (const face of uploads[0].faces) assert.equal(face, uploads[0].faces[0]);
  assert.ok(Math.abs(uploads[0].faces[0][0] - 128 / 255) < 1e-6);
  assert.equal(uploads[0].invertY, true);
}));

test("cross target size is allocated before loading and float falls back on unsupported devices", () => fixture(({ scene, uploads, settings }) => {
  const canvas = createCanvas(8, 6), ctx = canvas.getContext("2d");
  ctx.fillStyle = "white"; ctx.fillRect(0, 0, 8, 6);
  createImageCubemapTexture(scene, canvas.toDataURL(), { sourceMapping: "crossHorizontal", faceSize: 2, linearFloatUpload: true });
  assert.equal(settings[0].size, 2);
  assert.equal(settings[0].type, 0);
  assert.equal(settings[0].mipmaps, true);
  assert.equal(settings[0].samplingMode, Texture.TRILINEAR_SAMPLINGMODE);
  assert.ok(uploads[0].faces[0] instanceof Uint8Array);
  assert.throws(() => createImageCubemapTexture(scene, "", { sourceMapping: "singleFace", faceSize: 1025 }), /face size/);
}));

test("late image callbacks never upload to disposed textures or scenes", () => fixture(({ scene, uploads }) => {
  const pending = [];
  globalThis.Image = class { constructor() { pending.push(this); } };
  const options = { sourceMapping: "singleFace", faceSize: 1 };
  const texture = createImageCubemapTexture(scene, "delayed.png", options);
  texture.dispose(); pending[0].onload();
  createImageCubemapTexture(scene, "delayed.png", options);
  scene.dispose(); pending[1].onload();
  assert.equal(uploads.length, 0);
}));
