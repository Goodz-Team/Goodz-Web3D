import "./shell.css";
import {
  getAppCopy,
  getAppLocale,
  getItemDisplayName,
  renderLanguageToggle
} from "../copy";
import { renderViewerLoading } from "./loading";
import type { GoodzCategory, GoodzItem } from "../../../categories";
import type { ViewerLayerDebug } from "../../../runtime/viewerTypes";

export type ViewerShellStatus = "loading" | "ready" | "error";

export function createViewerLayerDebug(debug: ViewerLayerDebug) {
  const copy = getAppCopy();
  const details = document.createElement("details");
  details.className = "viewer-layer-debug";
  const summary = document.createElement("summary");
  summary.className = "nav-button";
  summary.textContent = copy.debugLabel;
  const label = document.createElement("label");
  label.textContent = copy.layerLabel;
  const select = document.createElement("select");
  const preview = document.createElement("img");
  preview.className = "viewer-layer-image";
  preview.draggable = false;
  const switches = document.createElement("fieldset");
  switches.className = "viewer-effect-toggles";
  if (debug.effectToggles?.length) {
    const legend = document.createElement("legend");
    legend.textContent = copy.effectTogglesLabel;
    switches.append(legend);
    for (const effect of debug.effectToggles) {
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = effect.enabled;
      input.addEventListener("change", () => effect.setEnabled(input.checked));
      const effectLabel = document.createElement("label");
      effectLabel.append(input, effect.label);
      switches.append(effectLabel);
    }
  }
  const updatePreview = () => {
    const layer = debug.options.find(({ id }) => id === debug.selected);
    switches.hidden = !layer?.showEffectToggles;
    preview.hidden = !layer?.imageUrl;
    if (layer?.imageUrl) {
      preview.alt = layer.label;
      if (preview.getAttribute("src") !== layer.imageUrl) preview.src = layer.imageUrl;
    }
  };
  for (const { id, label } of debug.options) {
    select.add(new Option(label, id));
  }
  select.value = debug.selected;
  updatePreview();
  select.addEventListener("change", () => {
    debug.select(select.value);
    updatePreview();
    details.open = false;
    summary.focus({ preventScroll: true });
  });
  label.append(select);
  details.append(summary, label);
  if (debug.effectToggles?.length) details.append(switches);
  return { controls: details, preview };
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;")
    .replaceAll("'", "&#39;");
}

export function renderViewerShell(
  category: GoodzCategory,
  item: GoodzItem,
  status: ViewerShellStatus,
  statusMessage?: string
) {
  const locale = getAppLocale();
  const copy = getAppCopy(locale);
  const itemName = getItemDisplayName(item, locale);
  const errorMessage = locale === "ja" && statusMessage ? "画像のサイズが上限を超えています" : statusMessage;
  const statusText = status === "error" ? (errorMessage ?? copy.loadError) : "";
  const loadingOverlay = status === "loading" ? renderViewerLoading() : "";

  return `
    <div class="viewer-ui" aria-label="${escapeHtml(itemName)}${copy.viewerControlsSuffix}">
      <div class="viewer-actions">
        <button class="nav-button viewer-back" type="button" data-route="#/${category.id}">
          <span aria-hidden="true">←</span>
          <span>${copy.back}</span>
        </button>
        ${renderLanguageToggle(locale)}
      </div>
      <div class="viewer-title">
        <span>${escapeHtml(itemName)}</span>
        <small>${escapeHtml(item.code)}</small>
      </div>
      ${statusText ? `<div class="viewer-status">${escapeHtml(statusText)}</div>` : ""}
    </div>
    ${loadingOverlay}
  `;
}
