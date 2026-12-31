import type { Camera } from "@babylonjs/core/Cameras/camera";
import { Constants } from "@babylonjs/core/Engines/constants";
import type { Engine } from "@babylonjs/core/Engines/engine";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Matrix, Vector2, Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { createUnityDefaultBlackTexture } from "../../cardbag/textures";
import type { UnityPostRuntimeState } from "../../rendering/postProcessing";
import { SHIKISHI_UNIT_SCALE } from "./shikishiGeometry";
import {
  computeShikishiArtRect,
  encodeShikishiFoilFinish,
  encodeShikishiSignatureFinish,
  registerShikishiShaders,
  resolveShikishiConfig,
  SHIKISHI_ATTRIBUTES,
  SHIKISHI_BACKDROP_ATTRIBUTES,
  SHIKISHI_BACKDROP_SAMPLERS,
  SHIKISHI_BACKDROP_SHADER_NAME,
  SHIKISHI_BACKDROP_UNIFORMS,
  SHIKISHI_SAMPLERS,
  SHIKISHI_SHADER_NAME,
  SHIKISHI_UNIFORMS
} from "./shikishiShaders";
import {
  createShikishiGrainTexture,
  createShikishiSignatureTextTexture,
  detectShikishiArtIsColor
} from "./shikishiTextures";
import type { ShikishiConfig } from "./types";

export type ShikishiDecodedBitmaps = {
  front?: ImageBitmap;
  signature?: ImageBitmap;
  flakes?: ImageBitmap;
};

export type ShikishiTextureUrls = {
  frontTextureUrl: string;
  signatureTextureUrl?: string;
  goldFlakesTextureUrl: string;
};

export type ShikishiMaterialSystemOptions = {
  scene: Scene;
  engine: Engine;
  camera: Camera;
  textures: ShikishiTextureUrls;
  bitmaps?: ShikishiDecodedBitmaps;
  signatureText?: string;
  config?: ShikishiConfig;
  postProcessing: UnityPostRuntimeState;
  transparentBackground?: boolean;
};

export type ShikishiMaterialController = {
  bindMeshes(meshes: readonly AbstractMesh[]): void;
  update(cameraPosition: Vector3): void;
  dispose(): void;
};

export async function loadShikishiBitmap(
  url: string,
  signal?: AbortSignal
): Promise<ImageBitmap | undefined> {
  if (typeof createImageBitmap !== "function" || typeof fetch !== "function") {
    return undefined;
  }
  signal?.throwIfAborted();
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Failed to fetch shikishi texture ${url}: ${response.status}`);
  }
  const blob = await response.blob();
  signal?.throwIfAborted();
  try {
    return await createImageBitmap(blob, {
      premultiplyAlpha: "none",
      colorSpaceConversion: "none"
    });
  } catch {
    return undefined;
  }
}

function createShikishiTexture(
  scene: Scene,
  url: string,
  name: string,
  wrapMode: number,
  bitmap?: ImageBitmap,
  anisotropy = 8
): Texture {
  const tex = bitmap
    ? new Texture(url, scene, false, false, Texture.TRILINEAR_SAMPLINGMODE, null, null, bitmap)
    : new Texture(url, scene, false, false, Texture.TRILINEAR_SAMPLINGMODE);
  tex.name = name;
  tex.gammaSpace = false;
  tex.wrapU = wrapMode;
  tex.wrapV = wrapMode;
  tex.anisotropicFilteringLevel = anisotropy;
  return tex;
}

function createBackdropQuadMesh(scene: Scene): Mesh {
  const mesh = new Mesh("Shikishi_StudioBackdrop", scene);
  const vertexData = new VertexData();
  vertexData.positions = new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]);
  vertexData.indices = new Uint16Array([0, 1, 2]);
  vertexData.applyToMesh(mesh, false);
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.isPickable = false;
  mesh.renderingGroupId = 0;
  return mesh;
}

export function createShikishiMaterialSystem(
  options: ShikishiMaterialSystemOptions
): ShikishiMaterialController {
  const {
    scene,
    engine,
    camera,
    textures,
    bitmaps,
    config,
    postProcessing,
    transparentBackground = false
  } = options;

  registerShikishiShaders();
  const cfg = resolveShikishiConfig(config);
  const dims = cfg.dimensions;
  const resolvedSignatureText = options.signatureText?.trim() || cfg.signatureText;

  const fallbackBlack = createUnityDefaultBlackTexture(scene);
  const frontTex = createShikishiTexture(
    scene,
    textures.frontTextureUrl,
    "shikishi-front-art",
    Texture.CLAMP_ADDRESSMODE,
    bitmaps?.front,
    8
  );

  // Batch production priority: dynamic `signatureText` rasterizes any desired calligraphy text
  // on the fly; otherwise fall back to an explicit `signatureTextureUrl` mask if provided.
  let penTex: BaseTexture | null = null;
  if (resolvedSignatureText) {
    penTex = createShikishiSignatureTextTexture(scene, resolvedSignatureText, {
      fontFamily: cfg.signatureFont,
      angleDeg: cfg.signatureAngleDeg,
      scale: cfg.signatureScale
    });
  } else if (textures.signatureTextureUrl) {
    penTex = createShikishiTexture(
      scene,
      textures.signatureTextureUrl,
      "shikishi-autograph",
      Texture.CLAMP_ADDRESSMODE,
      bitmaps?.signature,
      8
    );
  }
  const hasSignature = Boolean(penTex);

  const flakesTex = createShikishiTexture(
    scene,
    textures.goldFlakesTextureUrl,
    "shikishi-gold-flakes",
    Texture.CLAMP_ADDRESSMODE,
    bitmaps?.flakes,
    8
  );
  const grainTex = createShikishiGrainTexture(scene);

  const backdropMesh = createBackdropQuadMesh(scene);
  const backdropMaterial = new ShaderMaterial(
    "shikishi-backdrop-mat",
    scene,
    SHIKISHI_BACKDROP_SHADER_NAME,
    {
      attributes: [...SHIKISHI_BACKDROP_ATTRIBUTES],
      uniforms: [...SHIKISHI_BACKDROP_UNIFORMS],
      samplers: [...SHIKISHI_BACKDROP_SAMPLERS]
    }
  );
  backdropMaterial.backFaceCulling = false;
  backdropMaterial.disableDepthWrite = true;
  backdropMaterial.depthFunction = Constants.ALWAYS;
  backdropMaterial.alphaMode = Constants.ALPHA_DISABLE;
  backdropMaterial.setVector3(
    "backdropColor",
    new Vector3(cfg.backdropColor[0], cfg.backdropColor[1], cfg.backdropColor[2])
  );
  backdropMaterial.setFloat("shadowStrength", cfg.shadowStrength);
  backdropMesh.material = backdropMaterial;

  const boardMaterial = new ShaderMaterial("shikishi-board-mat", scene, SHIKISHI_SHADER_NAME, {
    attributes: [...SHIKISHI_ATTRIBUTES],
    uniforms: [...SHIKISHI_UNIFORMS],
    samplers: [...SHIKISHI_SAMPLERS]
  });
  boardMaterial.backFaceCulling = true;
  boardMaterial.alphaMode = Constants.ALPHA_DISABLE;

  boardMaterial.setTexture("artTex", frontTex);
  boardMaterial.setTexture("penTex", penTex ?? fallbackBlack);
  boardMaterial.setTexture("grainTex", grainTex);
  boardMaterial.setTexture("flakesTex", flakesTex);

  const isColorArt =
    cfg.artMode === "color"
      ? true
      : cfg.artMode === "lineart"
        ? false
        : detectShikishiArtIsColor(bitmaps?.front);

  boardMaterial.setFloat("unitScale", SHIKISHI_UNIT_SCALE);
  boardMaterial.setFloat("outputLinear", 1);
  boardMaterial.setVector4(
    "cardMetrics",
    new Vector4(dims.hx, dims.hy, dims.mm, dims.foilMm)
  );
  boardMaterial.setVector4(
    "signatureRect",
    new Vector4(
      cfg.signatureRect[0],
      cfg.signatureRect[1],
      cfg.signatureRect[2],
      cfg.signatureRect[3]
    )
  );
  boardMaterial.setVector4(
    "featureFlags",
    new Vector4(
      isColorArt ? 1 : 0,
      hasSignature ? 1 : 0,
      cfg.backFlakesStrength,
      0
    )
  );
  boardMaterial.setVector4(
    "finishParams",
    new Vector4(
      encodeShikishiSignatureFinish(cfg.signatureFinish),
      encodeShikishiFoilFinish(cfg.foilFinish),
      0,
      0
    )
  );
  boardMaterial.setVector3(
    "backPaperColor",
    new Vector3(cfg.backPaperColor[0], cfg.backPaperColor[1], cfg.backPaperColor[2])
  );

  let appliedArtWidth = 0;
  let appliedArtHeight = 0;
  const artRectVec = new Vector4();
  const artTexSizeVec = new Vector2(1162, 1354);

  const syncArtMetrics = () => {
    const imgW = bitmaps?.front?.width ?? frontTex.getSize().width;
    const imgH = bitmaps?.front?.height ?? frontTex.getSize().height;
    const w = imgW > 1 ? imgW : 1162;
    const h = imgH > 1 ? imgH : 1354;
    if (w === appliedArtWidth && h === appliedArtHeight) {
      return;
    }
    appliedArtWidth = w;
    appliedArtHeight = h;
    const [left, top, spanX, spanY] = computeShikishiArtRect(
      dims,
      w,
      h,
      cfg.artFit,
      cfg.artPaddingMm
    );
    artRectVec.set(left, top, spanX, spanY);
    artTexSizeVec.set(w, h);
    boardMaterial.setVector4("artRect", artRectVec);
    boardMaterial.setVector2("artTexSize", artTexSizeVec);
  };
  syncArtMetrics();

  let boardMesh: AbstractMesh | null = null;
  const viewportVec = new Vector2(1, 1);
  const centreVec = new Vector2(0.5, 0.5);
  const cornerVecs = [new Vector2(), new Vector2(), new Vector2(), new Vector2()] as const;
  const rotCol0Vec = new Vector3(1, 0, 0);
  const rotCol1Vec = new Vector3(0, 1, 0);
  const viewProjMatrix = Matrix.Identity();
  const wvpMatrix = Matrix.Identity();
  const tmpWorldCenter = Vector3.Zero();
  const tmpClip = Vector3.Zero();

  const localCorners = [
    new Vector3(-dims.hx * SHIKISHI_UNIT_SCALE, -dims.hy * SHIKISHI_UNIT_SCALE, 0),
    new Vector3(dims.hx * SHIKISHI_UNIT_SCALE, -dims.hy * SHIKISHI_UNIT_SCALE, 0),
    new Vector3(dims.hx * SHIKISHI_UNIT_SCALE, dims.hy * SHIKISHI_UNIT_SCALE, 0),
    new Vector3(-dims.hx * SHIKISHI_UNIT_SCALE, dims.hy * SHIKISHI_UNIT_SCALE, 0)
  ] as const;

  const projectToScreenTopLeft = (local: Vector3, rw: number, rh: number, out: Vector2) => {
    Vector3.TransformCoordinatesToRef(local, wvpMatrix, tmpClip);
    out.set((tmpClip.x * 0.5 + 0.5) * rw, (0.5 - tmpClip.y * 0.5) * rh);
  };

  const syncUniforms = (cameraPosition: Vector3) => {
    syncArtMetrics();

    const rw = Math.max(1, engine.getRenderWidth());
    const rh = Math.max(1, engine.getRenderHeight());
    viewportVec.set(rw, rh);

    const linearOut = postProcessing.linearOutputActive ? 1 : 0;
    const showBackdrop =
      cfg.backdropPreset !== "transparent" &&
      !transparentBackground &&
      scene.clearColor.a > 0.5;

    backdropMesh.isVisible = showBackdrop;
    backdropMaterial.setVector2("viewportRes", viewportVec);
    backdropMaterial.setFloat("outputLinear", linearOut);
    boardMaterial.setVector3("cameraPosition", cameraPosition);
    boardMaterial.setFloat("outputLinear", linearOut);

    if (showBackdrop && boardMesh) {
      const world = boardMesh.computeWorldMatrix(true);
      const m = world.m;
      // Extract orthonormal right-handed rotation matrix columns for both LH procedural and RH glTF meshes.
      const wxLen = Math.hypot(m[0], m[1], m[2]) || 1;
      const wyLen = Math.hypot(m[4], m[5], m[6]) || 1;
      const wzLen = Math.hypot(m[8], m[9], m[10]) || 1;
      const cx = m[1] * m[6] - m[2] * m[5];
      const cy = m[2] * m[4] - m[0] * m[6];
      const cz = m[0] * m[5] - m[1] * m[4];
      const handSign = cx * m[8] + cy * m[9] + cz * m[10] < 0 ? -1 : 1;

      rotCol0Vec.set(m[0] / wxLen, m[1] / wxLen, -m[2] / wxLen);
      rotCol1Vec.set(m[4] / wyLen, m[5] / wyLen, -m[6] / wyLen);
      const rot2z = (m[10] / wzLen) * handSign;

      camera.getViewMatrix().multiplyToRef(camera.getProjectionMatrix(), viewProjMatrix);
      world.multiplyToRef(viewProjMatrix, wvpMatrix);

      Vector3.TransformCoordinatesToRef(Vector3.Zero(), world, tmpWorldCenter);
      const dist = Math.max(0.05, Math.abs(tmpWorldCenter.z - cameraPosition.z));
      const tanHalfFov = Math.tan(camera.fov * 0.5);
      const apparentScale =
        ((rh * 0.5) * (SHIKISHI_UNIT_SCALE * wyLen)) / Math.max(1e-4, dist * tanHalfFov);

      projectToScreenTopLeft(Vector3.Zero(), rw, rh, centreVec);
      const invScale = 1 / Math.max(apparentScale, 1e-4);
      for (let i = 0; i < 4; i += 1) {
        projectToScreenTopLeft(localCorners[i], rw, rh, cornerVecs[i]);
        cornerVecs[i].set(
          (cornerVecs[i].x - centreVec.x) * invScale,
          -(cornerVecs[i].y - centreVec.y) * invScale
        );
      }

      backdropMaterial.setVector2("centre", centreVec);
      backdropMaterial.setFloat("scale", apparentScale);
      backdropMaterial.setVector2("corner0", cornerVecs[0]);
      backdropMaterial.setVector2("corner1", cornerVecs[1]);
      backdropMaterial.setVector2("corner2", cornerVecs[2]);
      backdropMaterial.setVector2("corner3", cornerVecs[3]);
      backdropMaterial.setVector3("rotCol0", rotCol0Vec);
      backdropMaterial.setVector3("rotCol1", rotCol1Vec);
      backdropMaterial.setFloat("rot2z", rot2z);
    }
  };

  syncUniforms(Vector3.Zero());

  return {
    bindMeshes(meshes) {
      for (const mesh of meshes) {
        if (mesh.getTotalVertices() === 0) continue;
        mesh.renderingGroupId = 1;
        mesh.material = boardMaterial;
        if (!boardMesh) {
          boardMesh = mesh;
        }
      }
      syncUniforms(camera.globalPosition);
    },
    update(cameraPosition) {
      syncUniforms(cameraPosition);
    },
    dispose() {
      backdropMesh.dispose();
      backdropMaterial.dispose(true, false);
      boardMaterial.dispose(true, false);
      frontTex.dispose();
      penTex?.dispose();
      flakesTex.dispose();
      grainTex.dispose();
      fallbackBlack.dispose();
      bitmaps?.front?.close();
      bitmaps?.signature?.close();
      bitmaps?.flakes?.close();
    }
  };
}
