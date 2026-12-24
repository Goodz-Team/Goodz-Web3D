import { getCategory, getCategoryItem, type GoodzCategory, type GoodzItem } from "../categories";

export type AppRoute =
  | { view: "home" }
  | { view: "category"; category: GoodzCategory }
  | { view: "item"; category: GoodzCategory; item: GoodzItem };

export function parseRoute(): AppRoute {
  const rawHash = window.location.hash.replace(/^#\/?/, "").split("?")[0];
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

  const item = getCategoryItem(category, itemId);
  return item ? { view: "item", category, item } : { view: "category", category };
}

export function setRoute(hash: string, onSameRoute: () => void) {
  if (window.location.hash === hash) {
    onSameRoute();
    return;
  }

  window.location.hash = hash;
}
