import { assetUrl } from "../assetUrl";
import type { EnamelPinCategory } from "./types";

export type {
  EnamelPinCategory,
  EnamelPinItem,
  EnamelPinShaderStyle,
  EnamelPinSharedAssets
} from "./types";

const SHARED_ENAMEL_ROOT = "assets/enamel-pin/shared";
const DEMO_ENAMEL_ROOT = "assets/demo/enamel-pin";

export const ENAMEL_PIN_CATEGORY: EnamelPinCategory = {
  id: "enamel_pin",
  name: "金属徽章",
  sharedAssets: {
    textures: {
      reflectionProbeUrl: assetUrl(`${SHARED_ENAMEL_ROOT}/textures/ReflectionProbe_BroochStudio.exr`),
      broochSandNormalUrl: assetUrl(`${SHARED_ENAMEL_ROOT}/textures/brooch-sand-normal.png`),
      broochSandSparkleUrl: assetUrl(`${SHARED_ENAMEL_ROOT}/textures/brooch-sand-sparkle.png`)
    }
  },
  items: [
    {
      id: "demo-enamel-brooch-moon-tides",
      name: "星月轨迹 · 蓝珐琅镀金胸针",
      code: "ENM-MOON-TIDES",
      thumbnailUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/moon-tides-thumb.png`),
      broochMeshUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/moon-tides.bin`),
      broochReliefTextureUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/moon-tides-relief.png`)
    },
    {
      id: "demo-enamel-badge-yuzu-tanuki",
      name: "柚子狸猫 · 烤漆金属徽章",
      code: "ENM-YUZU-TANUKI",
      thumbnailUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/yuzu-tanuki-thumb.png`),
      broochMeshUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/yuzu-tanuki.bin`),
      broochReliefTextureUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/yuzu-tanuki-shade.png`),
      enamelNormalTextureUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/yuzu-tanuki-normal.png`),
      stampNormalTextureUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/yuzu-tanuki-stamp.png`),
      shaderStyle: "baked-enamel-edge"
    },
    {
      id: "demo-enamel-badge-plique-a-jour",
      name: "空窗珐琅 · 彩色花窗金属徽章",
      code: "ENM-PLIQUE-AJOUR",
      thumbnailUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/plique-a-jour-thumb.png`),
      broochMeshUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/plique-a-jour.bin`),
      pliqueInkTextureUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/plique-a-jour-ink.webp`),
      pliqueFrontTextureUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/plique-a-jour-front.webp`),
      pliqueBackTextureUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/plique-a-jour-back.webp`),
      pliqueDataTextureUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/plique-a-jour-data.webp`),
      pliqueGlassTextureUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/plique-a-jour-glass.webp`),
      pliqueConfig: {
        unitsPerBlenderUnit: 165,
        uvSpan: [520, 740],
        halfThickness: 10,
        heightDecode: [255 / 13.75, -5],
        windowPlanes: [6.5, 11.79],
        reliefBounds: [9.2, -6.2],
        clutches: [
          { x: 0, y: 288, radius: 43 },
          { x: 0, y: -51, radius: 43 }
        ],
        backlightPower: 1,
        lampPosition: 0
      },
      shaderStyle: "plique-a-jour"
    },
    {
      id: "demo-enamel-keychain-ice-rabbit",
      name: "冰蓝灵兔 · 空窗珐琅钥匙链",
      code: "ENM-ICE-RABBIT",
      thumbnailUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/ice-rabbit-thumb.png`),
      broochMeshUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/ice-rabbit.bin`),
      reflectionProbeUrl: assetUrl(`${SHARED_ENAMEL_ROOT}/textures/ReflectionProbe_FeatherWashiStudio.exr`),
      charmOpticalTextureUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/ice-rabbit-optical.webp`),
      charmSecondaryOpticalTextureUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/ice-rabbit-wing.webp`),
      charmConfig: {
        unitsPerBlenderUnit: 270,
        modelCenter: [-91, 344, 0],
        refExtent: 1310,
        metalColor: [0.997, 0.51, 0.093],
        pearlColor: [0.96, 0.97, 0.98],
        backlightPower: 1,
        gleamStrength: 1,
        clarity: 0,
        primaryEnamel: {
          uvSpan: [560, 560],
          uvCenter: [0, 0],
          mapRotationRad: -0.21822998773,
          restOrigin: [-52.5, 199.5],
          posedOrigin: [-91.0, 194.9173456034],
          halfThickness: 7.08,
          ior: 1.52,
          lightTint: [0.78, 0.996, 1.0],
          deepTint: [0.21, 0.827, 0.965],
          fillTint: [0.1602, 0.2878, 0.3212],
          deepFillTint: [0.018, 0.2402, 0.3148],
          hasDensityAlpha: true
        },
        secondaryEnamel: {
          uvSpan: [560, 560],
          uvCenter: [72, 418],
          mapRotationRad: 0.02978826494,
          restOrigin: [-38.0, 506.0],
          posedOrigin: [-38.0, 506.0],
          halfThickness: 7.08,
          ior: 1.52,
          lightTint: [0.883, 0.936, 0.972],
          deepTint: [0.623, 0.838, 0.985],
          fillTint: [0.226, 0.286, 0.344],
          deepFillTint: [0.226, 0.286, 0.344],
          hasDensityAlpha: true
        },
        beads: {
          items: [
            { center: [-91.0, 425.68670508, 0], radius: 49.2 },
            { center: [-91.0, 326.223143913, 0], radius: 49.2 }
          ],
          boreRadius: 3.24,
          pinRadius: 2.28,
          ior: 1.49,
          lightTint: [0.55, 0.962, 1.0],
          deepTint: [0.197, 0.821, 0.979],
          scatterTint: [0.095, 0.268, 0.32]
        },
        bell: {
          center: [-144.541798942, 503.039668911, 28.726596569],
          innerRadius: 40.1,
          latheAxis: [0.857793185, 0.446859049, -0.253983939],
          tint: [0.955, 0.964, 0.976]
        },
        cord: {
          primaryColor: [0.012, 0.61, 0.82],
          secondaryColor: [0.055, 0.89, 1.04],
          sheenColor: [0.38, 0.72, 0.8],
          weaveScale: 1
        },
        backdrop: {
          mode: "studio-paper",
          lightColor: [0.974, 0.955, 0.922],
          edgeColor: [0.934, 0.909, 0.869],
          grainStrength: 0.016
        }
      },
      shaderStyle: "enamel-charm"
    }
  ]
};
