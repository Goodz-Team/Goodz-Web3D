import { assetUrl } from "../assetUrl";
import type { CatalogCategory, CatalogItemBase } from "../types";
import type { UnityCardBagFrontConfig } from "../../cardbag/materialSystem";
import type { CardBagCameraScene } from "../../runtime/cardBagViewer";
import { UNITY_FILM_FACE_003 } from "./materials";
import { FILM_CAMERA_V_003 } from "./scene";

export type FilmSharedAssets = {
  models: {
    filmModelUrl: string;
  };
  textures: {
    reflectionProbeUrl: string;
    faceNormalTexture: string;
    faceMultipleTexture: string;
    faceLaserCubemap: string;
    faceHotStampingDistortTexture: string;
    faceHotStampingCubemap: string;
    backBaseTexture: string;
    backNormalTexture: string;
    backMultipleTexture: string;
  };
};

export type FilmItem = CatalogItemBase & {
  frontTextureUrl: string;
  hotStampingMaskTextureUrl: string;
  hotStampingNormalTextureUrl: string;
  frontConfig?: UnityCardBagFrontConfig;
  cameraVertical?: CardBagCameraScene;
};

export type FilmCategory = CatalogCategory<FilmItem, FilmSharedAssets> & {
  id: "instant_film";
};

const FILM_ROOT = "assets/film";
const SHARED_ROOT = `${FILM_ROOT}/shared`;
const TEXTURE_ROOT = `${SHARED_ROOT}/textures`;
const SHARED_TEXTURE_ROOT = "assets/shared/textures";
const FILM_CATEGORY_NAME = "相纸";

export const FILM_CATEGORY: FilmCategory = {
  id: "instant_film",
  name: FILM_CATEGORY_NAME,
  sharedAssets: {
    models: {
      filmModelUrl: assetUrl(`${SHARED_TEXTURE_ROOT}/bases/Mod_PolaroidFilm_001.glb`)
    },
    textures: {
      reflectionProbeUrl: assetUrl(`${TEXTURE_ROOT}/ReflectionProbe_004.exr`),
      faceNormalTexture: assetUrl(`${TEXTURE_ROOT}/Tex_PolaroidFilmFace_Normal_001.webp`),
      faceMultipleTexture: assetUrl(`${TEXTURE_ROOT}/Tex_PolaroidFilmFace_Multiple_001.webp`),
      faceLaserCubemap: assetUrl(`${SHARED_TEXTURE_ROOT}/laserTexs/Tex_Cubemap_001.rgba`),
      faceHotStampingDistortTexture: assetUrl(`${SHARED_TEXTURE_ROOT}/surfaceTexs/Tex_Eff_Noise_016.jpg`),
      faceHotStampingCubemap: assetUrl(`${SHARED_TEXTURE_ROOT}/surfaceTexs/Tex_Cubemap_Laser_005.jpg`),
      backBaseTexture: assetUrl(`${TEXTURE_ROOT}/Tex_PolaroidFilmBack_001.webp`),
      backNormalTexture: assetUrl(`${TEXTURE_ROOT}/Tex_PolaroidFilmBack_Normal_001.webp`),
      backMultipleTexture: assetUrl(`${TEXTURE_ROOT}/Tex_PolaroidFilmBack_Multiple_001.webp`)
    }
  },
  items: [
    {
      id: "demo-twilight-gold",
      name: "暮色天文台 · 烫金",
      code: "DEMO-F01",
      thumbnailUrl: assetUrl("assets/demo/film/twilight-gold-thumb.webp"),
      frontTextureUrl: assetUrl("assets/demo/film/twilight-gold-front.webp"),
      hotStampingMaskTextureUrl: assetUrl("assets/demo/film/twilight-gold-hot-stamping-mask.webp"),
      hotStampingNormalTextureUrl: assetUrl("assets/demo/film/twilight-gold-hot-stamping-normal.webp")
    },
    {
      id: "demo-sakura-silver",
      name: "樱花晶球 · 烫银",
      code: "DEMO-F02",
      thumbnailUrl: assetUrl("assets/demo/film/sakura-silver-thumb.webp"),
      frontTextureUrl: assetUrl("assets/demo/film/sakura-silver-front.webp"),
      hotStampingMaskTextureUrl: assetUrl("assets/demo/film/sakura-silver-hot-stamping-mask.webp"),
      hotStampingNormalTextureUrl: assetUrl("assets/demo/film/sakura-silver-hot-stamping-normal.webp"),
      frontConfig: UNITY_FILM_FACE_003,
      cameraVertical: FILM_CAMERA_V_003
    }
  ]
};
