import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { UNITY_PRE_REFLECTION_PROBE_002_002 } from "../../rendering/reflectionProbe";
import type { BlockItem } from "./catalog";

// Acrylic_UGC 的两组相机跟随预制体，和浏览器横竖屏无关。
export function blockScene(id: BlockItem["id"]) {
  const wide = id === "cube-001";
  return {
    renderSettings: {
      ambientIntensity: 0,
      reflectionIntensity: UNITY_PRE_REFLECTION_PROBE_002_002.intensityMultiplier
    },
    camera: {
      fovDegrees: 30,
      nearClip: 0.01,
      farClip: 5000,
      rotationDegrees: new Vector3(wide ? 20 : 13, 0, 0),
      position: wide ? new Vector3(0, 3, -3.51) : new Vector3(0, 2.07, -2.85)
    },
    object: {
      position: new Vector3(0, wide ? 0.55 : 0.766, 4.3),
      localEulerDegrees: Vector3.Zero(),
      importScale: 1
    },
    autoRotate: { initialYawDegrees: -31 }
  };
}

// Pre_Light_UGCAcrylic 的另一盏白光只照射第 3 层，方砖位于第 0 和第 6 层。
export const BLOCK_LIGHTS = {
  directionalKey: {
    position: new Vector3(0, 3, 2),
    direction: new Vector3(-0.582563, -0.766044, 0.271654),
    // 7000 K 主光，Glass 直接读取线性光色。
    color: new Color3(0.95945674, 0.9547153, 1).toLinearSpace(true),
    intensity: 0.023
  },
  directionalViolet: {
    position: new Vector3(0, 3.7, 2.16),
    direction: new Vector3(0.819152, 0.573576, 0),
    color: new Color3(0.8826304, 0.7877358, 1).toLinearSpace(true),
    intensity: 0.01
  }
};
