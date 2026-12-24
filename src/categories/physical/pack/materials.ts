import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type {
  UnityCardBagBackConfig,
  UnityCardBagFrontConfig,
  UnityCardBagHardwareConfig
} from "../../../cardbag/materialSystem";

export const UNITY_PHYSICAL_PACK_FRONT_LASER_MASK_LAYER_ENABLED = true;

export const UNITY_PHYSICAL_PACK_CARD_FRONT: UnityCardBagFrontConfig = {
  color: new Color3(63.253586, 63.253586, 63.253586),
  saturation: 0.9,
  contrast: 1,
  normalPower: 1.5,
  specularPower: 0.04,
  roughnessPower: 0.94,
  laser: {
    power: 1,
    saturation: 1,
    contrast: 0.5
  },
  laser02: {
    maskContrast: 1,
    distortTexST: new Vector3(1, 1, 0),
    distortTexContrast: 1,
    distortTexPower: 1,
    normalMapST: new Vector3(1, 1, 0),
    normalPower: 0,
    contrast: 1,
    clamp: 0.1,
    saturation: 1,
    power: 0,
    color: new Color3(1, 1, 1),
    laserType: 0,
    lerp: 0.98,
    mainLerp: 0,
    specularMaskPower: 0,
    distortMask: 0,
    endSaturation: 1,
    flip: 0
  }
};

export const UNITY_PHYSICAL_PACK_CARD_BACK: UnityCardBagBackConfig = {
  color: new Color3(33.896767, 33.896767, 33.896767),
  saturation: 1,
  normalPower: 0.5,
  specularPower: 0.05,
  roughnessPower: 0.94,
  normalTexST: {
    scale: new Vector2(1, 1),
    offset: new Vector2(0, 0)
  },
  laser: {
    power: 1,
    saturation: 1,
    contrast: 1
  }
};

export const UNITY_PHYSICAL_PACK_STICKER: UnityCardBagHardwareConfig = {
  color: new Color3(47.937256, 47.937256, 47.937256),
  saturation: 1,
  contrast: 1,
  normalPower: 0.15,
  specularPower: 0.05,
  roughnessPower: 0.3,
  normalTexST: {
    scale: new Vector2(0.2, 0.2),
    offset: new Vector2(-0.02, 0.06)
  },
  laser: {
    power: 1,
    saturation: 1,
    contrast: 1
  },
  multipleTex: "frontMultiple",
  laser02Power: 0
};
