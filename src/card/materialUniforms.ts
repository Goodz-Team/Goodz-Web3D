import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";
import type { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { UnityPostRuntimeState } from "../rendering/postProcessing";
import type {
  CardCoatingConfig,
  CardFresnelConfig,
  CardGlossOilConfig,
  CardHotStampingConfig,
  CardLaserConfig,
  CardLightRampConfig,
  CardRefPatternConfig,
  CardSurfaceConfig,
  CardTexST
} from "./types";

// `_FooBar_ST` packs (scaleX, scaleY, offsetX, offsetY) into a vec4.
function setSt(material: ShaderMaterial, name: string, value: CardTexST) {
  material.setVector4(
    name,
    new Vector4(value.scale.x, value.scale.y, value.offset.x, value.offset.y)
  );
}

function setBool(material: ShaderMaterial, name: string, value: boolean) {
  material.setFloat(name, value ? 1 : 0);
}

// ----------------------------------------------------------------------------
// Stage 1 — main texture, hot-stamping reservation. Per-slot _Color +
// _MainTex_ST + _NormalMap_ST + master normal power.
// ----------------------------------------------------------------------------
export function applyCardSurfaceUniforms(material: ShaderMaterial, config: CardSurfaceConfig) {
  material.setColor3("mainColor", config.color);
  setSt(material, "mainTexST", config.mainTexST);
  setSt(material, "normalMapST", config.normalMapST);
  material.setFloat("normalPower", config.normalPower);

  setSt(material, "hotStampingMaskTexST", config.hotStamping.maskTexST);
  setBool(material, "hotStampingEnabled", config.hotStamping.enabled);
}

// ----------------------------------------------------------------------------
// Stage 21 / 24 — composition globals.
// ----------------------------------------------------------------------------
export function applyCardCompositionUniforms(
  material: ShaderMaterial,
  config: CardSurfaceConfig,
  postProcessing: Pick<UnityPostRuntimeState, "linearOutputActive">
) {
  material.setColor3("lightColor", config.lightColor);
  material.setFloat("allLightPower", config.allLightPower);
  material.setFloat("defaultLightPower", config.defaultLightPower);
  material.setFloat("lightMainLerp", config.lightMainLerp);
  material.setFloat("outputLinear", postProcessing.linearOutputActive ? 1 : 0);
}

// ----------------------------------------------------------------------------
// Stage 2 — laser-area main modulation.
// (Mostly stays at 0 for the YueBo Face preset, but exposed here so Step 5
// can hook the rest of the laser stages on top.)
// ----------------------------------------------------------------------------
export function applyCardLaserMaskUniforms(material: ShaderMaterial, laser: CardLaserConfig, laserMaskST: CardTexST) {
  setSt(material, "laserMaskTexST", laserMaskST);
  material.setFloat("laserMainLerp", laser.mainLerp);
}

// ----------------------------------------------------------------------------
// Stages 3-19 — laser cubemap, distortion, ramps. Step 5 implements the math;
// for now we just publish the parameters so the uniforms stay live.
// ----------------------------------------------------------------------------
export function applyCardLaserUniforms(material: ShaderMaterial, laser: CardLaserConfig) {
  material.setFloat("laserCubeRotator", laser.cubeRotator);
  material.setFloat("laserNormalPower", laser.normalPower);
  setSt(material, "laserNormalMapST", laser.normalMapST);
  material.setFloat("laserDistortScale", laser.distortScale);
  setBool(material, "laserDistortCoating", laser.distortCoating);
  setSt(material, "laserDistortTexST", laser.distortTexST);
  material.setFloat("laserSaturation", laser.saturation);
  material.setFloat("laserContrast", laser.contrast);
  setSt(material, "laserTex02RampST", laser.tex02RampST);
  material.setVector2("laserRampPivot", laser.rampPivot);
  material.setFloat("laserRampScale", laser.rampScale);
  material.setFloat("laserPower", laser.power);
  material.setColor3("laserColor", laser.color);
  material.setColor3("laserColor02", laser.color02);
  material.setFloat("laserTex02Lerp", laser.tex02Lerp);
  material.setFloat("laserLightLerp", laser.lightLerp);
  material.setFloat("laserLerp", laser.lerp);
}

export function applyCardRampUniforms(material: ShaderMaterial, ramp: CardLightRampConfig) {
  material.setVector2("lightRampPivot", ramp.pivot);
  material.setFloat("rampAngle", ramp.rampAngleDegrees);
  material.setFloat("lightRampScale", ramp.scale);
  material.setFloat("defaultDistortScaleGloss", ramp.defaultDistortScaleGloss);
}

export function applyCardFresnelUniforms(material: ShaderMaterial, fresnel: CardFresnelConfig) {
  setBool(material, "fresnelEnabled", fresnel.enabled);
  material.setFloat("fresnelPower", fresnel.power);
  material.setFloat("fresnelRange", fresnel.range);
  material.setFloat("fresnelRangeSub", fresnel.rangeSub);
  material.setFloat("fresnelSoft", fresnel.soft);
  material.setFloat("fresnelSoftSub", fresnel.softSub);
}

export function applyCardGlossOilUniforms(material: ShaderMaterial, glossOil: CardGlossOilConfig) {
  setBool(material, "glossOilEnabled", glossOil.enabled);
  material.setFloat("glossOilPower", glossOil.power);
  setSt(material, "glossOilMaskTexST", glossOil.maskTexST);
  setSt(material, "glossOilDistortTexST", glossOil.distortTexST);
  material.setFloat("glossOilDistortScale", glossOil.distortScale);
}

export function applyCardCoatingUniforms(material: ShaderMaterial, coating: CardCoatingConfig) {
  setBool(material, "coatingEnabled", coating.enabled);
  material.setFloat("coatingPower", coating.power);
  setSt(material, "coatingMaskTexST", coating.maskTexST);
  setSt(material, "coatingDistortTexST", coating.distortTexST);
  material.setFloat("coatingDistortScale", coating.distortScale);
}

export function applyCardHotStampingUniforms(material: ShaderMaterial, hot: CardHotStampingConfig) {
  setBool(material, "hotStampingEnabled", hot.enabled);
  material.setFloat("hotStampingPower", hot.power);
  material.setColor3("hotStampingColor", hot.color);
  setSt(material, "hotStampingMaskTexST", hot.maskTexST);
  setSt(material, "hotStampingDistortTexST", hot.distortTexST);
  material.setFloat("hotStampingDistortScale", hot.distortScale);
  // Cube reflection block.
  material.setColor3("hotStampingCubeColor", hot.cube.color);
  material.setFloat("hotStampingCubePower", hot.cube.power);
  material.setFloat("hotStampingCubeSaturation", hot.cube.saturation);
  material.setFloat("hotStampingCubeContrast", hot.cube.contrast);
  material.setFloat("hotStampingCubeNormalPower", hot.cube.normalPower);
  material.setFloat("hotStampingCubeLightLerp", hot.cube.lightLerp);
}

export function applyCardRefPatternUniforms(material: ShaderMaterial, ref: CardRefPatternConfig) {
  setBool(material, "refPatternEnabled", ref.enabled);
  setSt(material, "refPatternNormalST", ref.normalST);
  setSt(material, "refPatternMaskTexST", ref.maskTexST);
  material.setFloat("refPatternNormalPower", ref.normalPower);
  material.setFloat("refPatternRotator", ref.rotator);
  material.setFloat("refPatternCycle", ref.cycle);
  material.setFloat("refPatternSmooth", ref.smooth);
  material.setFloat("refPatternLaserPower", ref.laserPower);
  material.setFloat("refPatternPower", ref.power);
  material.setVector3("refPatternRotationAxis", ref.rotationAxis);
  material.setVector3("refPatternPoint", ref.point);
  material.setFloat("refPatternLightLerp", ref.lightLerp);
}

export function applyCardLightRampTexST(material: ShaderMaterial, st: CardTexST) {
  setSt(material, "lightRampTexST", st);
}

// Ensure every uniform consumed by the shader has a value, even when the
// preset doesn't set it. Used for slots whose Inspector left a property at
// the shader's default zero.
export function applyCardZeroDefaults(material: ShaderMaterial) {
  material.setFloat("normalOffset", 0);
  material.setVector3("cameraPosition", new Vector3(0, 0, 0));
  material.setColor3("hotStampingCubeColor", new Color3(1, 1, 1));
  material.setColor3("laserColor", new Color3(1, 1, 1));
  material.setColor3("laserColor02", new Color3(1, 1, 1));
  material.setColor3("hotStampingColor", new Color3(1, 1, 1));
  material.setFloat("_debugMode", 0);
}

// Real-time URL overrides for shader tuning. Any listed float uniform can be
// adjusted without a rebuild via ?laserPower=10&hotStampingCubePower=3 etc.
export function applyCardUrlOverrides(material: ShaderMaterial) {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  const floatUniforms = [
    "laserPower",
    "laserSaturation",
    "hotStampingPower",
    "hotStampingCubePower",
    "hotStampingCubeSaturation",
    "allLightPower",
    "coatingPower",
    "glossOilPower",
    "defaultLightPower"
  ];
  for (const name of floatUniforms) {
    const value = params.get(name);
    if (value !== null) {
      material.setFloat(name, Number.parseFloat(value));
    }
  }
}

export function applyCardDebugMode(material: ShaderMaterial, mode: number) {
  material.setFloat("_debugMode", mode);
}

// Global debug override — set window.__cardDebug = <mode> from browser console.
declare global {
  interface Window { __cardDebug?: number; }
}
export function getGlobalCardDebugOverride(): number | undefined {
  return typeof window !== "undefined" ? window.__cardDebug : undefined;
}
