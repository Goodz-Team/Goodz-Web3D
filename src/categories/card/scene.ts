import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { CardBagCameraScene } from "../../runtime/cardBagViewer";
import { UNITY_PRE_REFLECTION_PROBE_002 } from "../../rendering/reflectionProbe";

// Base values come from the card inspection reference scene.
//
// Scene layout:
//   - Pre_Card at (0, 1.53, 2.20), no rotation
//   - Unity Camera_V / Camera_H at (0, 1.53, 0.99), FOV 75, looks down +Z toward card
//   - No lights (LYP_FX/Card is Unlit, all "lighting" is faked by cubemap+ramp+Fresnel)
//   - No reflection probe attached (Card.shader doesn't sample _ReflectionProbe)
//
// We use the same vertical/horizontal split convention as Film. ChouKa_001 keeps
// the same position for both V and H cameras, which means there is no preserveHorizontalFov
// adjustment — but we still expose both so the runtime can pick by orientation.
//
// The Web inspection camera uses a narrower FOV and a matched farther distance.
// This keeps the frontal framing while reducing the near-side enlargement when
// users rotate a card toward its edge.
export const CARD_CAMERA_V: CardBagCameraScene = {
  fovDegrees: 45,
  nearClip: 0.01,
  farClip: 5000,
  rotationDegrees: new Vector3(0, 0, 0),
  position: new Vector3(0, 1.53, -0.04),
  // ChouKa_001 uses a single camera position for both orientations and lets
  // Unity's vertical-FOV camera behave naturally. Preserve horizontal FOV would
  // crop/zoom the portrait view away from the in-editor reference screenshot.
  preserveHorizontalFov: false
};

export const CARD_CAMERA_H: CardBagCameraScene = {
  fovDegrees: 45,
  nearClip: 0.01,
  farClip: 5000,
  rotationDegrees: new Vector3(0, 0, 0),
  position: new Vector3(0, 1.53, -0.04)
};

export const CARD_SCENE = {
  renderSettings: {
    ambientIntensity: 0,
    // Card.shader does not sample the reflection probe, but the runtime still
    // wants an intensity value. Use the standard probe_002 default so CardMid
    // (LYP_FX/CardBag) gets reasonable indirect-spec when its preset opts in.
    reflectionIntensity: UNITY_PRE_REFLECTION_PROBE_002.intensityMultiplier
  },
  camera: CARD_CAMERA_V,
  card: {
    position: new Vector3(0, 1.53, 2.2),
    localEulerDegrees: new Vector3(0, 0, 0),
    importScale: 0.01
  },
  autoRotate: {
    initialYawDegrees: 0
  },
  // Turntable gesture already does objectYaw -= dx, so a right-drag produces a
  // negative yaw (rotates the card to the left, like dragging a physical object).
  // Keep drag direction consistent with the other categories.
  invertYaw: false
} as const;

// ChouKa_001 has no lights. The viewer runtime requires at least one
// directional light to be wired into the material system, so we declare a
// near-zero placeholder. Card.shader is Unlit and ignores these uniforms;
// CardBag (Mid slot, Step 3 fallback for all three) sees them but at
// intensity 0 they contribute nothing — the cubemap-driven specular still
// shows up on its own once Steps 4-7 land.
//
// During Step 3 these are nudged just above zero so the all-cardbag fallback
// produces a recognisable image. Once the dedicated src/card/ port replaces
// the Face and Back slots, drop these to 0.
export const CARD_LIGHTS = {
  directionalKey: {
    position: new Vector3(0, 3, 2),
    eulerHintDegrees: new Vector3(0, 0, 0),
    direction: new Vector3(0.3, -0.7, 0.65),
    color: new Color3(1, 1, 1),
    intensity: 0.01
  },
  directionalViolet: {
    position: new Vector3(0, 3, 2),
    eulerHintDegrees: new Vector3(0, 0, 0),
    direction: new Vector3(-0.6, 0.4, 0.7),
    color: new Color3(0.78, 0.85, 1),
    intensity: 0.01
  },
  directionalFill: {
    position: new Vector3(0, 3, 2),
    eulerHintDegrees: new Vector3(0, 0, 0),
    direction: new Vector3(0, -1, 0),
    color: new Color3(1, 1, 1),
    intensity: 0.005
  }
} as const;
