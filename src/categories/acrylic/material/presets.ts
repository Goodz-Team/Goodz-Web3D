import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type {
  UnityCardBagBackConfig,
  UnityCardBagFrontConfig,
  UnityCardBagHardwareConfig
} from "../../../cardbag/materialSystem";

export type UnityAcrylicGlassRefractionNormalSlot = "body" | "circle";
export type UnityAcrylicGlassShader = "Glass" | "Glass_Low";

export type UnityAcrylicGlassConfig = {
  unityShader: UnityAcrylicGlassShader;
  color: Color3;
  renderQueue: number;
  cullMode: number;
  zWrite: number;
  zTest: number;
  stencilReference: number;
  stencilCompareFunction: number;
  stencilPassOperation: number;
  albedo: number;
  opacity: number;
  opacityAdd: number;
  refractionPower: number;
  refractionNormal: number;
  refractionNormalMapScale: Vector2;
  refractionOpacity: number;
  refractionNormalSlot: UnityAcrylicGlassRefractionNormalSlot;
  cubeMapPower: number;
  cubeMapLerp: number;
  cubeMapRotator: number;
  saturation: number;
  normalMapScale: Vector2;
  normalPower: number;
  normalFlip: number;
  specularPower: number;
  roughnessPower: number;
  laserPower: number;
  laserSaturation: number;
  laserContrast: number;
  fresnelBias: number;
  fresnelScale: number;
  fresnelPower: number;
  fresnelInvert: number;
};

export type UnityAcrylicStickerConfig = {
  color: Color3;
  renderQueue: number;
  cullMode: number;
  zWrite: number;
  zTest: number;
  stencilReference: number;
  stencilCompareFunction: number;
  stencilPassOperation: number;
  mainTexScale: Vector2;
  mainTexMipBias?: number;
  albedo: number;
  saturation: number;
  whiteLerp: number;
  cubeMapPower: number;
  cubeMapSaturation: number;
  cubeMapLerp: number;
  normalMapScale: Vector2;
  normalPower: number;
  normalFlip: number;
  specularPower: number;
  roughnessPower: number;
  laserPower: number;
  laserSaturation: number;
  laserContrast: number;
  opacity: number;
  clip: number;
  alphaClipEnabled: boolean;
};

export const UNITY_ACRYLIC_GLASS_MAIN: UnityAcrylicGlassConfig = {
  unityShader: "Glass",
  color: new Color3(1, 1, 1),
  renderQueue: 2603,
  cullMode: 2,
  zWrite: 0,
  zTest: 4,
  stencilReference: 0,
  stencilCompareFunction: 0,
  stencilPassOperation: 0,
  albedo: 200,
  opacity: 0.15,
  opacityAdd: 0.005,
  refractionPower: 0,
  refractionNormal: 0,
  refractionNormalMapScale: new Vector2(1, 1),
  refractionOpacity: 0,
  refractionNormalSlot: "body",
  cubeMapPower: 1,
  cubeMapLerp: 0.1,
  cubeMapRotator: 0,
  saturation: 1,
  normalMapScale: new Vector2(1, 1),
  normalPower: 1,
  normalFlip: 0,
  specularPower: 0.1,
  roughnessPower: 0.9,
  laserPower: 1.4,
  laserSaturation: 0.4,
  laserContrast: 0.5,
  fresnelBias: 0,
  fresnelScale: 5,
  fresnelPower: 5,
  fresnelInvert: 1.1
};

export const UNITY_ACRYLIC_GLASS_CIRCLE_FACE: UnityAcrylicGlassConfig = {
  ...UNITY_ACRYLIC_GLASS_MAIN,
  renderQueue: 2601,
  refractionPower: -0.08,
  refractionOpacity: 1,
  refractionNormalSlot: "circle",
  laserPower: 0.1,
  specularPower: 0.07
};

export const UNITY_ACRYLIC_GLASS_CIRCLE_BACK: UnityAcrylicGlassConfig = {
  ...UNITY_ACRYLIC_GLASS_CIRCLE_FACE,
  renderQueue: 2602,
  cullMode: 1,
  zWrite: 1,
  refractionPower: -0.02,
  normalFlip: 1,
  fresnelBias: 0.2,
  fresnelScale: 10,
  fresnelInvert: 1.5
};

const UNITY_ACRYLIC_STICKER_BASE: UnityAcrylicStickerConfig = {
  color: new Color3(1, 1, 1),
  renderQueue: 2450,
  cullMode: 2,
  zWrite: 1,
  zTest: 4,
  stencilReference: 0,
  stencilCompareFunction: 0,
  stencilPassOperation: 0,
  mainTexScale: new Vector2(1, 1),
  albedo: 78,
  saturation: 0.9,
  whiteLerp: 0,
  cubeMapPower: 0.5,
  cubeMapSaturation: 1,
  cubeMapLerp: 0.2,
  normalMapScale: new Vector2(1, 1),
  normalPower: 0.01,
  normalFlip: 0,
  specularPower: 0.015,
  roughnessPower: 0.9,
  laserPower: 0.02,
  laserSaturation: 0.4,
  laserContrast: 0.5,
  opacity: 1,
  clip: 0.3,
  alphaClipEnabled: true
};

export const UNITY_ACRYLIC_STICKER_FACE_BACK: UnityAcrylicStickerConfig = {
  ...UNITY_ACRYLIC_STICKER_BASE
};

export const UNITY_ACRYLIC_STICKER_FACE_FRONT: UnityAcrylicStickerConfig = {
  ...UNITY_ACRYLIC_STICKER_BASE,
  cullMode: 1,
  normalFlip: 1
};

export const UNITY_ACRYLIC_STICKER_BACK_BACK: UnityAcrylicStickerConfig = {
  ...UNITY_ACRYLIC_STICKER_BASE
};

export const UNITY_ACRYLIC_STICKER_BACK_FRONT: UnityAcrylicStickerConfig = {
  ...UNITY_ACRYLIC_STICKER_BASE,
  cullMode: 1,
  normalFlip: 1
};

export const UNITY_ACRYLIC_KEYRING: UnityCardBagHardwareConfig = {
  color: new Color3(0.5019608, 0.5019608, 0.5019608),
  saturation: 1,
  contrast: 1,
  normalPower: 0,
  specularPower: 1,
  roughnessPower: 0.9,
  normalTexST: {
    scale: new Vector2(1, 1),
    offset: new Vector2(0, 0)
  },
  laser: {
    power: 3,
    saturation: 1,
    contrast: 1,
    cubemap: "generatedEnvironment"
  },
  multipleTex: "unityDefaultWhite",
  reflectionProbeDirection: "raw",
  laser02Power: 0
};

export const UNITY_ACRYLIC_DUMMY_CARD_FRONT: UnityCardBagFrontConfig = {
  color: new Color3(1, 1, 1),
  saturation: 1,
  contrast: 1,
  normalPower: 0,
  specularPower: 0,
  roughnessPower: 1,
  laser: {
    power: 0,
    saturation: 1,
    contrast: 1
  },
  laser02: {
    maskContrast: 1,
    distortTexST: new Vector3(1, 1, 0),
    distortTexContrast: 1,
    distortTexPower: 0,
    normalMapST: new Vector3(1, 1, 0),
    normalPower: 0,
    contrast: 1,
    clamp: 0.1,
    saturation: 1,
    power: 0,
    color: new Color3(1, 1, 1),
    laserType: 0,
    lerp: 0.98,
    mainLerp: 0,
    specularMaskPower: 0,
    distortMask: 0,
    endSaturation: 1,
    flip: 0
  }
};

export const UNITY_ACRYLIC_DUMMY_CARD_BACK: UnityCardBagBackConfig = {
  color: new Color3(1, 1, 1),
  saturation: 1,
  normalPower: 0,
  specularPower: 0,
  roughnessPower: 1,
  normalTexST: {
    scale: new Vector2(1, 1),
    offset: new Vector2(0, 0)
  },
  laser: {
    power: 0,
    saturation: 1,
    contrast: 1
  }
};
