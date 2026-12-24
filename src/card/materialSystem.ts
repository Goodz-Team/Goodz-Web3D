import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { MultiMaterial } from "@babylonjs/core/Materials/multiMaterial";
import type { Scene } from "@babylonjs/core/scene";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Matrix } from "@babylonjs/core/Maths/math.vector";
import { RawTexture2DArray } from "@babylonjs/core/Materials/Textures/rawTexture2DArray";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import {
  createUnityDefaultBlackTexture,
  createUnityDefaultWhiteTexture,
  createUnityImportedTexture
} from "../cardbag/textures";
import {
  UNITY_CARD_ATTRIBUTES,
  UNITY_CARD_SAMPLERS,
  UNITY_CARD_UNIFORMS
} from "./constants";
import {
  applyCardCoatingUniforms,
  applyCardCompositionUniforms,
  applyCardDebugMode,
  getGlobalCardDebugOverride,
  applyCardFresnelUniforms,
  applyCardGlossOilUniforms,
  applyCardHotStampingUniforms,
  applyCardLaserMaskUniforms,
  applyCardLaserUniforms,
  applyCardLightRampTexST,
  applyCardRampUniforms,
  applyCardRefPatternUniforms,
  applyCardSurfaceUniforms,
  applyCardUrlOverrides,
  applyCardZeroDefaults
} from "./materialUniforms";
import { getCardDebugMode } from "../debug/options";
import { registerUnityCardMaterialShaders } from "./shaders";
import type {
  CardMaterialSystem,
  CardMaterialSystemOptions,
  CardSlotMaterial,
  CardTexST,
  CardTextureArrayAssets
} from "./types";
import { createImageCubemapTexture } from "../rendering/cubemap/texture";

const ONE_TO_ONE_ST: CardTexST = {
  scale: { x: 1, y: 1 } as never,
  offset: { x: 0, y: 0 } as never
};

function setLinearImported(scene: Scene, path: string, wrapMode: number = Texture.CLAMP_ADDRESSMODE) {
  if (!path) {
    const tex = createUnityDefaultWhiteTexture(scene);
    tex.gammaSpace = false;
    return tex;
  }
  const tex = createUnityImportedTexture(scene, path);
  tex.gammaSpace = false;
  tex.wrapU = wrapMode;
  tex.wrapV = wrapMode;
  return tex;
}

// ---------------------------------------------------------------------------
// TextureArray loader — packs 7 textures into a single sampler2DArray.
// ---------------------------------------------------------------------------

const TEX_ARRAY_LAYER_COUNT = 7; // main, normal, laserNormal, laserMask, glossOilMask, coatingMask, hotStampingMask

async function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function resizeImageToCanvas(img: HTMLImageElement, w: number, h: number): Uint8Array {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { colorSpace: "srgb" })!;
  ctx.drawImage(img, 0, 0, w, h);
  return new Uint8Array(ctx.getImageData(0, 0, w, h, { colorSpace: "srgb" }).data);
}

function createFallbackTextureArray(scene: Scene): RawTexture2DArray {
  // 1×1×7 placeholder — main=black, normals flat (128,128,255), masks white.
  const d = new Uint8Array(1 * 1 * 4 * TEX_ARRAY_LAYER_COUNT);
  // Layer 0 (main): black (0,0,0,255)
  d[0] = 0; d[1] = 0; d[2] = 0; d[3] = 255;
  // Layers 1-2 (normals): flat tangent-space (128,128,255,255)
  for (const layer of [1, 2]) {
    const o = layer * 4;
    d[o] = 128; d[o + 1] = 128; d[o + 2] = 255; d[o + 3] = 255;
  }
  // Layers 3-6 (masks): white (255,255,255,255)
  for (let layer = 3; layer < TEX_ARRAY_LAYER_COUNT; layer++) {
    const o = layer * 4;
    d[o] = 255; d[o + 1] = 255; d[o + 2] = 255; d[o + 3] = 255;
  }
  const arr = RawTexture2DArray.CreateRGBATexture(
    d, 1, 1, TEX_ARRAY_LAYER_COUNT, scene,
    false, false, Texture.BILINEAR_SAMPLINGMODE
  );
  arr.gammaSpace = false;
  return arr;
}

/** Fill a single RGBA pixel into a layer of the packed buffer. */
function fillLayerConstant(packed: Uint8Array, layer: number, w: number, h: number, r: number, g: number, b: number, a: number) {
  const offset = layer * w * h * 4;
  for (let i = 0; i < w * h; i++) {
    const o = offset + i * 4;
    packed[o] = r; packed[o + 1] = g; packed[o + 2] = b; packed[o + 3] = a;
  }
}

async function loadCardTextureArray(
  scene: Scene,
  assets: CardTextureArrayAssets
): Promise<RawTexture2DArray> {
  // The 7 textures in layer order (must match CARD_TEX_ARRAY_LAYERS):
  // Layer 0: MAIN, 1: NORMAL, 2: LASER_NORMAL, 3: LASER_MASK,
  // 4: GLOSS_OIL_MASK, 5: COATING_MASK, 6: HOT_STAMPING_MASK
  const urls = [
    assets.mainTexture,
    assets.normalTexture,
    assets.laserNormalTexture,
    assets.laserMaskTexture,
    assets.glossOilMaskTexture,
    assets.coatingMaskTexture,
    assets.hotStampingMaskTexture,
  ];

  try {
    // Load non-empty images in parallel; empty URLs get default fill.
    const firstValid = urls.find(u => u) ?? "";
    const refImg = firstValid ? await loadImage(firstValid) : null;
    const w = refImg ? refImg.naturalWidth : 1;
    const h = refImg ? refImg.naturalHeight : 1;

    const layerBytes = w * h * 4;
    const packed = new Uint8Array(layerBytes * TEX_ARRAY_LAYER_COUNT);

    // Fill all layers with sensible defaults first, then overwrite loaded ones.
    // Layer 0 (main): white (255,255,255,255).
    fillLayerConstant(packed, 0, w, h, 255, 255, 255, 255);
    // Layers 1-2 (normals): flat tangent-space (128,128,255,255).
    for (const layer of [1, 2]) {
      fillLayerConstant(packed, layer, w, h, 128, 128, 255, 255);
    }
    // Layers 3-6 (masks): white (full mask).
    for (let layer = 3; layer < TEX_ARRAY_LAYER_COUNT; layer++) {
      fillLayerConstant(packed, layer, w, h, 255, 255, 255, 255);
    }

    // Load each non-empty URL and overwrite its layer.
    const loadPromises = urls.map(async (url, i) => {
      if (!url) return; // keep default fill
      const img = await loadImage(url);
      const layerData = resizeImageToCanvas(img, w, h);
      packed.set(layerData, i * layerBytes);
    });
    await Promise.all(loadPromises);

    const arr = RawTexture2DArray.CreateRGBATexture(
      packed, w, h, TEX_ARRAY_LAYER_COUNT, scene,
      false, false, Texture.BILINEAR_SAMPLINGMODE
    );
    arr.gammaSpace = false;
    return arr;
  } catch (err) {
    console.warn("[Card] TextureArray load failed, using fallback:", err);
    return createFallbackTextureArray(scene);
  }
}

// ---------------------------------------------------------------------------
// Material builder
// ---------------------------------------------------------------------------

async function buildSlotMaterial(scene: Scene, options: CardMaterialSystemOptions): Promise<CardSlotMaterial> {
  const { config, assets, materialName } = options;

  const material = new ShaderMaterial(
    materialName,
    scene,
    { vertex: "unityCard", fragment: "unityCard" },
    {
      attributes: [...UNITY_CARD_ATTRIBUTES],
      uniforms: [...UNITY_CARD_UNIFORMS],
      samplers: [...UNITY_CARD_SAMPLERS]
    }
  );
  material.backFaceCulling = true;

  applyCardZeroDefaults(material);

  // Stage 1
  applyCardSurfaceUniforms(material, config);
  applyCardCompositionUniforms(material, config, options.postProcessing);

  // Stage 2 + 4 + 6 + 13-20 — laser block.
  applyCardLaserMaskUniforms(material, config.laser, ONE_TO_ONE_ST);
  applyCardLaserUniforms(material, config.laser);

  // Stages 8/10/18 — ramp + light ramp tex ST.
  applyCardRampUniforms(material, config.ramp);
  applyCardLightRampTexST(material, ONE_TO_ONE_ST);

  // Stage 11 — fresnel.
  applyCardFresnelUniforms(material, config.fresnel);

  // Stage 21 — multi-effect blocks.
  applyCardGlossOilUniforms(material, config.glossOil);
  applyCardCoatingUniforms(material, config.coating);
  applyCardHotStampingUniforms(material, config.hotStamping);
  applyCardRefPatternUniforms(material, config.refPattern);
  applyCardUrlOverrides(material);

  // Debug mode — stage visualization via ?cardDebug=<mode> or window.__cardDebug
  const debugOverride = getGlobalCardDebugOverride();
  applyCardDebugMode(material, debugOverride ?? getCardDebugMode());

  // --- TextureArray (7 merged textures) ---
  let texArray: RawTexture2DArray;
  if (options.cardTextureArrayAssets) {
    texArray = await loadCardTextureArray(scene, options.cardTextureArrayAssets);
  } else {
    texArray = createFallbackTextureArray(scene);
  }
  material.setTexture("cardTexArray", texArray);

  // --- Remaining independent 2D samplers ---
  // Unity textures default to Wrap mode = Repeat. Distort textures have ST
  // scale > 1 so UV goes beyond [0,1]; use WRAP to tile them like Unity.
  material.setTexture("laserDistortTex", setLinearImported(scene, assets.laserDistortTexture, Texture.WRAP_ADDRESSMODE));
  material.setTexture("coatingDistortTex", setLinearImported(scene, assets.coatingDistortTexture, Texture.WRAP_ADDRESSMODE));
  material.setTexture("lightRampTex", setLinearImported(scene, assets.lightRampTexture, Texture.WRAP_ADDRESSMODE));
  material.setTexture("glossOilDistortTex", setLinearImported(scene, assets.glossOilDistortTexture, Texture.WRAP_ADDRESSMODE));
  material.setTexture("laserTex02Ramp", setLinearImported(scene, assets.laserTex02RampTexture, Texture.WRAP_ADDRESSMODE));
  material.setTexture("hotStampingDistortTex", setLinearImported(scene, assets.hotStampingDistortTexture, Texture.WRAP_ADDRESSMODE));

  // RefPattern samplers — restored (no longer budget-constrained).
  material.setTexture("refPatternNormal", setLinearImported(scene, assets.refPatternNormalTexture));
  material.setTexture("refPatternMaskTex", setLinearImported(scene, assets.refPatternMaskTexture));

  // --- Cubemaps ---
  const laserCube = createImageCubemapTexture(scene, assets.laserCubemapEquirect, {
    sourceMapping: assets.laserCubemapLayout,
    faceSize: 512,
    maxEdge: 4096,
    generateMipMaps: false,
    decodeSrgbToLinearBytes: true,
    flipV: true
  });
  laserCube.gammaSpace = false;
  material.setTexture("laserTex", laserCube);

  // Hot stamping cubemap: equirect panorama conversion.
  const hotCube = createImageCubemapTexture(scene, assets.hotStampingCubemap, {
    sourceMapping: "equirectangular", faceSize: 256, generateMipMaps: false
  });
  hotCube.gammaSpace = false;
  material.setTexture("hotStampingCubeMap", hotCube);

  return { material, config, assets };
}

export async function createUnityCardMaterialSystem(
  scene: Scene,
  options: readonly CardMaterialSystemOptions[]
): Promise<CardMaterialSystem> {
  registerUnityCardMaterialShaders();

  // Force at least one default texture exists in the scene so an empty asset
  // path can't poison the shader.
  void createUnityDefaultWhiteTexture(scene);
  void createUnityDefaultBlackTexture(scene);

  const slots: CardSlotMaterial[] = await Promise.all(
    options.map((opt) => buildSlotMaterial(scene, opt))
  );

  function findSlot(materialName: string): CardSlotMaterial | undefined {
    const lower = materialName.toLowerCase();
    const result = slots.find((slot, index) => lower.includes(options[index].materialNameIncludes.toLowerCase()));
    return result;
  }

  // Track meshes per material for manual world-matrix binding.
  const materialMeshes = new Map<ShaderMaterial, AbstractMesh[]>();

  function bindMeshes(meshes: AbstractMesh[]) {
    meshes.forEach((mesh) => {
      const mat = mesh.material;
      if (mat instanceof MultiMaterial) {
        mat.subMaterials.forEach((sub, index) => {
          if (!sub) return;
          const slot = findSlot(sub.name);
          if (slot) {
            mat.subMaterials[index] = slot.material;
            let list = materialMeshes.get(slot.material);
            if (!list) { list = []; materialMeshes.set(slot.material, list); }
            if (!list.includes(mesh)) list.push(mesh);
          }
        });
        return;
      }
      if (mat) {
        const slot = findSlot(mat.name);
        if (slot) {
          mesh.material = slot.material;
          let list = materialMeshes.get(slot.material);
          if (!list) { list = []; materialMeshes.set(slot.material, list); }
          if (!list.includes(mesh)) list.push(mesh);
        }
      }
    });
  }

  function update(cameraPosition: Vector3, objectWorldMatrix: Matrix) {
    const debugOverride = getGlobalCardDebugOverride();
    slots.forEach(({ material }) => {
      material.setVector3("cameraPosition", cameraPosition);
      material.setMatrix("cardWorldMatrix", objectWorldMatrix);
      if (debugOverride !== undefined) {
        material.setFloat("_debugMode", debugOverride);
      }
      // Manually bind world matrix per mesh to ensure correct tangent-space basis.
      const meshes = materialMeshes.get(material);
      if (meshes) {
        for (const mesh of meshes) {
          const worldMatrix: Matrix = mesh.getWorldMatrix();
          material.setMatrix("world", worldMatrix);
          material.setMatrix("worldInverse", Matrix.Invert(worldMatrix));
        }
      }
    });
  }

  return { slots, bindMeshes, update };
}

export type { CardMaterialAssets, CardMaterialSystem, CardMaterialSystemOptions, CardTextureArrayAssets } from "./types";
