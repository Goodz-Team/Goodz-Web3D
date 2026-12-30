import type { GoodzItem } from "../../../categories";
import type { ViewerRuntime } from "../../../runtime/viewerTypes";
import { getAppLocale } from "../copy";

// 一次往返 8 秒。两侧越过变图角度，在端点减速，留出看清第二幅图的时间。
const swing = (ms: number) => 22 * Math.sin(ms * Math.PI / 4000);

// 只调整展厅投影取景，保留柱镜制版时的视距。竖卡在窄屏上可以高于屏宽。
export function lenticularRegion(canvas: HTMLCanvasElement, item: GoodzItem) {
  const { clientWidth: w, clientHeight: h } = canvas;
  const portrait = "kind" in item && item.kind === "print";
  const available = Math.max(h * 0.5, h - 184);
  const longEdge = Math.min(w * (portrait ? 1.18 : 0.88), h * 0.76, available);
  return { width: longEdge / 0.82, center: { x: w / 2, y: h / 2 } };
}

export function mountLenticularControls(
  container: HTMLElement,
  canvas: HTMLCanvasElement,
  item: GoodzItem,
  viewer: Pick<ViewerRuntime, "getRotation" | "setRotation" | "setDisplayRegion">
) {
  const labels = {
    zh: { hint: "左右拖动卡片切换画面", play: "播放演示", pause: "暂停演示", reset: "回正" },
    en: { hint: "Drag sideways to switch images", play: "Play", pause: "Pause", reset: "Reset" },
    ja: { hint: "左右にドラッグして絵柄を切り替え", play: "再生", pause: "一時停止", reset: "正面に戻す" }
  }[getAppLocale()];
  const controls = document.createElement("div");
  controls.className = "lenticular-controls";
  const hint = document.createElement("span");
  hint.textContent = labels.hint;
  const play = document.createElement("button");
  play.className = "nav-button lenticular-play";
  play.textContent = labels.play;
  const reset = document.createElement("button");
  reset.className = "nav-button";
  reset.textContent = labels.reset;
  play.type = reset.type = "button";
  controls.append(hint, play, reset);
  const updateRegion = () => viewer.setDisplayRegion(lenticularRegion(canvas, item));
  const resize = typeof ResizeObserver === "function" ? new ResizeObserver(updateRegion) : null;
  if (resize) {
    resize.observe(canvas);
  } else {
    updateRegion();
    window.addEventListener("resize", updateRegion);
  }
  container.append(controls);
  canvas.classList.add("lenticular-canvas");

  let frame: number | null = null;
  let elapsed = 0;

  function pause() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    play.textContent = labels.play;
    play.removeAttribute("data-playing");
  }

  function interrupt() {
    pause();
    elapsed = 0;
  }

  play.addEventListener("click", () => {
    if (frame !== null) return pause();
    play.textContent = labels.pause;
    play.setAttribute("data-playing", "");
    // 从手动停留的角度平滑进入演示，暂停后继续则沿用原来的摆动方向。
    const { yaw, pitch } = viewer.getRotation();
    const offset = ((yaw - swing(elapsed)) % 360 + 540) % 360 - 180;
    const start = elapsed;
    let previous = performance.now();
    function tick(now: number) {
      elapsed += Math.max(0, Math.min(now - previous, 100));
      previous = now;
      const remaining = Math.max(0, 1 - (elapsed - start) / 650) ** 2;
      viewer.setRotation(swing(elapsed) + offset * remaining, pitch * remaining, { animate: false });
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  });
  reset.addEventListener("click", () => {
    interrupt();
    viewer.setRotation(0, 0);
  });
  canvas.addEventListener("pointerdown", interrupt);

  return () => {
    pause();
    canvas.removeEventListener("pointerdown", interrupt);
    if (resize) resize.disconnect();
    else window.removeEventListener("resize", updateRegion);
    canvas.classList.remove("lenticular-canvas");
    controls.remove();
  };
}
