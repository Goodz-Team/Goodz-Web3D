import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { UNITY_SHADOWS } from "../../config/unityScene";
import { UNITY_PRE_REFLECTION_PROBE_002 } from "../../rendering/reflectionProbe";

export const UGC_CARD_SCENE = {
  renderSettings: {
    ambientIntensity: 0,
    reflectionIntensity: UNITY_PRE_REFLECTION_PROBE_002.intensityMultiplier,
    clearColor: new Color4(0, 0, 0, 1),
    ambientSkyColor: new Color3(0, 0, 0),
    ambientEquatorColor: new Color3(0.114, 0.125, 0.133),
    ambientGroundColor: new Color3(0.047, 0.043, 0.035)
  },
  camera: {
    fovDegrees: 65,
    nearClip: 0.01,
    farClip: 5000,
    rotationDegrees: new Vector3(0, 0, 0),
    position: new Vector3(0, 1.668, 1.09)
  },
  card: {
    position: new Vector3(0, 1.668, 2.556),
    localEulerDegrees: new Vector3(0, 0, 0),
    importScale: 0.01
  },
  autoRotate: {
    initialYawDegrees: 0
  }
} as const;

export const UGC_CARD_LIGHTS = {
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
    color: new Color3(0.88235295, 0.7882353, 1),
    intensity: 0.01
  }
} as const;

export const UGC_CARD_SHADOWS = {
  directionalKey: {
    ...UNITY_SHADOWS.mainDirectional,
    unityShadowType: 2,
    unityStrength: 1,
    unityBias: 0.05,
    unityNormalBias: 0.4,
    unitySoftShadowQuality: 1,
    mapSize: 4096
  },
  directionalViolet: {
    ...UNITY_SHADOWS.additionalDirectional,
    unityShadowType: 2,
    unityStrength: 1,
    unityBias: 0.05,
    unityNormalBias: 0.4,
    unitySoftShadowQuality: 1,
    mapSize: 512,
    strength: 1
  }
} as const;

export const UGC_CARD_DIRECTIONAL_SHADOW_SOURCES = {
  key: "primary",
  violet: "secondary",
  fill: "none"
} as const;

// Card_UGC 当前引用 DefaultVolume_UGC_Card，Tiktok 按该 Profile 还原。
export const UGC_CARD_TIKTOK_POST_PROCESSING = {
  bloom: { threshold: 1, intensity: 0.3, scatter: 0.85, dirtIntensity: 0 },
  liftGammaGain: { gamma: -0.14912334 }
} as const;
