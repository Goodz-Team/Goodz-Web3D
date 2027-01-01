import assert from "node:assert/strict";
import test from "node:test";
import { buildItemFromCardDetail, mapCardTypeToCategoryId, selectFrontTexture } from "./cardDetailItem.ts";

function embed(plates, base = "base.webp", preview = false) {
  const card = {
    id: 32, name: "Sky", type: "layered_standee", base_img_ui: "thumb.webp",
    main_texture: base, plate_textures: plates, main_texture_sample: "sample.webp"
  };
  return buildItemFromCardDetail(mapCardTypeToCategoryId(card), selectFrontTexture({ card }, preview));
}

for (const count of [2, 3, 4]) {
  test(`places ${count} embedded prints from back to front`, () => {
    const images = Array.from({ length: count }, (_, i) => `${i}.webp`);
    const item = embed(images);
    assert.equal(item.baseUrl, "base.webp");
    assert.deepEqual(item.plates.map(p => p.image), images);
    assert.equal(item.plates[0].id, "plate-1");
    assert.equal(item.plates.at(-1).z, 180);
    assert.equal(item.plates[0].z, -180);
    for (let i = 1; i < count; i++) {
      assert.ok(item.plates[i].z - item.plates[i - 1].z > item.thickness);
    }
  });
}

test("rejects missing plates, invalid counts and empty artwork URLs", () => {
  for (const value of [undefined, "invalid", [], ["a"], Array(5).fill("a")]) {
    assert.throws(() => embed(value), /2 to 4 plates/);
  }
  assert.throws(() => embed(["a", "  "]), /URL for plate 2/);
  assert.throws(() => embed(["a", "b"], ""), /URL for the base/);
});

test("sample previews never use original plate or base images", () => {
  const item = embed(["back.webp", "front.webp"], "base.webp", true);
  assert.equal(item.baseUrl, "sample.webp");
  assert.deepEqual(item.plates.map(p => p.image), ["sample.webp", "sample.webp"]);
});
