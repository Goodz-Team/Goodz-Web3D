export type EmbedDisposalStep = "runtime" | "context" | "root";

export type EmbedDisposalOptions = {
  disposeRuntime(): void;
  releaseContext(): void;
  removeRoot(): void;
  onCleanupError?: (error: unknown, step: EmbedDisposalStep) => void;
};

export function createEmbedDisposal({
  disposeRuntime,
  releaseContext,
  removeRoot,
  onCleanupError
}: EmbedDisposalOptions): () => void {
  let disposed = false;
  const steps: ReadonlyArray<{ name: EmbedDisposalStep; run: () => void }> = [
    { name: "runtime", run: disposeRuntime },
    { name: "context", run: releaseContext },
    { name: "root", run: removeRoot }
  ];

  return () => {
    if (disposed) {
      return;
    }
    disposed = true;

    for (const step of steps) {
      try {
        step.run();
      } catch (error) {
        onCleanupError?.(error, step.name);
      }
    }
  };
}
