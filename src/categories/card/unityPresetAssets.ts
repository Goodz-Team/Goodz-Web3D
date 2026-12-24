// Shared material preset asset mappings for Card.shader.
// Per-card textures (main, normal, masks) are supplied by item/API payloads at runtime.
import type { CardMaterialAssets } from "../../card";

function createCardPresetAssets(overrides: Partial<CardMaterialAssets> = {}): CardMaterialAssets {
  return {
    mainTexture: "",
    hotStampingMaskTexture: "",
    laserMaskTexture: "",
    laserNormalTexture: "/assets/shared/textures/bases/Tex_Normal_001.webp",
    laserDistortTexture: "/assets/shared/textures/laserTexs/Tex_Eff_Noise_012.webp",
    coatingDistortTexture: "/assets/shared/textures/surfaceTexs/Tex_Eff_Noise_014.webp",
    refPatternNormalTexture: "",
    refPatternMaskTexture: "",
    lightRampTexture: "/assets/shared/textures/opticsTexs/Tex_Eff_Mask_008.webp",
    glossOilDistortTexture: "/assets/shared/textures/surfaceTexs/Tex_Eff_Noise_016.jpg",
    normalTexture: "",
    laserCubemapEquirect: "/assets/shared/textures/laserTexs/Tex_Cubemap_Laser_003_cross.webp",
    laserCubemapLayout: "crossHorizontal",
    laserTex02RampTexture: "/assets/shared/textures/laserTexs/Tex_Eff_Ramp_001.webp",
    glossOilMaskTexture: "",
    coatingMaskTexture: "",
    hotStampingDistortTexture: "/assets/shared/textures/surfaceTexs/Tex_Eff_Noise_005.webp",
    hotStampingCubemap: "/assets/shared/textures/surfaceTexs/Tex_Cubemap_Laser_002.webp",
    ...overrides
  };
}

export const CARD_FACE_2_JIE_DU_ASSETS = createCardPresetAssets();

export const CARD_FACE_3_MO_YAO_ASSETS = createCardPresetAssets();

export const CARD_FACE_3_YUE_BO_ASSETS = createCardPresetAssets();

export const CARD_FACE_4_YUE_BO_ASSETS = createCardPresetAssets({
  coatingDistortTexture: "/assets/shared/textures/laserTexs/Tex_Eff_Noise_012.webp"
});

export const CARD_FACE_5_YUE_BO_ASSETS = createCardPresetAssets({
  laserCubemapEquirect: "/assets/shared/textures/laserTexs/Tex_Cubemap_Laser_001_cross.webp"
});

export const CARD_FACE_002_ASSETS = createCardPresetAssets({
  laserNormalTexture: "",
  laserCubemapEquirect: "/assets/shared/textures/laserTexs/Tex_Cubemap_Laser_001_cross.webp"
});

export const CARD_FACE_THBH_31_ASSETS = createCardPresetAssets({
  laserCubemapEquirect: "/assets/shared/textures/laserTexs/Tex_Cubemap_Laser_001_cross.webp"
});

export const CARD_FACE_THBH_48_ASSETS = createCardPresetAssets({
  laserCubemapEquirect: "/assets/shared/textures/laserTexs/Tex_Cubemap_Laser_004_cross.webp",
  hotStampingCubemap: "/assets/shared/textures/surfaceTexs/Tex_Cubemap_Laser_005.jpg"
});

export const CARD_FACE_THBH_56_ASSETS = createCardPresetAssets({
  laserCubemapEquirect: "/assets/shared/textures/laserTexs/Tex_Cubemap_Laser_004_cross.webp",
  hotStampingCubemap: "/assets/shared/textures/surfaceTexs/Tex_Cubemap_Laser_005.jpg"
});

export const CARD_FACE_THBH_57_ASSETS = createCardPresetAssets({
  laserCubemapEquirect: "/assets/shared/textures/laserTexs/Tex_Cubemap_Laser_004_cross.webp",
  hotStampingCubemap: "/assets/shared/textures/surfaceTexs/Tex_Cubemap_Laser_005.jpg"
});

export const CARD_FACE_THBH_58_ASSETS = createCardPresetAssets({
  hotStampingCubemap: "/assets/shared/textures/surfaceTexs/Tex_Cubemap_Laser_005.jpg"
});

export const CARD_FACE_THBH_59_ASSETS = createCardPresetAssets({
  laserCubemapEquirect: "/assets/shared/textures/laserTexs/Tex_Cubemap_Laser_004_cross.webp",
  hotStampingCubemap: "/assets/shared/textures/surfaceTexs/Tex_Cubemap_Laser_005.jpg"
});

export const CARD_FACE_THBH_60_ASSETS = createCardPresetAssets({
  laserCubemapEquirect: "/assets/shared/textures/laserTexs/Tex_Cubemap_Laser_004_cross.webp",
  hotStampingCubemap: "/assets/shared/textures/surfaceTexs/Tex_Cubemap_Laser_005.jpg"
});

export const CARD_BACK_002_ASSETS = createCardPresetAssets({
  mainTexture: "/assets/shared/textures/bases/UGC_CardBack_Main_001.webp",
  laserDistortTexture: "",
  coatingDistortTexture: "",
  laserCubemapEquirect: "/assets/shared/textures/laserTexs/Tex_Cubemap_Laser_001_cross.webp"
});

export const CARD_BACK_003_ASSETS = createCardPresetAssets({
  mainTexture: "/assets/shared/textures/bases/UGC_CardBack_Main_001.webp",
  laserDistortTexture: "",
  coatingDistortTexture: "",
  laserCubemapEquirect: "/assets/shared/textures/laserTexs/Tex_Cubemap_Laser_004_cross.webp"
});

export const CARD_FACE_PRESET_ASSETS: Record<string, CardMaterialAssets> = {
  face_2_jie_du: CARD_FACE_2_JIE_DU_ASSETS,
  face_3_mo_yao: CARD_FACE_3_MO_YAO_ASSETS,
  face_3_yue_bo: CARD_FACE_3_YUE_BO_ASSETS,
  face_4_yue_bo: CARD_FACE_4_YUE_BO_ASSETS,
  face_5_yue_bo: CARD_FACE_5_YUE_BO_ASSETS,
  face_002: CARD_FACE_002_ASSETS,
  face_thbh_31: CARD_FACE_THBH_31_ASSETS,
  face_thbh_48: CARD_FACE_THBH_48_ASSETS,
  face_thbh_56: CARD_FACE_THBH_56_ASSETS,
  face_thbh_57: CARD_FACE_THBH_57_ASSETS,
  face_thbh_58: CARD_FACE_THBH_58_ASSETS,
  face_thbh_59: CARD_FACE_THBH_59_ASSETS,
  face_thbh_60: CARD_FACE_THBH_60_ASSETS
};

export const CARD_BACK_PRESET_ASSETS: Record<string, CardMaterialAssets> = {
  back_002: CARD_BACK_002_ASSETS,
  back_003: CARD_BACK_003_ASSETS
};
