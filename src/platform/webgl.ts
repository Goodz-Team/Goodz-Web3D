import { Engine } from "@babylonjs/core/Engines/engine";
import { getUnityRenderDevicePixelRatio, USE_IOS_WEBKIT_SAFE_MODE } from "../config/unityScene";
import type { DebugLogLevel } from "../debug/log";
import { assetUrl } from "../categories/assetUrl";

type DebugLogger = (level: DebugLogLevel, ...args: unknown[]) => void;
type BackBufferOptions = {
  renderDevicePixelRatio?: number;
};

export type NativeWebglContextResult = {
  gl: WebGLRenderingContext | WebGL2RenderingContext;
  version: 1 | 2;
};

export function getCanvasBackBufferSize(canvas: HTMLCanvasElement, options: BackBufferOptions = {}) {
  const canvasRect = canvas.getBoundingClientRect();
  const cssWidth = canvasRect.width || canvas.clientWidth;
  const cssHeight = canvasRect.height || canvas.clientHeight;
  // Babylon's backing buffer must match the actual displayed canvas size. Embedded
  // modals may scale containers with CSS transforms, where clientWidth is too small.
  const renderDevicePixelRatio = getUnityRenderDevicePixelRatio(options.renderDevicePixelRatio);

  return {
    width: Math.max(1, Math.round(cssWidth * renderDevicePixelRatio)),
    height: Math.max(1, Math.round(cssHeight * renderDevicePixelRatio))
  };
}

export function waitForAnimationFrame() {
  return new Promise<void>((resolve) => {
    window.requestAnimationFrame(() => resolve());
  });
}

export function syncCanvasBackBufferSize(canvas: HTMLCanvasElement, options: BackBufferOptions = {}) {
  const backBufferSize = getCanvasBackBufferSize(canvas, options);
  if (canvas.width !== backBufferSize.width || canvas.height !== backBufferSize.height) {
    canvas.width = backBufferSize.width;
    canvas.height = backBufferSize.height;
  }
  return backBufferSize;
}

export function syncEngineBackBufferSize(engine: Engine, canvas: HTMLCanvasElement, options: BackBufferOptions = {}) {
  const backBufferSize = syncCanvasBackBufferSize(canvas, options);
  if (engine.getRenderWidth() !== backBufferSize.width || engine.getRenderHeight() !== backBufferSize.height) {
    engine.setSize(backBufferSize.width, backBufferSize.height, false);
  }
  return backBufferSize;
}

export function getCanvasBackBufferState(targetCanvas: HTMLCanvasElement) {
  const canvasRect = targetCanvas.getBoundingClientRect();

  return {
    canvasWidth: targetCanvas.width,
    canvasHeight: targetCanvas.height,
    clientWidth: targetCanvas.clientWidth,
    clientHeight: targetCanvas.clientHeight,
    displayWidth: canvasRect.width,
    displayHeight: canvasRect.height
  };
}

export function getEngineBackBufferState(engine: Engine, canvas: HTMLCanvasElement) {
  const gl = (engine as unknown as { _gl?: WebGLRenderingContext | WebGL2RenderingContext })._gl;

  return {
    renderWidth: engine.getRenderWidth(),
    renderHeight: engine.getRenderHeight(),
    drawingBufferWidth: engine.getRenderWidth(true),
    drawingBufferHeight: engine.getRenderHeight(true),
    canvasWidth: canvas.width,
    canvasHeight: canvas.height,
    clientWidth: canvas.clientWidth,
    clientHeight: canvas.clientHeight,
    displayWidth: canvas.getBoundingClientRect().width,
    displayHeight: canvas.getBoundingClientRect().height,
    glDrawingBufferWidth: gl?.drawingBufferWidth ?? null,
    glDrawingBufferHeight: gl?.drawingBufferHeight ?? null,
    glContextLost: gl?.isContextLost?.() ?? null
  };
}

export function getRawWebglState(gl: WebGLRenderingContext | WebGL2RenderingContext | null) {
  return {
    hasContext: Boolean(gl),
    glDrawingBufferWidth: gl?.drawingBufferWidth ?? null,
    glDrawingBufferHeight: gl?.drawingBufferHeight ?? null,
    glContextLost: gl?.isContextLost?.() ?? null,
    error: gl?.getError?.() ?? null
  };
}

export function isDrawableWebglContext(gl: WebGLRenderingContext | WebGL2RenderingContext | null) {
  return Boolean(
    gl &&
      !gl.isContextLost() &&
      gl.drawingBufferWidth > 0 &&
      gl.drawingBufferHeight > 0
  );
}

function tryCreateWebglContext(
  targetCanvas: HTMLCanvasElement,
  contextName: string,
  attributes: WebGLContextAttributes
) {
  try {
    return {
      gl: targetCanvas.getContext(contextName, attributes) as WebGLRenderingContext | WebGL2RenderingContext | null,
      error: null
    };
  } catch (error) {
    return { gl: null, error };
  }
}

export async function createIosSafariNativeContext(
  canvas: HTMLCanvasElement,
  writeDebugLog: DebugLogger
): Promise<NativeWebglContextResult | null> {
  const attributes: WebGLContextAttributes = {
    alpha: true,
    antialias: false,
    depth: true,
    stencil: true,
    preserveDrawingBuffer: true,
    premultipliedAlpha: false,
    failIfMajorPerformanceCaveat: false
  };
  const candidates = [
    { version: 2 as const, names: ["webgl2"] },
    { version: 1 as const, names: ["webgl", "experimental-webgl"] }
  ];
  const rejected: unknown[] = [];

  for (const candidate of candidates) {
    for (const name of candidate.names) {
      const attempt = tryCreateWebglContext(canvas, name, attributes);
      const gl = attempt.gl;

      if (!gl) {
        rejected.push({
          phase: "render",
          version: candidate.version,
          contextName: name,
          error: attempt.error
        });
        continue;
      }

      const contextLost = gl.isContextLost?.() ?? false;
      const state = getRawWebglState(gl);

      if (!contextLost) {
        writeDebugLog("info", "webgl.nativeProbe.result", {
          requestedVersions: [2, 1],
          selectedVersion: candidate.version,
          contextName: name,
          attributes: gl.getContextAttributes?.() ?? null,
          rejected,
          ...getCanvasBackBufferState(canvas),
          ...state
        });

        return { gl, version: candidate.version };
      }

      rejected.push({
        phase: "render",
        version: candidate.version,
        contextName: name,
        ...state
      });
      await waitForAnimationFrame();
    }
  }

  writeDebugLog("error", "webgl.nativeProbe.unavailable", {
    rejected,
    ...getCanvasBackBufferState(canvas)
  });
  return null;
}


export async function waitForDrawableEngine(
  engine: Engine,
  canvas: HTMLCanvasElement,
  writeDebugLog: DebugLogger,
  options: BackBufferOptions = {}
) {
  const maxAttempts = USE_IOS_WEBKIT_SAFE_MODE ? 8 : 1;
  let lastState: ReturnType<typeof getEngineBackBufferState> | null = null;

  // Wait a few frames on iOS because the drawing buffer may become valid after layout settles.
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    syncEngineBackBufferSize(engine, canvas, options);

    const state = getEngineBackBufferState(engine, canvas);
    lastState = state;

    if (
      state.renderWidth > 0 &&
      state.renderHeight > 0 &&
      state.drawingBufferWidth > 0 &&
      state.drawingBufferHeight > 0 &&
      state.glContextLost !== true
    ) {
      writeDebugLog("info", "babylon.engine.drawable.ready", {
        attempt,
        ...state
      });
      return true;
    }

    await waitForAnimationFrame();
  }

  writeDebugLog("error", "babylon.engine.drawable.failed", lastState);
  return false;
}

export function showWebglFallback(
  canvas: HTMLCanvasElement,
  reason: string,
  state: Record<string, unknown>,
  writeDebugLog: DebugLogger,
  level: "warn" | "error" = "warn",
  fallbackImageUrl = assetUrl("assets/shared/textures/bases/Tex_Badge_002.webp")
) {
  // This is only a last-resort preview when WebGL cannot produce a drawable buffer.
  writeDebugLog(level, "webgl.fallback.show", {
    reason,
    ...state
  });

  const parent = canvas.parentElement ?? document.body;
  removeWebglFallback(canvas);
  canvas.style.display = "none";

  const fallback = document.createElement("div");
  fallback.dataset.webglFallback = "true";
  fallback.setAttribute("aria-label", "Badge fallback preview");
  fallback.style.position = "absolute";
  fallback.style.inset = "0";
  fallback.style.display = "flex";
  fallback.style.alignItems = "center";
  fallback.style.justifyContent = "center";
  fallback.style.background = "#050509";
  fallback.style.zIndex = "1";
  fallback.style.pointerEvents = "none";

  const image = document.createElement("img");
  image.alt = "";
  image.style.display = "block";
  image.style.width = "min(82vw, 78vh)";
  image.style.height = "auto";
  image.style.maxHeight = "78vh";
  image.style.objectFit = "contain";
  image.style.borderRadius = "50%";
  image.style.filter = "drop-shadow(0 0 22px rgba(255, 247, 210, 0.32))";
  image.addEventListener("load", () => {
    writeDebugLog("info", "webgl.fallback.image.loaded", {
      src: image.currentSrc || image.src,
      naturalWidth: image.naturalWidth,
      naturalHeight: image.naturalHeight
    });
  });
  image.addEventListener("error", () => {
    writeDebugLog("error", "webgl.fallback.image.failed", {
      src: image.currentSrc || image.src
    });
  });
  image.src = fallbackImageUrl;

  fallback.appendChild(image);
  parent.appendChild(fallback);
}

export function removeWebglFallback(canvas: HTMLCanvasElement) {
  canvas.parentElement?.querySelectorAll("[data-webgl-fallback]").forEach((fallback) => fallback.remove());
}
