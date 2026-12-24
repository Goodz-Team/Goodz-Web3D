import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { CardBagCameraScene } from "../../runtime/cardBagViewer";
import { UNITY_PRE_REFLECTION_PROBE_002 } from "../../rendering/reflectionProbe";

// Static scene values extracted from Acrylic_ChouKa.unity.
// Camera_V (竖屏相机)
// preserveHorizontalFov: 竖屏时保持水平视野不变，FOV 根据画布宽高比动态计算
// referenceAspectRatio: 1290 / 2796 ≈ 0.4614 (原始 Unity 分辨率)
export const ACRYLIC_CAMERA_V: CardBagCameraScene = {
  fovDegrees: 65,
  nearClip: 0.01,
  farClip: 5000,
  rotationDegrees: new Vector3(0, 0, 0),
  position: new Vector3(0, 1.598, 1),
  preserveHorizontalFov: true,
  referenceAspectRatio: 1290 / 2796
};

// Camera_H (横屏相机)
export const ACRYLIC_CAMERA_H: CardBagCameraScene = {
  fovDegrees: 65,
  nearClip: 0.01,
  farClip: 5000,
  rotationDegrees: new Vector3(0, 0, 0),
  position: new Vector3(0, 1.6, 1.05)
};

export const ACRYLIC_SCENE = {
  renderSettings: {
    ambientIntensity: 0,
    reflectionIntensity: UNITY_PRE_REFLECTION_PROBE_002.intensityMultiplier
  },
  camera: ACRYLIC_CAMERA_V,
  object: {
    position: new Vector3(0, 1.86, 2.3594),
    localEulerDegrees: new Vector3(0, 0, 0),
    importScale: 1
  },
  autoRotate: {
    initialYawDegrees: 0
  }
} as const;

export const ACRYLIC_LIGHTS = {
  directionalKey: {
    position: new Vector3(0, 3, 2),
    eulerHintDegrees: new Vector3(45, 65, 0),
    direction: new Vector3(0.640856, -0.707107, 0.298836),
    color: new Color3(1, 1, 1),
    intensity: 0.023
  },
  directionalViolet: {
    position: new Vector3(0, 3.7, 2.16),
    eulerHintDegrees: new Vector3(-35, -90, 0),
    direction: new Vector3(-0.819152, 0.573576, 0),
    color: new Color3(0.8826304, 0.7877358, 1),
    intensity: 0.01
  }
} as const;
