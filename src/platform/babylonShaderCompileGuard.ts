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
