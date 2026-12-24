type Disposable = {
  dispose(): void;
};

type RenderLoopEngine = Disposable & {
  stopRenderLoop(renderFrame?: () => void): void;
};

export type BabylonRuntimeDisposalStep = "gesture" | "render-loop" | "scene" | "engine";

export type BabylonRuntimeDisposalOptions = {
  engine: RenderLoopEngine;
  scene?: Disposable | null;
  gesture?: Disposable | null;
  renderFrame?: () => void;
  onCleanupError?: (error: unknown, step: BabylonRuntimeDisposalStep) => void;
};

export class ViewerCanvasDetachedError extends Error {
  constructor() {
    super("Viewer canvas was detached during initialization");
    this.name = "ViewerCanvasDetachedError";
  }
}

export function assertViewerCanvasConnected(
  canvas: Pick<HTMLCanvasElement, "isConnected">,
  signal?: AbortSignal
): void {
  signal?.throwIfAborted();
  if (!canvas.isConnected) {
    throw new ViewerCanvasDetachedError();
  }
}

export function disposeBabylonRuntimeResources({
  engine,
  scene,
  gesture,
  renderFrame,
  onCleanupError
}: BabylonRuntimeDisposalOptions): void {
  const steps: ReadonlyArray<{
    name: BabylonRuntimeDisposalStep;
    run: () => void;
  }> = [
    { name: "gesture", run: () => gesture?.dispose() },
    { name: "render-loop", run: () => engine.stopRenderLoop(renderFrame) },
    { name: "scene", run: () => scene?.dispose() },
    { name: "engine", run: () => engine.dispose() }
  ];

  for (const step of steps) {
    try {
      step.run();
    } catch (error) {
      onCleanupError?.(error, step.name);
    }
  }
}

export async function disposeBabylonRuntimeResourcesAfterModelImport({
  modelImport,
  ...options
}: BabylonRuntimeDisposalOptions & { modelImport?: Promise<unknown> | null }): Promise<void> {
  await modelImport?.catch(() => undefined);
  disposeBabylonRuntimeResources(options);
}
