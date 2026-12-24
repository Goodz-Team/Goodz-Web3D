import assert from "node:assert/strict";
import test from "node:test";

globalThis.window = {
  location: { search: "" },
  removeEventListener() {}
};

const { createImageCubemapTexture } = await import("../rendering/cubemap/texture.ts");
const { convertCubemapImageFace, validateCubemapImageLayout } = await import("../rendering/cubemap/pixels.ts");

test("Unity full-cubemap uses the top-left square and honors disabled mipmaps", async () => {
  const { createCanvas, Image } = await import("canvas");
  const { NullEngine } = await import("@babylonjs/core/Engines/nullEngine.js");
  const { InternalTexture } = await import("@babylonjs/core/Materials/Textures/internalTexture.js");
  const { Scene } = await import("@babylonjs/core/scene.js");
  const { Texture } = await import("@babylonjs/core/Materials/Textures/texture.js");
  const previousImage = globalThis.Image;
  const previousDocument = globalThis.document;
  globalThis.Image = Image;
  globalThis.document = { createElement: () => createCanvas(1, 1), removeEventListener() {} };
  const engine = new NullEngine();
  let uploadedFaces;
  let createdSettings;
  engine.createRawCubeTexture = (data, size, format, type, mipmaps, invertY, samplingMode) => {
    const internal = new InternalTexture(engine, 8);
    internal.width = internal.height = size;
    internal.isCube = internal.isReady = true;
    internal.generateMipMaps = mipmaps;
    createdSettings = { mipmaps, samplingMode };
    return internal;
  };
  engine.updateRawCubeTexture = (texture, faces) => { uploadedFaces = faces; };
  const scene = new Scene(engine);
  try {
    const canvas = createCanvas(4, 2);
    const context = canvas.getContext("2d");
    const pixels = new Uint8ClampedArray([
      255, 0, 0, 255, 0, 255, 0, 255, 255, 0, 255, 255, 255, 0, 255, 255,
      0, 0, 255, 255, 255, 255, 255, 255, 255, 0, 255, 255, 255, 0, 255, 255
    ]);
    const imageData = context.createImageData(4, 2);
    imageData.data.set(pixels);
    context.putImageData(imageData, 0, 0);
    createImageCubemapTexture(scene, canvas.toDataURL(), {
      sourceMapping: "singleFace", faceSize: 2,
      decodeSrgbToLinearBytes: false, generateMipMaps: false
    });
    assert.ok(uploadedFaces, "source image should be uploaded");
    const expected = [255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255];
    for (const face of uploadedFaces) assert.deepEqual([...face], expected);
    assert.deepEqual(createdSettings, { mipmaps: false, samplingMode: Texture.BILINEAR_SAMPLINGMODE });
    createImageCubemapTexture(scene, canvas.toDataURL(), {
      sourceMapping: "singleFace", faceSize: 4, decodeSrgbToLinearBytes: false
    });
    assert.deepEqual(createdSettings, { mipmaps: true, samplingMode: Texture.TRILINEAR_SAMPLINGMODE });
    // 放大时也不能从被裁掉的右侧区域或 wrap 边界取色。
    assert.deepEqual([...uploadedFaces[0].slice(0, 4)], expected.slice(0, 4));
    assert.deepEqual([...uploadedFaces[0].slice(-4)], expected.slice(-4));
  } finally {
    scene.dispose();
    engine.dispose();
    globalThis.Image = previousImage;
    globalThis.document = previousDocument;
  }
});

test("a 4:3 ordinary image remains a single face when explicitly declared", () => {
  const source = new Uint8ClampedArray(4 * 3 * 4).fill(255);
  for (let y = 0; y < 3; y++) source.set([255, 0, 255, 255], (y * 4 + 3) * 4);
  const face = convertCubemapImageFace(source, 4, 3, 0, 3, "singleFace", false, false);
  for (let i = 0; i < face.length; i += 4) assert.deepEqual([...face.slice(i, i + 4)], [255, 255, 255, 255]);
});

test("cross layout rejects non-square or incomplete faces", () => {
  assert.doesNotThrow(() => validateCubemapImageLayout(8, 6, "crossHorizontal"));
  assert.throws(() => validateCubemapImageLayout(8, 5, "crossHorizontal"), /square-face cross/);
  assert.throws(() => validateCubemapImageLayout(4, 4, "crossHorizontal"), /square-face cross/);
});
