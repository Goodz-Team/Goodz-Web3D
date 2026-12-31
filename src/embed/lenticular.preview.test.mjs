import assert from "node:assert/strict";
import test from "node:test";
import { buildItemFromCardDetail, mapCardTypeToCategoryId, selectFrontTexture } from "./cardDetailItem.ts";

const printCard = {
  id: "custom-portrait",
  type: "lenticular_card",
  name: "双变光栅卡",
  lens_lpi: 75,
  base_img_ui: "portrait.webp",
  main_texture: "a.webp",
  main_texture_sample: "sample.webp",
  frame_textures: ["b.webp", "c.webp", "d.webp"],
  main_texture_back: "custom-back.webp"
};

test("75 线竖版印刷卡保留双变至四变的所有帧并忽略自定义卡背", () => {
  for (const count of [2, 3, 4]) {
    const extra = printCard.frame_textures.slice(0, count - 1);
    const card = { ...printCard, main_texture: " a.webp ", frame_textures: extra.map(url => ` ${url} `) };
    const item = buildItemFromCardDetail(mapCardTypeToCategoryId(card), { card });
    assert.equal(item.kind, "print");
    assert.equal(item.lensLpi, 75);
    assert.deepEqual(item.frameTextureUrls, ["a.webp", ...extra]);
    assert.equal(item.thumbnailUrl, "portrait.webp");
    assert.equal(item.backTextureUrl, undefined);
  }
});

test("未指定数字 75 的横版光栅卡只用首张附加帧和自定义卡背", () => {
  for (const lens_lpi of [undefined, null, "75", 60]) {
    const card = { ...printCard, lens_lpi };
    const regular = buildItemFromCardDetail("lenticular_card", { card });
    assert.notEqual(regular.kind, "print");
    assert.equal(regular.secondTextureUrl, "b.webp");
    assert.equal(regular.backTextureUrl, "custom-back.webp");
  }
});

test("75 线印版限制总帧数且按位置报告无效图，不能用后续帧填补空位", () => {
  for (const main_texture of [undefined, null, " ", 1]) {
    const card = { ...printCard, main_texture };
    assert.throws(() => buildItemFromCardDetail("lenticular_card", { card }), /main_texture/);
  }
  for (const frame_textures of [undefined, null, [], [" ", "c.webp"], [1], "b.webp"]) {
    const card = { ...printCard, frame_textures };
    assert.throws(() => buildItemFromCardDetail("lenticular_card", { card }), /frame_textures\[0\]/);
  }
  for (const invalid of [null, " ", undefined, 1, {}]) {
    for (const i of [1, 2]) {
      const frame_textures = printCard.frame_textures.with(i, invalid);
      const card = { ...printCard, frame_textures };
      assert.throws(() => buildItemFromCardDetail("lenticular_card", { card }), error =>
        error.message.includes(`frame_textures[${i}]`));
    }
  }
  const card = { ...printCard, frame_textures: [...printCard.frame_textures, "e.webp"] };
  assert.throws(() => buildItemFromCardDetail("lenticular_card", { card }), /最多四变/);
});

test("75 线预览只使用水印图作正面和缩略图，不制版也不修改正常模式的原图", () => {
  const detail = { card: printCard };
  assert.throws(() => selectFrontTexture({ card: { ...printCard, main_texture_sample: "" } }, true), /SAMPLE/);
  const preview = selectFrontTexture(detail, true);
  const item = buildItemFromCardDetail(mapCardTypeToCategoryId(preview.card), preview);
  assert.equal(preview.card.frame_textures, undefined);
  assert.notEqual(item.kind, "print");
  assert.equal(item.portrait, true);
  assert.equal(item.lensLpi, undefined);
  assert.equal(item.frontTextureUrl, "sample.webp");
  assert.equal(item.thumbnailUrl, "sample.webp");
  assert.equal(item.secondTextureUrl, undefined);
  assert.equal(item.frameTextureUrls, undefined);
  assert.equal(item.backTextureUrl, undefined);

  const original = buildItemFromCardDetail("lenticular_card", selectFrontTexture(detail, false));
  assert.equal(original.kind, "print");
  assert.deepEqual(original.frameTextureUrls, ["a.webp", "b.webp", "c.webp", "d.webp"]);
});

test("光栅卡预览只向查看器传递带水印主图，保留卡背和正常模式的第二帧", () => {
  const card = {
    id: 7,
    type: "LENTICULAR_CARD",
    name: "光栅卡",
    base_img_ui: "thumb.webp",
    main_texture: "original-a.webp",
    main_texture_sample: "watermarked-a.webp",
    frame_textures: ["original-b.webp"],
    main_texture_back: "back.webp"
  };
  const detail = { card };
  const preview = selectFrontTexture(detail, true);
  const item = buildItemFromCardDetail(mapCardTypeToCategoryId(preview.card), preview);
  assert.equal(preview.card.frame_textures, undefined);
  assert.equal(item.frontTextureUrl, "watermarked-a.webp");
  assert.equal(item.thumbnailUrl, "watermarked-a.webp");
  assert.equal(item.secondTextureUrl, undefined);
  assert.equal(item.backTextureUrl, "back.webp");

  const full = selectFrontTexture(detail, false);
  const original = buildItemFromCardDetail(mapCardTypeToCategoryId(full.card), full);
  assert.equal(original.frontTextureUrl, "original-a.webp");
  assert.equal(original.secondTextureUrl, "original-b.webp");
});
