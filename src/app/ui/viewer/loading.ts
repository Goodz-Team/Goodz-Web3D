import "./loading.css";
import { getAppCopy } from "../copy";

export function renderViewerLoading() {
  const copy = getAppCopy();
  return `
    <div class="viewer-loading" role="status" aria-live="polite">
      <span class="viewer-loading-ring" aria-hidden="true"></span>
      <span class="viewer-loading-label">${copy.loading}</span>
    </div>
  `;
}

export function hideViewerCanvas(canvas: HTMLCanvasElement) {
  canvas.hidden = true;
  canvas.style.display = "none";
  canvas.dataset.loading = "true";
  canvas.removeAttribute("aria-busy");
}

export function prepareViewerCanvas(canvas: HTMLCanvasElement, ariaLabel: string) {
  canvas.hidden = false;
  canvas.style.display = "block";
  canvas.dataset.loading = "true";
  canvas.setAttribute("aria-busy", "true");
  canvas.setAttribute("aria-label", ariaLabel);
}

export function revealViewerCanvas(canvas: HTMLCanvasElement) {
  delete canvas.dataset.loading;
  canvas.setAttribute("aria-busy", "false");
}
