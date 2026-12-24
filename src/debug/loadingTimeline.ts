import { writeDebugLog } from "./log";

export type LoadingTimelineContext = {
  traceId: string;
  loadingStartedAt: number;
  categoryId?: string;
  itemId?: string;
};

let nextLoadingTraceId = 0;

function roundMs(value: number) {
  return Math.round(value * 10) / 10;
}

export function createLoadingTimelineContext(context: {
  categoryId: string;
  itemId: string;
}): LoadingTimelineContext {
  nextLoadingTraceId += 1;
  return {
    traceId: `${Date.now().toString(36)}-${nextLoadingTraceId.toString(36)}`,
    loadingStartedAt: performance.now(),
    categoryId: context.categoryId,
    itemId: context.itemId
  };
}

export function loadingDurationSince(startedAt: number) {
  return roundMs(performance.now() - startedAt);
}

export function writeLoadingTimelineMark(
  eventName: string,
  context: LoadingTimelineContext | undefined,
  detail: Record<string, unknown> = {}
) {
  if (!context) {
    return;
  }

  writeDebugLog("info", eventName, {
    traceId: context.traceId,
    elapsedMs: loadingDurationSince(context.loadingStartedAt),
    categoryId: context.categoryId,
    itemId: context.itemId,
    ...detail
  });
}
