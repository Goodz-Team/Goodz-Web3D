import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { CardBagCameraScene } from "../../../runtime/cardBagViewer";
import { UNITY_PRE_REFLECTION_PROBE_002 } from "../../../rendering/reflectionProbe";

// Static scene values extracted from Physical_Pack.unity.
// Camera_V (竖屏相机)
// preserveHorizontalFov: 竖屏时保持水平视野不变，FOV 根据画布宽高比动态计算
// referenceAspectRatio: 1290 / 2796 ≈ 0.4614 (原始 Unity 分辨率)
export const PHYSICAL_PACK_CAMERA_V: CardBagCameraScene = {
  fovDegrees: 65,
  nearClip: 0.01,
  farClip: 5000,
  rotationDegrees: new Vector3(0, 0, 0),
  // Camera_V transform from Physical_Pack.unity
  position: new Vector3(0, 1.668, 1.09),
  preserveHorizontalFov: true,
  referenceAspectRatio: 1290 / 2796
};

// Camera_H (横屏相机)
export const PHYSICAL_PACK_CAMERA_H: CardBagCameraScene = {
  fovDegrees: 65,
  nearClip: 0.01,
  farClip: 5000,
  rotationDegrees: new Vector3(0, 0, 0),
  // Camera_H transform from Physical_Pack.unity
  position: new Vector3(0, 1.738, 1.6)
};

export const PHYSICAL_PACK_SCENE = {
  renderSettings: {
    ambientIntensity: 0,
    reflectionIntensity: UNITY_PRE_REFLECTION_PROBE_002.intensityMultiplier
  },
  camera: PHYSICAL_PACK_CAMERA_V,
  object: {
    // GLB 保留了 Pre_Physical_Pack 的世界变换；
    // 同时开启 centerImportedAsset，使 objectRoot 原点与模型几何中心重合
    position: new Vector3(0, 1.7, 2.8),
    localEulerDegrees: new Vector3(0, 0, 0),
    importScale: 1
  },
  autoRotate: {
    initialYawDegrees: 0
  }
} as const;

export const PHYSICAL_PACK_LIGHTS = {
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
    color: new Color3(1, 1, 1),
    intensity: 0.015
  },
  directionalViolet: {
    position: new Vector3(0, 3.7, 2.16),
    eulerHintDegrees: new Vector3(-35, -90, 0),
    direction: new Vector3(-0.819152, 0.573576, 0),
    color: new Color3(0.88235295, 0.7882353, 1),
    intensity: 0.01
  }
} as const;
