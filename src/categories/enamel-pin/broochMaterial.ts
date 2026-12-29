import { Constants } from "@babylonjs/core/Engines/constants";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector2, Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Scene } from "@babylonjs/core/scene";
import {
  createUnityDefaultBlackTexture,
  createUnitySolidColorCubemapTexture
} from "../../cardbag/textures";
import type { UnityPostRuntimeState } from "../../rendering/postProcessing";
import type { UnityReflectionProbeRuntime } from "../../rendering/reflectionProbe";
import {
  ENAMEL_BAKED_EDGE_ATTRIBUTES,
  ENAMEL_BAKED_EDGE_SAMPLERS,
  ENAMEL_BAKED_EDGE_SHADER_NAME,
  ENAMEL_BAKED_EDGE_UNIFORMS,
  registerBakedEnamelEdgeShader
} from "./bakedEnamelShaders";
import {
  BROOCH_CENTER_Z_OFFSET,
  BROOCH_RELIEF_DOMAIN,
  BROOCH_UNIT_SCALE
} from "./broochGeometry";
import {
  ENAMEL_BROOCH_ATTRIBUTES,
  ENAMEL_BROOCH_SAMPLERS,
  ENAMEL_BROOCH_SHADER_NAME,
  ENAMEL_BROOCH_UNIFORMS,
  registerEnamelBroochShader
} from "./broochShaders";
import {
  ENAMEL_PLIQUE_ATTRIBUTES,
  ENAMEL_PLIQUE_SAMPLERS,
  ENAMEL_PLIQUE_SHADER_NAME,
  ENAMEL_PLIQUE_UNIFORMS,
  registerPliqueAJourShader,
  resolvePliqueAJourConfig
} from "./pliqueAJourShaders";
import type { EnamelPinShaderStyle, PliqueAJourConfig } from "./types";

export type PliqueDecodedBitmaps = {
  ink?: ImageBitmap;
  front?: ImageBitmap;
  back?: ImageBitmap;
  data?: ImageBitmap;
  glass?: ImageBitmap;
};

export type BroochTextureUrls = {
  sandNormalUrl: string;
  sandSparkleUrl: string;
  reliefTextureUrl?: string;
  enamelNormalTextureUrl?: string;
  stampNormalTextureUrl?: string;
  pliqueInkTextureUrl?: string;
  pliqueFrontTextureUrl?: string;
  pliqueBackTextureUrl?: string;
  pliqueDataTextureUrl?: string;
  pliqueGlassTextureUrl?: string;
};

export type BroochMaterialSystemOptions = {
  scene: Scene;
  textures: BroochTextureUrls;
  pliqueBitmaps?: PliqueDecodedBitmaps;
  pliqueConfig?: PliqueAJourConfig;
  reflectionProbe: UnityReflectionProbeRuntime;
  postProcessing: UnityPostRuntimeState;
  shaderStyle?: EnamelPinShaderStyle;
};

export type BroochMaterialController = {
  bindMeshes(meshes: readonly AbstractMesh[]): void;
  update(cameraPosition: Vector3, elapsed?: number): void;
  setBacklightEnabled?(enabled: boolean): void;
  setBacklightIntensity?(intensity: number): void;
  getBacklightState?(): { enabled: boolean; intensity: number };
  dispose(): void;
};

export async function loadUnpremultipliedBitmap(
  url: string,
  signal?: AbortSignal
): Promise<ImageBitmap | undefined> {
  if (typeof createImageBitmap !== "function" || typeof fetch !== "function") {
    return undefined;
  }
  signal?.throwIfAborted();
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Failed to fetch Plique-à-jour texture ${url}: ${response.status}`);
  }
  const blob = await response.blob();
  signal?.throwIfAborted();
  return createImageBitmap(blob, {
    premultiplyAlpha: "none",
    colorSpaceConversion: "none"
  });
}

function createDataTexture(
  scene: Scene,
  url: string,
  name: string,
  wrapU: number,
  wrapV: number,
  bitmap?: ImageBitmap
): Texture {
  const tex = bitmap
    ? new Texture(url, scene, false, false, Texture.TRILINEAR_SAMPLINGMODE, null, null, bitmap)
    : new Texture(url, scene, false, false, Texture.TRILINEAR_SAMPLINGMODE);
  tex.name = name;
  tex.gammaSpace = false;
  tex.wrapU = wrapU;
  tex.wrapV = wrapV;
  tex.anisotropicFilteringLevel = 8;
  return tex;
}

export function createBroochMaterialSystem(
  options: BroochMaterialSystemOptions
): BroochMaterialController {
  const {
    scene,
    textures,
    pliqueBitmaps,
    pliqueConfig,
    reflectionProbe,
    postProcessing,
    shaderStyle = "brooch-vitreous"
  } = options;

  const fallbackCube = reflectionProbe.texture
    ? null
    : createUnitySolidColorCubemapTexture(scene, new Color3(0.85, 0.85, 0.85));

  if (shaderStyle === "plique-a-jour") {
    registerPliqueAJourShader();

    const fallbackBlack = createUnityDefaultBlackTexture(scene);
    const inkTex = textures.pliqueInkTextureUrl
      ? createDataTexture(
          scene,
          textures.pliqueInkTextureUrl,
          "enamel-plique-ink",
          Texture.CLAMP_ADDRESSMODE,
          Texture.CLAMP_ADDRESSMODE,
          pliqueBitmaps?.ink
        )
      : null;
    const frontTex = textures.pliqueFrontTextureUrl
      ? createDataTexture(
          scene,
          textures.pliqueFrontTextureUrl,
          "enamel-plique-front",
          Texture.CLAMP_ADDRESSMODE,
          Texture.CLAMP_ADDRESSMODE,
          pliqueBitmaps?.front
        )
      : null;
    const backTex = textures.pliqueBackTextureUrl
      ? createDataTexture(
          scene,
          textures.pliqueBackTextureUrl,
          "enamel-plique-back",
          Texture.CLAMP_ADDRESSMODE,
          Texture.CLAMP_ADDRESSMODE,
          pliqueBitmaps?.back
        )
      : null;
    const dataTex = textures.pliqueDataTextureUrl
      ? createDataTexture(
          scene,
          textures.pliqueDataTextureUrl,
          "enamel-plique-data",
          Texture.CLAMP_ADDRESSMODE,
          Texture.CLAMP_ADDRESSMODE,
          pliqueBitmaps?.data
        )
      : null;
    const glassTex = textures.pliqueGlassTextureUrl
      ? createDataTexture(
          scene,
          textures.pliqueGlassTextureUrl,
          "enamel-plique-glass",
          Texture.CLAMP_ADDRESSMODE,
          Texture.CLAMP_ADDRESSMODE,
          pliqueBitmaps?.glass
        )
      : null;

    const bodyMaterial = new ShaderMaterial(
      "enamel-plique-a-jour-body-mat",
      scene,
      ENAMEL_PLIQUE_SHADER_NAME,
      {
        attributes: [...ENAMEL_PLIQUE_ATTRIBUTES],
        uniforms: [...ENAMEL_PLIQUE_UNIFORMS],
        samplers: [...ENAMEL_PLIQUE_SAMPLERS]
      }
    );
    bodyMaterial.backFaceCulling = true;
    bodyMaterial.alphaMode = Constants.ALPHA_DISABLE;
    bodyMaterial.setTexture("reflectionTex", reflectionProbe.texture ?? fallbackCube!);
    bodyMaterial.setTexture("inkTex", inkTex ?? fallbackBlack);
    bodyMaterial.setTexture("frontTex", frontTex ?? fallbackBlack);
    bodyMaterial.setTexture("backTex", backTex ?? fallbackBlack);
    bodyMaterial.setTexture("dataTex", dataTex ?? fallbackBlack);
    bodyMaterial.setTexture("glassTex", glassTex ?? fallbackBlack);
    const cfg = resolvePliqueAJourConfig(pliqueConfig);
    bodyMaterial.setFloat("broochScale", BROOCH_UNIT_SCALE);
    bodyMaterial.setFloat("unitsPerBlenderUnit", cfg.unitsPerBlenderUnit);
    bodyMaterial.setVector2("uvSpan", new Vector2(cfg.uvSpan[0], cfg.uvSpan[1]));
    bodyMaterial.setVector4(
      "bodyParams",
      new Vector4(cfg.halfThickness, cfg.heightDecode[0], cfg.heightDecode[1], cfg.reliefBounds[0])
    );
    bodyMaterial.setVector4(
      "windowParams",
      new Vector4(cfg.windowPlanes[0], cfg.windowPlanes[1], cfg.reliefBounds[1], 0)
    );
    for (let i = 0; i < 4; i += 1) {
      const clutch = cfg.clutches[i];
      bodyMaterial.setVector4(
        `clutch${i}`,
        clutch ? new Vector4(clutch.x, clutch.y, clutch.radius, 1) : new Vector4(0, 0, 1, 0)
      );
    }
    bodyMaterial.setFloat("reflectionSpecularScale", reflectionProbe.enabled ? reflectionProbe.specularScale : 1);
    bodyMaterial.setFloat("reflectionSrgb", reflectionProbe.srgbDecode ? 1 : 0);
    bodyMaterial.setFloat("reflectionMipScale", reflectionProbe.specularMipScale);
    bodyMaterial.setFloat("reflectionMipBias", reflectionProbe.specularMipBias);
    bodyMaterial.setFloat("reflectionCubeSize", reflectionProbe.specularCubeSize);
    bodyMaterial.setFloat("reflectionLodGenerationScale", reflectionProbe.specularLodGenerationScale);
    bodyMaterial.setFloat("backlightPower", cfg.backlightPower);
    bodyMaterial.setFloat("lampPosition", cfg.lampPosition);
    bodyMaterial.setFloat("outputLinear", 1);

    let backlightEnabled = cfg.backlightPower > 0.01;
    let backlightIntensity = cfg.backlightPower > 0 ? Math.min(1.5, cfg.backlightPower) : 1;
    let backlightPower = backlightEnabled ? backlightIntensity : 0;
    let lastElapsed: number | null = null;

    const syncUniforms = (cameraPosition: Vector3, elapsed?: number) => {
      if (typeof elapsed === "number") {
        const dt = lastElapsed === null ? 0.016 : Math.min(Math.max(elapsed - lastElapsed, 0), 0.09);
        lastElapsed = elapsed;
        const target = backlightEnabled ? backlightIntensity : 0;
        if (Math.abs(backlightPower - target) > 0.0001) {
          const step = dt * 2.5;
          backlightPower =
            backlightPower < target
              ? Math.min(target, backlightPower + step)
              : Math.max(target, backlightPower - step);
        } else {
          backlightPower = target;
        }
      }
      bodyMaterial.setVector3("cameraPosition", cameraPosition);
      bodyMaterial.setFloat("backlightPower", backlightPower);
      bodyMaterial.setFloat("outputLinear", postProcessing.linearOutputActive ? 1 : 0);
    };

    syncUniforms(Vector3.Zero());

    return {
      bindMeshes(meshes) {
        for (const mesh of meshes) {
          if (mesh.getTotalVertices() === 0) continue;
          mesh.material = bodyMaterial;
        }
      },
      update(cameraPosition, elapsed) {
        syncUniforms(cameraPosition, elapsed);
      },
      setBacklightEnabled(enabled: boolean) {
        backlightEnabled = Boolean(enabled);
      },
      setBacklightIntensity(intensity: number) {
        if (!Number.isFinite(intensity)) return;
        backlightIntensity = Math.min(1.5, Math.max(0, intensity));
        if (backlightEnabled) {
          backlightPower = backlightIntensity;
        }
      },
      getBacklightState() {
        return { enabled: backlightEnabled, intensity: backlightIntensity };
      },
      dispose() {
        bodyMaterial.dispose(true, false);
        fallbackCube?.dispose();
        inkTex?.dispose();
        frontTex?.dispose();
        backTex?.dispose();
        dataTex?.dispose();
        glassTex?.dispose();
        fallbackBlack.dispose();
        pliqueBitmaps?.ink?.close();
        pliqueBitmaps?.front?.close();
        pliqueBitmaps?.back?.close();
        pliqueBitmaps?.data?.close();
        pliqueBitmaps?.glass?.close();
      }
    };
  }

  if (shaderStyle === "baked-enamel-edge") {
    registerBakedEnamelEdgeShader();

    const fallbackBlack = createUnityDefaultBlackTexture(scene);
    const shadeTex = textures.reliefTextureUrl
      ? createDataTexture(
          scene,
          textures.reliefTextureUrl,
          "enamel-baked-shade-map",
          Texture.CLAMP_ADDRESSMODE,
          Texture.CLAMP_ADDRESSMODE
        )
      : null;
    const enamelNormalTex = textures.enamelNormalTextureUrl
      ? createDataTexture(
          scene,
          textures.enamelNormalTextureUrl,
          "enamel-baked-meniscus-normal",
          Texture.CLAMP_ADDRESSMODE,
          Texture.CLAMP_ADDRESSMODE
        )
      : null;
    const stampTex = textures.stampNormalTextureUrl
      ? createDataTexture(
          scene,
          textures.stampNormalTextureUrl,
          "enamel-baked-stamp-normal",
          Texture.CLAMP_ADDRESSMODE,
          Texture.CLAMP_ADDRESSMODE
        )
      : null;

    const bodyMaterial = new ShaderMaterial(
      "enamel-baked-edge-body-mat",
      scene,
      ENAMEL_BAKED_EDGE_SHADER_NAME,
      {
        attributes: [...ENAMEL_BAKED_EDGE_ATTRIBUTES],
        uniforms: [...ENAMEL_BAKED_EDGE_UNIFORMS],
        samplers: [...ENAMEL_BAKED_EDGE_SAMPLERS]
      }
    );
    bodyMaterial.backFaceCulling = true;
    bodyMaterial.alphaMode = Constants.ALPHA_DISABLE;
    bodyMaterial.setTexture("reflectionTex", reflectionProbe.texture ?? fallbackCube!);
    bodyMaterial.setTexture("shadeTex", shadeTex ?? fallbackBlack);
    bodyMaterial.setTexture("enamelNormalTex", enamelNormalTex ?? fallbackBlack);
    bodyMaterial.setTexture("stampTex", stampTex ?? fallbackBlack);
    bodyMaterial.setFloat("broochScale", BROOCH_UNIT_SCALE);
    bodyMaterial.setFloat("reflectionSpecularScale", reflectionProbe.enabled ? reflectionProbe.specularScale : 1);
    bodyMaterial.setFloat("reflectionSrgb", reflectionProbe.srgbDecode ? 1 : 0);
    bodyMaterial.setFloat("reflectionMipScale", reflectionProbe.specularMipScale);
    bodyMaterial.setFloat("reflectionMipBias", reflectionProbe.specularMipBias);
    bodyMaterial.setFloat("reflectionCubeSize", reflectionProbe.specularCubeSize);
    bodyMaterial.setFloat("reflectionLodGenerationScale", reflectionProbe.specularLodGenerationScale);
    bodyMaterial.setFloat("hasEnamelNormalMap", enamelNormalTex ? 1 : 0);
    bodyMaterial.setFloat("hasStampNormalMap", stampTex ? 1 : 0);
    bodyMaterial.setFloat("slide", 0);
    bodyMaterial.setVector2("lamp", new Vector2(0, 0));
    bodyMaterial.setFloat("outputLinear", 1);

    const syncUniforms = (cameraPosition: Vector3) => {
      bodyMaterial.setVector3("cameraPosition", cameraPosition);
      bodyMaterial.setFloat("outputLinear", postProcessing.linearOutputActive ? 1 : 0);
    };

    syncUniforms(Vector3.Zero());

    return {
      bindMeshes(meshes) {
        for (const mesh of meshes) {
          if (mesh.getTotalVertices() === 0) continue;
          mesh.material = bodyMaterial;
        }
      },
      update(cameraPosition) {
        syncUniforms(cameraPosition);
      },
      dispose() {
        bodyMaterial.dispose(true, false);
        fallbackCube?.dispose();
        shadeTex?.dispose();
        enamelNormalTex?.dispose();
        stampTex?.dispose();
        fallbackBlack.dispose();
      }
    };
  }

  registerEnamelBroochShader();

  const sandNormalTex = createDataTexture(
    scene,
    textures.sandNormalUrl,
    "enamel-brooch-sand-normal",
    Texture.WRAP_ADDRESSMODE,
    Texture.WRAP_ADDRESSMODE
  );
  const sandSparkleTex = createDataTexture(
    scene,
    textures.sandSparkleUrl,
    "enamel-brooch-sand-sparkle",
    Texture.WRAP_ADDRESSMODE,
    Texture.WRAP_ADDRESSMODE
  );
  const reliefTex = textures.reliefTextureUrl
    ? createDataTexture(
        scene,
        textures.reliefTextureUrl,
        "enamel-brooch-front-relief",
        Texture.CLAMP_ADDRESSMODE,
        Texture.CLAMP_ADDRESSMODE
      )
    : null;
  const fallbackBlack = reliefTex ? null : createUnityDefaultBlackTexture(scene);

  const bodyMaterial = new ShaderMaterial("enamel-brooch-body-mat", scene, ENAMEL_BROOCH_SHADER_NAME, {
    attributes: [...ENAMEL_BROOCH_ATTRIBUTES],
    uniforms: [...ENAMEL_BROOCH_UNIFORMS],
    samplers: [...ENAMEL_BROOCH_SAMPLERS]
  });
  bodyMaterial.backFaceCulling = true;
  bodyMaterial.alphaMode = Constants.ALPHA_DISABLE;
  bodyMaterial.setTexture("reflectionTex", reflectionProbe.texture ?? fallbackCube!);
  bodyMaterial.setTexture("sandNormalTex", sandNormalTex);
  bodyMaterial.setTexture("sandSparkleTex", sandSparkleTex);
  bodyMaterial.setTexture("reliefTex", reliefTex ?? fallbackBlack!);
  bodyMaterial.setFloat("broochScale", BROOCH_UNIT_SCALE);
  bodyMaterial.setVector3("partOriginBlender", new Vector3(0, 0, -BROOCH_CENTER_Z_OFFSET));
  bodyMaterial.setFloat("reflectionSpecularScale", reflectionProbe.enabled ? reflectionProbe.specularScale : 1);
  bodyMaterial.setFloat("reflectionSrgb", reflectionProbe.srgbDecode ? 1 : 0);
  bodyMaterial.setFloat("reflectionMipScale", reflectionProbe.specularMipScale);
  bodyMaterial.setFloat("reflectionMipBias", reflectionProbe.specularMipBias);
  bodyMaterial.setFloat("reflectionCubeSize", reflectionProbe.specularCubeSize);
  bodyMaterial.setFloat("reflectionLodGenerationScale", reflectionProbe.specularLodGenerationScale);
  bodyMaterial.setFloat("hasReliefMap", reliefTex ? 1 : 0);
  bodyMaterial.setVector4(
    "reliefDomain",
    new Vector4(
      BROOCH_RELIEF_DOMAIN.centerX,
      BROOCH_RELIEF_DOMAIN.centerZ,
      BROOCH_RELIEF_DOMAIN.span,
      1 / BROOCH_RELIEF_DOMAIN.resolution
    )
  );
  bodyMaterial.setFloat("outputLinear", 1);

  const syncUniforms = (cameraPosition: Vector3) => {
    bodyMaterial.setVector3("cameraPosition", cameraPosition);
    bodyMaterial.setFloat("outputLinear", postProcessing.linearOutputActive ? 1 : 0);
  };

  syncUniforms(Vector3.Zero());

  return {
    bindMeshes(meshes) {
      for (const mesh of meshes) {
        if (mesh.getTotalVertices() === 0) continue;
        mesh.material = bodyMaterial;
      }
    },
    update(cameraPosition) {
      syncUniforms(cameraPosition);
    },
    dispose() {
      bodyMaterial.dispose(true, false);
      fallbackCube?.dispose();
      sandNormalTex.dispose();
      sandSparkleTex.dispose();
      reliefTex?.dispose();
      fallbackBlack?.dispose();
    }
  };
}
