import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { CardBagCameraScene } from "../../runtime/cardBagViewer";
import { UNITY_SHADOWS } from "../../config/unityScene";
import { UNITY_PRE_REFLECTION_PROBE_002_002 } from "../../rendering/reflectionProbe";

// Static scene values extracted from DisplayCase_Single_001.unity.
// Camera_V (竖屏相机)
// preserveHorizontalFov: 竖屏时保持水平视野不变，FOV 根据画布宽高比动态计算
// referenceAspectRatio: 1290 / 2796 ≈ 0.4614 (原始 Unity 分辨率)
export const STANDEE_CAMERA_V: CardBagCameraScene = {
  fovDegrees: 35,
  nearClip: 0.01,
  farClip: 5000,
  rotationDegrees: new Vector3(11.729, 0, 0),
  position: new Vector3(0, 1.7435, -4.24),
  preserveHorizontalFov: true,
  referenceAspectRatio: 1290 / 2796
};

// Camera_H (横屏相机)
export const STANDEE_CAMERA_H: CardBagCameraScene = {
  fovDegrees: 35,
  nearClip: 0.01,
  farClip: 5000,
  rotationDegrees: new Vector3(11.729, 0, 0),
  position: new Vector3(0, 1.66, -3.76)
};

export const STANDEE_SCENE = {
  renderSettings: {
    ambientIntensity: 0,
    reflectionIntensity: UNITY_PRE_REFLECTION_PROBE_002_002.intensityMultiplier
  },
  camera: STANDEE_CAMERA_V,
  object: {
    position: new Vector3(0, 0, 0),
    localEulerDegrees: new Vector3(0, 0, 0),
    importScale: 1
  },
  autoRotate: {
    initialYawDegrees: 0
  }
} as const;

export const STANDEE_LIGHTS = {
  directionalKey: {
    position: new Vector3(0, 2.5800002, -1.95),
    eulerHintDegrees: new Vector3(45, 40, 0),
    direction: new Vector3(0.45452, -0.707107, 0.541675),
    color: new Color3(1, 1, 1),
    intensity: 0.01
  },
  directionalViolet: {
    position: new Vector3(0, 1.1100001, -4.15),
    eulerHintDegrees: new Vector3(3, 0, 0),
    direction: new Vector3(0, -0.052336, 0.99863),
    color: new Color3(1, 1, 1),
    intensity: 0
  }
} as const;

export const STANDEE_SHADOWS = {
  directionalKey: {
    ...UNITY_SHADOWS.mainDirectional,
    unitySoftShadowQuality: 2,
    unityStrength: 0.5,
    babylonBias: 0.00004,
    babylonNormalBias: 0,
    softnessTexels: 3.5,
    receiverBias: 0.0004,
    strength: 0.5
  }
} as const;
