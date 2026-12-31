import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { CardBagCameraScene } from "../../runtime/cardBagViewer";
import { UNITY_PRE_REFLECTION_PROBE_002 } from "../../rendering/reflectionProbe";
import { UNITY_SHADOWS } from "../../config/unityScene";

// Telephoto studio perspective (distance / boardHeight ≈ 3.53 = 480 / 136) matches the
// reference Shikishi 360° presentation with minimal geometric distortion.
export const SHIKISHI_CAMERA_V: CardBagCameraScene = {
  fovDegrees: 21,
  nearClip: 0.01,
  farClip: 500,
  rotationDegrees: new Vector3(0, 0, 0),
  position: new Vector3(0, 1.73, 0.0),
  preserveHorizontalFov: true,
  referenceAspectRatio: 0.96
};

export const SHIKISHI_CAMERA_H: CardBagCameraScene = {
  fovDegrees: 21,
  nearClip: 0.01,
  farClip: 500,
  rotationDegrees: new Vector3(0, 0, 0),
  position: new Vector3(0, 1.73, 0.0)
};

export const SHIKISHI_SCENE = {
  renderSettings: {
    ambientIntensity: 0,
    reflectionIntensity: UNITY_PRE_REFLECTION_PROBE_002.intensityMultiplier
  },
  camera: SHIKISHI_CAMERA_H,
  object: {
    position: new Vector3(0, 1.73, 2.68),
    localEulerDegrees: new Vector3(0, 0, 0),
    importScale: 1
  },
  autoRotate: {
    initialYawDegrees: 0
  }
} as const;

export const SHIKISHI_LIGHTS = {
  directionalKey: {
    position: new Vector3(-0.9, 2.4, 1.2),
    direction: new Vector3(0.35, -0.64, 0.93).normalize(),
    color: new Color3(1.0, 0.992, 0.975),
    intensity: 1.0
  },
  directionalViolet: {
    position: new Vector3(0.9, 2.2, 1.2),
    direction: new Vector3(-0.45, -0.35, 0.82).normalize(),
    color: new Color3(0.96, 0.95, 1.0),
    intensity: 0.35
  }
} as const;

export const SHIKISHI_SHADOWS = {
  keySettings: {
    ...UNITY_SHADOWS.mainDirectional,
    mapSize: 512,
    strength: 0
  }
} as const;

export const SHIKISHI_POST_PROCESSING = {
  bloomAlphaMask: false,
  msaaSamples: 4,
  // Disable FXAA & bloom so 4x MSAA smooths gold-foil edges while keeping Copic ink lines
  // and fine washi paper fibers razor-sharp with exact neutral sRGB tonal fidelity.
  fxaaEnabled: false,
  bloom: {
    threshold: 2.0,
    intensity: 0,
    scatter: 0.5
  },
  liftGammaGain: {
    lift: 0,
    gamma: 0,
    gain: 0
  }
} as const;
