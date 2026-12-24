import assert from "node:assert/strict";
import test from "node:test";
import { convertCubemapImageFace } from "./pixels.ts";

const positions = [[2, 1], [0, 1], [1, 0], [1, 2], [1, 1], [3, 1]];
function cross(size, pixel) {
  const bytes = new Uint8ClampedArray(size * 4 * size * 3 * 4);
  positions.forEach(([col, row], face) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      bytes.set(pixel(face, x, y), ((row * size + y) * size * 4 + col * size + x) * 4);
    }
  });
  return bytes;
}

test("cross face order and DirectX V flips match the six WebGL targets", () => {
  const source = cross(2, (face, x, y) => [face * 30, x * 50, y * 70, 180]);
  for (let index = 0; index < 6; index++) {
    const face = convertCubemapImageFace(source, 8, 6, index, 2, "crossHorizontal", false, false, true);
    const flip = index !== 2 && index !== 3;
    assert.deepEqual([...face.slice(0, 4)], [index * 30, 0, flip ? 70 : 0, 180]);
    assert.deepEqual([...face.slice(-4)], [index * 30, 50, flip ? 0 : 70, 180]);
  }
});

test("cross resizing clamps within its own face, including all cube edges", () => {
  const source = cross(2, index => [index * 30, 40, 80, 255]);
  for (let index = 0; index < 6; index++) {
    const face = convertCubemapImageFace(source, 8, 6, index, 4, "crossHorizontal", false, false);
    for (let offset = 0; offset < face.length; offset += 4) {
      assert.deepEqual([...face.slice(offset, offset + 4)], [index * 30, 40, 80, 255]);
    }
  }
});

test("single image and an equivalent cross produce identical six faces", () => {
  const pixels = (x, y) => [x * 80, y * 100, 120, 255];
  const single = new Uint8ClampedArray([ ...pixels(0, 0), ...pixels(1, 0), ...pixels(0, 1), ...pixels(1, 1) ]);
  const atlas = cross(2, (_face, x, y) => pixels(x, y));
  for (let index = 0; index < 6; index++) {
    for (const decode of [true, false]) {
      assert.deepEqual(
        convertCubemapImageFace(single, 2, 2, index, 3, "singleFace", decode, false, true),
        convertCubemapImageFace(atlas, 8, 6, index, 3, "crossHorizontal", decode, false, true)
      );
    }
  }
});

test("sRGB decode happens before interpolation and never affects alpha", () => {
  const source = new Uint8ClampedArray([0, 0, 0, 64, 255, 255, 255, 192, 0, 0, 0, 64, 255, 255, 255, 192]);
  const face = convertCubemapImageFace(source, 2, 2, 0, 1, "singleFace", true, false);
  assert.deepEqual([...face], [128, 128, 128, 128]);
  const float = convertCubemapImageFace(source, 2, 2, 0, 1, "singleFace", true, true);
  assert.equal(float[0], 0.5);
  assert.ok(Math.abs(float[3] - 128 / 255) < 1e-6);
});

test("float upload respects deferred shader decoding", () => {
  const source = new Uint8ClampedArray([128, 128, 128, 128]);
  const srgb = convertCubemapImageFace(source, 1, 1, 0, 1, "singleFace", false, true);
  const linear = convertCubemapImageFace(source, 1, 1, 0, 1, "singleFace", true, true);
  assert.ok(Math.abs(srgb[0] - 128 / 255) < 1e-6);
  assert.ok(Math.abs(linear[0] - 0.21586) < 1e-5);
});

test("equirectangular principal directions retain the existing axis convention", () => {
  const width = 8, height = 4;
  const source = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) source.set([x * 20, y * 60, 0, 255], (y * width + x) * 4);
  const expected = [[110, 90], [30, 90], [70, 0], [70, 180], [70, 90], [70, 90]];
  expected.forEach((rgb, index) => {
    assert.deepEqual([...convertCubemapImageFace(source, width, height, index, 1, "equirectangular", false, false)], [...rgb, 0, 255]);
  });
});
