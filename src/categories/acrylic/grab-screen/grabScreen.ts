import { Engine } from "@babylonjs/core/Engines/engine";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Scene } from "@babylonjs/core/scene";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { assertCodeCreatedImageWithinLimit } from "../../../platform/imageLimits";
import { ACRYLIC_GRAB_RENDERING_GROUP } from "../layers/layers";
import { withPreservedTexture2D, withPreservedWebGl2State } from "./webglState";

type WebGlEngine = Engine & {
  _gl?: WebGLRenderingContext | WebGL2RenderingContext;
};

type InternalTextureWithSize = {
  baseWidth: number;
  baseHeight: number;
  width: number;
  height: number;
  isReady: boolean;
  type?: number;
  _hardwareTexture?: {
    underlyingResource?: WebGLTexture;
  } | null;
};

type AcrylicGrabState = {
  framebuffer: WebGLFramebuffer | null;
  resolveFramebuffer: WebGLFramebuffer | null;
  resolveTexture: WebGLTexture | null;
  resolveWidth: number;
  resolveHeight: number;
  resolveType: number | null;
  copyProgram: WebGLProgram | null;
  copyVertexArray: WebGLVertexArrayObject | null;
  copyVertexBuffer: WebGLBuffer | null;
  copySamplerLocation: WebGLUniformLocation | null;
};

const UNITY_GRAB_TEXTURE_MAX_EDGE = 1024;

function isWebGl2Context(gl: WebGLRenderingContext | WebGL2RenderingContext): gl is WebGL2RenderingContext {
  return typeof (gl as WebGL2RenderingContext).blitFramebuffer === "function";
}

function createShader(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);

  if (!shader) {
    return null;
  }

  gl.shaderSource(shader, source);
  gl.compileShader(shader);

  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }

  return shader;
}

function createGrabCopyProgram(gl: WebGL2RenderingContext) {
  const vertexShader = createShader(
    gl,
    gl.VERTEX_SHADER,
    `#version 300 es
precision highp float;
layout(location = 0) in vec2 position;
out vec2 vUV;
void main() {
  vUV = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`
  );
  const fragmentShader = createShader(
    gl,
    gl.FRAGMENT_SHADER,
    `#version 300 es
precision highp float;
uniform sampler2D sourceTexture;
in vec2 vUV;
out vec4 outColor;
void main() {
  outColor = texture(sourceTexture, clamp(vUV, vec2(0.0), vec2(1.0)));
}`
  );

  if (!vertexShader || !fragmentShader) {
    if (vertexShader) {
      gl.deleteShader(vertexShader);
    }
    if (fragmentShader) {
      gl.deleteShader(fragmentShader);
    }
    return null;
  }

  const program = gl.createProgram();

  if (!program) {
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    return null;
  }

  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  gl.deleteShader(vertexShader);
  gl.deleteShader(fragmentShader);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  return program;
}

function ensureGrabCopyResources(gl: WebGL2RenderingContext, state: AcrylicGrabState) {
  if (!state.copyProgram) {
    state.copyProgram = createGrabCopyProgram(gl);
    state.copySamplerLocation = state.copyProgram ? gl.getUniformLocation(state.copyProgram, "sourceTexture") : null;
  }

  if (!state.copyVertexBuffer) {
    state.copyVertexBuffer = gl.createBuffer();
  }

  if (!state.copyVertexArray) {
    state.copyVertexArray = gl.createVertexArray();
  }

  if (!state.copyProgram || !state.copyVertexBuffer || !state.copyVertexArray) {
    return false;
  }

  return withPreservedWebGl2State(gl, () => {
    gl.bindVertexArray(state.copyVertexArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, state.copyVertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    return true;
  });
}

function getReadFramebufferComponentType(gl: WebGL2RenderingContext, sourceFramebuffer: WebGLFramebuffer | null) {
  if (!sourceFramebuffer) {
    return gl.UNSIGNED_NORMALIZED;
  }

  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, sourceFramebuffer);
  return gl.getFramebufferAttachmentParameter(
    gl.READ_FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE
  ) as number;
}

function getUnityGrabTextureSize(sourceWidth: number, sourceHeight: number) {
  const safeWidth = Math.max(1, sourceWidth);
  const safeHeight = Math.max(1, sourceHeight);

  if (safeWidth > safeHeight) {
    return {
      width: UNITY_GRAB_TEXTURE_MAX_EDGE,
      height: Math.max(1, Math.floor((safeHeight / safeWidth) * UNITY_GRAB_TEXTURE_MAX_EDGE))
    };
  }

  return {
    width: Math.max(1, Math.floor((safeWidth / safeHeight) * UNITY_GRAB_TEXTURE_MAX_EDGE)),
    height: UNITY_GRAB_TEXTURE_MAX_EDGE
  };
}

function resizeRawTexture(engine: Engine, texture: RawTexture, width: number, height: number) {
  const internalTexture = texture.getInternalTexture() as InternalTextureWithSize | null;
  const gl = (engine as WebGlEngine)._gl;
  const hardwareTexture = internalTexture?._hardwareTexture?.underlyingResource;

  if (!internalTexture || !gl || !hardwareTexture) {
    return false;
  }

  if (internalTexture.width === width && internalTexture.height === height) {
    return true;
  }

  internalTexture.baseWidth = width;
  internalTexture.baseHeight = height;
  internalTexture.width = width;
  internalTexture.height = height;

  withPreservedTexture2D(gl, () => {
    gl.bindTexture(gl.TEXTURE_2D, hardwareTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  });

  return true;
}

function resizeResolveTexture(
  gl: WebGL2RenderingContext,
  state: AcrylicGrabState,
  width: number,
  height: number,
  textureType: number
) {
  if (!state.resolveTexture) {
    state.resolveTexture = gl.createTexture();
  }

  if (
    state.resolveTexture &&
    state.resolveWidth === width &&
    state.resolveHeight === height &&
    state.resolveType === textureType
  ) {
    return true;
  }

  if (!state.resolveTexture) {
    return false;
  }

  const isHalfFloat = textureType === gl.HALF_FLOAT;
  const internalFormat = isHalfFloat ? gl.RGBA16F : gl.RGBA;

  withPreservedTexture2D(gl, () => {
    gl.bindTexture(gl.TEXTURE_2D, state.resolveTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, width, height, 0, gl.RGBA, textureType, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  });

  state.resolveWidth = width;
  state.resolveHeight = height;
  state.resolveType = textureType;

  return true;
}

function copyResolvedTextureToGrabTexture(
  gl: WebGL2RenderingContext,
  state: AcrylicGrabState,
  targetTexture: WebGLTexture,
  width: number,
  height: number
) {
  if (!state.resolveTexture || !state.framebuffer || !ensureGrabCopyResources(gl, state)) {
    return false;
  }

  const resolveTexture = state.resolveTexture;
  const copyProgram = state.copyProgram;
  const copyVertexArray = state.copyVertexArray;

  if (!copyProgram || !copyVertexArray) {
    return false;
  }

  return withPreservedWebGl2State(gl, () => {
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, state.framebuffer);
    gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, targetTexture, 0);

    try {
      if (gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        return false;
      }

      gl.viewport(0, 0, width, height);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.SCISSOR_TEST);
      gl.useProgram(copyProgram);
      gl.bindVertexArray(copyVertexArray);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, resolveTexture);
      gl.uniform1i(state.copySamplerLocation, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    } finally {
      gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
    }
  });
}

function blitCurrentFramebufferToTexture(engine: Engine, texture: RawTexture, state: AcrylicGrabState) {
  const gl = (engine as WebGlEngine)._gl;
  const internalTexture = texture.getInternalTexture() as InternalTextureWithSize | null;
  const hardwareTexture = internalTexture?._hardwareTexture?.underlyingResource;

  if (!gl || !internalTexture || !hardwareTexture || !isWebGl2Context(gl)) {
    return false;
  }

  const sourceWidth = Math.max(1, engine.getRenderWidth());
  const sourceHeight = Math.max(1, engine.getRenderHeight());
  const { width, height } = getUnityGrabTextureSize(sourceWidth, sourceHeight);
  if (!resizeRawTexture(engine, texture, width, height)) {
    return false;
  }

  if (!state.framebuffer) {
    state.framebuffer = gl.createFramebuffer();
  }

  if (!state.framebuffer) {
    return false;
  }

  return withPreservedWebGl2State(gl, (previousState) => {
    const sourceFramebuffer = previousState.drawFramebuffer ?? previousState.readFramebuffer;
    const sourceComponentType = getReadFramebufferComponentType(gl, sourceFramebuffer);
    const resolveTextureType = sourceComponentType === gl.FLOAT ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;

    if (!state.resolveFramebuffer) {
      state.resolveFramebuffer = gl.createFramebuffer();
    }

    if (!state.resolveFramebuffer) {
      return false;
    }

    if (!resizeResolveTexture(gl, state, sourceWidth, sourceHeight, resolveTextureType) || !state.resolveTexture) {
      return false;
    }

    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, state.resolveFramebuffer);
    gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, state.resolveTexture, 0);

    try {
      if (gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        return false;
      }

      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, sourceFramebuffer);
      gl.blitFramebuffer(0, 0, sourceWidth, sourceHeight, 0, 0, sourceWidth, sourceHeight, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      internalTexture.isReady = copyResolvedTextureToGrabTexture(gl, state, hardwareTexture, width, height);
      return internalTexture.isReady;
    } finally {
      gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
    }
  });
}

function disposeGrabState(engine: Engine, state: AcrylicGrabState) {
  const gl = (engine as WebGlEngine)._gl;

  if (gl && state.framebuffer) {
    gl.deleteFramebuffer(state.framebuffer);
    state.framebuffer = null;
  }
  if (gl && state.resolveFramebuffer) {
    gl.deleteFramebuffer(state.resolveFramebuffer);
    state.resolveFramebuffer = null;
  }
  if (gl && state.resolveTexture) {
    gl.deleteTexture(state.resolveTexture);
    state.resolveTexture = null;
  }
  if (gl && state.copyProgram) {
    gl.deleteProgram(state.copyProgram);
    state.copyProgram = null;
  }
  if (gl && state.copyVertexArray && isWebGl2Context(gl)) {
    gl.deleteVertexArray(state.copyVertexArray);
    state.copyVertexArray = null;
  }
  if (gl && state.copyVertexBuffer) {
    gl.deleteBuffer(state.copyVertexBuffer);
    state.copyVertexBuffer = null;
  }
}

export function createAcrylicGrabTexture(scene: Scene, engine: Engine) {
  const { width, height } = getUnityGrabTextureSize(engine.getRenderWidth(), engine.getRenderHeight());
  assertCodeCreatedImageWithinLimit("Acrylic grab screen texture", width, height);
  const state: AcrylicGrabState = {
    framebuffer: null,
    resolveFramebuffer: null,
    resolveTexture: null,
    resolveWidth: 0,
    resolveHeight: 0,
    resolveType: null,
    copyProgram: null,
    copyVertexArray: null,
    copyVertexBuffer: null,
    copySamplerLocation: null
  };
  const texture = RawTexture.CreateRGBATexture(
    new Uint8Array(width * height * 4),
    width,
    height,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
    Engine.TEXTURETYPE_UNSIGNED_BYTE
  );
  texture.name = "acrylic-grab-screen";
  texture.wrapU = Texture.CLAMP_ADDRESSMODE;
  texture.wrapV = Texture.CLAMP_ADDRESSMODE;
  texture.gammaSpace = false;

  scene.onAfterRenderingGroupObservable.add((info) => {
    if (info.renderingGroupId !== ACRYLIC_GRAB_RENDERING_GROUP || info.camera !== scene.activeCamera) {
      return;
    }

    // Shadow maps also notify group observers with the active camera. Their depth
    // is never the glass background. Keep color targets (including screenshots).
    for (const light of scene.lights) {
      const generator = light.getShadowGenerator(info.camera) ?? light.getShadowGenerator();
      if (generator?.getShadowMap()?.renderPassIds.includes(engine.currentRenderPassId)) {
        return;
      }
    }

    blitCurrentFramebufferToTexture(engine, texture, state);
  });

  scene.onDisposeObservable.add(() => {
    disposeGrabState(engine, state);
  });

  return texture;
}
