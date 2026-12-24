import type { UnityCardBagMaterialAssets } from "../../cardbag/materialSystem";
import { assetUrl } from "../assetUrl";
import type { CatalogCategory, CatalogItemBase } from "../types";

export type AcrylicSharedAssets = {
  textures: Omit<UnityCardBagMaterialAssets, "frontTexture" | "laserMaskTexture" | "backBaseTexture"> & {
    reflectionProbeUrl: string;
    glassCubeTextureUrl: string;
    glassNormalTextureUrl: string;
    glassRefractionNormalTextureUrl: string;
    glassCircleRefractionNormalTextureUrl: string;
  };
};

export type AcrylicItem = CatalogItemBase & {
  modelUrl: string;
  frontTextureUrl: string;
  backTextureUrl: string;
};

export type AcrylicCategory = CatalogCategory<AcrylicItem, AcrylicSharedAssets> & {
  id: "acrylic";
};

const SHARED_TEXTURE_ROOT = "assets/shared/textures";
const ACRYLIC_CATEGORY_NAME = "亚克力吊坠";

export const ACRYLIC_CATEGORY: AcrylicCategory = {
  id: "acrylic",
  name: ACRYLIC_CATEGORY_NAME,
  sharedAssets: {
    textures: {
      reflectionProbeUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/opticsTexs/ReflectionProbe_002.exr`),
      glassCubeTextureUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/opticsTexs/Tex_Cubemap_Blur_Country_002.webp`),
      glassNormalTextureUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Normal_003.webp`),
      glassRefractionNormalTextureUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Normal_001.webp`),
      glassCircleRefractionNormalTextureUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/DefaultNormal.jpg`),
      laserDistortTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Normal_001.webp`),
      laserNormalTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Normal_001.webp`),
      laserEnvTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/opticsTexs/Tex_Cubemap_Blur_Country_002.webp`),
      frontNormalTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_BadgeBack_Normal_001.webp`),
      frontMultipleTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/White_1x1.webp`),
      frontLaserCubemap: assetUrl(`${SHARED_TEXTURE_ROOT}/laserTexs/Tex_Cubemap_001.rgba`),
      backNormalTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_BadgeBack_Normal_001.webp`),
      backMultipleTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/White_1x1.webp`),
      hardwareNormalTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Normal_001.webp`)
    }
  },
  items: [
    {
      id: "wts1-3",
      name: "九尾",
      code: "WTS1-3",
      thumbnailUrl: assetUrl("assets/demo/acrylic/wts1-3/thumbnail.webp"),
      modelUrl: assetUrl("assets/demo/acrylic/wts1-3/model.glb"),
      frontTextureUrl: assetUrl("assets/demo/acrylic/wts1-3/front.webp"),
      backTextureUrl: assetUrl("assets/demo/acrylic/wts1-3/back.webp")
    },
    {
      id: "wts1-8",
      name: "狌狌",
      code: "WTS1-8",
      thumbnailUrl: assetUrl("assets/demo/acrylic/wts1-8/thumbnail.webp"),
      modelUrl: assetUrl("assets/demo/acrylic/wts1-8/model.glb"),
      frontTextureUrl: assetUrl("assets/demo/acrylic/wts1-8/front.webp"),
      backTextureUrl: assetUrl("assets/demo/acrylic/wts1-8/back.webp")
    }
  ]
};
