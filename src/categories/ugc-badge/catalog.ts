import type { UnityCardBagMaterialAssets } from "../../cardbag/materialSystem";
import { assetUrl } from "../assetUrl";
import type { CatalogCategory, CatalogItemBase } from "../types";
import { UGC_BADGE_FRONT_MATERIALS, type UgcBadgeFrontMaterialPreset } from "./materials";

type UgcBadgeFrontMaterialAssets = Pick<
  UnityCardBagMaterialAssets,
  "laserMaskTexture" | "laserDistortTexture" | "laserNormalTexture" | "laserEnvTexture"
>;

export type UgcBadgeFrontMaterial = Omit<UgcBadgeFrontMaterialPreset, "textureFiles"> & {
  assets: UgcBadgeFrontMaterialAssets;
};

export type UgcBadgeMaterialCollection = {
  Front?: readonly string[] | null;
};

export type UgcBadgeSharedAssets = {
  models: {
    badgeModelUrl: string;
    badgeUvUrl: string;
  };
  textures: Omit<
    UnityCardBagMaterialAssets,
    "frontTexture" | "laserMaskTexture" | "laserDistortTexture" | "laserNormalTexture" | "laserEnvTexture"
  > & {
    reflectionProbeUrl: string;
  };
};

export type UgcBadgeItem = CatalogItemBase & {
  frontTextureUrl: string;
  /** 数据下发的背面贴图，缺省时使用共享资源里的默认背面 */
  backTextureUrl?: string;
  frontMaterial?: UgcBadgeFrontMaterial;
  materialCollection?: UgcBadgeMaterialCollection;
};

export type UgcBadgeCategory = CatalogCategory<UgcBadgeItem, UgcBadgeSharedAssets> & {
  id: "ugc-badge";
};

const BATHI_SHARED_ROOT = "assets/bathi/shared";
const SHARED_TEXTURE_ROOT = "assets/shared/textures";
const UGC_BADGE_CATEGORY_NAME = "UGC吧唧";

function resolveFrontMaterial(material: UgcBadgeFrontMaterialPreset): UgcBadgeFrontMaterial {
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

export const UGC_BADGE_DEFAULT_FRONT_MATERIAL = resolveFrontMaterial(UGC_BADGE_FRONT_MATERIALS[0]);

export function resolveUgcBadgeFrontMaterial(item: UgcBadgeItem) {
  if (item.frontMaterial) {
    return item.frontMaterial;
  }

  for (const materialName of item.materialCollection?.Front ?? []) {
    const preset = UGC_BADGE_FRONT_MATERIALS.find(
      (candidate) => candidate.unityMaterialName === materialName
    );
    if (preset) {
      return resolveFrontMaterial(preset);
    }
  }

  return UGC_BADGE_DEFAULT_FRONT_MATERIAL;
}

export const UGC_BADGE_CATEGORY: UgcBadgeCategory = {
  id: "ugc-badge",
  name: UGC_BADGE_CATEGORY_NAME,
  sharedAssets: {
    models: {
      badgeModelUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Mod_Badge_003.glb`),
      badgeUvUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Mod_Badge_003.uv.json`)
    },
    textures: {
      reflectionProbeUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/opticsTexs/ReflectionProbe_002.exr`),
      frontNormalTexture: assetUrl(`${BATHI_SHARED_ROOT}/textures/Tex_Badge_Normal_003.webp`),
      frontMultipleTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Badge_Multiple_001.webp`),
      frontLaserCubemap: assetUrl(`${SHARED_TEXTURE_ROOT}/laserTexs/Tex_Cubemap_001.rgba`),
      backBaseTexture: assetUrl(`${BATHI_SHARED_ROOT}/textures/Tex_BadgeBack_002.jpg`),
      backNormalTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_BadgeBack_Normal_001.webp`),
      backMultipleTexture: assetUrl(`${BATHI_SHARED_ROOT}/textures/Tex_Badge_Multiple_002.webp`),
      hardwareNormalTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Normal_001.webp`)
    }
  },
  items: [
    {
      id: "demo-ugc-badge-astrolabe",
      name: "星盘镭射膜 · Film 01",
      code: "DEMO-UB01",
      thumbnailUrl: assetUrl("assets/demo/badge/astrolabe-thumb.webp"),
      frontTextureUrl: assetUrl("assets/demo/badge/astrolabe-front.webp"),
      materialCollection: { Front: ["Mat_BadgeLaserFilm_001"] }
    },
    {
      id: "demo-ugc-badge-terrarium",
      name: "樱花晶球 · Film 04",
      code: "DEMO-UB02",
      thumbnailUrl: assetUrl("assets/demo/badge/terrarium-thumb.webp"),
      frontTextureUrl: assetUrl("assets/demo/badge/terrarium-front.webp"),
      materialCollection: { Front: ["Mat_BadgeLaserFilm_004"] }
    },
    {
      id: "demo-ugc-badge-observatory",
      name: "暮色天文台 · Film 08",
      code: "DEMO-UB03",
      thumbnailUrl: assetUrl("assets/demo/badge/observatory-thumb.webp"),
      frontTextureUrl: assetUrl("assets/demo/badge/observatory-front.webp"),
      materialCollection: { Front: ["Mat_BadgeLaserFilm_008"] }
    }
  ]
};
