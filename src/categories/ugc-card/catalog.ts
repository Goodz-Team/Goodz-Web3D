import type { UnityCardBagCoreMaterialAssets } from "../../cardbag/materialSystem";
import { assetUrl } from "../assetUrl";
import type { CatalogCategory, CatalogItemBase } from "../types";
import type { UnityCardLitBackAssets } from "./cardLit/material";
import type { UnityCardLitFaceAssets } from "./cardLit/faceMaterial";
import {
  UGC_CARD_FRONT_CARD_LIT_MATERIALS,
  UGC_CARD_FRONT_MATERIALS,
  type UgcCardFrontCardLitPreset,
  type UgcCardFrontMaterialPreset
} from "./materials";

type UgcCardFrontMaterialAssets = Pick<
  UnityCardBagCoreMaterialAssets,
  "laserMaskTexture" | "laserDistortTexture" | "laserNormalTexture" | "laserEnvTexture"
>;

export type UgcCardFrontMaterial = Omit<UgcCardFrontMaterialPreset, "textureFiles"> & {
  assets: UgcCardFrontMaterialAssets;
};

// Card_Lit 正面材质：条目贴图优先，其余效果贴图走 Unity 共享资源。
export type UgcCardFrontCardLitMaterial = Omit<UgcCardFrontCardLitPreset, "textureFiles"> & {
  assets: Omit<UnityCardLitFaceAssets, "mainTexture">;
};

export type UgcCardMaterialCollection = {
  Front?: readonly string[] | null;
  Back?: readonly string[] | null;
};

export type UgcCardSharedAssets = {
  models: {
    cardModelUrl: string;
  };
  textures: Omit<
    UnityCardBagCoreMaterialAssets,
    "frontTexture" | "laserMaskTexture" | "laserDistortTexture" | "laserNormalTexture" | "laserEnvTexture"
  > & {
    reflectionProbeUrl: string;
    tiktokMidBaseTexture: string;
    cardLitBack: UnityCardLitBackAssets;
    cardLitBackTiktok: UnityCardLitBackAssets;
  };
};

export type UgcCardItem = CatalogItemBase & {
  frontTextureUrl: string;
  /** 带 cardId 的条目从普通卡牌详情接口读取图片，保留本条目指定的材质。 */
  cardId?: number;
  /** 与普通卡牌一致：undefined 回退 preset，空字符串表示不绑定贴图。 */
  normalTextureUrl?: string;
  laserMaskTextureUrl?: string;
  laserNormalTextureUrl?: string;
  glossOilMaskTextureUrl?: string;
  hotStampingMaskTextureUrl?: string;
  refPatternNormalTextureUrl?: string;
  refPatternMaskTextureUrl?: string;
  /** 数据下发的背面贴图，缺省时使用共享资源里的默认 Card_Lit 背面主图 */
  backTextureUrl?: string;
  backLaserMaskTextureUrl?: string;
  backGlossOilMaskTextureUrl?: string;
  backNormalTextureUrl?: string;
  frontMaterial?: UgcCardFrontMaterial;
  materialCollection?: UgcCardMaterialCollection;
};

export type UgcCardCategory = CatalogCategory<UgcCardItem, UgcCardSharedAssets> & {
  id: "ugc-card";
};

const SHARED_TEXTURE_ROOT = "assets/shared/textures";
const UGC_CARD_CATEGORY_NAME = "UGC卡牌";

function resolveFrontMaterial(material: UgcCardFrontMaterialPreset): UgcCardFrontMaterial {
  const { textureFiles, ...preset } = material;

  return {
    ...preset,
    assets: {
      laserMaskTexture: assetUrl(textureFiles.laserMaskTexture),
      laserDistortTexture: assetUrl(textureFiles.laserDistortTexture),
      laserNormalTexture: assetUrl(textureFiles.laserNormalTexture),
      laserEnvTexture: assetUrl(textureFiles.laserEnvTexture)
    }
  };
}

export const UGC_CARD_DEFAULT_FRONT_MATERIAL = resolveFrontMaterial(UGC_CARD_FRONT_MATERIALS[0]);

function resolveFrontCardLitMaterial(
  material: UgcCardFrontCardLitPreset
): UgcCardFrontCardLitMaterial {
  const { textureFiles, ...preset } = material;
  const assets = Object.fromEntries(
    Object.entries(textureFiles).map(([key, file]) => [key, file ? assetUrl(file) : ""])
  ) as UgcCardFrontCardLitMaterial["assets"];

  return { ...preset, assets };
}

// 数据下发的 Front 集合命中 Card_Lit 正面材质时返回,
// 命中后正面整体替换为 Card_Lit 卡面,不再走 CardBag 正面。
export function resolveUgcCardFrontCardLitMaterial(
  item: UgcCardItem
): UgcCardFrontCardLitMaterial | undefined {
  for (const materialName of item.materialCollection?.Front ?? []) {
    const preset = UGC_CARD_FRONT_CARD_LIT_MATERIALS.find(
      (candidate) => candidate.unityMaterialName === materialName
    );
    if (preset) {
      const material = resolveFrontCardLitMaterial(preset);
      const defaults = material.assets;
      return {
        ...material,
        assets: {
          ...defaults,
          normalTexture: item.normalTextureUrl ?? defaults.normalTexture,
          laserMaskTexture: item.laserMaskTextureUrl ?? defaults.laserMaskTexture,
          laserNormalTexture: item.laserNormalTextureUrl ?? defaults.laserNormalTexture,
          glossOilMaskTexture: item.glossOilMaskTextureUrl ?? defaults.glossOilMaskTexture,
          hotStampingMaskTexture: item.hotStampingMaskTextureUrl ?? defaults.hotStampingMaskTexture,
          refPatternNormalTexture: item.refPatternNormalTextureUrl ?? defaults.refPatternNormalTexture,
          refPatternMaskTexture: item.refPatternMaskTextureUrl ?? defaults.refPatternMaskTexture
        }
      };
    }
  }

  return undefined;
}

export function resolveUgcCardFrontMaterial(item: UgcCardItem) {
  if (item.frontMaterial) {
    return item.frontMaterial;
  }

  for (const materialName of item.materialCollection?.Front ?? []) {
    const preset = UGC_CARD_FRONT_MATERIALS.find(
      (candidate) => candidate.unityMaterialName === materialName
    );
    if (preset) {
      return resolveFrontMaterial(preset);
    }
  }

  return UGC_CARD_DEFAULT_FRONT_MATERIAL;
}

export function resolveUgcCardBackAssets(
  item: UgcCardItem,
  presetAssets: UnityCardLitBackAssets
): UnityCardLitBackAssets {
  return {
    ...presetAssets,
    mainTexture: item.backTextureUrl ?? presetAssets.mainTexture,
    normalTexture: item.backNormalTextureUrl ?? presetAssets.normalTexture,
    laserMaskTexture: item.backLaserMaskTextureUrl ?? presetAssets.laserMaskTexture,
    glossOilMaskTexture: item.backGlossOilMaskTextureUrl ?? presetAssets.glossOilMaskTexture
  };
}

export const UGC_CARD_CATEGORY: UgcCardCategory = {
  id: "ugc-card",
  name: UGC_CARD_CATEGORY_NAME,
  sharedAssets: {
    models: {
      cardModelUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Mod_Ugc_Card.glb`)
    },
    textures: {
      reflectionProbeUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/opticsTexs/ReflectionProbe_002.exr`),
      tiktokMidBaseTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/UGC_CardBack_Main_001.webp`),
      frontNormalTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Normal_002.webp`),
      frontMultipleTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Badge_Multiple_001.webp`),
      frontLaserCubemap: assetUrl(`${SHARED_TEXTURE_ROOT}/laserTexs/Tex_Cubemap_001.rgba`),
      hardwareNormalTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Normal_002.webp`),
      cardLitBack: {
        mainTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/UGC_CardBack_Main_001.webp`),
        normalTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/UGC_CardBack_Normal_001.webp`),
        laserMaskTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/laserTexs/UGC_CardBack_LaserMask_001.webp`),
        laserNormalTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Normal_001.webp`),
        laserCubeTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/laserTexs/Tex_Cubemap_Laser_004.jpg`),
        laserRampTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/laserTexs/Tex_Eff_Ramp_001.webp`),
        lightRampTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/opticsTexs/Tex_Eff_Mask_008.webp`),
        glossOilDistortTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/surfaceTexs/Tex_Eff_Noise_016.jpg`),
        glossOilMaskTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/surfaceTexs/UGC_CardBack_GlossOilMask_001.webp`)
      },
      cardLitBackTiktok: {
        mainTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/UGC_CardBack_Main_001.webp`),
        normalTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_CardFace_Normal_Standard.webp`),
        laserDistortTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/laserTexs/Tex_Eff_Noise_012.webp`),
        laserMaskTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/laserTexs/Tex_CardFace_LaserMask_Standard.webp`),
        laserNormalTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Normal_001.webp`),
        laserCubeTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/laserTexs/Tex_Cubemap_Laser_004.jpg`),
        laserRampTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/laserTexs/Tex_Eff_Ramp_001.webp`),
        lightRampTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/opticsTexs/Tex_Eff_Mask_008.webp`),
        glossOilDistortTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/surfaceTexs/Tex_Eff_Noise_016.jpg`),
        glossOilMaskTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/surfaceTexs/UGC_CardBack_GlossOilMask_001.webp`),
        hotStampingCubeTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/surfaceTexs/Tex_Cubemap_Laser_002.webp`),
        hotStampingMaskTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/surfaceTexs/Tex_CardFace_HotStampingMask_Standard.webp`),
        hotStampingDistortTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/surfaceTexs/Tex_Eff_Noise_005.webp`)
      }
    }
  },
  items: [
    {
      id: "demo-astrolabe-lit",
      name: "星盘折光 · Card_Lit",
      code: "DEMO-UC01",
      thumbnailUrl: assetUrl("assets/demo/card/astrolabe-thumb.webp"),
      frontTextureUrl: assetUrl("assets/demo/card/astrolabe-front.webp"),
      normalTextureUrl: assetUrl("assets/demo/card/astrolabe-normal.webp"),
      laserMaskTextureUrl: assetUrl("assets/demo/card/astrolabe-laser-mask.webp"),
      glossOilMaskTextureUrl: assetUrl("assets/demo/card/astrolabe-gloss-oil-mask.webp"),
      hotStampingMaskTextureUrl: assetUrl("assets/demo/card/astrolabe-hot-stamping-mask.webp"),
      refPatternNormalTextureUrl: assetUrl("assets/demo/card/astrolabe-ref-pattern-normal.webp"),
      refPatternMaskTextureUrl: assetUrl("assets/demo/card/astrolabe-ref-pattern-mask.webp"),
      materialCollection: { Front: ["Mat_CardFace_Azur_001"] }
    },
    {
      id: "demo-terrarium-holo",
      name: "樱花晶球 · 镭射卡",
      code: "DEMO-UC02",
      thumbnailUrl: assetUrl("assets/demo/card/terrarium-thumb.webp"),
      frontTextureUrl: assetUrl("assets/demo/card/terrarium-front.webp"),
      materialCollection: { Front: ["Mat_CardFace_UGC_002"] }
    }
  ]
};
