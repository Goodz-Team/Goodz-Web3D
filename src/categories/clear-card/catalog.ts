import { assetUrl } from "../assetUrl";
import type { ClearCardCategory } from "./types";

export type {
  ClearCardBackdropPreset,
  ClearCardCategory,
  ClearCardConfig,
  ClearCardEdgeMetalMode,
  ClearCardGlintSpec,
  ClearCardItem,
  ClearCardMetalPalette,
  ClearCardMetalPreset,
  ClearCardPrintMode,
  ClearCardProtectRegion,
  ClearCardRgb,
  ClearCardSharedAssets
} from "./types";

const SHARED_CLEAR_CARD_ROOT = "assets/clear-card/shared";
const DEMO_CLEAR_CARD_ROOT = "assets/demo/clear-card";

export const CLEAR_CARD_CATEGORY: ClearCardCategory = {
  id: "clear_card",
  name: "透卡",
  sharedAssets: {
    models: {
      slabModelUrl: assetUrl(`${SHARED_CLEAR_CARD_ROOT}/models/clear-card-slab.glb`)
    },
    textures: {
      reflectionProbeUrl: assetUrl("assets/enamel-pin/shared/textures/ReflectionProbe_BroochStudio.exr"),
      causticPoolUrl: assetUrl(`${SHARED_CLEAR_CARD_ROOT}/textures/caustic-pool.webp`)
    }
  },
  items: [
    {
      id: "demo-clear-card-moontide",
      name: "汐 · Moontide 透明金边水牌",
      code: "CLR-MOONTIDE",
      thumbnailUrl: assetUrl(`${DEMO_CLEAR_CARD_ROOT}/moontide-thumb.webp`),
      figureTextureUrl: assetUrl(`${DEMO_CLEAR_CARD_ROOT}/moontide-figure.webp`),
      mouldTextureUrl: assetUrl(`${DEMO_CLEAR_CARD_ROOT}/moontide-mould.webp`),
      clearCardConfig: {
        halfWidth: 0.5,
        halfHeight: 1.2,
        halfThickness: 0.015,
        cornerRadius: 0.074,
        bevelWidth: 0.005,
        ior: 1.49,
        frontParallaxDepth: 0.0025,
        backParallaxDepth: 0.0165,
        artRect: [0.208, 0.244, 0.59, 1.821],
        tintColor: [0.696, 0.722, 0.963],
        tintAdditive: [0.028, 0.028, 0.022],
        letteringColor: [0.018, 0.114, 0.205],
        panelOpacity: 0.78,
        clearBaseOpacity: 0.045,
        wireGoldEnabled: true,
        holoSparkleEnabled: true
      }
    }
  ]
};
