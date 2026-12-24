import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { UnityCardBagFrontConfig, UnityCardBagHardwareConfig } from "../../cardbag/materialSystem";
import type { UnityCardLitBackConfig } from "./cardLit/material";
import type { UnityCardLitFaceConfig } from "./cardLit/faceMaterial";

export type UgcCardFrontMaterialTextureFiles = {
  laserMaskTexture: string;
  laserDistortTexture: string;
  laserNormalTexture: string;
  laserEnvTexture: string;
};

export type UgcCardFrontMaterialPreset = {
  id: string;
  code: string;
  unityMaterialName: string;
  laserMaskLayerEnabled: boolean;
  textureFiles: UgcCardFrontMaterialTextureFiles;
  config: UnityCardBagFrontConfig;
};

type Laser02Options = {
  maskContrast: number;
  distortTexScale: readonly [number, number];
  distortTexOffset?: readonly [number, number];
  distortTexContrast: number;
  distortTexPower: number;
  normalTexScale: readonly [number, number];
  normalTexOffset?: readonly [number, number];
  normalPower: number;
  contrast: number;
  clamp: number;
  saturation: number;
  power: number;
  laserType: number;
  lerp: number;
  mainLerp: number;
  specularMaskPower: number;
  distortMask: number;
  endSaturation: number;
  flip: number;
};

type FrontConfigOptions = {
  normalPower: number;
  laserSaturation: number;
  laserContrast: number;
  laser02: Laser02Options;
};

const BLACK_TEXTURE = "assets/shared/textures/laserTexs/Tex_Eff_Black_001.webp";
const DEFAULT_LASER_CUBEMAP = "assets/shared/textures/laserTexs/Tex_Cubemap_Laser_004.jpg";
const DEFAULT_LASER_NORMAL = "assets/shared/textures/bases/Tex_Normal_002.webp";

function frontTextureFiles(
  laserMaskTexture = BLACK_TEXTURE,
  laserDistortTexture = BLACK_TEXTURE,
  laserNormalTexture = DEFAULT_LASER_NORMAL,
  laserEnvTexture = DEFAULT_LASER_CUBEMAP
): UgcCardFrontMaterialTextureFiles {
  return {
    laserMaskTexture,
    laserDistortTexture,
    laserNormalTexture,
    laserEnvTexture
  };
}

function createFrontConfig({
  normalPower,
  laserSaturation,
  laserContrast,
  laser02
}: FrontConfigOptions): UnityCardBagFrontConfig {
  return {
    color: new Color3(72.65927, 72.65927, 72.65927),
    saturation: 1,
    contrast: 1,
    normalPower,
    specularPower: 0.015,
    roughnessPower: 0.75,
    laser: {
      power: 0,
      saturation: laserSaturation,
      contrast: laserContrast
    },
    laser02: {
      maskContrast: laser02.maskContrast,
      distortTexST: new Vector3(laser02.distortTexScale[0], laser02.distortTexScale[1], 0),
      distortTexOffset: new Vector2(laser02.distortTexOffset?.[0] ?? 0, laser02.distortTexOffset?.[1] ?? 0),
      distortTexContrast: laser02.distortTexContrast,
      distortTexPower: laser02.distortTexPower,
      normalMapST: new Vector3(laser02.normalTexScale[0], laser02.normalTexScale[1], 0),
      normalMapOffset: new Vector2(laser02.normalTexOffset?.[0] ?? 0, laser02.normalTexOffset?.[1] ?? 0),
      normalPower: laser02.normalPower,
      contrast: laser02.contrast,
      clamp: laser02.clamp,
      saturation: laser02.saturation,
      power: laser02.power,
      color: new Color3(1, 1, 1),
      laserType: laser02.laserType,
      lerp: laser02.lerp,
      mainLerp: laser02.mainLerp,
      specularMaskPower: laser02.specularMaskPower,
      distortMask: laser02.distortMask,
      endSaturation: laser02.endSaturation,
      flip: laser02.flip
    }
  };
}

function frontMaterial(
  unityMaterialName: string,
  laserMaskLayerEnabled: boolean,
  textureFiles: UgcCardFrontMaterialTextureFiles,
  config: UnityCardBagFrontConfig
): UgcCardFrontMaterialPreset {
  return {
    id: unityMaterialName,
    code: unityMaterialName,
    unityMaterialName,
    laserMaskLayerEnabled,
    textureFiles,
    config
  };
}

// CardUGC material presets.
export const UGC_CARD_FRONT_MATERIALS: UgcCardFrontMaterialPreset[] = [
  frontMaterial(
    "Mat_CardFace_UGC_Default",
    false,
    frontTextureFiles(),
    createFrontConfig({
      normalPower: -0.2,
      laserSaturation: 1,
      laserContrast: 1,
      laser02: {
        maskContrast: 1,
        distortTexScale: [1, 1.385],
        distortTexContrast: 1,
        distortTexPower: 0,
        normalTexScale: [1, 1.385],
        normalPower: 0,
        contrast: 1,
        clamp: 0,
        saturation: 1,
        power: 1,
        laserType: 0,
        lerp: 1,
        mainLerp: 0,
        specularMaskPower: 0,
        distortMask: 1,
        endSaturation: 1,
        flip: 1
      }
    })
  ),
  frontMaterial(
    "Mat_CardFace_UGC_001",
    true,
    frontTextureFiles(),
    createFrontConfig({
      normalPower: 0.2,
      laserSaturation: 1.5,
      laserContrast: 2,
      laser02: {
        maskContrast: 1.2,
        distortTexScale: [2, 3],
        distortTexContrast: 1,
        distortTexPower: 0,
        normalTexScale: [2, 3],
        normalPower: 0,
        contrast: 1,
        clamp: 0.05,
        saturation: 1,
        power: 7,
        laserType: 0,
        lerp: 0.98,
        mainLerp: 0.04,
        specularMaskPower: 0.1,
        distortMask: 0,
        endSaturation: 1,
        flip: 1
      }
    })
  ),
  frontMaterial(
    "Mat_CardFace_UGC_002",
    true,
    frontTextureFiles(BLACK_TEXTURE, "assets/shared/textures/laserTexs/Tex_LaserNormal_001.webp", "assets/shared/textures/laserTexs/Tex_LaserNormal_001.webp"),
    createFrontConfig({
      normalPower: 0.2,
      laserSaturation: 1.5,
      laserContrast: 2,
      laser02: {
        maskContrast: 1.2,
        distortTexScale: [4, 5.54],
        distortTexContrast: 3,
        distortTexPower: 0,
        normalTexScale: [4, 5.54],
        normalPower: 1,
        contrast: 1,
        clamp: 0,
        saturation: 1.2,
        power: 23,
        laserType: 0,
        lerp: 1,
        mainLerp: 0,
        specularMaskPower: 0.1,
        distortMask: 1,
        endSaturation: 1,
        flip: 1
      }
    })
  )
];

export const UNITY_UGC_CARD_FACE = UGC_CARD_FRONT_MATERIALS[0].config;
export const UNITY_UGC_CARD_FRONT_LASER_MASK_LAYER_ENABLED =
  UGC_CARD_FRONT_MATERIALS[0].laserMaskLayerEnabled;

export const UNITY_UGC_CARD_LIT_BACK: UnityCardLitBackConfig = {  albedo: 90,
  specularPower: 0.03,
  roughnessGlossLerp: 0.15,
  roughnessPower: 0.79,
  normalPower: -0.3,
  laserNormalPower: 0.01,
  laserPower: 15,
  laserCubeRotator: 0,
  laserGlossPower: 0,
  laserLerp: 0.98,
  laserMainLerp: 0.15,
  laserSaturation: 1.5,
  laserContrast: 1,
  laserTex02Lerp: 0.3,
  laserRampScale: 0.95,
  laserDistortScale: 0,
  laserLightLerp: 0.85,
  rampAngle: 47,
  lightRampScale: 0.8,
  glossOil: true,
  glossOilDistortScale: 0.1,
  defaultDistortScaleCoating: 0,
  laserColor: new Color3(1, 1, 1),
  lightColor: new Color3(1, 1, 1),
  laserMaskTexScale: new Vector2(1, 1),
  laserNormalMapScale: new Vector2(1, 1),
  glossOilDistortTexScale: new Vector2(5.625, 7.5),
  glossOilMaskTexScale: new Vector2(1, 1),
  laserRampPivot: new Vector2(0, 0),
  lightRampPivot: new Vector2(-0.3, 0),
  fresnel: {
    enabled: true,
    power: 1.5,
    range: 0,
    soft: 0.3,
    rangeSub: 0,
    softSub: 5
  }
};

// Mat_CardBack_Tiktok_002，烫金颜色按 Unity Linear Color Space 转换后传入 shader。
export const UNITY_UGC_CARD_LIT_BACK_TIKTOK: UnityCardLitBackConfig = {
  albedo: 51,
  specularPower: 0.03,
  roughnessGlossLerp: 0.4,
  roughnessPower: 0.79,
  normalPower: -0.3,
  laserNormalPower: 0.015,
  laserPower: 70,
  laserCubeRotator: 0,
  laserGlossPower: 0,
  laserLerp: 0.98,
  laserMainLerp: 0.3,
  laserSaturation: 1.5,
  laserContrast: 2,
  laserTex02Lerp: 0.05,
  laserRampScale: 0.95,
  laserDistortScale: 0.05,
  laserLightLerp: 0.9,
  rampAngle: 137,
  lightRampScale: 0.7,
  glossOil: false,
  glossOilDistortScale: 0.15,
  defaultDistortScaleCoating: 0,
  laserColor: new Color3(1, 1, 1),
  lightColor: new Color3(1, 1, 1),
  laserMaskTexScale: new Vector2(1, 1),
  laserNormalMapScale: new Vector2(0.5625, 0.75),
  glossOilDistortTexScale: new Vector2(5.625, 7.5),
  glossOilMaskTexScale: new Vector2(1, 1),
  laserRampPivot: new Vector2(0, 0),
  lightRampPivot: new Vector2(0.24, 0),
  laserDistortTexScale: new Vector2(5.625, 7.5),
  laserDistortTexOffset: new Vector2(0.3, 0),
  fresnel: {
    enabled: true,
    power: 0.3,
    range: 0.02,
    soft: 1,
    rangeSub: 0,
    softSub: 5
  },
  hotStamping: {
    enabled: true,
    power: 10,
    color: new Color3(1, 0.827451, 0.5254902).toLinearSpace(true),
    cubePower: 15,
    cubeColor: new Color3(1, 1, 1),
    cubeRotator: 5,
    cubeLightLerp: 0.3,
    cubeNormalPower: 0.08,
    cubeSaturation: 0.9,
    cubeContrast: 1.3,
    distortScale: 0.1,
    distortTexScale: new Vector2(2.8125, 3.75)
  }
};

export type UgcCardFrontCardLitTextureFiles = {
  normalTexture: string;
  laserMaskTexture: string;
  laserNormalTexture: string;
  laserDistortTexture: string;
  laserCubeTexture: string;
  laserRampTexture: string;
  lightRampTexture: string;
  glossOilDistortTexture: string;
  glossOilMaskTexture: string;
  hotStampingMaskTexture: string;
  hotStampingDistortTexture: string;
  hotStampingCubeTexture: string;
  refPatternMaskTexture: string;
  refPatternNormalTexture: string;
};

export type UgcCardFrontCardLitPreset = {
  id: string;
  code: string;
  unityMaterialName: string;
  textureFiles: UgcCardFrontCardLitTextureFiles;
  config: UnityCardLitFaceConfig;
};

// Card_Lit face material preset; per-card textures are supplied by the item or API payload.
export const UNITY_UGC_CARD_FACE_AZUR: UnityCardLitFaceConfig = {
  albedo: 51,
  specularPower: 0.03,
  roughnessGlossLerp: 0.4,
  roughnessPower: 0.79,
  normalPower: -0.3,
  laserNormalPower: 0.015,
  laserPower: 25,
  laserCubeRotator: 0,
  laserGlossPower: 0,
  laserLerp: 0.98,
  laserMainLerp: 0.2,
  laserSaturation: 1.5,
  laserContrast: 2,
  laserTex02Lerp: 0.05,
  laserRampScale: 0.95,
  laserDistortScale: 0.05,
  laserLightLerp: 0.9,
  rampAngle: 137,
  lightRampScale: 0.7,
  glossOil: true,
  glossOilDistortScale: 0.15,
  defaultDistortScaleCoating: 0,
  laserColor: new Color3(1, 1, 1),
  lightColor: new Color3(1, 1, 1),
  laserMaskTexScale: new Vector2(1, 1),
  laserNormalMapScale: new Vector2(0.5625, 0.75),
  glossOilDistortTexScale: new Vector2(5.625, 7.5),
  glossOilMaskTexScale: new Vector2(1, 1),
  laserRampPivot: new Vector2(0, 0),
  lightRampPivot: new Vector2(0.24, 0),
  fresnel: {
    enabled: true,
    power: 0.3,
    range: 0.02,
    soft: 1,
    rangeSub: 0,
    softSub: 5
  },
  laserDistortTexScale: new Vector2(5.625, 7.5),
  laserDistortTexOffset: new Vector2(0.3, 0),
  hotStamping: {
    enabled: true,
    power: 10,
    color: new Color3(1, 1, 1),
    cubePower: 20,
    cubeColor: new Color3(1, 1, 1),
    cubeRotator: 105,
    cubeLightLerp: 0.3,
    cubeNormalPower: 0.08,
    cubeSaturation: 1,
    cubeContrast: 1,
    distortScale: 0,
    distortTexScale: new Vector2(2.8125, 3.75)
  },
  refPattern: {
    enabled: true,
    power: 0.22,
    normalPower: 40,
    smooth: 0.6,
    lightLerp: 0.475,
    rotator: 1.33,
    cycle: 1.15,
    laserPower: -1,
    point: new Vector3(0, 3, 0),
    rotationAxis: new Vector3(0, 0, 1)
  }
};

// Tiktok 与 Azur 的其余 active-path 参数相同，差异逐项来自 Mat_CardFace_Tiktok_001.mat。
export const UNITY_UGC_CARD_FACE_TIKTOK: UnityCardLitFaceConfig = {
  ...UNITY_UGC_CARD_FACE_AZUR,
  laserPower: 70,
  laserMainLerp: 0.3,
  normalTextureSrgb: true,
  refPattern: { ...UNITY_UGC_CARD_FACE_AZUR.refPattern, power: 0.3 }
};

// Pre_Card_Tiktok slot0: Mat_CardMid_DisplayCase (LYP_FX/CardBag)。
export const UNITY_UGC_CARD_TIKTOK_MID: UnityCardBagHardwareConfig = {
  color: new Color3(11.984313, 11.984313, 11.984313),
  saturation: 1,
  contrast: 1,
  normalPower: 0,
  specularPower: 1,
  roughnessPower: 0.5,
  normalTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  laser: { power: 0, saturation: 1, contrast: 1 },
  multipleTex: "unityDefaultWhite",
  laser02Power: 0
};

export const UGC_CARD_FRONT_CARD_LIT_MATERIALS: UgcCardFrontCardLitPreset[] = [
  {
    id: "Mat_CardFace_Azur_001",
    code: "Mat_CardFace_Azur_001",
    unityMaterialName: "Mat_CardFace_Azur_001",
    textureFiles: {
      normalTexture: "",
      laserMaskTexture: "",
      laserNormalTexture: "assets/shared/textures/bases/Tex_Normal_001.webp",
      laserDistortTexture: "assets/shared/textures/laserTexs/Tex_Eff_Noise_012.webp",
      laserCubeTexture: "assets/shared/textures/laserTexs/Tex_Cubemap_Laser_004_UnityFace.webp",
      laserRampTexture: "assets/shared/textures/laserTexs/Tex_Eff_Ramp_001.webp",
      lightRampTexture: "assets/shared/textures/opticsTexs/Tex_Eff_Mask_008.webp",
      glossOilDistortTexture: "assets/shared/textures/surfaceTexs/Tex_Eff_Noise_016.jpg",
      glossOilMaskTexture: "",
      hotStampingMaskTexture: "",
      hotStampingDistortTexture: "assets/shared/textures/surfaceTexs/Tex_Eff_Noise_005.webp",
      hotStampingCubeTexture: "assets/shared/textures/surfaceTexs/Tex_Cubemap_Laser_002.webp",
      refPatternMaskTexture: "",
      refPatternNormalTexture: ""
    },
    config: UNITY_UGC_CARD_FACE_AZUR
  },
  {
    id: "Mat_CardFace_Tiktok_001",
    code: "Mat_CardFace_Tiktok_001",
    unityMaterialName: "Mat_CardFace_Tiktok_001",
    textureFiles: {
      normalTexture: "",
      refPatternMaskTexture: "",
      laserMaskTexture: "",
      laserNormalTexture: "assets/shared/textures/bases/Tex_Normal_001.webp",
      laserDistortTexture: "assets/shared/textures/laserTexs/Tex_Eff_Noise_012.webp",
      laserCubeTexture: "assets/shared/textures/laserTexs/Tex_Cubemap_Laser_004_UnityFace.webp",
      laserRampTexture: "assets/shared/textures/laserTexs/Tex_Eff_Ramp_001.webp",
      lightRampTexture: "assets/shared/textures/opticsTexs/Tex_Eff_Mask_008.webp",
      glossOilDistortTexture: "assets/shared/textures/surfaceTexs/Tex_Eff_Noise_016.jpg",
      glossOilMaskTexture: "",
      hotStampingMaskTexture: "",
      hotStampingDistortTexture: "assets/shared/textures/surfaceTexs/Tex_Eff_Noise_005.webp",
      hotStampingCubeTexture: "assets/shared/textures/surfaceTexs/Tex_Cubemap_Laser_002.webp",
      refPatternNormalTexture: ""
    },
    config: UNITY_UGC_CARD_FACE_TIKTOK
  }
];
