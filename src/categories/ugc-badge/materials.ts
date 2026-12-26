import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { UnityCardBagFrontConfig } from "../../cardbag/materialSystem";

export {
  UNITY_BADGE_CARD_BACK as UNITY_UGC_BADGE_CARD_BACK,
  UNITY_BADGE_PIN as UNITY_UGC_BADGE_PIN,
  UNITY_BADGE_SMOOTH as UNITY_UGC_BADGE_SMOOTH
} from "../bathi/materials";

export type UgcBadgeFrontMaterialTextureFiles = {
  laserMaskTexture: string;
  laserDistortTexture: string;
  laserNormalTexture: string;
  laserEnvTexture: string;
};

export type UgcBadgeFrontMaterialPreset = {
  id: string;
  code: string;
  unityMaterialName: string;
  textureFiles: UgcBadgeFrontMaterialTextureFiles;
  config: UnityCardBagFrontConfig;
};

type Laser02Options = {
  power: number;
  saturation: number;
  normalPower: number;
  distortTexContrast: number;
  distortMask: number;
  clamp: number;
  mainLerp: number;
  specularMaskPower: number;
  distortScale?: readonly [number, number];
  distortOffset?: readonly [number, number];
  normalScale?: readonly [number, number];
  normalOffset?: readonly [number, number];
};

const BLACK_TEXTURE = "assets/shared/textures/laserTexs/Tex_Eff_Black_001.webp";
const DEFAULT_LASER_CUBEMAP = "assets/shared/textures/laserTexs/Tex_Cubemap_Laser_004.jpg";

function frontTextureFiles(
  laserDistortTexture = BLACK_TEXTURE,
  laserNormalTexture = BLACK_TEXTURE
): UgcBadgeFrontMaterialTextureFiles {
  return {
    laserMaskTexture: BLACK_TEXTURE,
    laserDistortTexture,
    laserNormalTexture,
    laserEnvTexture: DEFAULT_LASER_CUBEMAP
  };
}

function createFrontConfig({
  power,
  saturation,
  normalPower,
  distortTexContrast,
  distortMask,
  clamp,
  mainLerp,
  specularMaskPower,
  distortScale = [1, 1],
  distortOffset = [0, 0],
  normalScale = [1, 1],
  normalOffset = [0, 0]
}: Laser02Options): UnityCardBagFrontConfig {
  return {
    color: new Color3(73.516685, 73.516685, 73.516685),
    saturation: 1,
    contrast: 1,
    normalPower: 1,
    specularPower: 0.015,
    roughnessPower: 0.88,
    laser: {
      power: 1.5,
      saturation: 0.35,
      contrast: 0.3
    },
    laser02: {
      maskContrast: 1.2,
      distortTexST: new Vector3(distortScale[0], distortScale[1], 0),
      distortTexOffset: new Vector2(distortOffset[0], distortOffset[1]),
      distortTexContrast,
      distortTexPower: 0,
      normalMapST: new Vector3(normalScale[0], normalScale[1], 0),
      normalMapOffset: new Vector2(normalOffset[0], normalOffset[1]),
      normalPower,
      contrast: 1,
      clamp,
      saturation,
      power,
      color: new Color3(1, 1, 1),
      laserType: 0,
      lerp: 0.98,
      mainLerp,
      specularMaskPower,
      distortMask,
      endSaturation: 1,
      flip: 1
    }
  };
}

function frontMaterial(
  unityMaterialName: string,
  textureFiles: UgcBadgeFrontMaterialTextureFiles,
  laser02: Laser02Options
): UgcBadgeFrontMaterialPreset {
  return {
    id: unityMaterialName,
    code: unityMaterialName,
    unityMaterialName,
    textureFiles,
    config: createFrontConfig(laser02)
  };
}

// Material preset values for UGC badge laser films.
export const UGC_BADGE_FRONT_MATERIALS: UgcBadgeFrontMaterialPreset[] = [
  frontMaterial(
    "Mat_BadgeFront_001",
    frontTextureFiles("assets/shared/textures/surfaceTexs/Tex_Eff_Noise_014.webp", "assets/shared/textures/surfaceTexs/Tex_Eff_Noise_014.webp"),
    {
      power: 10,
      saturation: 1,
      normalPower: 0.1,
      distortTexContrast: 1,
      distortMask: 0.5,
      clamp: 0.05,
      mainLerp: 0.02,
      specularMaskPower: 0.2,
      distortScale: [3.5, 3.5],
      normalScale: [3.5, 3.5]
    }
  ),
  frontMaterial(
    "Mat_BadgeFront_002",
    frontTextureFiles("assets/shared/textures/laserTexs/Tex_LaserNormal_001.webp", "assets/shared/textures/laserTexs/Tex_LaserNormal_001.webp"),
    {
      power: 8,
      saturation: 1,
      normalPower: 0.2,
      distortTexContrast: 0.8,
      distortMask: 0.3,
      clamp: 0.05,
      mainLerp: 0.04,
      specularMaskPower: 0.2,
      distortScale: [2, 2],
      normalScale: [2, 2]
    }
  ),
  frontMaterial(
    "Mat_BadgeFront_003",
    frontTextureFiles(BLACK_TEXTURE, "assets/shared/textures/bases/Tex_Normal_001.webp"),
    {
      power: 7,
      saturation: 1,
      normalPower: 0.15,
      distortTexContrast: 1,
      distortMask: 0,
      clamp: 0.05,
      mainLerp: 0.04,
      specularMaskPower: 0.2,
      normalScale: [1.1, 1.1],
      normalOffset: [0.5, 0.5]
    }
  ),
  frontMaterial(
    "Mat_BadgeLaserFilm_001",
    frontTextureFiles(BLACK_TEXTURE, "assets/ugc-badge/shared/textures/BadgeLaserFilm/Tex_BadgeLaserFilm_001.webp"),
    {
      power: 7,
      saturation: 1,
      normalPower: 1,
      distortTexContrast: 1,
      distortMask: 0,
      clamp: 0.05,
      mainLerp: 0.04,
      specularMaskPower: 0.1,
      normalScale: [0.2, 0.2],
      normalOffset: [0, 0.59]
    }
  ),
  frontMaterial(
    "Mat_BadgeLaserFilm_002",
    frontTextureFiles(
      "assets/ugc-badge/shared/textures/BadgeLaserFilm/Tex_BadgeLaserFilm_002_001.webp",
      "assets/ugc-badge/shared/textures/BadgeLaserFilm/Tex_BadgeLaserFilm_002_001.webp"
    ),
    {
      power: 17,
      saturation: 0.8,
      normalPower: 0.06,
      distortTexContrast: 1.5,
      distortMask: 1,
      clamp: 0.01,
      mainLerp: 0,
      specularMaskPower: 0.1,
      distortScale: [10, 10],
      normalScale: [10, 10]
    }
  ),
  frontMaterial(
    "Mat_BadgeLaserFilm_003",
    frontTextureFiles(
      "assets/ugc-badge/shared/textures/BadgeLaserFilm/Tex_BadgeLaserFilm_003_001.webp",
      "assets/ugc-badge/shared/textures/BadgeLaserFilm/Tex_BadgeLaserFilm_003.webp"
    ),
    {
      power: 7,
      saturation: 1,
      normalPower: 0.1,
      distortTexContrast: 3,
      distortMask: 1,
      clamp: 0.01,
      mainLerp: 0,
      specularMaskPower: 0.1,
      distortScale: [4, 4],
      normalScale: [4, 4]
    }
  ),
  frontMaterial(
    "Mat_BadgeLaserFilm_004",
    frontTextureFiles(BLACK_TEXTURE, "assets/ugc-badge/shared/textures/BadgeLaserFilm/Tex_BadgeLaserFilm_004.webp"),
    {
      power: 7,
      saturation: 0.7,
      normalPower: 0.1,
      distortTexContrast: 1,
      distortMask: 0,
      clamp: 0.02,
      mainLerp: 0.03,
      specularMaskPower: 0.1,
      distortScale: [10, 10],
      normalScale: [21, 21]
    }
  ),
  frontMaterial(
    "Mat_BadgeLaserFilm_005",
    frontTextureFiles(),
    {
      power: 7,
      saturation: 1,
      normalPower: 0,
      distortTexContrast: 1,
      distortMask: 0,
      clamp: 0.05,
      mainLerp: 0.08,
      specularMaskPower: 0.1
    }
  ),
  frontMaterial(
    "Mat_BadgeLaserFilm_006",
    frontTextureFiles(
      "assets/ugc-badge/shared/textures/BadgeLaserFilm/Tex_BadgeLaserFilm_002_001.webp",
      "assets/ugc-badge/shared/textures/BadgeLaserFilm/Tex_BadgeLaserFilm_002_001.webp"
    ),
    {
      power: 30,
      saturation: 1,
      normalPower: 0.05,
      distortTexContrast: 3,
      distortMask: 1,
      clamp: 0.01,
      mainLerp: 0,
      specularMaskPower: 0.1,
      distortScale: [0.35, 20],
      distortOffset: [0.7, 0],
      normalScale: [0.35, 15]
    }
  ),
  frontMaterial(
    "Mat_BadgeLaserFilm_007",
    frontTextureFiles(
      "assets/ugc-badge/shared/textures/BadgeLaserFilm/Tex_BadgeLaserFilm_007_001_runtime.webp",
      "assets/ugc-badge/shared/textures/BadgeLaserFilm/Tex_BadgeLaserFilm_007_runtime.webp"
    ),
    {
      power: 12,
      saturation: 1,
      normalPower: 0.12,
      distortTexContrast: 3,
      distortMask: 1,
      clamp: 0.01,
      mainLerp: 0.02,
      specularMaskPower: 0.1,
      distortScale: [2, 2],
      distortOffset: [0.1, 0],
      normalScale: [2, 2],
      normalOffset: [0.1, 0]
    }
  ),
  frontMaterial(
    "Mat_BadgeLaserFilm_008",
    frontTextureFiles(
      "assets/ugc-badge/shared/textures/BadgeLaserFilm/Tex_BadgeLaserFilm_008_001.webp",
      "assets/ugc-badge/shared/textures/BadgeLaserFilm/Tex_BadgeLaserFilm_008.webp"
    ),
    {
      power: 27,
      saturation: 0.7,
      normalPower: 0.03,
      distortTexContrast: 1,
      distortMask: 0.98,
      clamp: 0.02,
      mainLerp: 0.02,
      specularMaskPower: 0.1,
      distortScale: [3, 3],
      normalScale: [3, 3]
    }
  ),
  frontMaterial(
    "Mat_BadgeLaserFilm_009",
    frontTextureFiles(
      "assets/ugc-badge/shared/textures/BadgeLaserFilm/Tex_BadgeLaserFilm_009_001.webp",
      "assets/ugc-badge/shared/textures/BadgeLaserFilm/Tex_BadgeLaserFilm_009.webp"
    ),
    {
      power: 22,
      saturation: 0.7,
      normalPower: 0.06,
      distortTexContrast: 1,
      distortMask: 0.97,
      clamp: 0.01,
      mainLerp: 0.02,
      specularMaskPower: 0.1,
      distortScale: [2.5, 2.5],
      normalScale: [2.5, 2.5]
    }
  ),
  frontMaterial(
    "Mat_BadgeLaserFilm_010",
    frontTextureFiles(
      "assets/ugc-badge/shared/textures/BadgeLaserFilm/Tex_BadgeLaserFilm_010_001.webp",
      "assets/ugc-badge/shared/textures/BadgeLaserFilm/Tex_BadgeLaserFilm_010.webp"
    ),
    {
      power: 7,
      saturation: 0.9,
      normalPower: 0.15,
      distortTexContrast: 3,
      distortMask: 1,
      clamp: 0.01,
      mainLerp: 0.02,
      specularMaskPower: 0.1,
      distortScale: [1.5, 1.5],
      normalScale: [1.5, 1.5]
    }
  ),
  frontMaterial(
    "Mat_BadgeLaserFilm_011",
    frontTextureFiles(
      "assets/ugc-badge/shared/textures/BadgeLaserFilm/Tex_BadgeLaserFilm_011_001.webp",
      "assets/ugc-badge/shared/textures/BadgeLaserFilm/Tex_BadgeLaserFilm_011.webp"
    ),
    {
      power: 11,
      saturation: 0.9,
      normalPower: 0.3,
      distortTexContrast: 3,
      distortMask: 1,
      clamp: 0.01,
      mainLerp: 0.02,
      specularMaskPower: 0.1,
      distortScale: [3, 3],
      distortOffset: [-0.2, -0.2],
      normalScale: [3, 3],
      normalOffset: [-0.2, -0.2]
    }
  )
];

export const UNITY_UGC_BADGE_CARD_FRONT = UGC_BADGE_FRONT_MATERIALS[0].config;
export const UNITY_UGC_BADGE_FRONT_LASER_MASK_LAYER_ENABLED = true;
