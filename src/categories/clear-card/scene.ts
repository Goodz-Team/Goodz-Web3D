import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { CardBagCameraScene } from "../../runtime/cardBagViewer";
import { UNITY_PRE_REFLECTION_PROBE_002 } from "../../rendering/reflectionProbe";
import { UNITY_SHADOWS } from "../../config/unityScene";

// Telephoto studio perspective (distance / cardHeight ≈ 3.05) matches the reference
// 360° resin card presentation with crisp, low-distortion vertical lines.
export const CLEAR_CARD_CAMERA_V: CardBagCameraScene = {
  fovDegrees: 26,
  nearClip: 0.01,
  farClip: 500,
  rotationDegrees: new Vector3(0, 0, 0),
  position: new Vector3(0, 1.73, -0.18),
  preserveHorizontalFov: false
};

export const CLEAR_CARD_CAMERA_H: CardBagCameraScene = {
  fovDegrees: 24,
  nearClip: 0.01,
  farClip: 500,
  rotationDegrees: new Vector3(0, 0, 0),
  position: new Vector3(0, 1.73, 0.0)
};

export const CLEAR_CARD_SCENE = {
  renderSettings: {
    ambientIntensity: 0,
    reflectionIntensity: UNITY_PRE_REFLECTION_PROBE_002.intensityMultiplier
  },
  camera: CLEAR_CARD_CAMERA_H,
  object: {
    position: new Vector3(0, 1.73, 2.34),
    localEulerDegrees: new Vector3(0, 0, 0),
    importScale: 1
  },
  autoRotate: {
    initialYawDegrees: 0
  }
} as const;

export const CLEAR_CARD_LIGHTS = {
  directionalKey: {
    position: new Vector3(-1.08, 2.0, 1.2),
    direction: new Vector3(1.076, -0.197, 1.0).normalize(),
    color: new Color3(1.0, 0.98, 0.933),
    intensity: 1.0
  },
  directionalViolet: {
    position: new Vector3(1.0, 2.4, 1.2),
    direction: new Vector3(-0.6, -0.4, 0.7).normalize(),
    color: new Color3(0.92, 0.95, 1.0),
    intensity: 0.45
  }
} as const;

export const CLEAR_CARD_SHADOWS = {
  keySettings: {
    ...UNITY_SHADOWS.mainDirectional,
    mapSize: 512,
    strength: 0
  }
} as const;

export const CLEAR_CARD_POST_PROCESSING = {
  bloomAlphaMask: false,
  msaaSamples: 4,
  // Keep FXAA off so 4x MSAA smooths card edges without blurring ultra-fine cast-gold glitter flakes.
  fxaaEnabled: false,
  bloom: {
    threshold: 1.58,
    intensity: 0.36,
    scatter: 0.56
  },
  liftGammaGain: {
    gamma: 0
  }
} as const;
