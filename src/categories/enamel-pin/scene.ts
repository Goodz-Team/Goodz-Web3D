import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { CardBagCameraScene } from "../../runtime/cardBagViewer";
import { UNITY_PRE_REFLECTION_PROBE_002 } from "../../rendering/reflectionProbe";
import { UNITY_SHADOWS } from "../../config/unityScene";

export const ENAMEL_PIN_CAMERA_V: CardBagCameraScene = {
  fovDegrees: 52,
  nearClip: 0.01,
  farClip: 500,
  rotationDegrees: new Vector3(0, 0, 0),
  position: new Vector3(0, 1.73, 1.16),
  preserveHorizontalFov: true,
  referenceAspectRatio: 1290 / 2796
};

export const ENAMEL_PIN_CAMERA_H: CardBagCameraScene = {
  fovDegrees: 42,
  nearClip: 0.01,
  farClip: 500,
  rotationDegrees: new Vector3(0, 0, 0),
  position: new Vector3(0, 1.73, 1.12)
};

export const ENAMEL_PIN_SCENE = {
  renderSettings: {
    ambientIntensity: 0,
    reflectionIntensity: UNITY_PRE_REFLECTION_PROBE_002.intensityMultiplier
  },
  camera: ENAMEL_PIN_CAMERA_H,
  object: {
    position: new Vector3(0, 1.73, 2.34),
    localEulerDegrees: new Vector3(0, 0, 0),
    importScale: 1
  },
  autoRotate: {
    initialYawDegrees: -14
  }
} as const;

export const ENAMEL_PIN_LIGHTS = {
  directionalKey: {
    position: new Vector3(-0.6, 2.9, 1.15),
    // Crisp overhead-front studio key light emphasizing rounded gold bevels & concave enamel meniscus
    direction: new Vector3(0.28, -0.62, 0.73).normalize(),
    color: new Color3(1.0, 0.985, 0.955),
    intensity: 1.18
  },
  directionalViolet: {
    position: new Vector3(1.15, 2.55, 1.3),
    // Cool right-side studio rim strip kicker to carve crisp bevel contrast & meniscus glints
    direction: new Vector3(-0.58, -0.44, 0.68).normalize(),
    color: new Color3(0.92, 0.95, 1.0),
    intensity: 0.62
  },
  directionalFill: {
    position: new Vector3(0.1, 0.65, 1.2),
    // Warm lower bounce strip illuminating bottom bevel shoulders & underside enamel meniscus fillets
    direction: new Vector3(-0.08, 0.72, 0.69).normalize(),
    color: new Color3(1.0, 0.96, 0.91),
    intensity: 0.42
  }
} as const;

export type EnamelPinLights = typeof ENAMEL_PIN_LIGHTS;

export const ENAMEL_PIN_SHADOWS = {
  keySettings: {
    ...UNITY_SHADOWS.mainDirectional,
    mapSize: 1024,
    shadowOrthoScale: 0.20,
    babylonBias: 0.0008,
    babylonNormalBias: 0.008,
    receiverBias: 0.003,
    softnessTexels: 2.8,
    minimumVisibility: 0.56,
    strength: 0.50
  },
  violetSettings: {
    ...UNITY_SHADOWS.additionalDirectional,
    mapSize: 512,
    shadowOrthoScale: 0.18,
    babylonBias: 0.0005,
    babylonNormalBias: 0.006,
    receiverBias: 0.0025,
    softnessTexels: 2.8,
    minimumVisibility: 0.85,
    strength: 0.12
  }
} as const;

export const ENAMEL_PIN_POST_PROCESSING = {
  bloomAlphaMask: false,
  msaaSamples: 4,
  fxaaEnabled: true,
  bloom: {
    threshold: 1.68,
    intensity: 0.42,
    scatter: 0.54
  },
  liftGammaGain: {
    gamma: 0
  }
} as const;
