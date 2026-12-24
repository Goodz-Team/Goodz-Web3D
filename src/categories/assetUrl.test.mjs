import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { ASSET_DIRECTORY_ORIGINS, findAssetOrigin } from "../config/assetOrigins.ts";

const assetUrlModule = await import("./assetUrl.ts");

test("default asset directory origins map is empty so assets resolve from viewer base", () => {
  assert.deepEqual(ASSET_DIRECTORY_ORIGINS, {});
  const resolve = assetUrlModule.createAssetUrlResolver({ baseUrl: "https://viewer.example/", version: "v1" });
  assert.equal(
    resolve("assets/shared/textures/bases/Mod_Card.glb"),
    "https://viewer.example/assets/shared/textures/bases/Mod_Card.glb?v=v1"
  );
  assert.equal(
    resolve("assets/post/lens-dirt.webp"),
    "https://viewer.example/assets/post/lens-dirt.webp?v=v1"
  );
});

test("asset URL resolvers keep base URLs and versions instance-local", () => {
  const resolveA = assetUrlModule.createAssetUrlResolver({ baseUrl: "https://a.example", version: "v1" });
  const resolveB = assetUrlModule.createAssetUrlResolver({ baseUrl: "https://b.example/", version: "v2" });

  assert.equal(resolveA("assets/card/model.glb"), "https://a.example/assets/card/model.glb?v=v1");
  assert.equal(resolveB("/api/card-detail"), "https://b.example/api/card-detail?v=v2");
  const resolveRelative = assetUrlModule.createAssetUrlResolver({ baseUrl: "./", version: "dev" });
  assert.equal(resolveRelative("/assets/card/model.glb"), "./assets/card/model.glb?v=dev");
  assert.equal(resolveA("/assets/card/front.webp?size=1#preview"), "https://a.example/assets/card/front.webp?size=1&v=v1#preview");
});

test("resolving an asset URL twice keeps one origin and one version", () => {
  const resolve = assetUrlModule.createAssetUrlResolver({ baseUrl: "https://viewer.example", version: "build7" });
  const remoteProbe = "https://cdn.example/assets/shared/textures/opticsTexs/ReflectionProbe_002.exr";
  assert.equal(assetUrlModule.assetUrl(remoteProbe, { baseUrl: "https://viewer.example" }), remoteProbe);
  assert.equal(resolve(`${remoteProbe}?v=build7`), `${remoteProbe}?v=build7`);
  assert.equal(resolve("//cdn.example/item.png"), "//cdn.example/item.png");
  const local = resolve("/assets/bathi/shared/textures/ReflectionProbe_001.exr");
  assert.equal(resolve(local), local);
});

test("image hosts use the nearest configured directory and skip example domains", () => {
  const root = "assets/shared/textures";
  const origins = {
    [`${root}/bases`]: "https://textures.example.test/",
    [`${root}/bases/ugc`]: "https://ugc.example.test",
    [`${root}/surfaceTexs`]: "https://surface.example.test",
    [`${root}/example`]: "https://texture.example.invalid"
  };
  assert.equal(findAssetOrigin(`/${root}/bases/a.webp?size=1`, origins), "https://textures.example.test");
  assert.equal(findAssetOrigin(`${root}/bases/ugc/a.webp`, origins), "https://ugc.example.test");
  assert.equal(findAssetOrigin(`${root}/basesExtra/a.webp`, origins), undefined);
  assert.equal(findAssetOrigin(`${root}/surfaceTexs/a.webp`, origins), "https://surface.example.test");
  assert.equal(findAssetOrigin(`${root}/example/a.webp`, origins), undefined);
  assert.equal(findAssetOrigin("api/card-detail", origins), undefined);
});

test("default asset URL resolution preserves root-relative output and ignores protocol-relative URLs", () => {
  assert.equal(assetUrlModule.assetUrl("/assets/card/model.glb"), "/assets/card/model.glb");
  assert.equal(assetUrlModule.resolveViewerAssetUrls("./assets/card/model.glb", assetUrlModule.assetUrl), "/assets/card/model.glb");
  assert.equal(
    assetUrlModule.resolveViewerAssetUrls("//cdn.example/item.png", assetUrlModule.assetUrl),
    "//cdn.example/item.png"
  );
});

test("viewer asset mapping clones plain data and preserves remote URLs and class instances", () => {
  const vector = new Vector3(1, 2, 3);
  const source = {
    sharedAssets: {
      model: "/assets/card/model.glb",
      relativeModel: "./assets/card/other.glb",
      remote: "https://cdn.example/item.png",
      vector
    }
  };
  const resolve = assetUrlModule.createAssetUrlResolver({ baseUrl: "https://viewer.example", version: "build7" });
  const mapped = assetUrlModule.resolveViewerAssetUrls(source, resolve);

  assert.notEqual(mapped, source);
  assert.notEqual(mapped.sharedAssets, source.sharedAssets);
  assert.equal(mapped.sharedAssets.model, "https://viewer.example/assets/card/model.glb?v=build7");
  assert.equal(mapped.sharedAssets.relativeModel, "https://viewer.example/assets/card/other.glb?v=build7");
  assert.equal(mapped.sharedAssets.remote, "https://cdn.example/item.png");
  assert.equal(mapped.sharedAssets.vector, vector);
});
