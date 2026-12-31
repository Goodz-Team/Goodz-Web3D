import assert from "node:assert/strict";
import test from "node:test";

globalThis.window = { location: { search: "" } };
const { LOCAL_DEMO_CATEGORIES } = await import("../categories/catalog.ts");
const { itemHash, parseRoute } = await import("./router.ts");

test("展厅每件作品的短链接和原始链接都指向同一件作品", () => {
  for (const category of LOCAL_DEMO_CATEGORIES) {
    for (const item of category.items) {
      const hash = itemHash(category, item);
      assert.equal(hash, `#/${category.id}/${item.id.replace(/^demo-/, "")}`);
      for (const url of [hash, `#/${category.id}/${item.id}?lang=zh`]) {
        const route = parseRoute(url);
        assert.equal(route.view, "item", url);
        assert.equal(route.item, item, url);
      }
    }
  }
});

test("已有同名作品时保留完整 ID，未知链接仍返回目录", () => {
  const { category, item } = parseRoute("#/lenticular_card/apet-75-print");
  const existing = { ...item, id: "apet-75-print" };
  const catalog = { ...category, items: [existing, item] };
  assert.equal(itemHash(catalog, existing), "#/lenticular_card/apet-75-print");
  assert.equal(itemHash(catalog, item), "#/lenticular_card/demo-apet-75-print");
  assert.equal(parseRoute("#/lenticular_card/not-a-card").view, "category");
});
