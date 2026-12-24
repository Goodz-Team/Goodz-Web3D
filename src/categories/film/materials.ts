import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { UnityCardBagBackConfig, UnityCardBagFrontConfig } from "../../cardbag/materialSystem";

const DISABLED_FILM_MASK_LAYER: UnityCardBagFrontConfig["laser02"] = {
  maskContrast: 1,
  distortTexST: new Vector3(1, 1, 0),
  distortTexContrast: 1,
  distortTexPower: 0,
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
};

export const UNITY_FILM_FACE: UnityCardBagFrontConfig = {
  color: new Color3(23.96863, 23.96863, 23.96863),
  cullMode: 0,
  saturation: 0.9,
  contrast: 1,
  normalPower: -2.2,
  specularPower: 0.07,
  roughnessPower: 0.7,
  laser: {
    power: 2,
    saturation: 0.4,
    contrast: 0.5
  },
  laser02: DISABLED_FILM_MASK_LAYER,
  hotStamping: {
    enabled: true,
    distortTexST: new Vector2(6.38, 10.16),
    distortScale: 0.05,
    normalLerp: 0.8,
    normalPower: -0.45,
    normalPowerIn: -0.005,
    smoothness: 0.9,
    cubeRotator: 203,
    cubePower: 155,
    cubeSaturation: 1,
    cubeContrast: 1
  }
};

/** Unity Mat_PolaroidFilmFace_003: ATR1_6_SP only. */
export const UNITY_FILM_FACE_003: UnityCardBagFrontConfig = {
  ...UNITY_FILM_FACE,
  normalPower: -0.55,
  hotStamping: {
    ...UNITY_FILM_FACE.hotStamping!,
    cubeSaturation: 0
  }
};

export const UNITY_FILM_BACK: UnityCardBagBackConfig = {
  color: new Color3(5.216476, 5.216476, 5.216476),
  cullMode: 0,
  saturation: 0.85,
  normalPower: -0.8,
  specularPower: 0.8,
  roughnessPower: 1,
  normalTexST: {
    scale: new Vector2(1, 1),
    offset: new Vector2(0, 0)
  },
  laser: {
    power: 0.05,
    saturation: 0.4,
    contrast: 0.5
  }
};

export const UNITY_FILM_FRONT_LASER_MASK_LAYER_ENABLED = false;
