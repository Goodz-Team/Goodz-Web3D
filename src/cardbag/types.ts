import type { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { RawCubeTexture } from "@babylonjs/core/Materials/Textures/rawCubeTexture";
import type { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Nullable } from "@babylonjs/core/types";
import type { UnityPostRuntimeState } from "../rendering/postProcessing";
import type { UnityCardBagShadowBinding } from "../rendering/unityShadows";
import type { CardBagBackSurfaceMode, CardBagFrontSurfaceMode } from "./materialOptions";
import type { ImageCubemapOptions } from "../rendering/cubemap/types";

export type UnityCardBagLightConfig = {
  direction: Vector3;
  color: Color3;
  intensity: number;
};

export type UnityCardBagDirectionalShadowSource = "none" | "primary" | "secondary";

export type UnityCardBagDirectionalShadowSources = {
  key: UnityCardBagDirectionalShadowSource;
  violet: UnityCardBagDirectionalShadowSource;
  fill: UnityCardBagDirectionalShadowSource;
};

export type UnityCardBagFrontConfig = {
  color: Color3;
  cullMode?: 0 | 2;
  saturation: number;
  contrast: number;
  normalPower: number;
  specularPower: number;
  roughnessPower: number;
  laser: {
    power: number;
    saturation: number;
    contrast: number;
  };
  laser02: {
    maskContrast: number;
    distortTexST: Vector3;
    distortTexOffset?: Vector2;
    distortTexContrast: number;
    distortTexPower: number;
    normalMapST: Vector3;
    normalMapOffset?: Vector2;
    normalPower: number;
    contrast: number;
    clamp: number;
    saturation: number;
    power: number;
    color: Color3;
    reflectionScale?: number;
    laserType: number;
    lerp: number;
    mainLerp: number;
    specularMaskPower: number;
    distortMask: number;
    endSaturation: number;
    flip: number;
  };
  hotStamping?: {
    enabled: boolean;
    distortTexST: Vector2;
    distortScale: number;
    useGeometryNormal?: boolean;
    normalLerp?: number;
    normalPower?: number;
    normalPowerIn?: number;
    smoothness: number;
    cubeRotator: number;
    cubePower: number;
    cubeSaturation: number;
    cubeContrast: number;
  };
};

export type UnityCardBagFakeLightConfig = {
  color: Color3;
  lerp: number;
  rotationAxis: Vector3;
  rotator: number;
  cycle: number;
  point: Vector3;
  smooth: number;
};

export type UnityCardBagBackConfig = {
  color: Color3;
  cullMode?: 0 | 2;
  saturation: number;
  normalPower: number;
  specularPower: number;
  roughnessPower: number;
  normalTexST: {
    scale: Vector2;
    offset: Vector2;
  };
  laser: {
    power: number;
    saturation: number;
    contrast: number;
  };
  mainAddTextureEnabled?: boolean;
  fakeLight?: UnityCardBagFakeLightConfig;
};

export type UnityCardBagHardwareConfig = {
  color: Color3;
  cullMode?: 0 | 2;
  saturation: number;
  contrast: number;
  normalPower: number;
  specularPower: number;
  roughnessPower: number;
  normalTexST: {
    scale: Vector2;
    offset: Vector2;
  };
  laser: {
    power: number;
    saturation: number;
    contrast: number;
    cubemap?: "frontLaser" | "generatedEnvironment";
  };
  multipleTex?: "frontMultiple" | "unityDefaultWhite";
  baseTexture?: "backBase" | "black";
  normalTexture?: "hardware" | "back";
  fakeLight?: UnityCardBagFakeLightConfig;
  reflectionProbeDirection?: "runtime" | "raw" | "unityGenerated";
  laser02Power: number;
  /** Optional albedo/base texture for hardware slots that need a printed decal (e.g. a bag seal sticker). */
  baseTextureUrl?: string;
};

export type UnityCardBagHardwareMaterialSlot = {
  materialNameIncludes: string;
  materialName: string;
  config: UnityCardBagHardwareConfig;
};

export type UnityCardBagCoreMaterialAssets = {
  frontTexture: string;
  primaryLaserMaskTexture?: string;
  laserMaskTexture?: string;
  laserMaskTextureSrgbMipMaps?: boolean;
  laserDistortTexture: string;
  laserNormalTexture: string;
  laserNormalTextureMipMaps?: boolean;
  laserEnvTexture: string;
  laserEnvCubemapOptions?: Partial<ImageCubemapOptions>;
  frontNormalTexture: string;
  frontMultipleTexture: string;
  frontLaserCubemap: string;
  frontHotStampingMaskTexture?: string;
  frontHotStampingNormalTexture?: string;
  frontHotStampingDistortTexture?: string;
  frontHotStampingCubemap?: string;
  frontHotStampingCubemapOptions?: Partial<ImageCubemapOptions>;
  hardwareNormalTexture: string;
};

export type UnityCardBagBackMaterialAssets = {
  backBaseTexture: string;
  backAddTexture?: string;
  backNormalTexture: string;
  backMultipleTexture: string;
};

export type UnityCardBagMaterialAssets =
  UnityCardBagCoreMaterialAssets & UnityCardBagBackMaterialAssets;

type UnityCardBagCommonMaterialOptions = {
  assets: UnityCardBagCoreMaterialAssets;
  reflectionProbeEnabled: boolean;
  reflectionIntensity: number;
  reflectionTexture?: RawCubeTexture | null;
  reflectionMipScale: number;
  reflectionMipBias: number;
  reflectionSeamSmoothness: number;
  reflectionCubeSize: number;
  reflectionLodGenerationScale: number;
  reflectionDirectionTransform: "raw" | "unityGenerated";
  reflectionSrgbDecode: boolean;
  environmentReflectionColor?: Color3;
  environmentReflectionIntensity?: number;
  directionalKey: UnityCardBagLightConfig;
  directionalViolet: UnityCardBagLightConfig;
  directionalFill?: UnityCardBagLightConfig;
  directionalShadowSources?: Partial<UnityCardBagDirectionalShadowSources>;
  shadows?: UnityCardBagShadowBinding;
  postProcessing: UnityPostRuntimeState;
  frontConfig: UnityCardBagFrontConfig;
  frontLaserMaskLayerEnabled: boolean;
  onFrontLaserMaskLayerReady?: (setEnabled: (enabled: boolean) => void) => void;
  /** 置 "external" 时跳过 CardBag 正面材质(由外部材质系统接管 CardFace 槽,如 Card_Lit 卡面) */
  frontSurfaceMode?: CardBagFrontSurfaceMode;
  semanticSurfaceBindingEnabled?: boolean;
  pinConfig?: UnityCardBagHardwareConfig;
  smoothConfig?: UnityCardBagHardwareConfig;
  hardwareMaterialSlots?: readonly UnityCardBagHardwareMaterialSlot[];
  frontBaseTextureLimits?: {
    frontMaxEdge?: number;
    maskMaxEdge?: number;
  };
};

export type UnityCardBagMaterialOptions =
  | (UnityCardBagCommonMaterialOptions & {
      assets: UnityCardBagMaterialAssets;
      backSurfaceMode?: Extract<CardBagBackSurfaceMode, "cardBag">;
      backConfig: UnityCardBagBackConfig;
    })
  | (UnityCardBagCommonMaterialOptions & {
      assets: UnityCardBagCoreMaterialAssets;
      backSurfaceMode: Extract<CardBagBackSurfaceMode, "external">;
      backConfig?: never;
    });

export type UnityCardBagMaterialSystem = {
  createFrontBaseTexture: () => Promise<Nullable<Texture>>;
  tuneMeshes: (meshes: AbstractMesh[], frontBaseTexture: Nullable<Texture>) => void;
  update: (cameraPosition: Vector3) => void;
};
