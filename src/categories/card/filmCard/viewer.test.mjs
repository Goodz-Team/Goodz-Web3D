import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { registerHooks } from "node:module";
import test from "node:test";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { ImportMeshAsync } from "@babylonjs/core/Loading/sceneLoader.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { Scene } from "@babylonjs/core/scene.js";
import "@babylonjs/loaders/glTF/index.js";
import { CARD_CATEGORY } from "../catalog.ts";

const asset = path => new URL(`../../../../public${path}`, import.meta.url);
const filmCards = CARD_CATEGORY.items.filter(item => item.filmCard);
const [item] = filmCards;

test("卡片目录仅《荷塘青雨》使用仿胶片材质，主图、缩略图和遮罩齐全", async () => {
  assert.deepEqual(filmCards.map(card => card.id), ["lotus-rain"]);
  const paths = [item.frontTextureUrl, item.thumbnailUrl, item.filmCard.frameMaskUrl];
  assert.equal(new Set(paths).size, paths.length);
  for (const path of paths) await access(asset(path));
});

async function setupViewer(t) {
  globalThis.window = Object.assign(new EventTarget(), { location: { search: "" } });
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "../../runtime/cardBagViewer") return { url: "mock:film-runtime", shortCircuit: true };
      return nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      if (url === "mock:film-runtime") {
        return { format: "module", source: "export const createCardBagViewer = spec => spec;", shortCircuit: true };
      }
      return nextLoad(url, context);
    }
  });
  const engine = new NullEngine();
  t.after(() => {
    hooks.deregister();
    engine.dispose();
    delete globalThis.window;
  });
  const { createCardViewer } = await import("../viewer.ts");
  const spec = await createCardViewer({}, item, CARD_CATEGORY.sharedAssets);
  return { scene: new Scene(engine), spec };
}

test("《荷塘青雨》的 GLB 与印刷参数一致，扫光与印刷贴图独立采样", async t => {
  const { scene, spec } = await setupViewer(t);
  assert.equal(spec.modelUrl, item.filmCard.modelUrl);
  assert.notEqual(spec.modelUrl, CARD_CATEGORY.sharedAssets.models.cardModelUrl);
  scene.clearColor.a = 0;
  const bytes = await readFile(asset(spec.modelUrl));
  const { meshes } = await ImportMeshAsync(bytes, scene, { pluginExtension: ".glb" });
  const slots = new Map(meshes.filter(m => m.getTotalVertices()).map(mesh => [mesh.material.name, mesh]));
  assert.deepEqual([...slots.keys()].sort(), ["CardBack", "CardFace", "CardMid"]);
  const { width, height, frameThickness, filmThickness } = item.filmCard;
  const bounds = slots.get("CardMid").getBoundingInfo().boundingBox;
  assert.deepEqual(bounds.maximum.subtract(bounds.minimum).asArray(), [width, height, frameThickness]);
  const face = slots.get("CardFace");
  assert.equal(face.getBoundingInfo().boundingBox.minimum.z, filmThickness / 2);
  assert.deepEqual(face.getVerticesData("uv"), slots.get("CardBack").getVerticesData("uv"));
  assert.equal(spec.materials.frontSurfaceMode, "external");
  assert.equal(spec.materials.backSurfaceMode, "external");
  await spec.afterTuneMeshes({ scene, meshes, postProcessing: { linearOutputActive: false } });
  assert.equal(scene.clearColor.a, 0);
  const print = scene.getMaterialByName("film-print");
  assert.equal(print.needAlphaBlending(), false);
  assert.ok(!print.options.defines.includes("#define FILM_DERIVATIVES"));
  const { lightRamp, glossOilDistort } = CARD_CATEGORY.sharedAssets.textures;
  const textures = print.getActiveTextures();
  const urls = [lightRamp, glossOilDistort, item.frontTextureUrl, item.filmCard.frameMaskUrl];
  assert.deepEqual(textures.map(texture => texture.url).sort(), urls.sort());
  for (const texture of textures) {
    const { url } = texture;
    assert.ok(spec.imageTextureLimits.some(limit => limit.url === url), url);
    const reflection = url === lightRamp || url === glossOilDistort;
    const wrap = reflection ? Texture.WRAP_ADDRESSMODE : Texture.CLAMP_ADDRESSMODE;
    assert.equal(texture.wrapU, wrap);
    assert.equal(texture.wrapV, wrap);
    assert.equal(texture.samplingMode, reflection ? Texture.BILINEAR_SAMPLINGMODE : Texture.TRILINEAR_SAMPLINGMODE);
    if (reflection) assert.equal(texture.gammaSpace, false);
  }
});

test("《荷塘青雨》仿胶片卡使用纯白背景，无背景图层", async t => {
  const { scene, spec } = await setupViewer(t);
  scene.getEngine().getCaps().standardDerivatives = true;
  await spec.afterTuneMeshes({ scene, meshes: [], postProcessing: { linearOutputActive: true } });
  assert.deepEqual(scene.clearColor.asArray(), [1, 1, 1, 1]);
  assert.equal(scene.layers?.length ?? 0, 0);
  const print = scene.getMaterialByName("film-print");
  assert.equal(print.needAlphaBlending(), true);
  assert.ok(print.options.defines.includes("#define FILM_DERIVATIVES"));
});
