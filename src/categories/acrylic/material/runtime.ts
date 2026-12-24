import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import { Scene } from "@babylonjs/core/scene";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import {
  createUnityImportedTexture,
  createUnityRawCubemapTexture,
} from "../../../cardbag/textures";
import type { UnityReflectionProbeRuntime } from "../../../rendering/reflectionProbe";
import type { AcrylicItem, AcrylicSharedAssets } from "../catalog";
import { createImageCubemapTexture } from "../../../rendering/cubemap/texture";

export type AcrylicRuntimeTextures = {
  glassCube: BaseTexture;
  laserCube: BaseTexture;
  reflectionProbe: BaseTexture;
  glassNormal: Texture;
  glassRefractionNormal: Texture;
  glassCircleRefractionNormal: Texture;
  stickerNormal: Texture;
};

export type AcrylicStickerTextures = Record<string, Texture> & {
  front: Texture;
  back: Texture;
};

export function createAcrylicRuntimeTextures(
  scene: Scene,
  item: AcrylicItem,
  sharedAssets: AcrylicSharedAssets,
  reflectionProbe: UnityReflectionProbeRuntime
) {
  const glassCube = createImageCubemapTexture(scene, sharedAssets.textures.glassCubeTextureUrl, {
    linearFloatUpload: true,
    sourceMapping: "equirectangular", faceSize: 256, generateMipMaps: false
  });
  const laserCube = createUnityRawCubemapTexture(scene, sharedAssets.textures.frontLaserCubemap, {
    linearFloatUpload: true
  });
  const glassNormal = createUnityImportedTexture(scene, sharedAssets.textures.glassNormalTextureUrl);
  const glassRefractionNormal = createUnityImportedTexture(scene, sharedAssets.textures.glassRefractionNormalTextureUrl);
  const glassCircleRefractionNormal = createUnityImportedTexture(
    scene,
    sharedAssets.textures.glassCircleRefractionNormalTextureUrl
  );
  const stickerNormal = createUnityImportedTexture(scene, sharedAssets.textures.backNormalTexture);
  const frontSticker = createAcrylicStickerTexture(scene, item.frontTextureUrl);
  const backSticker = createAcrylicStickerTexture(scene, item.backTextureUrl);

  [glassNormal, glassRefractionNormal, glassCircleRefractionNormal, stickerNormal, frontSticker, backSticker].forEach((texture) => {
    texture.gammaSpace = false;
    texture.anisotropicFilteringLevel = 8;
  });

  return {
    runtime: {
      glassCube,
      laserCube,
      reflectionProbe: reflectionProbe.texture ?? glassCube,
      glassNormal,
      glassRefractionNormal,
      glassCircleRefractionNormal,
      stickerNormal
    },
    stickers: {
      front: frontSticker,
      back: backSticker
    }
  };
}

function createAcrylicStickerTexture(scene: Scene, texturePath: string) {
  const texture = new Texture(texturePath, scene, true, false, Texture.BILINEAR_SAMPLINGMODE);
  texture.hasAlpha = true;
  texture.gammaSpace = false;
  texture.wrapU = Texture.CLAMP_ADDRESSMODE;
  texture.wrapV = Texture.CLAMP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = 8;
  return texture;
}
