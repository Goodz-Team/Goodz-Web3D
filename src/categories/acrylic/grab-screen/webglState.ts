export type WebGlContext = WebGLRenderingContext | WebGL2RenderingContext;

type Texture2DState = {
  activeTexture: number;
  activeTextureBinding: WebGLTexture | null;
  texture0Binding: WebGLTexture | null;
};

export type WebGl2State = {
  readFramebuffer: WebGLFramebuffer | null;
  drawFramebuffer: WebGLFramebuffer | null;
  activeTexture: number;
  activeTextureBinding: WebGLTexture | null;
  texture0Binding: WebGLTexture | null;
  program: WebGLProgram | null;
  arrayBuffer: WebGLBuffer | null;
  vertexArray: WebGLVertexArrayObject | null;
  viewport: [number, number, number, number];
  blendEnabled: boolean;
  depthTestEnabled: boolean;
  cullFaceEnabled: boolean;
  scissorTestEnabled: boolean;
};

function captureTexture2DState(gl: WebGlContext): Texture2DState {
  const activeTexture = gl.getParameter(gl.ACTIVE_TEXTURE) as number;
  const activeTextureBinding = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null;

  gl.activeTexture(gl.TEXTURE0);
  const texture0Binding = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null;
  gl.activeTexture(activeTexture);

  return {
    activeTexture,
    activeTextureBinding,
    texture0Binding
  };
}

function restoreTexture2DState(gl: WebGlContext, state: Texture2DState) {
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, state.texture0Binding);
  gl.activeTexture(state.activeTexture);

  if (state.activeTexture !== gl.TEXTURE0) {
    gl.bindTexture(gl.TEXTURE_2D, state.activeTextureBinding);
  }
}

function setCapability(gl: WebGlContext, capability: number, enabled: boolean) {
  if (enabled) {
    gl.enable(capability);
  } else {
    gl.disable(capability);
  }
}

export function withPreservedTexture2D<T>(gl: WebGlContext, callback: () => T) {
  const state = captureTexture2DState(gl);

  try {
    return callback();
  } finally {
    restoreTexture2DState(gl, state);
  }
}

export function captureWebGl2State(gl: WebGL2RenderingContext): WebGl2State {
  const textureState = captureTexture2DState(gl);
  const viewport = gl.getParameter(gl.VIEWPORT) as Int32Array;

  return {
    readFramebuffer: gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null,
    drawFramebuffer: gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null,
    activeTexture: textureState.activeTexture,
    activeTextureBinding: textureState.activeTextureBinding,
    texture0Binding: textureState.texture0Binding,
    program: gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram | null,
    arrayBuffer: gl.getParameter(gl.ARRAY_BUFFER_BINDING) as WebGLBuffer | null,
    vertexArray: gl.getParameter(gl.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null,
    viewport: [viewport[0], viewport[1], viewport[2], viewport[3]],
    blendEnabled: gl.isEnabled(gl.BLEND),
    depthTestEnabled: gl.isEnabled(gl.DEPTH_TEST),
    cullFaceEnabled: gl.isEnabled(gl.CULL_FACE),
    scissorTestEnabled: gl.isEnabled(gl.SCISSOR_TEST)
  };
}

export function restoreWebGl2State(gl: WebGL2RenderingContext, state: WebGl2State) {
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, state.readFramebuffer);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, state.drawFramebuffer);
  gl.viewport(state.viewport[0], state.viewport[1], state.viewport[2], state.viewport[3]);
  setCapability(gl, gl.BLEND, state.blendEnabled);
  setCapability(gl, gl.DEPTH_TEST, state.depthTestEnabled);
  setCapability(gl, gl.CULL_FACE, state.cullFaceEnabled);
  setCapability(gl, gl.SCISSOR_TEST, state.scissorTestEnabled);
  gl.bindVertexArray(state.vertexArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, state.arrayBuffer);
  gl.useProgram(state.program);
  restoreTexture2DState(gl, state);
}

export function withPreservedWebGl2State<T>(
  gl: WebGL2RenderingContext,
  callback: (state: WebGl2State) => T
) {
  const state = captureWebGl2State(gl);

  try {
    return callback(state);
  } finally {
    restoreWebGl2State(gl, state);
  }
}
