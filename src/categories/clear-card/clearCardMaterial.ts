import { Constants } from "@babylonjs/core/Engines/constants";
import type { Engine } from "@babylonjs/core/Engines/engine";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Vector2, Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { createUnityDefaultBlackTexture } from "../../cardbag/textures";
import type { UnityPostRuntimeState } from "../../rendering/postProcessing";
import { CLEAR_CARD_UNIT_SCALE } from "./clearCardGeometry";
import {
  CLEAR_CARD_ATTRIBUTES,
  CLEAR_CARD_BACKDROP_ATTRIBUTES,
  CLEAR_CARD_BACKDROP_SHADER_NAME,
  CLEAR_CARD_BACKDROP_UNIFORMS,
  CLEAR_CARD_SAMPLERS,
  CLEAR_CARD_SHADER_NAME,
  CLEAR_CARD_UNIFORMS,
  encodeBackdropPreset,
  encodeEdgeMetalMode,
  registerClearCardShader,
  resolveClearCardConfig
} from "./clearCardShaders";
import type { ClearCardBackdropPreset, ClearCardConfig } from "./types";

export type ClearCardDecodedBitmaps = {
  mould?: ImageBitmap;
  figure?: ImageBitmap;
  backFigure?: ImageBitmap;
  pool?: ImageBitmap;
  effectMask?: ImageBitmap;
  tintMap?: ImageBitmap;
};

export type ClearCardTextureUrls = {
  mouldTextureUrl?: string;
  figureTextureUrl: string;
  backFigureTextureUrl?: string;
  causticPoolUrl: string;
  effectMaskTextureUrl?: string;
  tintMapTextureUrl?: string;
};

export type ClearCardMaterialSystemOptions = {
  scene: Scene;
  engine: Engine;
  textures: ClearCardTextureUrls;
  bitmaps?: ClearCardDecodedBitmaps;
  config?: ClearCardConfig;
  postProcessing: UnityPostRuntimeState;
  transparentBackground?: boolean;
  /** True when the viewer loaded an external GLB/OBJ mesh rather than the procedural rounded slab. */
  isExternalModel?: boolean;
};

export type ClearCardMaterialController = {
  bindMeshes(meshes: readonly AbstractMesh[]): void;
  update(cameraPosition: Vector3, elapsed?: number): void;
  setBackdropPreset(preset: ClearCardBackdropPreset): void;
  getBackdropPreset(): ClearCardBackdropPreset;
  dispose(): void;
};

export async function loadClearCardBitmap(
  url: string,
  signal?: AbortSignal
): Promise<ImageBitmap | undefined> {
  if (typeof createImageBitmap !== "function" || typeof fetch !== "function") {
    return undefined;
  }
  signal?.throwIfAborted();
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Failed to fetch clear-card texture ${url}: ${response.status}`);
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

function createClearCardTexture(
  scene: Scene,
  url: string,
  name: string,
  wrapMode: number,
  bitmap?: ImageBitmap
): Texture {
  const tex = bitmap
    ? new Texture(url, scene, false, false, Texture.TRILINEAR_SAMPLINGMODE, null, null, bitmap)
    : new Texture(url, scene, false, false, Texture.TRILINEAR_SAMPLINGMODE);
  tex.name = name;
  tex.gammaSpace = false;
  tex.wrapU = wrapMode;
  tex.wrapV = wrapMode;
  tex.anisotropicFilteringLevel = 8;
  return tex;
}

function createBackdropQuadMesh(scene: Scene): Mesh {
  const mesh = new Mesh("ClearCard_StudioBackdrop", scene);
  const vertexData = new VertexData();
  // Fullscreen NDC triangle covering [-1, 1] × [-1, 1]
  vertexData.positions = new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]);
  vertexData.indices = new Uint16Array([0, 1, 2]);
  vertexData.applyToMesh(mesh, false);
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.isPickable = false;
  mesh.renderingGroupId = 0;
  return mesh;
}

export function createClearCardMaterialSystem(
  options: ClearCardMaterialSystemOptions
): ClearCardMaterialController {
  const {
    scene,
    engine,
    textures,
    bitmaps,
    config,
    postProcessing,
    transparentBackground = false,
    isExternalModel = false
  } = options;

  registerClearCardShader();
  const hasMould = Boolean(textures.mouldTextureUrl);
  const hasBackFigure = Boolean(textures.backFigureTextureUrl);
  const hasEffectMask = Boolean(textures.effectMaskTextureUrl);
  const hasTintMap = Boolean(textures.tintMapTextureUrl);

  const cfg = resolveClearCardConfig(config, { hasBackFigure, hasMould });
  const useAnalyticalSlab = !isExternalModel && !cfg.hasCustomSilhouette;

  const fallbackBlack = createUnityDefaultBlackTexture(scene);
  const mouldTex = textures.mouldTextureUrl
    ? createClearCardTexture(
        scene,
        textures.mouldTextureUrl,
        "clear-card-mould",
        Texture.CLAMP_ADDRESSMODE,
        bitmaps?.mould
      )
    : null;
  const figureTex = textures.figureTextureUrl
    ? createClearCardTexture(
        scene,
        textures.figureTextureUrl,
        "clear-card-figure",
        Texture.CLAMP_ADDRESSMODE,
        bitmaps?.figure
      )
    : null;
  const backFigureTex = textures.backFigureTextureUrl
    ? createClearCardTexture(
        scene,
        textures.backFigureTextureUrl,
        "clear-card-back-figure",
        Texture.CLAMP_ADDRESSMODE,
        bitmaps?.backFigure
      )
    : null;
  const poolTex = textures.causticPoolUrl
    ? createClearCardTexture(
        scene,
        textures.causticPoolUrl,
        "clear-card-caustic-pool",
        Texture.WRAP_ADDRESSMODE,
        bitmaps?.pool
      )
    : null;
  const effectMaskTex = textures.effectMaskTextureUrl
    ? createClearCardTexture(
        scene,
        textures.effectMaskTextureUrl,
        "clear-card-effect-mask",
        Texture.CLAMP_ADDRESSMODE,
        bitmaps?.effectMask
      )
    : null;
  const tintMapTex = textures.tintMapTextureUrl
    ? createClearCardTexture(
        scene,
        textures.tintMapTextureUrl,
        "clear-card-tint-map",
        Texture.CLAMP_ADDRESSMODE,
        bitmaps?.tintMap
      )
    : null;

  const backdropMesh = createBackdropQuadMesh(scene);
  const backdropMaterial = new ShaderMaterial(
    "clear-card-backdrop-mat",
    scene,
    CLEAR_CARD_BACKDROP_SHADER_NAME,
    {
      attributes: [...CLEAR_CARD_BACKDROP_ATTRIBUTES],
      uniforms: [...CLEAR_CARD_BACKDROP_UNIFORMS],
      samplers: []
    }
  );
  backdropMaterial.backFaceCulling = false;
  backdropMaterial.disableDepthWrite = true;
  backdropMaterial.depthFunction = Constants.ALWAYS;
  backdropMaterial.alphaMode = Constants.ALPHA_DISABLE;
  backdropMesh.material = backdropMaterial;

  const material = new ShaderMaterial("clear-card-resin-mat", scene, CLEAR_CARD_SHADER_NAME, {
    attributes: [...CLEAR_CARD_ATTRIBUTES],
    uniforms: [...CLEAR_CARD_UNIFORMS],
    samplers: [...CLEAR_CARD_SAMPLERS],
    needAlphaBlending: true
  });
  material.backFaceCulling = true;
  material.alphaMode = Constants.ALPHA_COMBINE;
  material.needDepthPrePass = false;

  material.setTexture("mouldTex", mouldTex ?? fallbackBlack);
  material.setTexture("figureTex", figureTex ?? fallbackBlack);
  material.setTexture("backFigureTex", backFigureTex ?? figureTex ?? fallbackBlack);
  material.setTexture("poolTex", poolTex ?? fallbackBlack);
  material.setTexture("effectMaskTex", effectMaskTex ?? fallbackBlack);
  material.setTexture("tintMapTex", tintMapTex ?? fallbackBlack);

  material.setFloat("cardScale", CLEAR_CARD_UNIT_SCALE);
  material.setFloat("elapsed", 0);
  material.setFloat("outputLinear", 1);
  material.setFloat("useBackdrop", transparentBackground ? 0 : 1);
  material.setVector2("viewportRes", new Vector2(1, 1));

  material.setVector4(
    "slabDims",
    new Vector4(cfg.halfWidth, cfg.halfHeight, cfg.halfThickness, cfg.cornerRadius)
  );
  material.setVector4(
    "opticsParams",
    new Vector4(cfg.bevelWidth, cfg.ior, cfg.frontParallaxDepth, cfg.backParallaxDepth)
  );
  material.setVector4(
    "featureFlags",
    new Vector4(
      hasMould ? 1 : 0,
      hasEffectMask ? 1 : 0,
      hasTintMap ? 1 : 0,
      useAnalyticalSlab ? 1 : 0
    )
  );
  material.setVector4(
    "printParams",
    new Vector4(
      cfg.printMode === "double-sided" ? 1 : 0,
      cfg.printBackingOpacity,
      encodeEdgeMetalMode(cfg.edgeMetalMode),
      cfg.causticStrength
    )
  );
  material.setVector4(
    "artRect",
    new Vector4(cfg.artRect[0], cfg.artRect[1], cfg.artRect[2], cfg.artRect[3])
  );
  material.setVector4(
    "backArtRect",
    new Vector4(cfg.backArtRect[0], cfg.backArtRect[1], cfg.backArtRect[2], cfg.backArtRect[3])
  );
  material.setVector3("tintColor", new Vector3(cfg.tintColor[0], cfg.tintColor[1], cfg.tintColor[2]));
  material.setVector3(
    "tintAdditive",
    new Vector3(cfg.tintAdditive[0], cfg.tintAdditive[1], cfg.tintAdditive[2])
  );
  material.setVector3(
    "letteringColor",
    new Vector3(cfg.letteringColor[0], cfg.letteringColor[1], cfg.letteringColor[2])
  );
  material.setVector4(
    "transparencyParams",
    new Vector4(
      cfg.panelOpacity,
      cfg.clearBaseOpacity,
      cfg.wireGoldEnabled ? 1 : 0,
      cfg.holoSparkleEnabled ? 1 : 0
    )
  );

  const pal = cfg.metalPalette;
  material.setVector3("alloyStop0", new Vector3(pal.stops[0][0], pal.stops[0][1], pal.stops[0][2]));
  material.setVector3("alloyStop1", new Vector3(pal.stops[1][0], pal.stops[1][1], pal.stops[1][2]));
  material.setVector3("alloyStop2", new Vector3(pal.stops[2][0], pal.stops[2][1], pal.stops[2][2]));
  material.setVector3("alloyStop3", new Vector3(pal.stops[3][0], pal.stops[3][1], pal.stops[3][2]));
  material.setVector3(
    "alloyFlakeTint",
    new Vector3(pal.flakeTint[0], pal.flakeTint[1], pal.flakeTint[2])
  );
  material.setVector3(
    "glintColor",
    new Vector3(pal.glintColor[0], pal.glintColor[1], pal.glintColor[2])
  );
  material.setVector4(
    "holoParams",
    new Vector4(pal.holoStrength, cfg.holoSparkleDensity, cfg.holoSparkleIntensity, 0)
  );

  const p0 = cfg.protectRegions[0];
  const p1 = cfg.protectRegions[1];
  material.setVector4(
    "protect0",
    p0 ? new Vector4(p0.centerU, p0.centerV, p0.scaleU, p0.scaleV) : new Vector4(0, 0, 1, 1)
  );
  material.setVector4(
    "protect1",
    p1 ? new Vector4(p1.centerU, p1.centerV, p1.scaleU, p1.scaleV) : new Vector4(0, 0, 1, 1)
  );
  material.setVector2(
    "protectWeights",
    new Vector2(p0 ? (p0.strength ?? 1) : 0, p1 ? (p1.strength ?? 1) : 0)
  );

  for (let i = 0; i < 3; i += 1) {
    const g = cfg.glints[i];
    material.setVector4(
      `glintPos${i}`,
      g ? new Vector4(g.localX, g.localY, g.intensity ?? 1, 1) : new Vector4(0, 0, 0, 0)
    );
    material.setVector3(
      `glintKey${i}`,
      g ? new Vector3(g.keyDirection[0], g.keyDirection[1], g.keyDirection[2]) : new Vector3(0, 0, 1)
    );
  }

  material.setVector3("lightDir", new Vector3(-1.076, 0.197, 1.0));

  let activeBackdropPreset: ClearCardBackdropPreset = cfg.backdropPreset;
  const viewportVec = new Vector2(1, 1);
  const backdropParamsVec = new Vector4(0, cfg.backdropPatternStrength, cfg.backdropPatternScale, 0);

  const syncUniforms = (cameraPosition: Vector3, elapsed = 0) => {
    const rw = Math.max(1, engine.getRenderWidth());
    const rh = Math.max(1, engine.getRenderHeight());
    viewportVec.set(rw, rh);

    const linearOut = postProcessing.linearOutputActive ? 1 : 0;
    const effectivePreset: ClearCardBackdropPreset =
      transparentBackground || scene.clearColor.a <= 0.5 ? "transparent" : activeBackdropPreset;
    const showBackdrop = effectivePreset !== "transparent";
    backdropParamsVec.set(
      encodeBackdropPreset(effectivePreset),
      cfg.backdropPatternStrength,
      cfg.backdropPatternScale,
      0
    );

    backdropMesh.isVisible = showBackdrop;
    backdropMaterial.setVector2("viewportRes", viewportVec);
    backdropMaterial.setFloat("outputLinear", linearOut);
    backdropMaterial.setVector4("backdropParams", backdropParamsVec);

    material.setVector3("cameraPosition", cameraPosition);
    material.setFloat("elapsed", elapsed);
    material.setFloat("outputLinear", linearOut);
    material.setFloat("useBackdrop", showBackdrop ? 1 : 0);
    material.setVector2("viewportRes", viewportVec);
    material.setVector4("backdropParams", backdropParamsVec);
  };

  syncUniforms(Vector3.Zero(), 0);

  return {
    bindMeshes(meshes) {
      for (const mesh of meshes) {
        if (mesh.getTotalVertices() === 0) continue;
        mesh.renderingGroupId = 1;
        mesh.material = material;
      }
    },
    update(cameraPosition, elapsed) {
      syncUniforms(cameraPosition, elapsed);
    },
    setBackdropPreset(preset) {
      activeBackdropPreset = preset;
    },
    getBackdropPreset() {
      return activeBackdropPreset;
    },
    dispose() {
      backdropMesh.dispose();
      backdropMaterial.dispose(true, false);
      material.dispose(true, false);
      mouldTex?.dispose();
      figureTex?.dispose();
      backFigureTex?.dispose();
      poolTex?.dispose();
      effectMaskTex?.dispose();
      tintMapTex?.dispose();
      fallbackBlack.dispose();
      bitmaps?.mould?.close();
      bitmaps?.figure?.close();
      bitmaps?.backFigure?.close();
      bitmaps?.pool?.close();
      bitmaps?.effectMask?.close();
      bitmaps?.tintMap?.close();
    }
  };
}
