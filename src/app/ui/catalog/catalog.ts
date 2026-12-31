import "./catalog.css";
import {
  getAppCopy,
  getAppLocale,
  getCategoryDisplayName,
  getItemDisplayName,
  renderLanguageToggle
} from "../copy";
import type { GoodzCategory } from "../../../categories";
import { itemHash } from "../../router";

export function renderCatalogScreen(category: GoodzCategory) {
  const locale = getAppLocale();
  const copy = getAppCopy(locale);
  const categoryName = getCategoryDisplayName(category, locale);

  return `
    <main class="catalog-screen" aria-labelledby="catalog-title">
      <nav class="top-bar" aria-label="${copy.navLabel}">
        <button class="nav-button" type="button" data-route="#/">
          <span aria-hidden="true">←</span>
          <span>${copy.back}</span>
        </button>
        ${renderLanguageToggle(locale)}
      </nav>
      <header class="catalog-header">
        <p>${copy.categoryEyebrow}</p>
        <h1 id="catalog-title">${categoryName}</h1>
      </header>
      <section class="item-grid" aria-label="${categoryName}${copy.itemListSuffix}">
        ${category.items
          .map((item, index) => {
            const itemName = getItemDisplayName(item, locale);
            return `
              <button class="item-card" type="button" data-route="${itemHash(category, item)}">
                <img
                  src="${item.thumbnailUrl}"
                  alt="${itemName}"
                  loading="${index < 2 ? "eager" : "lazy"}"
                  decoding="async"
                  fetchpriority="${index < 2 ? "high" : "low"}"
                />
                <span>${itemName}</span>
                <small>${item.code}</small>
              </button>
            `;
          })
          .join("")}
      </section>
    </main>
  `;
}
