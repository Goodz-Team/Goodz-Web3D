import assert from "node:assert/strict";
import test from "node:test";
import { buildItemFromCardDetail, mapCardTypeToCategoryId } from "./cardDetailItem.ts";

const block = {
  id: 42,
  type: "acrylic_block",
  name: "Block",
  base_img_ui: "./thumb.webp",
  main_texture: "./front.webp"
};

test("embedded blocks default to the catalog model and reuse the front image on the back", () => {
  const item = buildItemFromCardDetail(mapCardTypeToCategoryId(block), { card: block });
  assert.equal(item.id, "cube-001");
  assert.equal(item.modelUrl, "/assets/acrylic-block/cube-001.glb");
  assert.equal(item.frontTextureUrl, block.main_texture);
  assert.equal(item.backTextureUrl, block.main_texture);
});

test("embedded blocks reuse the front image for an empty back URL", () => {
  const card = { ...block, main_texture_back: "" };
  const item = buildItemFromCardDetail("acrylic_block", { card });
  assert.equal(item.backTextureUrl, card.main_texture);
});

test("embedded blocks reuse the front image for a whitespace-only back URL", () => {
  const card = { ...block, main_texture_back: "   " };
  const item = buildItemFromCardDetail("acrylic_block", { card });
  assert.equal(item.backTextureUrl, card.main_texture);
});

test("embedded blocks use the model's camera and preserve explicit URLs", () => {
  for (const id of ["cube-001", "cube-002"]) {
    const card = {
      ...block,
      base_3d_web: `https://example.com/models/${id}.glb?v=2`,
      main_texture_back: "https://example.com/back.webp"
    };
    const item = buildItemFromCardDetail("acrylic_block", { card });
    assert.equal(item.id, id);
    assert.equal(item.modelUrl, card.base_3d_web);
    assert.equal(item.backTextureUrl, card.main_texture_back);
  }
});
