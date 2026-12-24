import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { createAssetUrlResolver } from "../assetUrl.ts";
import { UGC_BADGE_CATEGORY } from "./catalog.ts";

globalThis.window = { location: { search: "" } };
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "../../runtime/cardBagViewer") return { url: "mock:badge-runtime", shortCircuit: true };
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === "mock:badge-runtime") {
      return { format: "module", source: "export const createCardBagViewer = spec => spec.materials.assets", shortCircuit: true };
    }
    return nextLoad(url, context);
  }
});
const { createUgcBadgeViewer } = await import("./viewer.ts");
hooks.deregister();

test("UGC 吧唧默认和指定镀膜的贴图使用当前查看器的部署地址和版本", async () => {
  const item = { frontTextureUrl: "https://images.example/front.webp" };
  for (const Front of [[], ["Mat_BadgeLaserFilm_004"]]) {
    for (const baseUrl of ["http://localhost:3000/", "https://viewer.example/demo/"]) {
      const assetUrl = createAssetUrlResolver({ baseUrl, version: "7" });
      const assets = await createUgcBadgeViewer(null, { ...item, materialCollection: { Front } },
        UGC_BADGE_CATEGORY.sharedAssets, { assetUrl });
      assert.equal(assets.frontTexture, item.frontTextureUrl);
      assert.equal(assets.laserEnvTexture, assetUrl("assets/shared/textures/laserTexs/Tex_Cubemap_Laser_004.jpg"));
      for (const url of [assets.laserMaskTexture, assets.laserDistortTexture, assets.laserNormalTexture]) {
        assert.ok(url.startsWith(baseUrl) && url.endsWith("?v=7"), url);
      }
    }
  }
});
