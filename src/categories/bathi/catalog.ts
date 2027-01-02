import type { UnityCardBagMaterialAssets } from "../../cardbag/materialSystem";
import type { ClearCardMetalPreset } from "../clear-card/types";
import type { BadgeMaterialCollection } from "./materialConfig";
import { assetUrl } from "../assetUrl";
import type { CatalogCategory, CatalogItemBase } from "../types";

export type BathiSharedAssets = {
  models: {
    badgeModelUrl: string;
    badgeUvUrl: string;
    badge004ModelUrl: string;
    badge004UvUrl: string;
  };
  textures: Omit<UnityCardBagMaterialAssets, "frontTexture" | "laserMaskTexture"> & {
    reflectionProbeUrl: string;
    front004NormalTexture: string;
    front004LaserEnvTexture: string;
    back004BaseTexture: string;
    back004AddTexture: string;
    front004HotStampingMaskTexture: string;
    front004HotStampingDistortTexture: string;
    front004HotStampingCubemap: string;
  };
};

export type BathiItem = CatalogItemBase & {
  frontTextureUrl: string;
  laserMaskTextureUrl: string;
  hotStampingMaskTextureUrl?: string;
  normalTextureUrl?: string;
  laserNormalTextureUrl?: string;
  glossOilMaskTextureUrl?: string;
  metalPreset?: ClearCardMetalPreset;
  backAddTextureUrl?: string;
  materialCollection?: BadgeMaterialCollection;
};

export type BathiCategory = CatalogCategory<BathiItem, BathiSharedAssets> & {
  id: "batchi";
};

const BATHI_ROOT = "assets/bathi";
const SHARED_ROOT = `${BATHI_ROOT}/shared`;
const SHARED_TEXTURE_ROOT = "assets/shared/textures";
const BATHI_CATEGORY_NAME = "吧唧";

export const BATHI_CATEGORY: BathiCategory = {
  id: "batchi",
  name: BATHI_CATEGORY_NAME,
  sharedAssets: {
    models: {
      badgeModelUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Mod_Badge_003.glb`),
      badgeUvUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Mod_Badge_003.uv.json`),
      badge004ModelUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Mod_Badge_004.glb`),
      badge004UvUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Mod_Badge_004.uv.json`)
    },
    textures: {
      reflectionProbeUrl: assetUrl(`${SHARED_ROOT}/textures/ReflectionProbe_001.exr`),
      laserDistortTexture: assetUrl(`${SHARED_ROOT}/textures/20260509-154936.webp`),
      laserNormalTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/laserTexs/Tex_LaserNormal_001.webp`),
      laserEnvTexture: assetUrl(`${SHARED_ROOT}/textures/Tex_Cubemap_NoiseCell03_001.webp`),
      frontNormalTexture: assetUrl(`${SHARED_ROOT}/textures/Tex_Badge_Normal_003.webp`),
      front004NormalTexture: assetUrl(`${SHARED_ROOT}/textures/Tex_Badge_Normal_002.webp`),
      front004LaserEnvTexture: assetUrl(`${SHARED_ROOT}/pre-badge-004/Tex_Cubemap_NoiseCell03_001.webp`),
      front004HotStampingMaskTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/laserTexs/Tex_Eff_Black_001.webp`),
      front004HotStampingDistortTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/surfaceTexs/Tex_Eff_Noise_016.jpg`),
      front004HotStampingCubemap: assetUrl(`${SHARED_ROOT}/pre-badge-004/Tex_Cubemap_Laser_006.jpg`),
      frontMultipleTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Badge_Multiple_001.webp`),
      frontLaserCubemap: assetUrl(`${SHARED_TEXTURE_ROOT}/laserTexs/Tex_Cubemap_001.rgba`),
      backBaseTexture: assetUrl(`${SHARED_ROOT}/textures/Tex_BadgeBack_002.jpg`),
      back004BaseTexture: assetUrl(`${SHARED_ROOT}/textures/Tex_BadgeBack_004.webp`),
      back004AddTexture: "",
      backNormalTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_BadgeBack_Normal_001.webp`),
      backMultipleTexture: assetUrl(`${SHARED_ROOT}/textures/Tex_Badge_Multiple_002.webp`),
      hardwareNormalTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Normal_001.webp`)
    }
  },
  items: [
    {
      id: "pukd1-1",
      name: "豹猫",
      code: "PUKD1-1",
      thumbnailUrl: assetUrl("assets/demo/badge/pukd1-1/thumbnail.webp"),
      frontTextureUrl: assetUrl("assets/demo/badge/pukd1-1/front.webp"),
      laserMaskTextureUrl: assetUrl("assets/demo/badge/pukd1-1/laser-mask.webp"),
      materialCollection: {
        Front: ["Mat_BadgeFront"],
        Middle: [],
        Back: ["Mat_BadgeBack"]
      }
    },
    {
      id: "pukd1-7",
      name: "美短",
      code: "PUKD1-7",
      thumbnailUrl: assetUrl("assets/demo/badge/pukd1-7/thumbnail.webp"),
      frontTextureUrl: assetUrl("assets/demo/badge/pukd1-7/front.webp"),
      laserMaskTextureUrl: assetUrl("assets/demo/badge/pukd1-7/laser-mask.webp"),
      materialCollection: {
        Front: ["Mat_BadgeFront"],
        Middle: [],
        Back: ["Mat_BadgeBack"]
      }
    },
    {
      id: "astrolabe-layered",
      name: "星盘",
      code: "ASTROLABE-LAYERED",
      thumbnailUrl: assetUrl("assets/demo/badge/astrolabe-thumb.webp"),
      frontTextureUrl: assetUrl("assets/demo/badge/astrolabe-front.webp"),
      laserMaskTextureUrl: assetUrl("assets/demo/badge/astrolabe-laser-mask.webp"),
      hotStampingMaskTextureUrl: assetUrl("assets/demo/badge/astrolabe-hot-stamping-mask.webp"),
      glossOilMaskTextureUrl: assetUrl("assets/demo/badge/astrolabe-gloss-mask.webp"),
      materialCollection: { Front: ["Mat_BadgeFront_Layered"] }
    }
  ]
};
