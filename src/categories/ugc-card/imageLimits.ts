import {
  collectImageSourceLimits,
  ITEM_MAIN_IMAGE_MAX_EDGE,
  type ImageSourceLimit
} from "../../platform/imageLimits";
import {
  resolveUgcCardBackAssets,
  resolveUgcCardFrontCardLitMaterial,
  resolveUgcCardFrontMaterial,
  type UgcCardItem,
  type UgcCardSharedAssets
} from "./catalog";
import { UNITY_UGC_CARD_LIT_BACK, UNITY_UGC_CARD_LIT_BACK_TIKTOK } from "./materials";

export function collectUgcCardImageTextureLimits(
  item: UgcCardItem,
  sharedAssets: UgcCardSharedAssets
): ImageSourceLimit[] {
  const frontCardLitMaterial = resolveUgcCardFrontCardLitMaterial(item);
  const isTiktok = frontCardLitMaterial?.unityMaterialName === "Mat_CardFace_Tiktok_001";
  const tiktokFront = isTiktok ? frontCardLitMaterial.assets : undefined;
  const textures = sharedAssets.textures;
  const back = resolveUgcCardBackAssets(item, isTiktok ? textures.cardLitBackTiktok : textures.cardLitBack);
  const backConfig = isTiktok ? UNITY_UGC_CARD_LIT_BACK_TIKTOK : UNITY_UGC_CARD_LIT_BACK;

  return [
    {
      url: item.frontTextureUrl,
      maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE,
      label: "3D 谷子主图"
    },
    ...collectImageSourceLimits({
      normalTexture: item.normalTextureUrl ?? tiktokFront?.normalTexture,
      laserMaskTexture: item.laserMaskTextureUrl ?? tiktokFront?.laserMaskTexture,
      laserNormalTexture: item.laserNormalTextureUrl,
      glossOilMaskTexture: item.glossOilMaskTextureUrl ?? tiktokFront?.glossOilMaskTexture,
      hotStampingMaskTexture: item.hotStampingMaskTextureUrl ?? tiktokFront?.hotStampingMaskTexture,
      backNormalTexture: item.backNormalTextureUrl ?? (isTiktok ? back.normalTexture : undefined),
      backLaserMaskTexture: item.backLaserMaskTextureUrl ?? (isTiktok ? back.laserMaskTexture : undefined),
      backGlossOilMaskTexture: backConfig.glossOil ? item.backGlossOilMaskTextureUrl : undefined,
      tiktokBackMainTexture: isTiktok && !item.backTextureUrl ? back.mainTexture : undefined,
      tiktokBackHotStampingMaskTexture: isTiktok ? back.hotStampingMaskTexture : undefined
    }, ITEM_MAIN_IMAGE_MAX_EDGE),
    ...collectImageSourceLimits({
      refPatternNormalTexture: item.refPatternNormalTextureUrl ?? tiktokFront?.refPatternNormalTexture,
      refPatternMaskTexture: item.refPatternMaskTextureUrl ?? tiktokFront?.refPatternMaskTexture
    }, 4096),
    ...(item.backTextureUrl
      ? [
          {
            url: item.backTextureUrl,
            maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE,
            label: "UGC 卡牌背面图"
          }
        ]
      : []),
    ...collectImageSourceLimits(frontCardLitMaterial?.assets ?? resolveUgcCardFrontMaterial(item).assets),
    ...collectImageSourceLimits({
      ...back,
      glossOilMaskTexture: backConfig.glossOil ? back.glossOilMaskTexture : undefined,
      glossOilDistortTexture: backConfig.glossOil || backConfig.defaultDistortScaleCoating !== 0
        ? back.glossOilDistortTexture : undefined
    }),
    ...collectImageSourceLimits(isTiktok ? textures.tiktokMidBaseTexture : undefined)
  ];
}
