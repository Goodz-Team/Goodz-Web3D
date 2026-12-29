import { assetUrl } from "../assetUrl";
import type { EnamelPinCategory } from "./types";

export type {
  EnamelPinCategory,
  EnamelPinItem,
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
      id: "demo-enamel-brooch-nmcn",
      name: "蓝珐琅镀金胸针 · 别针扣",
      code: "ENM-BROOCH-AU",
      thumbnailUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/nmcn-brooch-thumb.png`),
      broochMeshUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/nmcn-brooch.bin`),
      broochReliefTextureUrl: assetUrl(`${DEMO_ENAMEL_ROOT}/nmcn-brooch-relief.png`)
    }
  ]
};
