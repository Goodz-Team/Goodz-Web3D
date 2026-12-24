import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { UNITY_FILM_FACE, UNITY_FILM_FACE_003 } from "./materials.ts";

globalThis.window = { location: { search: "" } };
const { FILM_CATEGORY } = await import("./catalog.ts");
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "../../runtime/cardBagViewer") return { url: "mock:film-runtime", shortCircuit: true };
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === "mock:film-runtime") {
      return { format: "module", source: "export const createCardBagViewer = spec => spec.materials", shortCircuit: true };
    }
    return nextLoad(url, context);
  }
});
const { createFilmViewer } = await import("./viewer.ts");
hooks.deregister();

test("相纸查看器使用条目指定的烫银材质，普通条目保留烫金", async () => {
  const testItems = [
    {
      id: "film-gold",
      name: "Film Gold",
      code: "FILM-GOLD",
      thumbnailUrl: "",
      frontTextureUrl: "https://images.example/film-gold.webp",
      hotStampingMaskTextureUrl: "",
      hotStampingNormalTextureUrl: ""
    },
    {
      id: "film-silver",
      name: "Film Silver",
      code: "FILM-SILVER",
      thumbnailUrl: "",
      frontTextureUrl: "https://images.example/film-silver.webp",
      hotStampingMaskTextureUrl: "",
      hotStampingNormalTextureUrl: "",
      frontConfig: UNITY_FILM_FACE_003
    }
  ];

  for (const item of testItems) {
    const materials = await createFilmViewer(null, item, FILM_CATEGORY.sharedAssets);
    const silver = item.id === "film-silver";
    assert.equal(materials.frontConfig, silver ? UNITY_FILM_FACE_003 : UNITY_FILM_FACE);
    assert.equal(materials.frontConfig.hotStamping.cubeSaturation, silver ? 0 : 1);
  }
});
