import "./home.css";
import {
  getAppCopy,
  getAppLocale,
  getCategoryDisplayName,
  renderLanguageToggle
} from "../copy";
import type { GoodzCategory } from "../../../categories";

export function renderHomeScreen(categories: readonly GoodzCategory[]) {
  const locale = getAppLocale();
  const copy = getAppCopy(locale);
  const content = categories.length > 0
    ? `
      <div class="category-grid" aria-label="${copy.categoriesLabel}">
        ${categories
          .map(
            (category) => `
              <button class="category-button" type="button" data-route="#/${category.id}">
                <span>${getCategoryDisplayName(category, locale)}</span>
                <span aria-hidden="true">+</span>
              </button>
            `
          )
          .join("")}
      </div>
    `
    : `<p class="home-empty">${copy.emptyNotice}</p>`;

  return `
    <main class="home-screen" aria-labelledby="home-title">
      <div class="home-topbar">${renderLanguageToggle(locale)}</div>
      <div class="home-mark">${copy.brand}</div>
      <h1 id="home-title">${copy.title}</h1>
      ${content}
      <a class="home-embed-link" href="./embed-demo.html?lang=${locale}">${copy.embedDemoLabel}</a>
    </main>
  `;
}
