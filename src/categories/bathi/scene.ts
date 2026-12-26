import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { CardBagCameraScene } from "../../runtime/cardBagViewer";
import { UNITY_PRE_REFLECTION_PROBE_001 } from "../../rendering/reflectionProbe";

// Static scene values extracted from Badge_ChouKa.unity.
// Camera_V (竖屏相机)
// preserveHorizontalFov: 竖屏时保持水平视野不变，FOV 根据画布宽高比动态计算
// referenceAspectRatio: 1290 / 2796 ≈ 0.4614 (原始 Unity 分辨率)
export const BATHI_CAMERA_V: CardBagCameraScene = {
  fovDegrees: 65,
  nearClip: 0.01,
  farClip: 5000,
  rotationDegrees: new Vector3(0, 0, 0),
  position: new Vector3(0, 1.73, 1.09),
  preserveHorizontalFov: true,
  referenceAspectRatio: 1290 / 2796
};

export const BATHI_BADGE_004_CAMERA_V: CardBagCameraScene = {
  ...BATHI_CAMERA_V,
  position: new Vector3(0, 1.668, 1.09)
};

// Camera_H (横屏相机)
export const BATHI_CAMERA_H: CardBagCameraScene = {
  fovDegrees: 65,
  nearClip: 0.01,
  farClip: 5000,
  rotationDegrees: new Vector3(0, 0, 0),
  position: new Vector3(0, 1.738, 1.38)
};

export const BATHI_SCENE = {
  renderSettings: {
    ambientIntensity: 0,
    reflectionIntensity: UNITY_PRE_REFLECTION_PROBE_001.intensityMultiplier
  },
  camera: BATHI_CAMERA_V,
  object: {
    // Pre_Badge_004 在 Unity 场景中的世界位置
    position: new Vector3(0, 1.7369578, 2.3444),
    localEulerDegrees: new Vector3(0, 0, 0),
    importScale: 1
  },
  autoRotate: {
    initialYawDegrees: 0
  }
} as const;

// 横屏沿用 Unity Camera_V 的观察位置，按 Z 距离换算 FOV 以维持吧唧的显示大小。
export const BATHI_BADGE_004_CAMERA_H: CardBagCameraScene = {
  ...BATHI_CAMERA_H,
  position: BATHI_BADGE_004_CAMERA_V.position,
  fovDegrees: 2 * Math.atan(
    Math.tan(BATHI_CAMERA_H.fovDegrees * Math.PI / 360) *
    (BATHI_SCENE.object.position.z - BATHI_CAMERA_H.position.z) /
    (BATHI_SCENE.object.position.z - BATHI_BADGE_004_CAMERA_V.position.z)
  ) * 180 / Math.PI
};

// Extracted from Badge_ChouKa_002.unity's DefaultVolume Bloom override.
export const BATHI_FRONT_002_BLOOM = {
  threshold: 1.37,
  intensity: 5,
  scatter: 0.85,
  dirtIntensity: 2.5
} as const;

export const BATHI_LIGHTS = {
  point: {
    position: new Vector3(-0.48300004, 2.34, 2.29),
    color: new Color3(0.8632076, 0.92102295, 1),
    intensity: 0,
    range: 1.8
  },
  directionalKey: {
    position: new Vector3(0, 3, 2),
    eulerHintDegrees: new Vector3(45, 65, 0),
    direction: new Vector3(0.640856, -0.707107, 0.298836),
    // Unity 的 7000 K 主光经 Mathf.CorrelatedColorTemperatureToRGB 得到线性 RGB，这里存 sRGB 供 CardBag 解码。
    color: new Color3(0.95945674, 0.9547153, 1),
    intensity: 0.0075
  },
  directionalViolet: {
    position: new Vector3(0, 3.7, 2.16),
    eulerHintDegrees: new Vector3(-45, -38, 0),
    direction: new Vector3(-0.435338, 0.707107, 0.557208),
    color: new Color3(0.88235295, 0.7882353, 1),
    intensity: 0.0083
  }
} as const;
