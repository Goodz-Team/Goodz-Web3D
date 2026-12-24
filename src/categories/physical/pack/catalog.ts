import type { UnityCardBagMaterialAssets } from "../../../cardbag/materialSystem";
import { assetUrl } from "../../assetUrl";
import type { CatalogCategory, CatalogItemBase } from "../../types";

export type PhysicalPackSharedAssets = {
  models: {
    badgeBagModelUrl: string;
  };
  textures: Omit<UnityCardBagMaterialAssets, "frontTexture" | "laserMaskTexture"> & {
    reflectionProbeUrl: string;
  };
};

export type PhysicalPackItem = CatalogItemBase & {
  displayType: "pack";
  frontTextureUrl?: string;
  backTextureUrl?: string;
  stickerTextureUrl?: string;
};

export type PhysicalPackCategory = CatalogCategory<PhysicalPackItem, PhysicalPackSharedAssets> & {
  id: "physical";
};

const PHYSICAL_PACK_ROOT = "assets/physical/pack";
const SHARED_ROOT = `${PHYSICAL_PACK_ROOT}/shared`;
const SHARED_TEXTURE_ROOT = "assets/shared/textures";
const PHYSICAL_PACK_CATEGORY_NAME = "实物";

export const DEFAULT_PHYSICAL_PACK_ITEM: PhysicalPackItem &
  Required<Pick<PhysicalPackItem, "frontTextureUrl" | "backTextureUrl" | "stickerTextureUrl">> = {
  id: "default-pack",
  name: PHYSICAL_PACK_CATEGORY_NAME,
  code: "PACK",
  thumbnailUrl: assetUrl(`${SHARED_ROOT}/textures/Tex_BadgeBag_Back_001.webp`),
  displayType: "pack",
  frontTextureUrl: assetUrl(`${SHARED_ROOT}/textures/Tex_BadgeBag_Back_001.webp`),
  backTextureUrl: assetUrl(`${SHARED_ROOT}/textures/Tex_BadgeBag_Back_001.webp`),
  stickerTextureUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/White_1x1.webp`)
};

export const PHYSICAL_PACK_CATEGORY: PhysicalPackCategory = {
  id: "physical",
  name: PHYSICAL_PACK_CATEGORY_NAME,
  sharedAssets: {
    models: {
      badgeBagModelUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/BadgeBag_001.glb`)
    },
    textures: {
      reflectionProbeUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/opticsTexs/ReflectionProbe_002.exr`),
      laserDistortTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/surfaceTexs/Tex_Eff_Noise_016.jpg`),
      laserNormalTexture: assetUrl(`${SHARED_ROOT}/textures/Tex_BadgeBag_Normal_001.webp`),
      laserEnvTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/laserTexs/Tex_Cubemap_Laser_001.jpeg`),
      frontNormalTexture: assetUrl(`${SHARED_ROOT}/textures/Tex_BadgeBag_Normal_001.webp`),
      frontMultipleTexture: assetUrl(`${SHARED_ROOT}/textures/Tex_BadgeBag_004_Mul.webp`),
      frontLaserCubemap: assetUrl(`${SHARED_ROOT}/textures/Tex_Cubemap_Laser_001.rgba`),
      backBaseTexture: assetUrl(`${SHARED_ROOT}/textures/Tex_BadgeBag_Back_001.webp`),
      backNormalTexture: assetUrl(`${SHARED_ROOT}/textures/Tex_BadgeBag_Normal_001.webp`),
      backMultipleTexture: assetUrl(`${SHARED_ROOT}/textures/Tex_BadgeBag_Back_001.webp`),
      hardwareNormalTexture: assetUrl(`${SHARED_ROOT}/textures/Tex_BadgeBag_Sticker_Normal_001.webp`)
    }
  },
  items: [
    {
      id: "demo-pukd-pack",
      name: "呼噜王国盲袋",
      code: "PUKD1-PACK",
      thumbnailUrl: assetUrl("assets/demo/pack/thumb.webp"),
      displayType: "pack",
      frontTextureUrl: assetUrl("assets/demo/pack/front.webp"),
      backTextureUrl: assetUrl("assets/demo/pack/back.webp"),
      stickerTextureUrl: assetUrl("assets/demo/pack/sticker.webp")
    }
  ]
};
