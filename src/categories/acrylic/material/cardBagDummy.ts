import type {
  UnityCardBagMaterialAssets,
  UnityCardBagMaterialOptions
} from "../../../cardbag/materialSystem";
import {
  UNITY_ACRYLIC_DUMMY_CARD_BACK,
  UNITY_ACRYLIC_DUMMY_CARD_FRONT
} from "./presets";

type AcrylicFamilyCardBagTextures = Omit<UnityCardBagMaterialAssets, "frontTexture" | "laserMaskTexture" | "backBaseTexture">;

type AcrylicFamilyDummyCardBagOptions = {
  textures: AcrylicFamilyCardBagTextures;
  hardwareMaterialSlots?: UnityCardBagMaterialOptions["hardwareMaterialSlots"];
};

type AcrylicFamilyDummyCardBagMaterials = Pick<
  Exclude<UnityCardBagMaterialOptions, { backSurfaceMode: "external" }>,
  | "assets"
  | "backSurfaceMode"
  | "frontConfig"
  | "backConfig"
  | "frontLaserMaskLayerEnabled"
  | "semanticSurfaceBindingEnabled"
  | "hardwareMaterialSlots"
>;

export function createAcrylicFamilyDummyCardBagMaterials({
  textures,
  hardwareMaterialSlots = []
}: AcrylicFamilyDummyCardBagOptions): AcrylicFamilyDummyCardBagMaterials {
  return {
    backSurfaceMode: "cardBag",
    assets: {
      frontTexture: textures.frontMultipleTexture,
      laserMaskTexture: textures.frontMultipleTexture,
      laserDistortTexture: textures.laserDistortTexture,
      laserNormalTexture: textures.laserNormalTexture,
      laserEnvTexture: textures.laserEnvTexture,
      frontNormalTexture: textures.frontNormalTexture,
      frontMultipleTexture: textures.frontMultipleTexture,
      frontLaserCubemap: textures.frontLaserCubemap,
      backBaseTexture: textures.backMultipleTexture,
      backNormalTexture: textures.backNormalTexture,
      backMultipleTexture: textures.backMultipleTexture,
      hardwareNormalTexture: textures.hardwareNormalTexture
    },
    frontConfig: UNITY_ACRYLIC_DUMMY_CARD_FRONT,
    backConfig: UNITY_ACRYLIC_DUMMY_CARD_BACK,
    frontLaserMaskLayerEnabled: false,
    semanticSurfaceBindingEnabled: false,
    hardwareMaterialSlots
  };
}
