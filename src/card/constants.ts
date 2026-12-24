// Attribute / uniform / sampler list for the LYP_FX/Card shader port.
//
// Names mirror the GLSL declarations in shaders.ts (which mirror the HLSL
// uniform names in Card.shader). This list is consumed by Babylon's
// ShaderMaterial constructor so each name MUST match exactly what the GLSL
// declares.
//
// The 24-stage frag is being filled in over Steps 4-7. Stages already pulled
// in are commented; everything else is declared up-front so the shader
// compiles cleanly even when a stage's uniform contributes nothing yet.
//
// Reference shader: Unity LYP_FX/Card (Card.shader)

export const UNITY_CARD_ATTRIBUTES = ["position", "normal", "tangent", "uv"] as const;

/** Layer indices for the 7 merged textures inside cardTexArray (sampler2DArray). */
export const CARD_TEX_ARRAY_LAYERS = {
  MAIN: 0,
  NORMAL: 1,
  LASER_NORMAL: 2,
  LASER_MASK: 3,
  GLOSS_OIL_MASK: 4,
  COATING_MASK: 5,
  HOT_STAMPING_MASK: 6,
} as const;

export const UNITY_CARD_UNIFORMS = [
  // Vertex
  "world",
  "worldViewProjection",
  "view",
  "normalOffset",
  // Card root world matrix (Unity GetObjectToWorldMatrix equivalent)
  "cardWorldMatrix",
  // Fragment globals
  "cameraPosition",
  "outputLinear",
  // Stage 1 — Main + HotStamping reservation
  "mainColor",
  "mainTexST",
  "hotStampingMaskTexST",
  "hotStampingEnabled",
  // Stage 2 — Laser-area main modulation
  "laserMaskTexST",
  "laserMainLerp",
  // Stage 3 — Laser cubemap rotation
  "laserCubeRotator",
  // Stage 4 — Laser surface normal
  "laserNormalMapST",
  "laserNormalPower",
  // Stage 6 — Laser distortion
  "laserDistortTexST",
  "coatingDistortTexST",
  "coatingDistortScale",
  "laserDistortCoating",
  "laserDistortScale",
  // Stage 7 — RefPattern parallax foil
  "refPatternEnabled",
  "refPatternNormalST",
  "refPatternMaskTexST",
  "refPatternNormalPower",
  "refPatternPower",
  "refPatternRotationAxis",
  "refPatternPoint",
  "refPatternRotator",
  "refPatternCycle",
  "refPatternSmooth",
  "refPatternLaserPower",
  // Stage 8 — LightRamp triangle wave UV
  "lightRampPivot",
  "rampAngle",
  "lightRampScale",
  // Stage 9 — Surface normal
  "normalMapST",
  "normalPower",
  // Stage 10/18 — LightRamp + GlossOil distort feed
  "glossOilDistortTexST",
  "glossOilDistortScale",
  "lightRampTexST",
  "defaultDistortScaleGloss",
  // Stage 11 — Dual Fresnel
  "fresnelEnabled",
  "fresnelRange",
  "fresnelRangeSub",
  "fresnelPower",
  "fresnelSoft",
  "fresnelSoftSub",
  // Stage 12 — RefPattern × LightRamp × Fresnel
  "refPatternLightLerp",
  // Stages 14-17 — Laser sat/contrast/02 ramp/blend
  "laserSaturation",
  "laserContrast",
  "laserTex02RampST",
  "laserRampPivot",
  "laserRampScale",
  "laserPower",
  "laserColor",
  "laserColor02",
  "laserTex02Lerp",
  // Stage 19/20 — Laser × DefaultRamp + custom multiply
  "laserLightLerp",
  "laserLerp",
  // Stage 21 — Multi-effect summation
  "lightColor",
  "glossOilEnabled",
  "glossOilMaskTexST",
  "glossOilPower",
  "coatingEnabled",
  "coatingMaskTexST",
  "coatingPower",
  "hotStampingDistortTexST",
  "hotStampingDistortScale",
  "hotStampingPower",
  "hotStampingColor",
  "defaultLightPower",
  "allLightPower",
  "lightMainLerp",
  // Stage 22-23 — HotStamping cubemap reflection
  "hotStampingCubeColor",
  "hotStampingCubePower",
  "hotStampingCubeSaturation",
  "hotStampingCubeContrast",
  "hotStampingCubeNormalPower",
  "hotStampingCubeLightLerp",
  // Debug — stage visualization
  "_debugMode"
] as const;

export const UNITY_CARD_SAMPLERS = [
  // TextureArray — 7 textures merged into one sampler2DArray (saves 6 slots)
  "cardTexArray",
  // Remaining independent 2D textures
  "laserDistortTex",
  "coatingDistortTex",
  "lightRampTex",
  "glossOilDistortTex",
  "laserTex02Ramp",
  "hotStampingDistortTex",
  "refPatternNormal",
  "refPatternMaskTex",
  // Cubemaps (2)
  "laserTex",        // CUBE
  "hotStampingCubeMap" // CUBE
  // Final count: 1 array + 9 × 2D + 2 × CUBE = 12 ≤ WebGL2 MAX_TEXTURE_IMAGE_UNITS=16
] as const;
