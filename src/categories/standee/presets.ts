import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector2 } from "@babylonjs/core/Maths/math.vector";
import type {
  UnityAcrylicGlassConfig,
  UnityAcrylicStickerConfig
} from "../acrylic/material/presets";

const GLASS_COLOR = new Color3(1, 1, 1);

const STANDEE_GLASS_BASE: UnityAcrylicGlassConfig = {
  unityShader: "Glass_Low",
  color: GLASS_COLOR,
  renderQueue: 2603,
  cullMode: 2,
  zWrite: 0,
  zTest: 4,
  stencilReference: 0,
  stencilCompareFunction: 0,
  stencilPassOperation: 0,
  albedo: 80,
  opacity: 0.03,
  opacityAdd: 0.0025,
  refractionPower: 0.002,
  refractionNormal: 0,
  refractionNormalMapScale: new Vector2(0.5, 0.5),
  refractionOpacity: 0,
  refractionNormalSlot: "body",
  cubeMapPower: 1,
  cubeMapLerp: 0.1,
  cubeMapRotator: 0,
  saturation: -0.7,
  normalMapScale: new Vector2(1.5, 1.5),
  normalPower: 0.3,
  normalFlip: 0,
  specularPower: 0.15,
  roughnessPower: 0.9,
  laserPower: 0.8,
  laserSaturation: 0.4,
  laserContrast: 0.5,
  fresnelBias: 0,
  fresnelScale: 1,
  fresnelPower: 5,
  fresnelInvert: 1.1
};

export const UNITY_STANDEE_GLASS_MAIN_BACK: UnityAcrylicGlassConfig = {
  ...STANDEE_GLASS_BASE
};

export const UNITY_STANDEE_GLASS_MAIN_FRONT: UnityAcrylicGlassConfig = {
  ...STANDEE_GLASS_BASE,
  cullMode: 1,
  albedo: 20,
  normalFlip: 1,
  fresnelPower: -5
};

const STANDEE_GLASS_CIRCLE_BASE: UnityAcrylicGlassConfig = {
  ...STANDEE_GLASS_BASE,
  renderQueue: 2601,
  albedo: 30,
  opacity: 0.3,
  opacityAdd: 0.07,
  refractionPower: 2,
  refractionNormalMapScale: new Vector2(1, 1),
  refractionOpacity: 0.6,
  refractionNormalSlot: "circle",
  normalPower: 0.9,
  normalMapScale: new Vector2(0.3, 0.1),
  specularPower: 0.2,
  laserPower: 1.2,
  laserContrast: 0.4,
  fresnelBias: 0.1,
  fresnelScale: 5,
  fresnelPower: 5
};

export const UNITY_STANDEE_GLASS_BOTTOM_CIRCLE_FACE: UnityAcrylicGlassConfig = {
  ...STANDEE_GLASS_CIRCLE_BASE
};

export const UNITY_STANDEE_GLASS_BOTTOM_CIRCLE_BACK: UnityAcrylicGlassConfig = {
  ...STANDEE_GLASS_CIRCLE_BASE,
  renderQueue: 2602,
  cullMode: 1,
  zWrite: 1,
  opacity: 0.15,
  opacityAdd: 0.005,
  refractionPower: 1.5,
  normalPower: 0.5,
  normalMapScale: new Vector2(0.1, 0.02),
  normalFlip: 1,
  fresnelBias: 0.5
};

export const UNITY_STANDEE_GLASS_STAND_CIRCLE_FACE: UnityAcrylicGlassConfig = {
  ...STANDEE_GLASS_CIRCLE_BASE,
  unityShader: "Glass",
  renderQueue: 2603,
  opacity: 0.15,
  opacityAdd: 0.01,
  refractionPower: -0.05,
  refractionOpacity: 1,
  specularPower: 0.32
};

export const UNITY_STANDEE_GLASS_STAND_CIRCLE_BACK: UnityAcrylicGlassConfig = {
  ...UNITY_STANDEE_GLASS_STAND_CIRCLE_FACE,
  cullMode: 1,
  zWrite: 1,
  refractionPower: -0.015,
  normalPower: 0.5,
  normalMapScale: new Vector2(0.1, 0.02),
  normalFlip: 1,
  fresnelBias: 0.5
};

const STANDEE_STICKER_BASE: UnityAcrylicStickerConfig = {
  color: GLASS_COLOR,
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
  normalMapScale: new Vector2(0.579, 1.902),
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

const STANDEE_BOTTOM_STICKER_MIP_BIAS = 0.85;

export const UNITY_STANDEE_STICKER_BACK_BACK: UnityAcrylicStickerConfig = {
  ...STANDEE_STICKER_BASE
};

export const UNITY_STANDEE_STICKER_BACK_FRONT: UnityAcrylicStickerConfig = {
  ...STANDEE_STICKER_BASE,
  cullMode: 1,
  normalFlip: 1,
  albedo: 48,
  whiteLerp: 0.7
};

export const UNITY_STANDEE_STICKER_FACE_BACK: UnityAcrylicStickerConfig = {
  ...STANDEE_STICKER_BASE
};

export const UNITY_STANDEE_STICKER_FACE_FRONT: UnityAcrylicStickerConfig = {
  ...STANDEE_STICKER_BASE,
  cullMode: 1,
  normalFlip: 1,
  albedo: 48,
  whiteLerp: 0.7
};

export const UNITY_STANDEE_STICKER_BOTTOM_BACK_BACK: UnityAcrylicStickerConfig = {
  ...STANDEE_STICKER_BASE,
  renderQueue: 3000,
  zWrite: 0,
  mainTexMipBias: STANDEE_BOTTOM_STICKER_MIP_BIAS,
  normalMapScale: new Vector2(0.97, 0.374),
  opacity: 0.5,
  clip: 0.05
};

export const UNITY_STANDEE_STICKER_BOTTOM_BACK_FRONT: UnityAcrylicStickerConfig = {
  ...STANDEE_STICKER_BASE,
  cullMode: 1,
  mainTexMipBias: STANDEE_BOTTOM_STICKER_MIP_BIAS,
  normalMapScale: new Vector2(0.97, 0.374),
  normalFlip: 1
};

export const UNITY_STANDEE_STICKER_BOTTOM_FACE_BACK: UnityAcrylicStickerConfig = {
  ...STANDEE_STICKER_BASE,
  mainTexMipBias: STANDEE_BOTTOM_STICKER_MIP_BIAS,
  normalMapScale: new Vector2(0.97, 0.374)
};

export const UNITY_STANDEE_STICKER_BOTTOM_FACE_FRONT: UnityAcrylicStickerConfig = {
  ...STANDEE_STICKER_BASE,
  cullMode: 1,
  mainTexMipBias: STANDEE_BOTTOM_STICKER_MIP_BIAS,
  normalMapScale: new Vector2(0.97, 0.374),
  normalFlip: 1,
  albedo: 39
};
