import type { DisplayRegion } from "../runtime/viewerTypes";

export type EmbedSurface = {
  root: HTMLDivElement;
  viewport: HTMLDivElement;
  canvas: HTMLCanvasElement;
  label: HTMLSpanElement;
  error: HTMLSpanElement;
  regionDebug: HTMLDivElement | null;
  sparkleToggle?: HTMLLabelElement;
};

const EMBED_STYLE_ID = "goodz-viewer-embed-style";
const LOADING_LABEL = "加载中";
const ERROR_LABEL = "加载失败";

function isJapanese() {
  return /^ja(?:-|$)/i.test(document.documentElement.lang);
}

function ensureEmbedStyles() {
  if (document.getElementById(EMBED_STYLE_ID)) {
    return;
  }

  const style = document.createElement("style");
  style.id = EMBED_STYLE_ID;
  style.textContent = `
.goodz-viewer-root {
  position: relative;
  width: 100%;
  height: 100%;
  min-width: 1px;
  min-height: 1px;
  margin: 0;
  padding: 0;
  overflow: hidden;
  background: transparent;
}

.goodz-viewer-canvas {
  /* 双 canvas 缓冲：轮播切换时新旧谷子交叉淡入，旧画面保持到新 viewer ready */
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  vertical-align: top;
  margin: 0;
  padding: 0;
  border: 0;
  transition: opacity 240ms ease;
  /* Babylon 会给 canvas 设置 tabIndex（engine.canvasTabIndex 默认 1），
     点击后 canvas 获得焦点，浏览器会画默认 focus 边框，这里去掉 */
  outline: none;
  touch-action: none;
  -webkit-tap-highlight-color: transparent;
}

.goodz-viewer-canvas:focus-visible {
  outline: 3px solid #7fd7ce;
  outline-offset: -5px;
}

.goodz-viewer-viewport {
  position: absolute;
  inset: 0;
  min-width: 1px;
  min-height: 1px;
  overflow: hidden;
}

.goodz-viewer-sparkle {
  position: absolute;
  top: max(12px, env(safe-area-inset-top));
  right: max(12px, env(safe-area-inset-right));
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 42px;
  padding: 0 14px;
  border: 1px solid #ffffff38;
  border-radius: 24px;
  background: #1d1c26eb;
  color: white;
  font: 500 14px/1 system-ui, sans-serif;
  cursor: pointer;
  user-select: none;
}

.goodz-viewer-sparkle input {
  appearance: none;
  width: 36px;
  height: 20px;
  margin: 0;
  border-radius: 10px;
  background: radial-gradient(circle at 10px, white 7px, transparent 8px) #686773;
  cursor: pointer;
}

.goodz-viewer-sparkle input:checked {
  background: radial-gradient(circle at 26px, white 7px, transparent 8px) #8662df;
}

.goodz-viewer-sparkle input:focus-visible {
  outline: 2px solid white;
  outline-offset: 3px;
}

.goodz-viewer-region-debug {
  position: absolute;
  z-index: 2147483647;
  box-sizing: border-box;
  border: 6px solid #00ffcc;
  background: rgba(0, 255, 204, 0.22);
  box-shadow:
    0 0 0 2px rgba(0, 0, 0, 0.6),
    0 0 0 4px rgba(0, 255, 204, 0.35),
    inset 0 0 28px rgba(0, 255, 204, 0.22);
  pointer-events: none;
}

.goodz-viewer-region-debug::before {
  content: "";
  position: absolute;
  inset: 0;
  background:
    linear-gradient(to right, transparent calc(50% - 2px), rgba(0, 255, 204, 0.75) calc(50% - 2px), rgba(0, 255, 204, 0.75) 50%, transparent 50%),
    linear-gradient(to bottom, transparent calc(50% - 2px), rgba(0, 255, 204, 0.75) calc(50% - 2px), rgba(0, 255, 204, 0.75) 50%, transparent 50%);
}

.goodz-viewer-region-debug::after {
  content: attr(data-label);
  position: absolute;
  top: 8px;
  left: 8px;
  padding: 5px 9px;
  border-radius: 5px;
  background: #00ffcc;
  color: #000;
  font: 800 15px/1 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  white-space: nowrap;
}

.goodz-viewer-loading {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: grid;
  place-items: center;
  pointer-events: none;
  background: rgba(5, 5, 9, 0.88);
  opacity: 1;
  visibility: visible;
  transition: opacity 240ms ease, visibility 240ms ease;
}

.goodz-viewer-root[data-transparent-background="true"] .goodz-viewer-loading {
  background: transparent;
}

.goodz-viewer-root[data-state="ready"] .goodz-viewer-loading {
  opacity: 0;
  visibility: hidden;
}

.goodz-viewer-ring {
  display: block;
  box-sizing: border-box;
  width: 36px;
  height: 36px;
  border: 2px solid rgba(182, 176, 164, 0.44);
  border-top-color: #fff8e9;
  border-radius: 50%;
  background: transparent;
  animation: goodz-viewer-spin 800ms linear infinite;
}

.goodz-viewer-root[data-transparent-background="true"] .goodz-viewer-ring {
  border-color: #b6b0a4;
  border-top-color: #20241f;
}

.goodz-viewer-label {
  position: fixed;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.goodz-viewer-error {
  display: none;
  place-items: center;
  min-height: 42px;
  padding: 7px 12px;
  border: 1px solid rgba(255, 248, 233, 0.16);
  border-radius: 6px;
  color: #7fd7ce;
  background: rgba(8, 8, 8, 0.72);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  font: 900 14px / 1.1 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  letter-spacing: 0;
}

.goodz-viewer-root[data-state="error"] .goodz-viewer-label,
.goodz-viewer-root[data-state="error"] .goodz-viewer-ring {
  display: none;
}

.goodz-viewer-root[data-state="error"] .goodz-viewer-error {
  display: grid;
}

@keyframes goodz-viewer-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .goodz-viewer-loading {
    transition: none;
  }

  .goodz-viewer-canvas {
    transition: none;
  }

  .goodz-viewer-ring {
    animation: none;
  }
}
`;
  document.head.appendChild(style);
}

export function updateSparkleToggle(surface: EmbedSurface, setEnabled?: (enabled: boolean) => void) {
  surface.sparkleToggle?.remove();
  surface.sparkleToggle = undefined;
  if (!setEnabled) return;

  const label = document.createElement("label");
  label.className = "goodz-viewer-sparkle";
  label.textContent = isJapanese() ? "ラメ" : "细闪";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.setAttribute("role", "switch");
  input.checked = true;
  input.onchange = () => setEnabled(input.checked);
  label.appendChild(input);
  surface.sparkleToggle = surface.root.appendChild(label);
}

export function updateRegionDebugOverlay(
  surface: EmbedSurface,
  displayRegion: DisplayRegion | undefined,
  debugDrawRegion: boolean
) {
  if (!debugDrawRegion || !displayRegion) {
    if (surface.regionDebug) {
      surface.regionDebug.remove();
      surface.regionDebug = null;
    }
    return;
  }

  let overlay = surface.regionDebug;
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.className = "goodz-viewer-region-debug";
    surface.root.appendChild(overlay);
    surface.regionDebug = overlay;
  }

  const { width, center } = displayRegion;
  overlay.dataset.label = `${Math.round(width)}×${Math.round(width)}`;
  overlay.style.left = `${center.x - width * 0.5}px`;
  overlay.style.top = `${center.y - width * 0.5}px`;
  overlay.style.width = `${width}px`;
  overlay.style.height = `${width}px`;
}

export function createEmbedSurface(options: {
  container: HTMLElement;
  transparentBackground?: boolean;
  ariaLabel?: string;
}): EmbedSurface {
  ensureEmbedStyles();

  const root = document.createElement("div");
  root.className = "goodz-viewer-root";
  root.dataset.state = "loading";
  if (options.transparentBackground) {
    root.dataset.transparentBackground = "true";
  }

  const viewport = document.createElement("div");
  viewport.className = "goodz-viewer-viewport";

  const canvas = document.createElement("canvas");
  // Never apply options.className to the canvas — external CSS targeting that
  // class (e.g. flex, position, margin) would break the canvas layout.
  canvas.className = "goodz-viewer-canvas";
  canvas.setAttribute("aria-label", options.ariaLabel ?? (isJapanese() ? "グッズの3D表示" : "3D goodz viewer"));
  canvas.setAttribute("aria-busy", "true");

  const loading = document.createElement("div");
  loading.className = "goodz-viewer-loading";
  loading.setAttribute("role", "status");
  loading.setAttribute("aria-live", "polite");

  const ring = document.createElement("span");
  ring.className = "goodz-viewer-ring";
  ring.setAttribute("aria-hidden", "true");

  const label = document.createElement("span");
  label.className = "goodz-viewer-label";
  label.textContent = isJapanese() ? "読み込み中" : LOADING_LABEL;

  const error = document.createElement("span");
  error.className = "goodz-viewer-error";
  error.textContent = isJapanese() ? "読み込めませんでした" : ERROR_LABEL;

  loading.append(ring, label, error);
  viewport.append(canvas, loading);
  root.append(viewport);
  options.container.appendChild(root);

  // Force a synchronous layout reflow so the canvas gets its final CSS
  // position and dimensions before the viewer starts computing framing.
  // eslint-disable-next-line @typescript-eslint/no-unused-expressions
  root.offsetHeight;

  return { root, viewport, canvas, label, error, regionDebug: null };
}

export function showEmbedLoading(surface: EmbedSurface, categoryId?: string) {
  surface.root.dataset.state = "loading";
  if (categoryId) surface.root.dataset.category = categoryId;
  const japanese = isJapanese();
  surface.label.textContent = japanese ? "読み込み中" : LOADING_LABEL;
  surface.error.textContent = japanese ? "読み込めませんでした" : ERROR_LABEL;
}

export function showEmbedReady(surface: EmbedSurface) {
  surface.root.dataset.state = "ready";
}

export function showEmbedError(surface: EmbedSurface) {
  surface.root.dataset.state = "error";
}
