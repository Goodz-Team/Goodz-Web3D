import { Vector2 } from "@babylonjs/core/Maths/math.vector";
import {
  UNITY_ACRYLIC_GLASS_MAIN,
  UNITY_ACRYLIC_STICKER_FACE_BACK,
  type UnityAcrylicGlassConfig
} from "../acrylic/material/presets";

const printOutside = {
  ...UNITY_ACRYLIC_STICKER_FACE_BACK,
  albedo: 95,
  specularPower: 0.01
};
const printInside = { ...printOutside, cullMode: 1, normalFlip: 1 };

export const BLOCK_STICKERS = [
  { materialName: "Mat_Acrylic_Cube_Face_Back_001", textureSide: "front", config: printOutside },
  { materialName: "Mat_Acrylic_Cube_Face_Front_001", textureSide: "front", config: printInside },
  { materialName: "Mat_Acrylic_Cube_Back_Back_001", textureSide: "back", config: printOutside },
  { materialName: "Mat_Acrylic_Cube_Back_Front_001", textureSide: "back", config: printInside }
] as const;

const outside: UnityAcrylicGlassConfig = {
  ...UNITY_ACRYLIC_GLASS_MAIN,
  albedo: 30,
  opacity: 0.3,
  opacityAdd: 0.08,
  refractionPower: -0.002,
  refractionNormal: 0.05,
  refractionNormalMapScale: new Vector2(1, 4),
  refractionOpacity: 0.4,
  refractionNormalSlot: "circle",
  normalMapScale: new Vector2(0.3, 0.1),
  normalPower: 0.7,
  specularPower: 0.3,
  laserPower: 0.5,
  laserContrast: 1,
  fresnelBias: 0.1,
  fresnelInvert: 1
};

const inside: UnityAcrylicGlassConfig = {
  ...outside,
  renderQueue: 2602,
  cullMode: 1,
  opacity: 0.55,
  opacityAdd: 0.005,
  refractionPower: -0.19,
  refractionNormal: 0.02,
  refractionNormalMapScale: new Vector2(1, 1),
  refractionOpacity: 1,
  cubeMapLerp: 1,
  normalMapScale: new Vector2(0.1, 0.02),
  normalPower: 0.6,
  normalFlip: 1,
  specularPower: 0.5,
  laserPower: 0.4,
  fresnelBias: 0.5,
  fresnelInvert: 1.05
};

export const BLOCK_GLASS = [
  { materialName: "Mat_Acrylic_Circle_Back_004", config: inside },
  { materialName: "Mat_Acrylic_Circle_Face_004_001", config: outside }
] as const;
