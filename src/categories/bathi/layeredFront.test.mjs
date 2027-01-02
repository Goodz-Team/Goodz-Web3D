import assert from "node:assert/strict";
import test from "node:test";
import { buildItemFromCardDetail } from "../../embed/cardDetailItem.ts";
import { BATHI_CATEGORY } from "./catalog.ts";
import {
  resolveBadgeBackMaterialId,
  resolveBadgeFrontMaterialId,
  resolveBadgeMiddleMaterialIds,
  resolveBadgeModelVariant,
  resolveBadgeReflectionProbeName
} from "./materialConfig.ts";

const materials = { Front: ["Mat_BadgeFront_Layered"] };
const card = { id: 1, type: "batchi", name: "Print", main_texture: "print.webp", base_img_ui: "thumb.webp" };

test("the layered front alone selects the complete 004 assembly", () => {
  for (const slots of [materials, { ...materials, Middle: [], Back: [] }]) {
    assert.equal(resolveBadgeFrontMaterialId(slots), "Mat_BadgeFront_Layered");
    assert.equal(resolveBadgeModelVariant(slots), "Mod_Badge_004");
    assert.equal(resolveBadgeReflectionProbeName(slots), "Pre_ReflectionProbe_002");
    assert.equal(resolveBadgeBackMaterialId(slots), "Mat_BadgeBack_001");
    assert.deepEqual(resolveBadgeMiddleMaterialIds(slots), {
      pin: "Mat_BadgePin_001", secondaryPin: "Mat_BadgePin_002", smooth: "Mat_BadgeSmooth_001"
    });
  }
  const custom = { ...materials, Back: ["Mat_BadgeBack"], Middle: ["Mat_BadgePin"] };
  assert.equal(resolveBadgeBackMaterialId(custom), "Mat_BadgeBack");
  assert.equal(resolveBadgeMiddleMaterialIds(custom).secondaryPin, null);
});

test("a missing finish stays absent and unknown metal names fall back to gold", () => {
  for (const goodz_material of [undefined, "brass", "constructor"]) {
    const item = buildItemFromCardDetail("batchi", { card: { ...card, goodz_material }, materials });
    assert.equal(item.frontTextureUrl, card.main_texture);
    assert.equal(item.metalPreset ?? "gold", "gold");
    for (const field of ["laserMaskTextureUrl", "hotStampingMaskTextureUrl", "glossOilMaskTextureUrl",
      "normalTextureUrl", "laserNormalTextureUrl"]) assert.equal(item[field], undefined);
  }
});

test("the embed accepts the astrolabe masks and optional normal maps for every foil", () => {
  const sample = BATHI_CATEGORY.items.find(item => item.id === "astrolabe-layered");
  assert.equal(sample.normalTextureUrl, undefined);
  assert.deepEqual(sample.materialCollection, materials);
  for (const goodz_material of ["gold", "silver", "rose-gold", "champagne", "gunmetal", "holo-silver"]) {
    const item = buildItemFromCardDetail("batchi", { materials, card: {
      ...card, goodz_material, main_texture: sample.frontTextureUrl,
      masking_ink_texture: sample.laserMaskTextureUrl,
      hot_stamping_texture: sample.hotStampingMaskTextureUrl,
      gloss_varnish_texture: sample.glossOilMaskTextureUrl,
      normal_map_texture: "relief.webp", holographic_texture: "pattern.webp"
    } });
    assert.equal(item.metalPreset, goodz_material);
    assert.equal(item.normalTextureUrl, "relief.webp");
    assert.equal(item.laserNormalTextureUrl, "pattern.webp");
    for (const field of ["frontTextureUrl", "laserMaskTextureUrl", "hotStampingMaskTextureUrl", "glossOilMaskTextureUrl"]) {
      assert.ok(sample[field]);
      assert.equal(item[field], sample[field]);
    }
  }
});

test("unknown front IDs keep the original defaults and ignore layered-only fields", () => {
  const slots = { Front: ["Mat_BadgeFront_Layered_extra"] };
  const item = buildItemFromCardDetail("batchi", {
    materials: slots, card: { ...card, goodz_material: "silver", gloss_varnish_texture: "gloss.webp" }
  });
  assert.equal(resolveBadgeFrontMaterialId(slots), "Mat_BadgeFront");
  assert.equal(resolveBadgeModelVariant(slots), "Mod_Badge_003");
  assert.equal(resolveBadgeBackMaterialId(slots), "Mat_BadgeBack");
  assert.equal(item.metalPreset, undefined);
  assert.equal(item.glossOilMaskTextureUrl, undefined);
});
