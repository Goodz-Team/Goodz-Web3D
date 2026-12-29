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
    }
  ]
};
