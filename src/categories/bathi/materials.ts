import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { UnityCardBagBackConfig, UnityCardBagFrontConfig } from "../../cardbag/materialSystem";

export const UNITY_BADGE_CARD_FRONT: UnityCardBagFrontConfig = {
  color: new Color3(73.516685, 73.516685, 73.516685),
  cullMode: 0,
  saturation: 1,
  contrast: 1,
  normalPower: 1,
  specularPower: 0.015,
  roughnessPower: 1,
  laser: {
    power: 1.5,
    saturation: 0.35,
    contrast: 0.3
  },
  laser02: {
    maskContrast: 14,
    distortTexST: new Vector3(20, 3, 0),
    distortTexContrast: 1.5,
    distortTexPower: 50,
    normalMapST: new Vector3(8, 8, 0),
    normalPower: 2,
    contrast: 8,
    clamp: 0.1,
    saturation: 1,
    power: 250,
    color: new Color3(1, 1, 1),
    laserType: 1,
    lerp: 0.98,
    mainLerp: 0.9,
    specularMaskPower: 0.9,
    distortMask: 0,
    endSaturation: 1,
    flip: 0
  }
};

// Mat_BadgeFront_002 in Badge_ChouKa.unity. It reuses the default badge
// textures and shader; Unity only changes the second laser layer's mask curve.
export const UNITY_BADGE_CARD_FRONT_002: UnityCardBagFrontConfig = {
  ...UNITY_BADGE_CARD_FRONT,
  laser02: {
    ...UNITY_BADGE_CARD_FRONT.laser02,
    maskContrast: 4,
    clamp: 0.15
  }
};

export const UNITY_BADGE_CARD_FRONT_BA_SHIROKO: UnityCardBagFrontConfig = {
  ...UNITY_BADGE_CARD_FRONT_002,
  roughnessPower: 0.92,
  laser02: {
    ...UNITY_BADGE_CARD_FRONT_002.laser02,
    reflectionScale: 0.2,
    distortTexPower: 0
  },
  hotStamping: {
    enabled: true,
    distortTexST: new Vector2(10, 10),
    distortScale: 0.03,
    useGeometryNormal: true,
    smoothness: 0.9,
    cubeRotator: 142,
    cubePower: 110,
    cubeSaturation: 0.9,
    cubeContrast: 0.8
  }
};

// Mat_BadgeFront_001 in Badge_ChouKa_001. The scene reuses the 002 lighting,
// probe and Bloom, but this material disables the second laser layer.
export const UNITY_BADGE_CARD_FRONT_001: UnityCardBagFrontConfig = {
  ...UNITY_BADGE_CARD_FRONT,
  laser02: {
    ...UNITY_BADGE_CARD_FRONT.laser02,
    maskContrast: 1,
    distortTexST: new Vector3(1, 1, 0),
    distortTexContrast: 1,
    distortTexPower: 0,
    normalMapST: new Vector3(1, 1, 0),
    normalPower: 0,
    contrast: 1,
    clamp: 0,
    power: 0,
    lerp: 1,
    mainLerp: 1,
    specularMaskPower: 0
  }
};

export const UNITY_BADGE_FRONT_LASER_MASK_LAYER_ENABLED = true;

export const UNITY_BADGE_CARD_BACK: UnityCardBagBackConfig = {
  color: new Color3(20.865906, 20.865906, 20.865906),
  saturation: 0,
  normalPower: 0.15,
  specularPower: 0.09,
  roughnessPower: 0.75,
  normalTexST: {
    scale: new Vector2(3, 3),
    offset: new Vector2(0, 0)
  },
  laser: {
    power: 6,
    saturation: 1.5,
    contrast: 1
  }
};

export const UNITY_BADGE_CARD_BACK_001: UnityCardBagBackConfig = {
  color: new Color3(15.813398, 15.813398, 15.813398),
  saturation: 0,
  normalPower: 0.1,
  specularPower: 0.1,
  roughnessPower: 0.81,
  normalTexST: {
    scale: new Vector2(3, 3),
    offset: new Vector2(0, 0)
  },
  laser: {
    power: 3,
    saturation: 0.3,
    contrast: 1
  },
  mainAddTextureEnabled: true,
  fakeLight: {
    color: new Color3(2.9960785, 2.9960785, 2.9960785),
    lerp: 1,
    rotationAxis: new Vector3(0, 1, 0),
    rotator: 0,
    cycle: 1,
    point: new Vector3(-1, -8, 1.1),
    smooth: 0
  }
};

export const UNITY_BADGE_PIN = {
  color: new Color3(12.844469, 12.844469, 12.844469),
  saturation: 1,
  contrast: 1,
  normalPower: 0.4,
  specularPower: 0.1,
  roughnessPower: 0.9,
  normalTexST: {
    scale: new Vector2(1, 2),
    offset: new Vector2(0.2, 0)
  },
  laser: {
    power: 6,
    saturation: 1.5,
    contrast: 1
  },
  laser02Power: 0
} as const;

export const UNITY_BADGE_PIN_001 = {
  color: new Color3(9.734288, 9.734288, 9.734288),
  saturation: 1,
  contrast: 1,
  normalPower: -0.2,
  specularPower: 0.1,
  roughnessPower: 0.9,
  normalTexST: {
    scale: new Vector2(1, 2),
    offset: new Vector2(0.44, 0)
  },
  laser: {
    power: 6,
    saturation: 1.5,
    contrast: 1
  },
  laser02Power: 0,
  fakeLight: {
    color: new Color3(0.7490197, 0.7490197, 0.7490197),
    lerp: 1,
    rotationAxis: new Vector3(0, 1, 0),
    rotator: 0,
    cycle: 1,
    point: new Vector3(-1, -8, 1.1),
    smooth: 0
  }
} as const;

export const UNITY_BADGE_PIN_002 = {
  ...UNITY_BADGE_PIN_001,
  normalPower: -0.1,
  normalTexST: {
    scale: new Vector2(1, 2),
    offset: new Vector2(0.2, 0.3)
  },
  laser: {
    power: 6,
    saturation: 1,
    contrast: 1
  },
  laser02Power: 250
} as const;

export const UNITY_BADGE_SMOOTH = {
  color: new Color3(12.844469, 12.844469, 12.844469),
  saturation: 1,
  contrast: 1,
  normalPower: 0.03,
  specularPower: 0.1,
  roughnessPower: 0.9,
  normalTexST: {
    scale: new Vector2(1, 2),
    offset: new Vector2(0.2, 0.3)
  },
  laser: {
    power: 6,
    saturation: 1,
    contrast: 1
  },
  laser02Power: 250
} as const;

export const UNITY_BADGE_SMOOTH_001 = {
  color: new Color3(3.4415908, 3.4415908, 3.4415908),
  saturation: 1,
  contrast: 1,
  normalPower: 0.03,
  specularPower: 0.1,
  roughnessPower: 0.73,
  normalTexST: {
    scale: new Vector2(1, 2),
    offset: new Vector2(0.2, 0.3)
  },
  laser: {
    power: 6,
    saturation: 0.8,
    contrast: 1
  },
  laser02Power: 250,
  normalTexture: "back",
  fakeLight: {
    color: new Color3(1.4980392, 1.4980392, 1.4980392),
    lerp: 1,
    rotationAxis: new Vector3(0, 1, 0),
    rotator: 0,
    cycle: 1,
    point: new Vector3(-1, -8, 1.1),
    smooth: 0
  }
} as const;
