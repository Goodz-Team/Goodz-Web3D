import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { UNITY_PRE_REFLECTION_PROBE_002 } from "../../rendering/reflectionProbe";

// Camera/object keep the normal badge baseline for shared back-material highlights;
// the camera z follows the current Badge_ChouKa_UGC.unity scene.
export const UGC_BADGE_SCENE = {
  renderSettings: {
    ambientIntensity: 0,
    reflectionIntensity: UNITY_PRE_REFLECTION_PROBE_002.intensityMultiplier,
    environmentReflectionColor: new Color3(0.5, 0.5, 0.5),
    // Mat_Cubemap_Blur_Forest_002 has _Exposure=1.35, but Unity's empty Skybox/Cubemap
    // resolves to a dimmer default SpecCube than a literal solid 0.5 cubemap.
    environmentReflectionIntensity: 0.58
  },
  camera: {
    fovDegrees: 65,
    nearClip: 0.01,
    farClip: 5000,
    rotationDegrees: new Vector3(0, 0, 0),
    position: new Vector3(0, 1.73, 1.09)
  },
  object: {
    position: new Vector3(-0.027139187, 1.7432609, 2.3855066),
    localEulerDegrees: new Vector3(0, 0, 0),
    importScale: 1
  },
  autoRotate: {
    initialYawDegrees: 0
  }
} as const;

export const UGC_BADGE_LIGHTS = {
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
    intensity: 0.0049
  },
  directionalViolet: {
    position: new Vector3(0, 3.7, 2.16),
    eulerHintDegrees: new Vector3(36, -43, 0),
    direction: new Vector3(-0.551748, -0.587785, 0.591678),
    color: new Color3(0.88235295, 0.7882353, 1),
    intensity: 0.0048
  }
} as const;
