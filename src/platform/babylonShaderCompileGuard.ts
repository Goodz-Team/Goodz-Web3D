import type { Engine } from "@babylonjs/core/Engines/engine";
import { getStateObject } from "@babylonjs/core/Engines/thinEngine.functions.js";

type WebglEngineInternals = Engine & {
  _gl?: WebGLRenderingContext | WebGL2RenderingContext | null;
};

export function disableBabylonParallelShaderCompilation(engine: Engine) {
  const caps = engine.getCaps();
  if (!caps.parallelShaderCompile) {
    return;
  }

  caps.parallelShaderCompile = undefined;

  const gl = (engine as WebglEngineInternals)._gl;
  if (!gl) {
    return;
  }

  const state = getStateObject(gl);
  state.parallelShaderCompile = undefined;
  state.disableParallelShaderCompile = true;
}

/** 只在独占该引擎的预热阶段开启。任务须等所有在途 Effect 完成，失败时由查看器销毁引擎。 */
export function getParallelShaderCompileScope(engine: Engine) {
  const gl = (engine as WebglEngineInternals)._gl;
  const ext = gl?.getExtension("KHR_parallel_shader_compile");
  if (!gl || !ext?.COMPLETION_STATUS_KHR) return;

  return async (warmup: () => Promise<void>) => {
    if (engine.isDisposed || gl.isContextLost()) throw new Error("WebGL unavailable during shader warmup");
    const caps = engine.getCaps();
    const state = getStateObject(gl);
    const previousCaps = caps.parallelShaderCompile;
    const previousState = state.parallelShaderCompile;
    const previousDisabled = state.disableParallelShaderCompile;
    try {
      caps.parallelShaderCompile = state.parallelShaderCompile = ext;
      state.disableParallelShaderCompile = false;
      await warmup();
    } finally {
      caps.parallelShaderCompile = previousCaps;
      state.parallelShaderCompile = previousState;
      state.disableParallelShaderCompile = previousDisabled;
    }
  };
}
