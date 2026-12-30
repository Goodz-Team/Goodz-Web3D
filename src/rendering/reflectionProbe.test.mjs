import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { InternalTexture, InternalTextureSource } from "@babylonjs/core/Materials/Textures/internalTexture.js";
import { Scene } from "@babylonjs/core/scene.js";

globalThis.window = { location: { search: "" }, removeEventListener() {} };
// Use the same module instance as the TypeScript loader for the prefilter stub.
const { HDRFiltering } = createRequire(import.meta.url)("@babylonjs/core/Materials/Textures/Filtering/hdrFiltering.js");
const { createUnityReflectionProbe } = await import("./reflectionProbe.ts");

test("context restoration uploads float probe faces before rebuilding HDR reflections", async t => {
  const engine = new NullEngine();
  Object.defineProperty(engine, "webGLVersion", { value: 2 });
  const scene = new Scene(engine);
  t.after(() => {
    scene.dispose();
    engine.dispose();
  });
  const faces = Array.from({ length: 6 }, () => new Float32Array(4));
  const prefetchedData = Promise.resolve({ faceSize: 1, preparedCube: { faces, uploadInvertY: false } });
  engine.createRawCubeTexture = (data, size, format, type) => {
    assert.equal(data, faces);
    assert.equal(type, Constants.TEXTURETYPE_FLOAT);
    const cube = new InternalTexture(engine, InternalTextureSource.CubeRaw);
    return Object.assign(cube, { type, format, width: size, height: size, isCube: true, _bufferViewArray: data });
  };
  const filter = t.mock.method(HDRFiltering.prototype, "prefilter", async texture => {
    texture.getInternalTexture().type = Constants.TEXTURETYPE_HALF_FLOAT;
  });
  for (const disableHdrPrefilter of [true, false]) {
    const { texture, prefilterMode } = await createUnityReflectionProbe(scene, { enabled: true, disableHdrPrefilter, prefetchedData });
    assert.equal(prefilterMode, disableHdrPrefilter ? "generated-mips" : "hdr-filtering");
    const cube = texture.getInternalTexture();
    for (let pass = 0; pass < 2; pass++) {
      engine.onContextLostObservable.notifyObservers(engine);
      assert.equal(engine.getLoadedTexturesCache().filter(t => t === cube).length, 1);
      cube._rebuild();
      engine.onContextRestoredObservable.notifyObservers(engine);
      assert.equal(cube.type, disableHdrPrefilter ? Constants.TEXTURETYPE_FLOAT : Constants.TEXTURETYPE_HALF_FLOAT);
    }
    texture.dispose();
    engine.onContextRestoredObservable.notifyObservers(engine);
    assert.equal(filter.mock.callCount(), disableHdrPrefilter ? 0 : 3);
  }
});
