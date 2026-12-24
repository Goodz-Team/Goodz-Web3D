import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type {
  UnityCardBagBackConfig,
  UnityCardBagFrontConfig,
  UnityCardBagHardwareConfig
} from "../../cardbag/materialSystem";
import type { CardSurfaceConfig } from "../../card";
import {
  CARD_BACK_002_SHADER,
  CARD_FACE_5_YUE_BO_SHADER,
  CARD_BACK_PRESETS as GENERATED_BACK_PRESETS,
  CARD_FACE_PRESETS as GENERATED_FACE_PRESETS
} from "./unityMaterialPresets";

// Disabled mask layer (Card.shader's _LaserMaskTex02 is not used in 5_YueBo).
const DISABLED_MASK_LAYER: UnityCardBagFrontConfig["laser02"] = {
  maskContrast: 1,
  distortTexST: new Vector3(1, 1, 0),
  distortTexContrast: 1,
  distortTexPower: 0,
  normalMapST: new Vector3(1, 1, 0),
  normalPower: 0,
  contrast: 1,
  clamp: 0.1,
  saturation: 1,
  power: 0,
  color: new Color3(1, 1, 1),
  laserType: 0,
  lerp: 0.98,
  mainLerp: 0,
  specularMaskPower: 0,
  distortMask: 0,
  endSaturation: 1,
  flip: 0
};

/**
 * UNITY_CARD_FACE — Step 3 placeholder driven by the cardbag shader.
 *
 * For Step 3 the Face slot is rendered with the existing CardBag port so the
 * scene shows something visible while the dedicated Card shader (Steps 4-7)
 * is being built. The numbers below are best-effort approximations from
 * Mat_CardFace_5_YueBo.mat (LYP_FX/Card) reduced to the CardBag shader's
 * narrower parameter set; once src/card/ ships, viewer.ts will route the
 * Face slot to the real Card port and this preset becomes unused.
 *
 * Source preset: Mat_CardFace_5_YueBo (LYP_FX/Card)
 */
export const UNITY_CARD_FACE: UnityCardBagFrontConfig = {
  // _Color from .mat is (1,1,1,1). CardBag treats color as HDR-ish multiplier.
  color: new Color3(1, 1, 1),
  saturation: 1,
  contrast: 1,
  normalPower: -1,        // _NormalPower
  specularPower: 0.05,    // _SpecularPower (Mat_CardFace_5_YueBo lacks this; use 0.05)
  roughnessPower: 0.52,   // _RoughnessPower
  laser: {
    power: 20,            // _LaserPower
    saturation: 0.5,        // _LaserSaturation
    contrast: 2           // _LaserContrast
  },
  laser02: DISABLED_MASK_LAYER,
  hotStamping: {
    enabled: true,
    distortTexST: new Vector2(1, 1),
    distortScale: 0,
    normalLerp: 0.5,
    normalPower: 0.08,    // _HotStampingCubeNormalPower
    normalPowerIn: 0,
    smoothness: 0.9,
    cubeRotator: 0,
    cubePower: 4.2,       // _HotStampingCubePower
    cubeSaturation: 0.85, // _HotStampingCubeSaturation
    cubeContrast: 1.3     // _HotStampingCubeContrast
  }
};

/**
 * UNITY_CARD_BACK — Step 3 placeholder for the cardbag shader.
 *
 * Source preset: Mat_CardBack_002
 */
export const UNITY_CARD_BACK: UnityCardBagBackConfig = {
  color: new Color3(1, 1, 1),
  saturation: 2,            // _LaserSaturation=2 used as proxy
  normalPower: -0.2,        // _NormalPower
  specularPower: 0.3,       // _SpecularPower
  roughnessPower: 0.51,     // _RoughnessPower
  normalTexST: {
    scale: new Vector2(1, 1),
    offset: new Vector2(0, 0)
  },
  laser: {
    power: 0.2,             // _LaserPower
    saturation: 2,          // _LaserSaturation
    contrast: 1.5           // _LaserContrast
  }
};

/**
 * UNITY_CARD_MID — uses CardBag shader as the actual material (Mid is LYP_FX/CardBag).
 *
 * The Mat_CardMid_002.mat preset has _Color=(2.67, 2.67, 2.67) HDR; we keep
 * that here as a CardBag hardware-slot config. Keys map to CardBag's
 * smaller hardware-config schema (which is still richer than the back config).
 *
 * Source preset: Mat_CardMid_002
 */
export const UNITY_CARD_MID: UnityCardBagHardwareConfig = {
  color: new Color3(2.670157, 2.670157, 2.670157),
  saturation: 1,
  contrast: 1,
  normalPower: 0,           // _NormalPower=0
  specularPower: 0.5,       // _SpecularPower=0.5
  roughnessPower: 0,        // _RoughnessPower=0
  normalTexST: {
    scale: new Vector2(1, 1),
    offset: new Vector2(0, 0)
  },
  laser: {
    power: 0,               // _LaserPower=0 in Mid; primary laser disabled
    saturation: 1,
    contrast: 1,
    cubemap: "generatedEnvironment"
  },
  multipleTex: "frontMultiple",
  baseTexture: "black",
  reflectionProbeDirection: "runtime",
  laser02Power: 0
};

/** Card has no Laser02 mask layer wired through cardbag — keep disabled. */
export const UNITY_CARD_FRONT_LASER_MASK_LAYER_ENABLED = false;

// ---------------------------------------------------------------------------
// Card-shader-typed presets. Face/Back presets are auto-extracted from Unity
// .mat files by scripts/extract-card-material-presets.cjs. The default aliases
// point to the original 5_YueBo face and CardBack_002 presets for backward
// compatibility.
// ---------------------------------------------------------------------------

export const CARD_FACE_SHADER: CardSurfaceConfig = CARD_FACE_5_YUE_BO_SHADER;
export const CARD_BACK_SHADER: CardSurfaceConfig = CARD_BACK_002_SHADER;

export const CARD_FACE_PRESETS: Record<string, CardSurfaceConfig> = {
  face_default: CARD_FACE_SHADER,
  ...GENERATED_FACE_PRESETS
};

export const CARD_BACK_PRESETS: Record<string, CardSurfaceConfig> = {
  back_default: CARD_BACK_SHADER,
  ...GENERATED_BACK_PRESETS
};
