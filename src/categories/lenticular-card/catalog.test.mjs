import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";
import { getCategoryDisplayName, getItemDisplayName } from "../../app/ui/copy.ts";
import { buildItemFromCardDetail, mapCardTypeToCategoryId } from "../../embed/cardDetailItem.ts";
import { assetUrl, resolveViewerAssetUrls } from "../assetUrl.ts";
import { LENTICULAR_CONFIG } from "./config.ts";

globalThis.window = { location: { search: "" } };
const { getCategory, getCategoryItem, LOCAL_DEMO_CATEGORIES } = await import("../catalog.ts");

test("光栅目录保留 75 线成品，排除已下架的样片和横版测试卡", () => {
  const { items } = getCategory("lenticular_card");
  const ids = new Set(items.map(item => item.id));
  assert.equal(ids.size, items.length);
  assert.ok(ids.has("demo-tidal-reverie"));
  assert.ok(ids.has("demo-apet-75-print"));
  assert.ok(ids.has("demo-cats-four"));
  for (const id of ["demo-apet", "demo-apet-75", "demo-starcat", "demo-portraits", "demo-lenticular"]) {
    assert.ok(!ids.has(id), id);
  }
});

test("四只猫四变卡从正视到右侧、左侧、外侧使用对应猫图", () => {
  const item = getCategoryItem(getCategory("lenticular_card"), "demo-cats-four");
  assert.equal(item.lensLpi, 75);
  assert.equal(item.thumbnailUrl, item.frameTextureUrls[0]);
  assert.deepEqual(item.frameTextureUrls, ["orange", "gray", "white", "tuxedo"].map(name =>
    `/assets/demo/card/cats/${name}.webp`));
});

test("75 线双变光栅卡使用展翅和收翅两帧原画", () => {
  const category = getCategory("lenticular_card");
  const item = getCategoryItem(category, "demo-apet-75-print");
  assert.equal(item.kind, "print");
  assert.equal(item.lensLpi, 75);
  assert.equal(item.code, "DEMO-LC06");
  assert.equal(getItemDisplayName(item, "zh"), "75线双变光栅卡");
  assert.equal(getItemDisplayName(item, "en"), "75 LPI Flip Card");
  assert.equal(item.thumbnailUrl, "/assets/demo/card/apet/print-75.webp");
  assert.deepEqual(item.frameTextureUrls, ["/assets/demo/card/moonwing/flight.webp", "/assets/demo/card/moonwing/rest.webp"]);
  assert.equal(item.backTextureUrl, undefined);
});

test("光栅卡目录、各帧正图、缩略图和共享模型均可用", async () => {
  const category = getCategory("lenticular_card");
  assert.ok(LOCAL_DEMO_CATEGORIES.includes(category));
  assert.equal(getCategoryDisplayName(category, "zh"), "光栅卡");
  assert.equal(getCategoryDisplayName(category, "en"), "Lenticular Cards");
  const paths = [category.sharedAssets.models.cardModelUrl];
  for (const item of category.items) {
    assert.equal(getCategoryItem(category, item.id), item);
    assert.equal(item.kind, "print");
    assert.equal(item.lensLpi, LENTICULAR_CONFIG.lensLpi);
    assert.ok(LENTICULAR_CONFIG.supportedFrameCounts.includes(item.frameTextureUrls.length));
    assert.equal(new Set(item.frameTextureUrls).size, item.frameTextureUrls.length);
    paths.push(...item.frameTextureUrls, item.thumbnailUrl);
  }
  for (const path of paths) {
    await access(new URL(`../../../public${path}`, import.meta.url));
  }
});

test("制作文档的完整 JSON 逐一覆盖所有变数，SDK 按图片数量解析且素材可用", async () => {
  const readme = await readFile(new URL("./README.md", import.meta.url), "utf8");
  const counts = new Set();
  for (const [, json] of readme.matchAll(/```json\s+([\s\S]*?)```/g)) {
    const detail = JSON.parse(json);
    if (detail.card?.type !== "lenticular_card" || detail.card.lens_lpi == null) continue;
    const item = buildItemFromCardDetail(mapCardTypeToCategoryId(detail.card), detail);
    assert.equal(item.kind, "print");
    assert.deepEqual(item.frameTextureUrls, [detail.card.main_texture, ...detail.card.frame_textures]);
    counts.add(item.frameTextureUrls.length);
    for (const url of [item.thumbnailUrl, ...item.frameTextureUrls]) {
      await access(new URL(`../../../public/${url}`, import.meta.url));
    }
  }
  assert.deepEqual(counts, new Set(LENTICULAR_CONFIG.supportedFrameCounts));
});

const card = {
  id: 14,
  name: "光栅卡",
  type: "lenticular_card",
  base_img_ui: "./assets/thumb.webp",
  main_texture: "./assets/front.webp"
};

test("嵌入数据与本地 APET 样片或底图的 ID 相同时仍按双图光栅卡映射", () => {
  for (const id of ["demo-apet", "demo-apet-75", "demo-apet-75-print"]) {
    const detail = {
      ...card,
      id,
      frame_textures: ["./assets/second.webp"],
      main_texture_back: "./assets/back.webp"
    };
    const item = buildItemFromCardDetail(mapCardTypeToCategoryId(detail), { card: detail });
    assert.equal(item.id, detail.id);
    assert.notEqual(item.kind, "apet");
    assert.notEqual(item.kind, "print");
    assert.equal(item.frontTextureUrl, detail.main_texture);
    assert.equal(item.secondTextureUrl, detail.frame_textures[0]);
    assert.equal(item.backTextureUrl, detail.main_texture_back);
  }
});

test("75 线光栅卡逐帧解析资源目录和版本，保留外部地址及原图次序", () => {
  const item = buildItemFromCardDetail("lenticular_card", {
    card: { ...card, lens_lpi: 75, frame_textures: [" ./assets/b.webp ", "/assets/c.webp", "https://example.com/d.webp"] }
  });
  const resolved = resolveViewerAssetUrls(item, path => assetUrl(path, { baseUrl: "/demo", version: "123" }));
  assert.deepEqual(resolved.frameTextureUrls, [
    "/demo/assets/front.webp?v=123", "/demo/assets/b.webp?v=123", "/demo/assets/c.webp?v=123", "https://example.com/d.webp"
  ]);
});

test("嵌入横版光栅卡分开映射两帧与卡背，只读取第一张附加帧", () => {
  const categoryId = mapCardTypeToCategoryId(card);
  assert.equal(categoryId, "lenticular_card");
  const item = buildItemFromCardDetail(categoryId, {
    card: { ...card, frame_textures: ["./assets/second.webp", "./assets/unused.webp"], main_texture_back: "./assets/back.webp" }
  });
  const resolved = resolveViewerAssetUrls(item, assetUrl);
  assert.equal(resolved.frontTextureUrl, "/assets/front.webp");
  assert.equal(resolved.secondTextureUrl, "/assets/second.webp");
  assert.equal(resolved.backTextureUrl, "/assets/back.webp");
});

test("未提供有效的附加帧数组或卡背时保留主图", () => {
  for (const frame_textures of [undefined, null, [], [""], "not-an-array"]) {
    const item = buildItemFromCardDetail("lenticular_card", { card: { ...card, frame_textures } });
    assert.equal(item.frontTextureUrl, card.main_texture);
    assert.equal(item.secondTextureUrl, undefined);
    assert.equal(item.backTextureUrl, undefined);
  }
});
