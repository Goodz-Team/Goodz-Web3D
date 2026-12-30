import type { GoodzItem } from "../../../categories";
import type { ViewerRuntime } from "../../../runtime/viewerTypes";

// 只调整展厅投影取景，保留柱镜制版时的视距。竖卡在窄屏上可以高于屏宽。
export function lenticularRegion(canvas: HTMLCanvasElement, item: GoodzItem) {
  const { clientWidth: w, clientHeight: h } = canvas;
  const portrait = "kind" in item && item.kind === "print";
  const available = Math.max(h * 0.5, h - 184);
  const longEdge = Math.min(w * (portrait ? 1.18 : 0.88), h * 0.76, available);
  return { width: longEdge / 0.82, center: { x: w / 2, y: h / 2 } };
}

export function mountLenticularCanvas(
  canvas: HTMLCanvasElement,
  item: GoodzItem,
  viewer: Pick<ViewerRuntime, "setDisplayRegion">
) {
  const updateRegion = () => viewer.setDisplayRegion(lenticularRegion(canvas, item));
  const resize = typeof ResizeObserver === "function" ? new ResizeObserver(updateRegion) : null;
  if (resize) {
    resize.observe(canvas);
  } else {
    updateRegion();
    window.addEventListener("resize", updateRegion);
  }
  canvas.classList.add("lenticular-canvas");

  return () => {
    if (resize) resize.disconnect();
    else window.removeEventListener("resize", updateRegion);
    canvas.classList.remove("lenticular-canvas");
  };
}
