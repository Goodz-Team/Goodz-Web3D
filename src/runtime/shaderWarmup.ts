import type { Engine } from "@babylonjs/core/Engines/engine";
import type { Effect } from "@babylonjs/core/Materials/effect";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { UnityReflectionProbeRuntime } from "../rendering/reflectionProbe";
import { assertViewerCanvasConnected } from "./lifecycle/viewerResourceLifecycle";

const WARMUP_TIMEOUT_MS = 30_000;

/** 使用首帧的实际材质和子网格提交程序。共享同一变体的正反面会命中 Babylon 的 Effect 缓存。 */
export async function warmupShaderMaterials(
  engine: Engine, meshes: AbstractMesh[], prefilter?: UnityReflectionProbeRuntime["warmupPrefilter"], signal?: AbortSignal
) {
  signal?.throwIfAborted();
  const canvas = engine.getRenderingCanvas();
  const targets = meshes.flatMap(mesh => {
    const material = mesh.material;
    if (!mesh.isVisible || !mesh.isEnabled() || !material || !mesh.getTotalVertices()) return [];
    return mesh.subMeshes.map(subMesh => ({ mesh, subMesh, material }));
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  let cancel: (() => void) | undefined;
  let failure: Error | undefined;
  let optionalFilter: Effect | undefined;
  const errors = engine.onEffectErrorObservable.add(({ effect, errors }) => {
    // 只有当前 HDR 预滤波由反射探针自行清理并降级，卡面程序失败仍须终止加载。
    if (optionalFilter && effect === optionalFilter) return;
    failure = new Error(`Shader compilation failed: ${errors}`);
  });
  const lost = engine.onContextLostObservable.add(() => {
    failure = new Error("WebGL context lost during shader warmup");
  });
  try {
    await new Promise<void>((resolve, reject) => {
      cancel = () => reject(signal?.reason);
      signal?.addEventListener("abort", cancel, { once: true });
      const startedAt = performance.now();
      let filtered = !prefilter;
      prefilter?.(effect => { optionalFilter = effect; }).then(() => { filtered = true; }, reject);

      const poll = () => {
        try {
          if (failure) throw failure;
          if (engine.isDisposed) throw new Error("Engine disposed during shader warmup");
          if (canvas) assertViewerCanvasConnected(canvas, signal);
          // 不能用 every 短路，否则柱镜编译期间纸芯程序一直没有提交。
          let ready = true;
          for (const { mesh, subMesh, material } of targets) {
            if (material.isReadyForSubMesh(mesh, subMesh, false)) continue;
            const failed = material.getActiveTextures().find(texture => texture.loadingError);
            if (failed) throw new Error(`Shader texture unavailable: ${failed.name}`);
            ready = false;
          }
          // 在途程序轮询时仍需要 KHR 引用。反射贴图、后处理也必须在恢复保护前完成。
          if (ready && filtered && engine.areAllEffectsReady()) return resolve();
          if (performance.now() - startedAt >= WARMUP_TIMEOUT_MS) throw new Error("Shader warmup timed out");
          timer = setTimeout(poll, 16);
        } catch (error) {
          reject(error);
        }
      };
      poll();
    });
  } finally {
    clearTimeout(timer);
    if (cancel) signal?.removeEventListener("abort", cancel);
    engine.onEffectErrorObservable.remove(errors);
    engine.onContextLostObservable.remove(lost);
  }
}
