import { Constants } from "@babylonjs/core/Engines/constants";
import type { Engine } from "@babylonjs/core/Engines/engine";
import { getStateObject } from "@babylonjs/core/Engines/thinEngine.functions.js";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector2, Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import {
  createUnityDefaultBlackTexture,
  createUnitySolidColorCubemapTexture
} from "../../cardbag/textures";
import { disableBabylonParallelShaderCompilation } from "../../platform/babylonShaderCompileGuard";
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
  classifyEnamelCharmPartByKind,
  ENAMEL_CHARM_ATTRIBUTES,
  ENAMEL_CHARM_BACKDROP_ATTRIBUTES,
  ENAMEL_CHARM_BACKDROP_SHADER_NAME,
  ENAMEL_CHARM_BACKDROP_UNIFORMS,
  ENAMEL_CHARM_PART_SAMPLERS,
  ENAMEL_CHARM_PART_SHADERS,
  ENAMEL_CHARM_PART_UNIFORMS,
  registerEnamelCharmShaders,
  resolveEnamelCharmConfig,
  type EnamelCharmPartKey
} from "./enamelCharmShaders";
import {
  ENAMEL_PLIQUE_ATTRIBUTES,
  ENAMEL_PLIQUE_SAMPLERS,
  ENAMEL_PLIQUE_SHADER_NAME,
  ENAMEL_PLIQUE_UNIFORMS,
  registerPliqueAJourShader,
  resolvePliqueAJourConfig
} from "./pliqueAJourShaders";
import type { EnamelCharmConfig, EnamelPinShaderStyle, PliqueAJourConfig } from "./types";

export type PliqueDecodedBitmaps = {
  ink?: ImageBitmap;
  front?: ImageBitmap;
  back?: ImageBitmap;
  data?: ImageBitmap;
  glass?: ImageBitmap;
};

export type EnamelCharmDecodedBitmaps = {
  optical?: ImageBitmap;
  secondaryOptical?: ImageBitmap;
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
  charmOpticalTextureUrl?: string;
  charmSecondaryOpticalTextureUrl?: string;
};

export type BroochMaterialSystemOptions = {
  scene: Scene;
  engine?: Engine;
  textures: BroochTextureUrls;
  pliqueBitmaps?: PliqueDecodedBitmaps;
  pliqueConfig?: PliqueAJourConfig;
  charmBitmaps?: EnamelCharmDecodedBitmaps;
  charmConfig?: EnamelCharmConfig;
  reflectionProbe: UnityReflectionProbeRuntime;
  postProcessing: UnityPostRuntimeState;
  transparentBackground?: boolean;
  shaderStyle?: EnamelPinShaderStyle;
};

export type BroochMaterialController = {
  bindMeshes(meshes: readonly AbstractMesh[]): void;
  warmupShaders?(meshes: readonly AbstractMesh[], signal?: AbortSignal): Promise<void>;
  update(cameraPosition: Vector3, elapsed?: number): void;
  setBacklightEnabled?(enabled: boolean): void;
  setBacklightIntensity?(intensity: number): void;
  getBacklightState?(): { enabled: boolean; intensity: number };
  setSparkleEnabled?(enabled: boolean): void;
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

function createCharmBackdropMesh(scene: Scene): Mesh {
  const mesh = new Mesh("EnamelCharm_StudioBackdrop", scene);
  const vertexData = new VertexData();
  vertexData.positions = new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]);
  vertexData.indices = new Uint16Array([0, 1, 2]);
  vertexData.applyToMesh(mesh, false);
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.isPickable = false;
  mesh.renderingGroupId = 0;
  return mesh;
}

export function createBroochMaterialSystem(
  options: BroochMaterialSystemOptions
): BroochMaterialController {
  const {
    scene,
    engine,
    textures,
    pliqueBitmaps,
    pliqueConfig,
    charmBitmaps,
    charmConfig,
    reflectionProbe,
    postProcessing,
    transparentBackground = false,
    shaderStyle = "brooch-vitreous"
  } = options;

  const fallbackCube = reflectionProbe.texture
    ? null
    : createUnitySolidColorCubemapTexture(scene, new Color3(0.85, 0.85, 0.85));

  if (shaderStyle === "enamel-charm") {
    registerEnamelCharmShaders();

    const fallbackBlack = createUnityDefaultBlackTexture(scene);
    const opticalTex = textures.charmOpticalTextureUrl
      ? createDataTexture(
          scene,
          textures.charmOpticalTextureUrl,
          "enamel-charm-optical",
          Texture.CLAMP_ADDRESSMODE,
          Texture.CLAMP_ADDRESSMODE,
          charmBitmaps?.optical
        )
      : null;
    const secondaryOpticalTex = textures.charmSecondaryOpticalTextureUrl
      ? createDataTexture(
          scene,
          textures.charmSecondaryOpticalTextureUrl,
          "enamel-charm-secondary-optical",
          Texture.CLAMP_ADDRESSMODE,
          Texture.CLAMP_ADDRESSMODE,
          charmBitmaps?.secondaryOptical
        )
      : null;

    const cfg = resolveEnamelCharmConfig(charmConfig);
    const modelCenterVec = new Vector3(cfg.modelCenter[0], cfg.modelCenter[1], cfg.modelCenter[2]);
    const metalColorVec = new Vector3(cfg.metalColor[0], cfg.metalColor[1], cfg.metalColor[2]);
    const pearlColorVec = new Vector3(cfg.pearlColor[0], cfg.pearlColor[1], cfg.pearlColor[2]);
    const backdropLightVec = new Vector3(
      cfg.backdrop.lightColor[0],
      cfg.backdrop.lightColor[1],
      cfg.backdrop.lightColor[2]
    );
    const backdropEdgeVec = new Vector3(
      cfg.backdrop.edgeColor[0],
      cfg.backdrop.edgeColor[1],
      cfg.backdrop.edgeColor[2]
    );

    const pPlane = cfg.primaryEnamel;
    const sPlane = cfg.secondaryEnamel;
    const pDeepTintVec = new Vector3(pPlane.deepTint[0], pPlane.deepTint[1], pPlane.deepTint[2]);
    const sDeepTintVec = new Vector3(sPlane.deepTint[0], sPlane.deepTint[1], sPlane.deepTint[2]);
    const pRotOrigin = new Vector4(
      Math.cos(pPlane.mapRotationRad),
      Math.sin(pPlane.mapRotationRad),
      pPlane.posedOrigin[0],
      pPlane.posedOrigin[1]
    );
    const pRestSpan = new Vector4(
      pPlane.restOrigin[0],
      pPlane.restOrigin[1],
      pPlane.uvSpan[0],
      pPlane.uvSpan[1]
    );
    const pUvCenter = new Vector2(pPlane.uvCenter[0], pPlane.uvCenter[1]);
    const pOptParams = new Vector4(
      pPlane.halfThickness,
      pPlane.ior,
      pPlane.hasDensityAlpha ? 1 : 0,
      0
    );

    const sRotOrigin = new Vector4(
      Math.cos(sPlane.mapRotationRad),
      Math.sin(sPlane.mapRotationRad),
      sPlane.posedOrigin[0],
      sPlane.posedOrigin[1]
    );
    const sRestSpan = new Vector4(
      sPlane.restOrigin[0],
      sPlane.restOrigin[1],
      sPlane.uvSpan[0],
      sPlane.uvSpan[1]
    );
    const sUvCenter = new Vector2(sPlane.uvCenter[0], sPlane.uvCenter[1]);
    const sOptParams = new Vector4(
      sPlane.halfThickness,
      sPlane.ior,
      sPlane.hasDensityAlpha ? 1 : 0,
      0
    );

    const bead0Vec = new Vector4(
      cfg.beads.bead0[0],
      cfg.beads.bead0[1],
      cfg.beads.bead0[2],
      cfg.beads.bead0[3]
    );
    const bead1Vec = new Vector4(
      cfg.beads.bead1[0],
      cfg.beads.bead1[1],
      cfg.beads.bead1[2],
      cfg.beads.bead1[3]
    );
    const beadAxisVec = new Vector3(cfg.beads.axis[0], cfg.beads.axis[1], cfg.beads.axis[2]);
    const beadOpticsVec = new Vector4(cfg.beads.boreRadius, cfg.beads.pinRadius, cfg.beads.ior, 0);
    const beadLightVec = new Vector3(
      cfg.beads.lightTint[0],
      cfg.beads.lightTint[1],
      cfg.beads.lightTint[2]
    );
    const beadDeepVec = new Vector3(
      cfg.beads.deepTint[0],
      cfg.beads.deepTint[1],
      cfg.beads.deepTint[2]
    );
    const beadScatterVec = new Vector3(
      cfg.beads.scatterTint[0],
      cfg.beads.scatterTint[1],
      cfg.beads.scatterTint[2]
    );

    const bellCenterVec = new Vector4(
      cfg.bell.center[0],
      cfg.bell.center[1],
      cfg.bell.center[2],
      cfg.bell.innerRadius
    );
    const bellAxisVec = new Vector3(
      cfg.bell.latheAxis[0],
      cfg.bell.latheAxis[1],
      cfg.bell.latheAxis[2]
    );
    const bellTintVec = new Vector3(cfg.bell.tint[0], cfg.bell.tint[1], cfg.bell.tint[2]);

    const useBackdrop = cfg.backdrop.mode === "studio-paper";
    const backdropMesh = useBackdrop ? createCharmBackdropMesh(scene) : null;
    const backdropMaterial = useBackdrop
      ? new ShaderMaterial(
          "enamel-charm-backdrop-mat",
          scene,
          ENAMEL_CHARM_BACKDROP_SHADER_NAME,
          {
            attributes: [...ENAMEL_CHARM_BACKDROP_ATTRIBUTES],
            uniforms: [...ENAMEL_CHARM_BACKDROP_UNIFORMS],
            samplers: []
          }
        )
      : null;
    if (backdropMaterial && backdropMesh) {
      backdropMaterial.backFaceCulling = false;
      backdropMaterial.disableDepthWrite = true;
      backdropMaterial.depthFunction = Constants.ALWAYS;
      backdropMaterial.alphaMode = Constants.ALPHA_DISABLE;
      backdropMaterial.setVector2("viewportRes", new Vector2(1, 1));
      backdropMaterial.setVector3("backdropLightColor", backdropLightVec);
      backdropMaterial.setVector3("backdropEdgeColor", backdropEdgeVec);
      backdropMaterial.setFloat("backdropGrainStrength", cfg.backdrop.grainStrength);
      backdropMaterial.setFloat("outputLinear", 1);
      backdropMesh.material = backdropMaterial;
    }

    const partMaterials = {} as Record<EnamelCharmPartKey, ShaderMaterial>;
    const materialList: ShaderMaterial[] = [];

    for (const partKey of Object.keys(ENAMEL_CHARM_PART_SHADERS) as EnamelCharmPartKey[]) {
      const shaderName = ENAMEL_CHARM_PART_SHADERS[partKey];
      const samplers = ENAMEL_CHARM_PART_SAMPLERS[partKey];
      const uniforms = ENAMEL_CHARM_PART_UNIFORMS[partKey];

      const mat = new ShaderMaterial(`enamel-charm-${partKey}-mat`, scene, shaderName, {
        attributes: [...ENAMEL_CHARM_ATTRIBUTES],
        uniforms: [...uniforms],
        samplers: [...samplers]
      });
      mat.backFaceCulling = true;
      mat.alphaMode = Constants.ALPHA_DISABLE;

      mat.setTexture("reflectionTex", reflectionProbe.texture ?? fallbackCube!);
      if (samplers.includes("opticalTex")) {
        mat.setTexture("opticalTex", opticalTex ?? fallbackBlack);
      }
      if (samplers.includes("secondaryOpticalTex")) {
        mat.setTexture("secondaryOpticalTex", secondaryOpticalTex ?? fallbackBlack);
      }

      mat.setFloat("broochScale", BROOCH_UNIT_SCALE);
      mat.setFloat("unitsPerBlenderUnit", cfg.unitsPerBlenderUnit);
      mat.setVector3("modelCenter", modelCenterVec);
      mat.setFloat("refExtent", cfg.refExtent);
      mat.setFloat("reflectionSpecularScale", reflectionProbe.enabled ? reflectionProbe.specularScale : 1);
      mat.setFloat("reflectionSrgb", reflectionProbe.srgbDecode ? 1 : 0);
      mat.setFloat("reflectionMipScale", reflectionProbe.specularMipScale);
      mat.setFloat("reflectionMipBias", reflectionProbe.specularMipBias);
      mat.setFloat("reflectionCubeSize", reflectionProbe.specularCubeSize);
      mat.setFloat("reflectionLodGenerationScale", reflectionProbe.specularLodGenerationScale);
      mat.setFloat("backlightPower", cfg.backlightPower);
      mat.setFloat("gleamStrength", cfg.gleamStrength);
      mat.setFloat("clarity", cfg.clarity);
      mat.setFloat("outputLinear", 1);

      if (partKey === "metal" || partKey === "enamel") {
        mat.setFloat("hasPrimaryOptical", opticalTex ? 1 : 0);
        mat.setFloat("hasSecondaryOptical", secondaryOpticalTex ? 1 : 0);
        mat.setVector4("primaryPlaneRotOrigin", pRotOrigin);
        mat.setVector4("primaryPlaneRestSpan", pRestSpan);
        mat.setVector2("primaryUvCenter", pUvCenter);
        mat.setVector4("primaryOpticalParams", pOptParams);
        mat.setVector4("secondaryPlaneRotOrigin", sRotOrigin);
        mat.setVector4("secondaryPlaneRestSpan", sRestSpan);
        mat.setVector2("secondaryUvCenter", sUvCenter);
        mat.setVector4("secondaryOpticalParams", sOptParams);
      }

      if (partKey === "metal") {
        mat.setVector3("metalColor", metalColorVec);
        mat.setVector3("pearlColor", pearlColorVec);
        mat.setVector3("primaryDeepTint", pDeepTintVec);
        mat.setVector3("secondaryDeepTint", sDeepTintVec);
      } else if (partKey === "enamel") {
        mat.setVector3("backdropLightColor", backdropLightVec);
        mat.setVector3("backdropEdgeColor", backdropEdgeVec);
        mat.setVector3("metalColor", metalColorVec);
        mat.setVector3(
          "primaryLightTint",
          new Vector3(pPlane.lightTint[0], pPlane.lightTint[1], pPlane.lightTint[2])
        );
        mat.setVector3("primaryDeepTint", pDeepTintVec);
        mat.setVector3(
          "primaryFillTint",
          new Vector3(pPlane.fillTint[0], pPlane.fillTint[1], pPlane.fillTint[2])
        );
        mat.setVector3(
          "primaryDeepFillTint",
          new Vector3(pPlane.deepFillTint[0], pPlane.deepFillTint[1], pPlane.deepFillTint[2])
        );
        mat.setVector3(
          "secondaryLightTint",
          new Vector3(sPlane.lightTint[0], sPlane.lightTint[1], sPlane.lightTint[2])
        );
        mat.setVector3("secondaryDeepTint", sDeepTintVec);
        mat.setVector3(
          "secondaryFillTint",
          new Vector3(sPlane.fillTint[0], sPlane.fillTint[1], sPlane.fillTint[2])
        );
        mat.setVector3(
          "secondaryDeepFillTint",
          new Vector3(sPlane.deepFillTint[0], sPlane.deepFillTint[1], sPlane.deepFillTint[2])
        );
      } else if (partKey === "bead") {
        mat.setVector3("backdropLightColor", backdropLightVec);
        mat.setVector3("backdropEdgeColor", backdropEdgeVec);
        mat.setVector3("metalColor", metalColorVec);
        mat.setVector4("bead0", bead0Vec);
        mat.setVector4("bead1", bead1Vec);
        mat.setVector3("beadAxis", beadAxisVec);
        mat.setVector4("beadOptics", beadOpticsVec);
        mat.setVector3("beadLightTint", beadLightVec);
        mat.setVector3("beadDeepTint", beadDeepVec);
        mat.setVector3("beadScatterTint", beadScatterVec);
      } else if (partKey === "bell") {
        mat.setVector4("bellCenter", bellCenterVec);
        mat.setVector3("bellAxis", bellAxisVec);
        mat.setVector3("bellTint", bellTintVec);
        mat.setVector4("bead0", bead0Vec);
        mat.setVector4("bead1", bead1Vec);
        mat.setVector3("beadLightTint", beadLightVec);
        mat.setVector3("beadDeepTint", beadDeepVec);
      } else if (partKey === "cord") {
        mat.setVector3(
          "cordPrimaryColor",
          new Vector3(cfg.cord.primaryColor[0], cfg.cord.primaryColor[1], cfg.cord.primaryColor[2])
        );
        mat.setVector3(
          "cordSecondaryColor",
          new Vector3(
            cfg.cord.secondaryColor[0],
            cfg.cord.secondaryColor[1],
            cfg.cord.secondaryColor[2]
          )
        );
        mat.setVector3(
          "cordSheenColor",
          new Vector3(cfg.cord.sheenColor[0], cfg.cord.sheenColor[1], cfg.cord.sheenColor[2])
        );
        mat.setFloat("cordWeaveScale", cfg.cord.weaveScale);
      }

      partMaterials[partKey] = mat;
      materialList.push(mat);
    }

    let backlightEnabled = cfg.backlightPower > 0.01;
    let backlightIntensity = cfg.backlightPower > 0 ? Math.min(1.5, cfg.backlightPower) : 1;
    let backlightPower = backlightEnabled ? backlightIntensity : 0;
    let sparkleEnabled = cfg.gleamStrength > 0.001;
    let lastElapsed: number | null = null;

    const syncUniforms = (cameraPosition: Vector3, elapsed?: number) => {
      if (typeof elapsed === "number") {
        const dt = lastElapsed === null ? 0.016 : Math.min(Math.max(elapsed - lastElapsed, 0), 0.065);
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
      const gleam = sparkleEnabled ? cfg.gleamStrength : 0;
      const linearOut = postProcessing.linearOutputActive ? 1 : 0;
      if (backdropMesh && backdropMaterial) {
        const activeEngine = engine ?? scene.getEngine();
        const rw = Math.max(1, activeEngine.getRenderWidth());
        const rh = Math.max(1, activeEngine.getRenderHeight());
        backdropMesh.isVisible = !transparentBackground && scene.clearColor.a > 0.5;
        backdropMaterial.setVector2("viewportRes", new Vector2(rw, rh));
        backdropMaterial.setFloat("outputLinear", linearOut);
      }
      for (const mat of materialList) {
        mat.setVector3("cameraPosition", cameraPosition);
        mat.setFloat("backlightPower", backlightPower);
        mat.setFloat("gleamStrength", gleam);
        mat.setFloat("outputLinear", linearOut);
      }
    };

    syncUniforms(Vector3.Zero());

    return {
      bindMeshes(meshes) {
        for (const mesh of meshes) {
          if (mesh.getTotalVertices() === 0) continue;
          mesh.renderingGroupId = 1;
          const uv2 = mesh.getVerticesData("uv2");
          const firstKind = uv2 && uv2.length >= 2 ? uv2[0] : 0;
          const partKey = classifyEnamelCharmPartByKind(firstKind);
          mesh.material = partMaterials[partKey];
        }
      },
      async warmupShaders(meshes, signal) {
        const targets: Array<{ mat: ShaderMaterial; mesh: AbstractMesh }> = [];
        if (backdropMaterial && backdropMesh) {
          targets.push({ mat: backdropMaterial, mesh: backdropMesh });
        }
        for (const mesh of meshes) {
          if (mesh.getTotalVertices() === 0 || !mesh.material) continue;
          targets.push({ mat: mesh.material as ShaderMaterial, mesh });
        }
        if (targets.length === 0) return;

        // Scoped KHR_parallel_shader_compile warmup: compiles all part shaders simultaneously on
        // the browser's background GPU worker threads with zero main-thread freeze, then restores
        // the global parallel-compile safety guard as soon as all effects are finalized or aborted.
        const activeEngine = (engine ?? scene.getEngine()) as Engine & {
          _gl?: WebGLRenderingContext | WebGL2RenderingContext | null;
        };
        const gl = activeEngine._gl ?? null;
        const khrExt =
          gl && typeof gl.getExtension === "function"
            ? (gl.getExtension("KHR_parallel_shader_compile") as
                | { COMPLETION_STATUS_KHR: number }
                | null)
            : null;

        if (khrExt && gl) {
          const caps = activeEngine.getCaps();
          const state = getStateObject(gl);
          const onAbort = () => {
            backdropMaterial?.dispose(true, false);
            for (const m of materialList) {
              m.dispose(true, false);
            }
          };
          signal?.addEventListener("abort", onAbort, { once: true });
          try {
            caps.parallelShaderCompile = khrExt;
            state.parallelShaderCompile = khrExt;
            state.disableParallelShaderCompile = false;
            await Promise.allSettled(
              targets.map(({ mat, mesh }) => mat.forceCompilationAsync(mesh))
            );
            signal?.throwIfAborted();
          } finally {
            signal?.removeEventListener("abort", onAbort);
            disableBabylonParallelShaderCompilation(activeEngine);
          }
          return;
        }

        const yieldFrame = () =>
          new Promise<void>((resolve) => {
            if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
              window.requestAnimationFrame(() => {
                window.setTimeout(resolve, 0);
              });
            } else if (typeof window !== "undefined") {
              window.setTimeout(resolve, 0);
            } else {
              resolve();
            }
          });
        for (const { mat, mesh } of targets) {
          signal?.throwIfAborted();
          await yieldFrame();
          signal?.throwIfAborted();
          try {
            await mat.forceCompilationAsync(mesh);
          } catch {
            // Ignore warmup failure and let normal render path report any issue.
          }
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
      setSparkleEnabled(enabled: boolean) {
        sparkleEnabled = Boolean(enabled);
        const gleam = sparkleEnabled ? cfg.gleamStrength : 0;
        for (const mat of materialList) {
          mat.setFloat("gleamStrength", gleam);
        }
      },
      dispose() {
        backdropMesh?.dispose();
        backdropMaterial?.dispose(true, false);
        for (const mat of materialList) {
          mat.dispose(true, false);
        }
        fallbackCube?.dispose();
        opticalTex?.dispose();
        secondaryOpticalTex?.dispose();
        fallbackBlack.dispose();
        charmBitmaps?.optical?.close();
        charmBitmaps?.secondaryOptical?.close();
      }
    };
  }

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
