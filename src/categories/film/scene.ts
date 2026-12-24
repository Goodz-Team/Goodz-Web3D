import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { CardBagCameraScene } from "../../runtime/cardBagViewer";
import { UNITY_PRE_REFLECTION_PROBE_004 } from "../../rendering/reflectionProbe";

// Static scene values extracted from PolaroidFilm_Chouka.unity.
// Camera_V (竖屏相机)
// preserveHorizontalFov: 竖屏时保持水平视野不变，FOV 根据画布宽高比动态计算
// referenceAspectRatio: 1290 / 2796 ≈ 0.4614 (原始 Unity 分辨率)
export const FILM_CAMERA_V: CardBagCameraScene = {
  fovDegrees: 65,
  nearClip: 0.01,
  farClip: 5000,
  rotationDegrees: new Vector3(0, 0, 0),
  position: new Vector3(0, 1.53, 0.946),
  preserveHorizontalFov: true,
  referenceAspectRatio: 1290 / 2796
};

/** Camera_V from PolaroidFilm_Chouka_01.unity, used by ATR1_6_SP only. */
export const FILM_CAMERA_V_003: CardBagCameraScene = {
  ...FILM_CAMERA_V,
  position: new Vector3(0, 1.47, 0.946)
};

// Camera_H (横屏相机)
export const FILM_CAMERA_H: CardBagCameraScene = {
  fovDegrees: 65,
  nearClip: 0.01,
  farClip: 5000,
  rotationDegrees: new Vector3(0, 0, 0),
  position: new Vector3(0, 1.53, 1.083)
};

export const FILM_SCENE = {
  renderSettings: {
    ambientIntensity: 0,
    reflectionIntensity: UNITY_PRE_REFLECTION_PROBE_004.intensityMultiplier
  },
  camera: FILM_CAMERA_V,
  film: {
    position: new Vector3(0, 1.535, 2.2),
    localEulerDegrees: new Vector3(0, 0, 0),
    importScale: 0.01
  },
  autoRotate: {
    initialYawDegrees: 0
  }
} as const;

export const FILM_LIGHTS = {
  point: {
    position: new Vector3(-0.8233901, 0.21693084, 2.258),
    color: new Color3(1, 1, 1),
    intensity: 0,
    range: 3
  },
  directionalKey: {
    position: new Vector3(0, 3, 2),
    eulerHintDegrees: new Vector3(10, 18, 0),
    direction: new Vector3(0.304322, -0.173648, 0.936608),
    color: new Color3(1, 1, 1),
    intensity: 0.007
  },
  directionalShadow: {
    position: new Vector3(0, 3, 2),
    eulerHintDegrees: new Vector3(22, 13, 0),
    direction: new Vector3(0.208571, -0.374607, 0.90342),
    color: new Color3(1, 1, 1),
    intensity: 0.005
  },
  directionalBlue: {
    position: new Vector3(0, 3, 2),
    eulerHintDegrees: new Vector3(-25, -80, 0),
    direction: new Vector3(-0.892539, 0.422618, 0.157379),
    color: new Color3(0.7882353, 0.89834154, 1),
    intensity: 0.01
  }
} as const;
