import { getCategory, getCategoryItem, type GoodzCategory, type GoodzItem } from "../categories/catalog";

export type AppRoute =
  | { view: "home" }
  | { view: "category"; category: GoodzCategory }
  | { view: "item"; category: GoodzCategory; item: GoodzItem };

// 只省略展示地址里的前缀。若短名已有同名作品，保留完整 ID，避免打开错误的作品。
export function itemHash(category: GoodzCategory, item: GoodzItem) {
  const shortId = item.id.replace(/^demo-/, "");
  const useShortId = shortId && shortId !== item.id && !getCategoryItem(category, shortId);
  return `#/${category.id}/${useShortId ? shortId : item.id}`;
}

export function parseRoute(hash = window.location.hash): AppRoute {
  const rawHash = hash.replace(/^#\/?/, "").split("?")[0];
  const [categoryId, itemId] = rawHash.split("/");

  if (!categoryId) {
    return { view: "home" };
  }

  const category = getCategory(categoryId);
  if (!category || category.items.length === 0) {
    return { view: "home" };
  }

  if (!itemId) {
    return { view: "category", category };
  }

  const item = getCategoryItem(category, itemId) ?? getCategoryItem(category, `demo-${itemId}`);
  return item ? { view: "item", category, item } : { view: "category", category };
}

export function setRoute(hash: string, onSameRoute: () => void) {
  if (window.location.hash === hash) {
    onSameRoute();
    return;
  }

  window.location.hash = hash;
}
