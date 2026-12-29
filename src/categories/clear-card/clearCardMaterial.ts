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
  registerClearCardShader,
  resolveClearCardConfig
} from "./clearCardShaders";
import type { ClearCardConfig } from "./types";

export type ClearCardDecodedBitmaps = {
  mould?: ImageBitmap;
  figure?: ImageBitmap;
  pool?: ImageBitmap;
};

export type ClearCardTextureUrls = {
  mouldTextureUrl: string;
  figureTextureUrl: string;
  causticPoolUrl: string;
};

export type ClearCardMaterialSystemOptions = {
  scene: Scene;
  engine: Engine;
  textures: ClearCardTextureUrls;
  bitmaps?: ClearCardDecodedBitmaps;
  config?: ClearCardConfig;
  postProcessing: UnityPostRuntimeState;
  transparentBackground?: boolean;
};

export type ClearCardMaterialController = {
  bindMeshes(meshes: readonly AbstractMesh[]): void;
  update(cameraPosition: Vector3, elapsed?: number): void;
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
  const { scene, engine, textures, bitmaps, config, postProcessing, transparentBackground = false } = options;

  registerClearCardShader();
  const cfg = resolveClearCardConfig(config);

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
  const poolTex = textures.causticPoolUrl
    ? createClearCardTexture(
        scene,
        textures.causticPoolUrl,
        "clear-card-caustic-pool",
        Texture.WRAP_ADDRESSMODE,
        bitmaps?.pool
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
  material.setTexture("poolTex", poolTex ?? fallbackBlack);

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
    "artRect",
    new Vector4(cfg.artRect[0], cfg.artRect[1], cfg.artRect[2], cfg.artRect[3])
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

  const viewportVec = new Vector2(1, 1);

  const syncUniforms = (cameraPosition: Vector3, elapsed = 0) => {
    const rw = Math.max(1, engine.getRenderWidth());
    const rh = Math.max(1, engine.getRenderHeight());
    viewportVec.set(rw, rh);

    const linearOut = postProcessing.linearOutputActive ? 1 : 0;
    // Automatically hide studio backdrop in transparent embed mode or transparent screenshot captures.
    const showBackdrop = !transparentBackground && scene.clearColor.a > 0.5;
    backdropMesh.isVisible = showBackdrop;
    backdropMaterial.setVector2("viewportRes", viewportVec);
    backdropMaterial.setFloat("outputLinear", linearOut);

    material.setVector3("cameraPosition", cameraPosition);
    material.setFloat("elapsed", elapsed);
    material.setFloat("outputLinear", linearOut);
    material.setFloat("useBackdrop", showBackdrop ? 1 : 0);
    material.setVector2("viewportRes", viewportVec);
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
    dispose() {
      backdropMesh.dispose();
      backdropMaterial.dispose(true, false);
      material.dispose(true, false);
      mouldTex?.dispose();
      figureTex?.dispose();
      poolTex?.dispose();
      fallbackBlack.dispose();
      bitmaps?.mould?.close();
      bitmaps?.figure?.close();
      bitmaps?.pool?.close();
    }
  };
}
