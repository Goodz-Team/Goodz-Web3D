import type { UnityCardBagMaterialAssets } from "../../cardbag/materialSystem";
import { assetUrl } from "../assetUrl";
import type { CatalogCategory, CatalogItemBase } from "../types";

export type StandeeSharedAssets = {
  textures: Omit<UnityCardBagMaterialAssets, "frontTexture" | "laserMaskTexture"> & {
    reflectionProbeUrl: string;
    glassCubeTextureUrl: string;
    glassNormalTextureUrl: string;
    glassRefractionNormalTextureUrl: string;
    glassCircleRefractionNormalTextureUrl: string;
    bottomBackTextureUrl: string;
    bottomFaceTextureUrl: string;
  };
};

export type StandeeItem = CatalogItemBase & {
  modelUrl: string;
  frontTextureUrl: string;
};

export type StandeeCategory = CatalogCategory<StandeeItem, StandeeSharedAssets> & {
  id: "acrylic_stand";
};

const STANDEE_ROOT = "assets/standee";
const SHARED_ROOT = `${STANDEE_ROOT}/shared`;
const SHARED_TEXTURE_ROOT = "assets/shared/textures";
const STANDEE_CATEGORY_NAME = "亚克力立牌";

const DEMO_STANDEE_ROOT = "assets/demo/standee";

export const STANDEE_CATEGORY: StandeeCategory = {
  id: "acrylic_stand",
  name: STANDEE_CATEGORY_NAME,
  sharedAssets: {
    textures: {
      reflectionProbeUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/opticsTexs/ReflectionProbe_002.exr`),
      glassCubeTextureUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/opticsTexs/Tex_Cubemap_Blur_Country_002.webp`),
      glassNormalTextureUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Normal_003.webp`),
      glassRefractionNormalTextureUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Normal_001.webp`),
      glassCircleRefractionNormalTextureUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/DefaultNormal.jpg`),
      bottomBackTextureUrl: assetUrl(`${SHARED_ROOT}/textures/bottom-back.webp`),
      bottomFaceTextureUrl: assetUrl(`${SHARED_ROOT}/textures/bottom-face.webp`),
      laserDistortTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Normal_001.webp`),
      laserNormalTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Normal_001.webp`),
      laserEnvTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/opticsTexs/Tex_Cubemap_Blur_Country_002.webp`),
      frontNormalTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_BadgeBack_Normal_001.webp`),
      frontMultipleTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/White_1x1.webp`),
      frontLaserCubemap: assetUrl(`${SHARED_TEXTURE_ROOT}/laserTexs/Tex_Cubemap_001.rgba`),
      backBaseTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/White_1x1.webp`),
      backNormalTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_BadgeBack_Normal_001.webp`),
      backMultipleTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/White_1x1.webp`),
      hardwareNormalTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Tex_Normal_001.webp`)
    }
  },
  items: [
    {
      id: "demo-standee-lumia",
      name: "星穹少女 · 露米娅",
      code: "STANDEE-01",
      thumbnailUrl: assetUrl(`${DEMO_STANDEE_ROOT}/lumia/thumbnail.webp`),
      modelUrl: assetUrl(`${DEMO_STANDEE_ROOT}/lumia/model.glb`),
      frontTextureUrl: assetUrl(`${DEMO_STANDEE_ROOT}/lumia/front.webp`)
    },
    {
      id: "demo-standee-hiyu",
      name: "樱狐少女 · 绯羽",
      code: "STANDEE-02",
      thumbnailUrl: assetUrl(`${DEMO_STANDEE_ROOT}/hiyu/thumbnail.webp`),
      modelUrl: assetUrl(`${DEMO_STANDEE_ROOT}/hiyu/model.glb`),
      frontTextureUrl: assetUrl(`${DEMO_STANDEE_ROOT}/hiyu/front.webp`)
    }
  ]
};
