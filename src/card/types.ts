import type { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Matrix, Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { ImageCubemapMapping } from "../rendering/cubemap/types";
import type { UnityPostRuntimeState } from "../rendering/postProcessing";

// Per-slot Card material configuration. Mirrors the Card.shader Inspector
// parameters from Mat_CardFace_5_YueBo.mat / Mat_CardBack_002.mat.
//
// All ON/OFF toggles map to a Unity material keyword (`_HOTSTAMPING_ON` etc.)
// and are passed to the shader as a 0/1 float to drive `(condition ? a : b)`
// short-circuits in the GLSL.
//
// Default fields are provided so a category preset only has to override the
// values it actually uses. The defaults match the disabled state of every
// effect block in Card.shader (toggle = 0, power = 0, contrast/saturation = 1).

export type CardTexST = {
  scale: Vector2;
  offset: Vector2;
};

export type CardLaserConfig = {
  power: number;
  saturation: number;
  contrast: number;
  cubeRotator: number;
  mainLerp: number;
  lightLerp: number;
  /** Custom multiply blend ratio (Stage 20). 0 = additive, 1 = full multiply. */
  lerp: number;
  /** Stage 4 — Laser surface normal scale. */
  normalPower: number;
  /** Stage 4 — Laser surface normal ST. */
  normalMapST: CardTexST;
  /** Stage 6 — Laser distortion strength. */
  distortScale: number;
  /** Stage 6 — feed coatingDistort instead of laserDistort when true. */
  distortCoating: boolean;
  /** Stage 6 — laser distort tiling. */
  distortTexST: CardTexST;
  /** Stage 16 — second-layer 2D ramp. */
  tex02RampST: CardTexST;
  tex02Lerp: number;
  rampPivot: Vector2;
  rampScale: number;
  color: Color3;
  /** Stage 17 — second-layer color. */
  color02: Color3;
};

export type CardLightRampConfig = {
  pivot: Vector2;
  /** Degrees, applied as Stage 8 rotator. */
  rampAngleDegrees: number;
  scale: number;
  /** Stage 18 default-region distort scale (uses gloss oil distort tex). */
  defaultDistortScaleGloss: number;
};

export type CardCoatingConfig = {
  enabled: boolean;
  power: number;
  /** Stage 6 — coating distort feeds laser distortion when laser.distortCoating=true. */
  distortTexST: CardTexST;
  distortScale: number;
  maskTexST: CardTexST;
};

export type CardGlossOilConfig = {
  enabled: boolean;
  power: number;
  distortTexST: CardTexST;
  distortScale: number;
  maskTexST: CardTexST;
};

export type CardHotStampingConfig = {
  enabled: boolean;
  power: number;
  color: Color3;
  maskTexST: CardTexST;
  distortTexST: CardTexST;
  distortScale: number;
  /** Stage 22-23 — HotStamping cubemap reflection block. */
  cube: {
    color: Color3;
    power: number;
    saturation: number;
    contrast: number;
    /** Stage 22 — uses _NormalMap (main normal) with this power. */
    normalPower: number;
    /** Stage 23 — blend with the default light ramp. */
    lightLerp: number;
  };
};

export type CardFresnelConfig = {
  enabled: boolean;
  power: number;
  range: number;
  rangeSub: number;
  soft: number;
  softSub: number;
};

export type CardRefPatternConfig = {
  enabled: boolean;
  /** Stage 7 — RefPattern normal scale. */
  normalST: CardTexST;
  normalPower: number;
  maskTexST: CardTexST;
  /** Stage 7 — base rotation angle (already multiplied by π in shader). */
  rotator: number;
  /** Stage 7 — view-driven rotation cycle factor. */
  cycle: number;
  /** Stage 7 — circular mask softness. */
  smooth: number;
  /** Stage 7 — laser UV offset power; -1 in 5_YueBo for the negative-driven ramp lerp. */
  laserPower: number;
  /** Stage 7 — rotation axis in tangent space. */
  rotationAxis: Vector3;
  /** Stage 7 — point being rotated. */
  point: Vector3;
  /** Stage 12 — RefPattern × LightRamp × Fresnel blend for laser cubemap UV. */
  lightLerp: number;
  /** Stage 21 — RefPattern additive light contribution power (Unity _RefPatternPower). */
  power: number;
};

export type CardSurfaceConfig = {
  /** _Color (HDR-ish multiplier on the base texture, Stage 1/24). */
  color: Color3;
  /** _MainTex tiling/offset. */
  mainTexST: CardTexST;
  /** _NormalMap tiling/offset (Stage 9). */
  normalMapST: CardTexST;
  /** _NormalPower (Stage 9). */
  normalPower: number;
  /** _AllLightPower master gain on Stage 21. */
  allLightPower: number;
  /** _DefaultLightPower (Stage 21 default region). */
  defaultLightPower: number;
  /** _LightMainLerp — re-mix the main color into the multi-effect total. */
  lightMainLerp: number;
  /** _LightColor (Stage 21 base color before per-effect multipliers). */
  lightColor: Color3;
  laser: CardLaserConfig;
  ramp: CardLightRampConfig;
  fresnel: CardFresnelConfig;
  glossOil: CardGlossOilConfig;
  coating: CardCoatingConfig;
  hotStamping: CardHotStampingConfig;
  refPattern: CardRefPatternConfig;
};

/** Per-item asset URLs consumed by the Card material system. */
export type CardMaterialAssets = {
  // Stage 1
  mainTexture: string;
  hotStampingMaskTexture: string;
  // Stage 2
  laserMaskTexture: string;
  // Stage 4
  laserNormalTexture: string;
  // Stage 6
  laserDistortTexture: string;
  coatingDistortTexture: string;
  // Stage 7
  refPatternNormalTexture: string;
  refPatternMaskTexture: string;
  // Stage 8/10/18
  lightRampTexture: string;
  glossOilDistortTexture: string;
  // Stage 9
  normalTexture: string;
  // Stage 13 — 兼容历史 URL 字段名，实际布局由 laserCubemapLayout 声明。
  laserCubemapEquirect: string;
  laserCubemapLayout: ImageCubemapMapping;
  // Stage 16 — secondary 2D ramp
  laserTex02RampTexture: string;
  // Stage 21
  glossOilMaskTexture: string;
  coatingMaskTexture: string;
  hotStampingDistortTexture: string;
  // Stage 22 — HotStamping cubemap (equirect)
  hotStampingCubemap: string;
};

export type CardSlotMaterial = {
  material: ShaderMaterial;
  config: CardSurfaceConfig;
  assets: CardMaterialAssets;
};

/** URLs for the 7 textures merged into a TextureArray (sampler2DArray). */
export type CardTextureArrayAssets = {
  mainTexture: string;
  normalTexture: string;
  laserNormalTexture: string;
  laserMaskTexture: string;
  glossOilMaskTexture: string;
  coatingMaskTexture: string;
  hotStampingMaskTexture: string;
};

export type CardMaterialSystemOptions = {
  /** Material name to look for inside the GLB sub-mesh material list. */
  materialNameIncludes: string;
  /** Display name for the resulting ShaderMaterial. */
  materialName: string;
  config: CardSurfaceConfig;
  assets: CardMaterialAssets;
  postProcessing: UnityPostRuntimeState;
  /** When provided, the 7 mask/normal/main textures are packed into a TextureArray. */
  cardTextureArrayAssets?: CardTextureArrayAssets;
};

export type CardMaterialSystem = {
  /** Per-slot `ShaderMaterial` plus the config used to build it. */
  slots: CardSlotMaterial[];
  /** Replace matching slot materials on each loaded mesh. */
  bindMeshes: (meshes: AbstractMesh[]) => void;
  /** Per-frame uniform refresh (camera position, animated rotators, etc.). */
  update: (cameraPosition: Vector3, objectWorldMatrix: Matrix) => void;
};
