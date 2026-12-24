import { Color3 } from "@babylonjs/core/Maths/math.color";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { RawTexture2DArray } from "@babylonjs/core/Materials/Textures/rawTexture2DArray";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Scene } from "@babylonjs/core/scene";
import { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { UNITY_SHADOW_SHADER_SAMPLERS } from "../../../rendering/unityShadowMaterial";
import type { UnityReflectionProbeRuntime } from "../../../rendering/reflectionProbe";
import type { UnityCardBagShadowBinding } from "../../../rendering/unityShadows";
import { createUnityDefaultWhiteTexture } from "../../../cardbag/textures";
import {
  applyUnityCardBagLightingUniforms,
  applyUnityCardBagReflectionUniforms,
  applyUnityCardBagShadowUniforms
} from "../../../cardbag/materialUniforms";
import type {
  UnityCardBagDirectionalShadowSources,
  UnityCardBagLightConfig
} from "../../../cardbag/materialSystem";
import type { UnityPostRuntimeState } from "../../../rendering/postProcessing";
import { isFrontSurfaceMaterialName, replaceSurfaceMaterial } from "../../../cardbag/meshBinding";
import { loadSharedImageElement } from "../../../platform/imageLimits";
import { writeDebugLog } from "../../../debug/log";
import {
  CARD_LIT_FACE_TEX_ARRAY_LAYERS,
  registerUnityCardLitShaders,
  UNITY_CARD_LIT_FACE_SHADER_NAME
} from "./shaders";
import {
  applyOutputUniforms,
  CARD_LIT_SHADER_ATTRIBUTES,
  CARD_LIT_SHADER_UNIFORMS,
  type UnityCardLitBackAssets,
  type UnityCardLitBackConfig
} from "./material";
import { createImageCubemapTexture } from "../../../rendering/cubemap/texture";

// 正面 13 张 2D 贴图打包成一个 sampler2DArray(对应 shader 里的 cardLitTexArray),
// 避免 sampler 总数超过 WebGL2 下限的 16 个纹理单元。
const CARD_LIT_FACE_SAMPLERS = [
  "cardLitTexArray",
  "hotStampingCubeMap",
  "laserTex",
  "reflectionTex",
  ...UNITY_SHADOW_SHADER_SAMPLERS
] as const;

const CARD_LIT_FACE_TEX_ARRAY_LAYER_COUNT = Object.keys(CARD_LIT_FACE_TEX_ARRAY_LAYERS).length;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  // 走全局共享缓存,和尺寸校验器复用同一张已加载图片
  return loadSharedImageElement(src);
}

function resizeImageToPixels(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  width: number,
  height: number
): Uint8Array {
  context.clearRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  // 保留 sRGB bytes,shader 内统一转 linear(与独立贴图路径一致)
  const pixels = context.getImageData(0, 0, width, height, { colorSpace: "srgb" }).data;
  return new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength);
}

function fillArrayLayer(
  packed: Uint8Array,
  layer: number,
  width: number,
  height: number,
  r: number,
  g: number,
  b: number,
  a: number
) {
  const offset = layer * width * height * 4;
  for (let i = 0; i < width * height; i += 1) {
    const o = offset + i * 4;
    packed[o] = r;
    packed[o + 1] = g;
    packed[o + 2] = b;
    packed[o + 3] = a;
  }
}

function createCardLitFaceTextureArray(
  scene: Scene,
  packed: Uint8Array,
  width: number,
  height: number
): RawTexture2DArray {
  // ramp/distort 的采样 UV 会超出 [0,1],阵列必须 REPEAT(对齐独立贴图路径的 WRAP_ADDRESSMODE)
  const texture = RawTexture2DArray.CreateRGBATexture(
    packed,
    width,
    height,
    CARD_LIT_FACE_TEX_ARRAY_LAYER_COUNT,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE
  );
  texture.gammaSpace = false;
  texture.wrapU = Texture.WRAP_ADDRESSMODE;
  texture.wrapV = Texture.WRAP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = 8;
  return texture;
}

function createFallbackFaceTextureArray(scene: Scene): RawTexture2DArray {
  const packed = new Uint8Array(4 * CARD_LIT_FACE_TEX_ARRAY_LAYER_COUNT);
  for (let layer = 0; layer < CARD_LIT_FACE_TEX_ARRAY_LAYER_COUNT; layer += 1) {
    const o = layer * 4;
    const isNormalLayer = layer === CARD_LIT_FACE_TEX_ARRAY_LAYERS.normalMap
      || layer === CARD_LIT_FACE_TEX_ARRAY_LAYERS.laserNormalMap
      || layer === CARD_LIT_FACE_TEX_ARRAY_LAYERS.refPatternNormalTex;
    packed[o] = isNormalLayer ? 128 : 255;
    packed[o + 1] = isNormalLayer ? 128 : 255;
    packed[o + 2] = 255;
    packed[o + 3] = 255;
  }
  return createCardLitFaceTextureArray(scene, packed, 1, 1);
}

function faceTextureArrayUrls(assets: UnityCardLitFaceAssets): string[] {
  const urls: string[] = new Array(CARD_LIT_FACE_TEX_ARRAY_LAYER_COUNT).fill("");
  urls[CARD_LIT_FACE_TEX_ARRAY_LAYERS.mainTex] = assets.mainTexture;
  urls[CARD_LIT_FACE_TEX_ARRAY_LAYERS.normalMap] = assets.normalTexture;
  urls[CARD_LIT_FACE_TEX_ARRAY_LAYERS.laserMaskTex] = assets.laserMaskTexture;
  urls[CARD_LIT_FACE_TEX_ARRAY_LAYERS.laserNormalMap] = assets.laserNormalTexture;
  urls[CARD_LIT_FACE_TEX_ARRAY_LAYERS.laserRampTex] = assets.laserRampTexture;
  urls[CARD_LIT_FACE_TEX_ARRAY_LAYERS.lightRampTex] = assets.lightRampTexture;
  urls[CARD_LIT_FACE_TEX_ARRAY_LAYERS.glossOilDistortTex] = assets.glossOilDistortTexture;
  urls[CARD_LIT_FACE_TEX_ARRAY_LAYERS.glossOilMaskTex] = assets.glossOilMaskTexture;
  urls[CARD_LIT_FACE_TEX_ARRAY_LAYERS.laserDistortTex] = assets.laserDistortTexture;
  urls[CARD_LIT_FACE_TEX_ARRAY_LAYERS.hotStampingMaskTex] = assets.hotStampingMaskTexture;
  urls[CARD_LIT_FACE_TEX_ARRAY_LAYERS.hotStampingDistortTex] = assets.hotStampingDistortTexture;
  urls[CARD_LIT_FACE_TEX_ARRAY_LAYERS.refPatternMaskTex] = assets.refPatternMaskTexture;
  urls[CARD_LIT_FACE_TEX_ARRAY_LAYERS.refPatternNormalTex] = assets.refPatternNormalTexture;
  return urls;
}

export type CardLitFacePreloadedImages = (HTMLImageElement | null)[];

// 尽早并发发起全部贴图加载(在 viewer 创建时调用),让网络/解码和
// shader 编译等主线程工作重叠;打包时再统一读像素。
export function preloadCardLitFaceImages(
  assets: UnityCardLitFaceAssets
): Promise<CardLitFacePreloadedImages> {
  return Promise.all(
    faceTextureArrayUrls(assets).map((url) => (url ? loadImageElement(url) : Promise.resolve(null)))
  );
}

// 以主图尺寸为基准打包;加载完成后替换材质上的占位阵列。
async function loadCardLitFaceTextureArray(
  scene: Scene,
  material: ShaderMaterial,
  assets: UnityCardLitFaceAssets,
  preloadedImages?: Promise<CardLitFacePreloadedImages>
): Promise<void> {
  const startedAt = performance.now();
  writeDebugLog("info", "loading.cardLitFace.textureArray.start");
  try {
    const images = await (preloadedImages ?? preloadCardLitFaceImages(assets));
    const mainImage = images[CARD_LIT_FACE_TEX_ARRAY_LAYERS.mainTex];
    if (!mainImage) {
      throw new Error("Card_Lit 正面缺少主图");
    }
    const width = mainImage.naturalWidth;
    const height = mainImage.naturalHeight;
    const layerBytes = width * height * 4;
    const packed = new Uint8Array(layerBytes * CARD_LIT_FACE_TEX_ARRAY_LAYER_COUNT);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { colorSpace: "srgb", willReadFrequently: true })!;
    let batchStartedAt = performance.now();
    const packingStartedAt = batchStartedAt;

    // 按 16ms 预算分批让出主线程,不逐层等待动画帧,避免反复渲染占位材质拖慢上传。
    // 无图的层填默认值(法线层平整、其余白色)。
    for (let layer = 0; layer < CARD_LIT_FACE_TEX_ARRAY_LAYER_COUNT; layer += 1) {
      const image = images[layer];
      if (image) {
        packed.set(resizeImageToPixels(context, image, width, height), layer * layerBytes);
      } else {
        const isNormalLayer = layer === CARD_LIT_FACE_TEX_ARRAY_LAYERS.normalMap
          || layer === CARD_LIT_FACE_TEX_ARRAY_LAYERS.laserNormalMap
          || layer === CARD_LIT_FACE_TEX_ARRAY_LAYERS.refPatternNormalTex;
        if (isNormalLayer) {
          fillArrayLayer(packed, layer, width, height, 128, 128, 255, 255);
        } else {
          fillArrayLayer(packed, layer, width, height, 255, 255, 255, 255);
        }
      }
      if (performance.now() - batchStartedAt >= 16 && layer < CARD_LIT_FACE_TEX_ARRAY_LAYER_COUNT - 1) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        batchStartedAt = performance.now();
      }
    }

    const uploadStartedAt = performance.now();
    material.setTexture("cardLitTexArray", createCardLitFaceTextureArray(scene, packed, width, height));
    writeDebugLog("info", "loading.cardLitFace.textureArray.done", JSON.stringify({
      durationMs: Math.round(performance.now() - startedAt),
      packingMs: Math.round(uploadStartedAt - packingStartedAt),
      uploadMs: Math.round(performance.now() - uploadStartedAt),
      width,
      height,
      byteLength: packed.byteLength
    }));
  } catch (error) {
    console.warn("[ugc-card] Card_Lit 正面贴图阵列加载失败:", error);
    throw error;
  }
}

export type UnityCardLitFaceAssets = UnityCardLitBackAssets & {
  laserDistortTexture: string;
  hotStampingMaskTexture: string;
  hotStampingDistortTexture: string;
  hotStampingCubeTexture: string;
  refPatternMaskTexture: string;
  refPatternNormalTexture: string;
};

export type UnityCardLitFaceConfig = UnityCardLitBackConfig & {
  laserDistortTexScale: Vector2;
  laserDistortTexOffset: Vector2;
  hotStamping: {
    enabled: boolean;
    power: number;
    color: Color3;
    cubePower: number;
    cubeColor: Color3;
    cubeRotator: number;
    cubeLightLerp: number;
    cubeNormalPower: number;
    cubeSaturation: number;
    cubeContrast: number;
    distortScale: number;
    distortTexScale: Vector2;
  };
  refPattern: {
    enabled: boolean;
    power: number;
    normalPower: number;
    smooth: number;
    lightLerp: number;
    rotator: number;
    cycle: number;
    laserPower: number;
    point: Vector3;
    rotationAxis: Vector3;
  };
};

type UnityCardLitFaceMaterialOptions = {
  scene: Scene;
  assets: UnityCardLitFaceAssets;
  config: UnityCardLitFaceConfig;
  ambientLighting: {
    intensity: number;
    skyColor: Color3;
    equatorColor: Color3;
    groundColor: Color3;
  };
  reflectionProbe: UnityReflectionProbeRuntime;
  directionalKey: UnityCardBagLightConfig;
  directionalViolet: UnityCardBagLightConfig;
  directionalFill?: UnityCardBagLightConfig;
  directionalShadowSources?: Partial<UnityCardBagDirectionalShadowSources>;
  shadows: UnityCardBagShadowBinding;
  postProcessing: UnityPostRuntimeState;
  /** 由 viewer 提前并发发起的贴图加载(可选,用于和 shader 编译等主线程工作重叠) */
  preloadedImages?: Promise<CardLitFacePreloadedImages>;
};

export type UnityCardLitFaceMaterialRuntime = {
  material: ShaderMaterial;
  ready: Promise<void>;
  applyToMeshes(meshes: readonly AbstractMesh[]): void;
  update(cameraPosition: Vector3): void;
};

export function createUnityCardLitFaceMaterial({
  scene,
  assets,
  config,
  ambientLighting,
  reflectionProbe,
  directionalKey,
  directionalViolet,
  directionalFill,
  directionalShadowSources,
  shadows,
  postProcessing,
  preloadedImages
}: UnityCardLitFaceMaterialOptions): UnityCardLitFaceMaterialRuntime {
  registerUnityCardLitShaders();

  const material = new ShaderMaterial(
    "unity-card-lit-face-surface",
    scene,
    { vertex: UNITY_CARD_LIT_FACE_SHADER_NAME, fragment: UNITY_CARD_LIT_FACE_SHADER_NAME },
    {
      attributes: [...CARD_LIT_SHADER_ATTRIBUTES],
      uniforms: [...CARD_LIT_SHADER_UNIFORMS],
      samplers: [...CARD_LIT_FACE_SAMPLERS]
    }
  );
  material.backFaceCulling = true;

  const defaultWhiteTexture = createUnityDefaultWhiteTexture(scene);
  const faceTextureArray = createFallbackFaceTextureArray(scene);
  material.setTexture("cardLitTexArray", faceTextureArray);
  const ready = loadCardLitFaceTextureArray(scene, material, assets, preloadedImages);
  const laserCubeTexture = createImageCubemapTexture(scene, assets.laserCubeTexture, {
    cubeFaceInvertY: true,
    decodeSrgbToLinearBytes: false,
    generateMipMaps: false,
    faceSize: 512,
    sourceMapping: "singleFace"
  });
  laserCubeTexture.gammaSpace = false;
  // HotStamping cubemap 是 equirect 全景(同 src/card 的 Stage 22),保留 sRGB bytes,
  // 采样后在 shader 内转 linear,与 laser cubemap 同一策略。
  const hotStampingCubeTexture = createImageCubemapTexture(scene, assets.hotStampingCubeTexture, {
    decodeSrgbToLinearBytes: false,
    generateMipMaps: false,
    faceSize: 512,
    sourceMapping: "equirectangular"
  });
  hotStampingCubeTexture.gammaSpace = false;

  material.setTexture("laserTex", laserCubeTexture);
  material.setTexture("hotStampingCubeMap", hotStampingCubeTexture);
  material.setTexture("reflectionTex", reflectionProbe.texture ?? laserCubeTexture);

  material.setColor3("laserColor", config.laserColor);
  material.setColor3("lightColor", config.lightColor);
  material.setColor3("ambientSkyColor", ambientLighting.skyColor);
  material.setColor3("ambientEquatorColor", ambientLighting.equatorColor);
  material.setColor3("ambientGroundColor", ambientLighting.groundColor);
  material.setFloat("ambientIntensity", ambientLighting.intensity);
  material.setFloat("albedo", config.albedo);
  material.setFloat("specularPower", config.specularPower);
  material.setFloat("roughnessGlossLerp", config.roughnessGlossLerp);
  material.setFloat("roughnessPower", config.roughnessPower);
  material.setFloat("normalPower", config.normalPower);
  material.setFloat("normalMapSrgb", assets.normalTexture && config.normalTextureSrgb ? 1 : 0);
  material.setFloat("laserNormalPower", config.laserNormalPower);
  material.setFloat("laserPower", config.laserPower);
  material.setFloat("laserCubeRotator", config.laserCubeRotator);
  material.setFloat("laserGlossPower", config.laserGlossPower);
  material.setFloat("laserLerp", config.laserLerp);
  material.setFloat("laserMainLerp", config.laserMainLerp);
  material.setFloat("laserSaturation", config.laserSaturation);
  material.setFloat("laserContrast", config.laserContrast);
  material.setFloat("laserTex02Lerp", config.laserTex02Lerp);
  material.setFloat("laserRampScale", config.laserRampScale);
  material.setFloat("laserDistortScale", config.laserDistortScale);
  material.setFloat("laserLightLerp", config.laserLightLerp);
  material.setFloat("rampAngle", config.rampAngle);
  material.setFloat("lightRampScale", config.lightRampScale);
  material.setFloat("glossOil", config.glossOil ? 1 : 0);
  material.setFloat("glossOilDistortScale", config.glossOilDistortScale);
  material.setFloat("defaultDistortScaleCoating", config.defaultDistortScaleCoating);
  material.setFloat("fresnelEnabled", config.fresnel.enabled ? 1 : 0);
  material.setFloat("fresnelPower", config.fresnel.power);
  material.setFloat("fresnelRange", config.fresnel.range);
  material.setFloat("fresnelSoft", config.fresnel.soft);
  material.setFloat("fresnelRangeSub", config.fresnel.rangeSub);
  material.setFloat("fresnelSoftSub", config.fresnel.softSub);
  material.setFloat("frontSpecularScale", reflectionProbe.specularScale);
  material.setVector2("laserMaskTexScale", config.laserMaskTexScale);
  material.setVector2("laserNormalMapScale", config.laserNormalMapScale);
  material.setVector2("glossOilDistortTexScale", config.glossOilDistortTexScale);
  material.setVector2("glossOilMaskTexScale", config.glossOilMaskTexScale);
  material.setVector2("laserRampPivot", config.laserRampPivot);
  material.setVector2("lightRampPivot", config.lightRampPivot);

  material.setVector2("laserDistortTexScale", config.laserDistortTexScale);
  material.setVector2("laserDistortTexOffset", config.laserDistortTexOffset);
  material.setColor3("hotStampingColor", config.hotStamping.color);
  material.setColor3("hotStampingCubeColor", config.hotStamping.cubeColor);
  material.setVector2("hotStampingDistortTexScale", config.hotStamping.distortTexScale);
  material.setFloat("hotStampingEnabled", config.hotStamping.enabled ? 1 : 0);
  material.setFloat("hotStampingPower", config.hotStamping.power);
  material.setFloat("hotStampingCubePower", config.hotStamping.cubePower);
  material.setFloat("hotStampingCubeRotator", config.hotStamping.cubeRotator);
  material.setFloat("hotStampingCubeLightLerp", config.hotStamping.cubeLightLerp);
  material.setFloat("hotStampingCubeNormalPower", config.hotStamping.cubeNormalPower);
  material.setFloat("hotStampingCubeSaturation", config.hotStamping.cubeSaturation);
  material.setFloat("hotStampingCubeContrast", config.hotStamping.cubeContrast);
  material.setFloat("hotStampingDistortScale", config.hotStamping.distortScale);
  material.setFloat("refPatternEnabled", config.refPattern.enabled ? 1 : 0);
  material.setFloat("refPatternPower", config.refPattern.power);
  material.setFloat("refPatternNormalPower", config.refPattern.normalPower);
  material.setFloat("refPatternSmooth", config.refPattern.smooth);
  material.setFloat("refPatternLightLerp", config.refPattern.lightLerp);
  material.setFloat("refPatternRotator", config.refPattern.rotator);
  material.setFloat("refPatternCycle", config.refPattern.cycle);
  material.setFloat("refPatternLaserPower", config.refPattern.laserPower);
  material.setVector3("refPatternPoint", config.refPattern.point);
  material.setVector3("refPatternAxis", config.refPattern.rotationAxis);

  applyUnityCardBagLightingUniforms(material, {
    directionalKey,
    directionalViolet,
    directionalFill,
    directionalShadowSources
  });
  applyUnityCardBagReflectionUniforms(material, {
    reflectionProbeEnabled: reflectionProbe.enabled,
    reflectionMipScale: reflectionProbe.specularMipScale,
    reflectionMipBias: reflectionProbe.specularMipBias,
    reflectionSeamSmoothness: reflectionProbe.specularSeamSmoothness,
    reflectionCubeSize: reflectionProbe.specularCubeSize,
    reflectionLodGenerationScale: reflectionProbe.specularLodGenerationScale,
    reflectionDirectionTransform: reflectionProbe.directionTransform,
    reflectionSrgbDecode: reflectionProbe.srgbDecode
  });
  applyOutputUniforms(material, postProcessing);
  applyUnityCardBagShadowUniforms(material, shadows, defaultWhiteTexture);

  return {
    material,
    ready,
    applyToMeshes(meshes: AbstractMesh[]) {
      meshes.forEach((mesh) => {
        replaceSurfaceMaterial(mesh, isFrontSurfaceMaterialName, material);
      });
    },
    update(cameraPosition: Vector3) {
      material.setVector3("cameraPosition", cameraPosition);
      applyOutputUniforms(material, postProcessing);
      applyUnityCardBagShadowUniforms(material, shadows, defaultWhiteTexture);
    }
  };
}
