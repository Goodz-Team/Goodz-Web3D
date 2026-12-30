import "./app.css";
import { LOCAL_DEMO_CATEGORIES } from "../categories";
import { writeDebugLog } from "../debug/log";
import { itemHash, parseRoute, setRoute } from "./router";
import { renderCatalogScreen } from "./ui/catalog/catalog";
import {
  detectAppLocale,
  getAppCopy,
  getAppLocale,
  getCategoryDisplayName,
  getItemDisplayName,
  setAppLocale,
  toggleAppLocale
} from "./ui/copy";
import { renderHomeScreen } from "./ui/home/home";
import { createViewerController } from "./viewerController";

export function bootstrapApp() {
  const app = document.querySelector<HTMLDivElement>("#app");
  const canvas = document.querySelector<HTMLCanvasElement>("#renderCanvas");

  if (!app || !canvas) {
    writeDebugLog("error", "app.bootstrap.missingRoot", {
      hasApp: Boolean(app),
      hasCanvas: Boolean(canvas)
    });
    throw new Error("Missing app root or render canvas");
  }

  const appRoot = app;
  const renderCanvas = canvas;
  const viewerController = createViewerController({ app: appRoot, canvas: renderCanvas });

  // Sync <html lang> with the detected/stored locale.
  setAppLocale(getAppLocale());

  function renderHome() {
    const copy = getAppCopy();
    document.title = `${copy.brand} - ${copy.title}`;
    viewerController.disposeViewer();
    appRoot.dataset.view = "home";
    appRoot.innerHTML = renderHomeScreen(LOCAL_DEMO_CATEGORIES);
  }

  function renderCategory(route: ReturnType<typeof parseRoute> & { view: "category" }) {
    const copy = getAppCopy();
    document.title = `${getCategoryDisplayName(route.category)} - ${copy.brand}`;
    viewerController.disposeViewer();
    appRoot.dataset.view = "category";
    appRoot.innerHTML = renderCatalogScreen(route.category);
  }

  function renderItem(route: ReturnType<typeof parseRoute> & { view: "item" }) {
    const hash = itemHash(route.category, route.item);
    const current = window.location.hash;
    const path = current.split("?")[0];
    if (path !== hash) {
      window.history.replaceState(window.history.state, "", hash + current.slice(path.length));
    }
    const copy = getAppCopy();
    document.title = `${getItemDisplayName(route.item)} - ${copy.brand}`;
    appRoot.dataset.view = "viewer";
    void viewerController.ensureViewer(route.category, route.item);
  }

  let renderedUrl: string;

  function renderRoute() {
    const route = parseRoute();
    if (route.view === "home") {
      renderHome();
    } else if (route.view === "category") {
      renderCategory(route);
    } else {
      renderItem(route);
    }
    // Opening an older item link can replace the hash during rendering.
    renderedUrl = window.location.href;
  }

  appRoot.addEventListener("click", (event) => {
    const langToggle =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>('[data-action="toggle-locale"]')
        : null;
    if (langToggle) {
      event.preventDefault();
      toggleAppLocale(langToggle.dataset.locale);
      renderRoute();
      return;
    }

    const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-route]") : null;

    if (!target) {
      return;
    }

    event.preventDefault();
    setRoute(target.dataset.route ?? "#/", renderRoute);
  });

  function restoreRoute() {
    // A single traversal can fire both popstate and hashchange.
    if (window.location.href === renderedUrl) return;
    setAppLocale(detectAppLocale());
    renderRoute();
  }

  window.addEventListener("popstate", restoreRoute);
  window.addEventListener("hashchange", restoreRoute);

  if (!window.location.hash) {
    window.history.replaceState(null, "", "#/");
  }

  renderRoute();
}
