import { createGoodzViewer, type GoodzCategory, type GoodzItem } from "../categories";
import {
  createLoadingTimelineContext,
  loadingDurationSince,
  writeLoadingTimelineMark
} from "../debug/loadingTimeline";
import { writeDebugLog } from "../debug/log";
import { getImageDimensionLimitUserMessage } from "../platform/imageLimits";
import type { ViewerRuntime } from "../runtime/viewerTypes";
import {
  hideViewerCanvas,
  prepareViewerCanvas,
  revealViewerCanvas
} from "./ui/viewer/loading";
import { getAppCopy, getItemDisplayName } from "./ui/copy";
import { lenticularRegion, mountLenticularCanvas } from "./ui/viewer/lenticular";
import {
  createViewerBacklightToggle,
  createViewerLayerDebug,
  renderViewerShell
} from "./ui/viewer/shell";
import { parseRoute } from "./router";

type ViewerControllerOptions = {
  app: HTMLDivElement;
  canvas: HTMLCanvasElement;
};

export function createViewerController({ app, canvas }: ViewerControllerOptions) {
  const fps = new URLSearchParams(window.location.search).get("fps") === "1"
    ? document.createElement("span")
    : null;
  let activeViewer: ViewerRuntime | null = null;
  let disposeLenticularCanvas: (() => void) | null = null;
  let activeViewerRouteKey: string | null = null;
  let disposeBacklightToggle: (() => void) | null = null;
  let viewerRequestId = 0;
  let pendingLenticular: AbortController | undefined;
  let viewerCreationQueue: Promise<void> = Promise.resolve();

  function cleanupBacklightToggle() {
    disposeBacklightToggle?.();
    disposeBacklightToggle = null;
  }

  function disposeActiveViewer() {
    pendingLenticular?.abort();
    pendingLenticular = undefined;
    cleanupBacklightToggle();
    disposeLenticularCanvas?.();
    disposeLenticularCanvas = null;
    activeViewer?.dispose();
    activeViewer = null;
    activeViewerRouteKey = null;
  }

  function renderViewerStatus(
    category: GoodzCategory,
    item: GoodzItem,
    status: "loading" | "ready" | "error",
    statusMessage?: string
  ) {
    cleanupBacklightToggle();
    app.innerHTML = renderViewerShell(category, item, status, statusMessage);
    if (status === "ready" && fps) app.append(fps);
    if (status === "ready" && activeViewer?.backlightControl) {
      const { controls, dispose } = createViewerBacklightToggle(activeViewer.backlightControl);
      disposeBacklightToggle = dispose;
      app.querySelector(".viewer-actions")?.append(controls);
    }
    if (status === "ready" && activeViewer?.layerDebug) {
      const { controls, preview } = createViewerLayerDebug(activeViewer.layerDebug);
      app.append(preview);
      app.querySelector(".viewer-ui")?.append(controls);
    }
  }

  function disposeViewer() {
    viewerRequestId += 1;
    disposeActiveViewer();
    hideViewerCanvas(canvas);
  }

  function isCurrentViewerRequest(requestId: number, category: GoodzCategory, item: GoodzItem) {
    const route = parseRoute();
    return (
      requestId === viewerRequestId &&
      route.view === "item" &&
      route.category.id === category.id &&
      route.item.id === item.id
    );
  }

  async function ensureViewer(category: GoodzCategory, item: GoodzItem) {
    const requestId = ++viewerRequestId;
    const routeKey = `${category.id}/${item.id}`;
    const loadingTimeline = createLoadingTimelineContext({
      categoryId: category.id,
      itemId: item.id
    });

    writeLoadingTimelineMark("loading.app.request.start", loadingTimeline, {
      routeKey
    });

    if (activeViewer && activeViewerRouteKey === routeKey) {
      canvas.setAttribute("aria-label", `${getItemDisplayName(item)} ${getAppCopy().viewerAriaSuffix}`);
      revealViewerCanvas(canvas);
      renderViewerStatus(category, item, "ready");
      writeLoadingTimelineMark("loading.app.cacheHit", loadingTimeline, {
        totalMs: loadingDurationSince(loadingTimeline.loadingStartedAt)
      });
      return;
    }

    disposeActiveViewer();
    prepareViewerCanvas(canvas, `${getItemDisplayName(item)} ${getAppCopy().viewerAriaSuffix}`);
    renderViewerStatus(category, item, "loading");
    writeLoadingTimelineMark("loading.app.spinner.shown", loadingTimeline);

    const queueStartedAt = performance.now();
    writeLoadingTimelineMark("loading.app.queue.wait.start", loadingTimeline);
    const createCurrentViewer = async () => {
      writeLoadingTimelineMark("loading.app.queue.wait.done", loadingTimeline, {
        durationMs: loadingDurationSince(queueStartedAt)
      });

      if (!isCurrentViewerRequest(requestId, category, item)) {
        writeLoadingTimelineMark("loading.app.request.staleBeforeCreate", loadingTimeline);
        return;
      }

      const createStartedAt = performance.now();
      const controller = category.id === "lenticular_card" ? new AbortController() : undefined;
      pendingLenticular = controller;
      try {
        writeLoadingTimelineMark("loading.app.viewerCreate.start", loadingTimeline);
        const runtime = await createGoodzViewer(canvas, category, item, {
          loadingTimeline,
          ...(category.id === "lenticular_card" && {
            signal: controller?.signal,
            transparentBackground: true,
            displayRegion: lenticularRegion(canvas, item)
          })
        });
        writeLoadingTimelineMark("loading.app.viewerCreate.done", loadingTimeline, {
          durationMs: loadingDurationSince(createStartedAt)
        });

        if (!isCurrentViewerRequest(requestId, category, item)) {
          writeLoadingTimelineMark("loading.app.request.staleAfterCreate", loadingTimeline);
          runtime.dispose();
          return;
        }

        if (fps) {
          fps.className = "viewer-fps";
          fps.textContent = "";
          runtime.observeFps?.((value) => {
            fps.textContent = `${Math.round(value)} FPS`;
          });
        }
        activeViewer = runtime;
        activeViewerRouteKey = routeKey;
        if (category.id === "lenticular_card") {
          disposeLenticularCanvas = mountLenticularCanvas(canvas, item, runtime);
        }
        revealViewerCanvas(canvas);
        renderViewerStatus(category, item, "ready");
        writeLoadingTimelineMark("loading.app.ready", loadingTimeline, {
          totalMs: loadingDurationSince(loadingTimeline.loadingStartedAt)
        });
      } catch (error) {
        if (!isCurrentViewerRequest(requestId, category, item)) {
          writeLoadingTimelineMark("loading.app.request.staleAfterError", loadingTimeline);
          return;
        }

        disposeActiveViewer();
        hideViewerCanvas(canvas);
        renderViewerStatus(category, item, "error", getImageDimensionLimitUserMessage(error) ?? undefined);
        writeLoadingTimelineMark("loading.app.error", loadingTimeline, {
          durationMs: loadingDurationSince(createStartedAt),
          totalMs: loadingDurationSince(loadingTimeline.loadingStartedAt)
        });
        writeDebugLog("error", "app.viewer.create.failed", {
          categoryId: category.id,
          itemId: item.id,
          error
        });
      } finally {
        if (pendingLenticular === controller) pendingLenticular = undefined;
      }
    };

    viewerCreationQueue = viewerCreationQueue
      .catch((error) => {
        writeDebugLog("warn", "app.viewer.queue.previousFailed", error);
      })
      .then(createCurrentViewer);
    void viewerCreationQueue;
  }

  return {
    disposeViewer,
    ensureViewer
  };
}
