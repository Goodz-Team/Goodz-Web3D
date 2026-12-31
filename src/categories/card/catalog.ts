import { assetUrl } from "../assetUrl";
import type { CatalogCategory, CatalogItemBase } from "../types";
import type { CardMaterialCollection } from "./materialConfig";

export type CardSharedAssets = {
  models: {
    cardModelUrl: string;
  };
  textures: {
    // CardFace / CardBack (LYP_FX/Card)
    faceLaserMask: string;
    faceLaserNormal: string;
    faceHotStampingMask: string;
    faceCoatingMask: string;
    faceGlossOilMask: string;
    faceNormal: string;
    // Effect / shared maps used by Card.shader stages 6/8/10/16/18/21
    coatingDistort: string;
    laserDistort: string;
    glossOilDistort: string;
    hotStampingDistort: string;
    lightRamp: string;
    laserTex02Ramp: string;
    multipleWhite: string;
    // Cubemap sources
    faceLaserCubemapEquirect: string;
    faceHotStampingCubemap: string;
    // CardBack overrides
    backMain: string;
    // CardMid (LYP_FX/CardBag)
    midNormal: string;
  };
  postProcessingUrl: string;
};

export type CardItem = CatalogItemBase & {
  frontTextureUrl: string;
  filmCard?: {
    modelUrl: string;
    frameMaskUrl: string;
    width: number;
    height: number;
    cornerRadius: number;
    frameThickness: number;
    filmThickness: number;
    /** Window in the 640 × 1000 print mask. Corner radii start at the top left and run clockwise. */
    opening: [x: number, y: number, width: number, height: number];
    radii: [number, number, number, number];
  };
  /** 服务器下发的完整材质集合对象（优先使用） */
  materialCollection?: CardMaterialCollection;
  /** 服务器下发的 goodz_material，用于从 materialPresets.json 读取 Front/Middle/Back 材质球 */
  goodzMaterial?: string;
  frontPresetId?: string;
  backPresetId?: string;
  /** API 返回的 per-slot 纹理，缺失（undefined）时回退到 preset 默认值，显式空字符串表示不绑定纹理 */
  normalTextureUrl?: string;
  laserMaskTextureUrl?: string;
  laserNormalTextureUrl?: string;
  glossOilMaskTextureUrl?: string;
  coatingMaskTextureUrl?: string;
  refPatternNormalTextureUrl?: string;
  refPatternMaskTextureUrl?: string;
  hotStampingMaskTextureUrl?: string;
  backTextureUrl?: string;
  backLaserMaskTextureUrl?: string;
  backGlossOilMaskTextureUrl?: string;
  backNormalTextureUrl?: string;
};

export type CardCategory = CatalogCategory<CardItem, CardSharedAssets> & {
  id: "card";
};

const SHARED_TEXTURE_ROOT = "assets/shared/textures";
const FILM_CARD_ROOT = "assets/demo/card/film-card";
const CARD_CATEGORY_NAME = "卡片";

export const CARD_CATEGORY: CardCategory = {
  id: "card",
  name: CARD_CATEGORY_NAME,
  sharedAssets: {
    models: {
      cardModelUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Mod_Card.glb`)
    },
    textures: {
      faceLaserMask: "",
      faceLaserNormal: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Normal_001.webp`),
      faceHotStampingMask: "",
      faceCoatingMask: "",
      faceGlossOilMask: "",
      faceNormal: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Normal_001.webp`),
      coatingDistort: assetUrl(`${SHARED_TEXTURE_ROOT}/surfaceTexs/Tex_Eff_Noise_014.webp`),
      laserDistort: assetUrl(`${SHARED_TEXTURE_ROOT}/laserTexs/Tex_Eff_Noise_012.webp`),
      glossOilDistort: assetUrl(`${SHARED_TEXTURE_ROOT}/surfaceTexs/Tex_Eff_Noise_016.jpg`),
      hotStampingDistort: assetUrl(`${SHARED_TEXTURE_ROOT}/surfaceTexs/Tex_Eff_Noise_005.webp`),
      lightRamp: assetUrl(`${SHARED_TEXTURE_ROOT}/opticsTexs/Tex_Eff_Mask_008.webp`),
      laserTex02Ramp: assetUrl(`${SHARED_TEXTURE_ROOT}/laserTexs/Tex_Eff_Ramp_001.webp`),
      multipleWhite: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Eff_White_001.webp`),
      faceLaserCubemapEquirect: assetUrl(`${SHARED_TEXTURE_ROOT}/laserTexs/Tex_Cubemap_Laser_001.jpeg`),
      faceHotStampingCubemap: assetUrl(`${SHARED_TEXTURE_ROOT}/surfaceTexs/Tex_Cubemap_Laser_002.webp`),
      backMain: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/UGC_CardBack_Main_001.webp`),
      midNormal: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Normal_001.webp`)
    },
    postProcessingUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/postProcessing.json`)
  },
  items: [
    {
      id: "thbh1-59",
      name: "静",
      code: "THBH1-59",
      thumbnailUrl: assetUrl("assets/demo/card/thbh1-59/thumbnail.webp"),
      frontTextureUrl: assetUrl("assets/demo/card/thbh1-59/front.webp"),
      goodzMaterial: "THBH_Rarity4_59",
      materialCollection: {
        id: "THBH_Rarity4_59",
        Front: ["Mat_CardFace_THBH_59"],
        Middle: ["Mat_CardMid_002"],
        Back: ["Mat_CardBack_003"],
        Main: [],
        Front_DisplayCase: [],
        Middle_DisplayCase: [],
        Back_DisplayCase: []
      },
      normalTextureUrl: assetUrl("assets/demo/card/thbh1-59/normal.webp"),
      laserMaskTextureUrl: assetUrl("assets/demo/card/thbh1-59/laser-mask.webp"),
      glossOilMaskTextureUrl: assetUrl("assets/demo/card/thbh1-59/gloss-oil-mask.webp"),
      hotStampingMaskTextureUrl: assetUrl("assets/demo/card/thbh1-59/hot-stamping-mask.webp"),
      refPatternNormalTextureUrl: assetUrl("assets/demo/card/thbh1-59/ref-pattern-normal.webp"),
      refPatternMaskTextureUrl: assetUrl("assets/demo/card/thbh1-59/ref-pattern-mask.webp"),
      backTextureUrl: assetUrl("assets/demo/card/thbh1-back/main.webp"),
      backNormalTextureUrl: assetUrl("assets/demo/card/thbh1-back/normal.webp"),
      backLaserMaskTextureUrl: assetUrl("assets/demo/card/thbh1-back/laser-mask.webp"),
      backGlossOilMaskTextureUrl: assetUrl("assets/demo/card/thbh1-back/gloss-oil-mask.webp")
    },
    {
      id: "thbh1-56",
      name: "修格斯",
      code: "THBH1-56",
      thumbnailUrl: assetUrl("assets/demo/card/thbh1-56/thumbnail.webp"),
      frontTextureUrl: assetUrl("assets/demo/card/thbh1-56/front.webp"),
      goodzMaterial: "THBH_Rarity4_56",
      materialCollection: {
        id: "THBH_Rarity4_56",
        Front: ["Mat_CardFace_THBH_56"],
        Middle: ["Mat_CardMid_002"],
        Back: ["Mat_CardBack_003"],
        Main: [],
        Front_DisplayCase: [],
        Middle_DisplayCase: [],
        Back_DisplayCase: []
      },
      normalTextureUrl: assetUrl("assets/demo/card/thbh1-56/normal.webp"),
      laserMaskTextureUrl: assetUrl("assets/demo/card/thbh1-56/laser-mask.webp"),
      glossOilMaskTextureUrl: assetUrl("assets/demo/card/thbh1-56/gloss-oil-mask.webp"),
      hotStampingMaskTextureUrl: assetUrl("assets/demo/card/thbh1-56/hot-stamping-mask.webp"),
      refPatternNormalTextureUrl: assetUrl("assets/demo/card/thbh1-56/ref-pattern-normal.webp"),
      refPatternMaskTextureUrl: assetUrl("assets/demo/card/thbh1-56/ref-pattern-mask.webp"),
      backTextureUrl: assetUrl("assets/demo/card/thbh1-back/main.webp"),
      backNormalTextureUrl: assetUrl("assets/demo/card/thbh1-back/normal.webp"),
      backLaserMaskTextureUrl: assetUrl("assets/demo/card/thbh1-back/laser-mask.webp"),
      backGlossOilMaskTextureUrl: assetUrl("assets/demo/card/thbh1-back/gloss-oil-mask.webp")
    },
    {
      id: "lotus-rain",
      name: "仿胶片卡 · 荷塘青雨",
      code: "Lotus Rain",
      thumbnailUrl: assetUrl(`${FILM_CARD_ROOT}/FilmCard_LotusRain_Thumb.webp`),
      frontTextureUrl: assetUrl(`${FILM_CARD_ROOT}/FilmCard_LotusRain.webp`),
      filmCard: {
        modelUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Mod_FilmCard.glb`),
        frameMaskUrl: assetUrl(`${FILM_CARD_ROOT}/FilmCard_LotusRain_Mask.webp`),
        width: 52.8, height: 88, cornerRadius: 2,
        frameThickness: 0.6, filmThickness: 0.1,
        opening: [36, 91, 568, 762],
        radii: [0, 50, 0, 50]
      }
    }
  ]
};
