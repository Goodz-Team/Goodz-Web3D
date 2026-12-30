import { assetUrl } from "../assetUrl";
import type { ShikishiCategory } from "./types";

export type {
  ShikishiArtFit,
  ShikishiArtMode,
  ShikishiBackdropPreset,
  ShikishiCategory,
  ShikishiConfig,
  ShikishiFoilFinish,
  ShikishiItem,
  ShikishiRgb,
  ShikishiSharedAssets,
  ShikishiSignatureFinish
} from "./types";

const SHARED_SHIKISHI_ROOT = "assets/shikishi/shared";
const DEMO_SHIKISHI_ROOT = "assets/demo/shikishi";

export const SHIKISHI_CATEGORY: ShikishiCategory = {
  id: "shikishi",
  name: "色纸",
  sharedAssets: {
    models: {
      boardModelUrl: assetUrl(`${SHARED_SHIKISHI_ROOT}/models/shikishi-182x212.glb`)
    },
    textures: {
      reflectionProbeUrl: assetUrl(
        "assets/enamel-pin/shared/textures/ReflectionProbe_BroochStudio.exr"
      ),
      goldFlakesUrl: assetUrl(`${SHARED_SHIKISHI_ROOT}/textures/gold-flakes.webp`)
    }
  },
  items: [
    {
      id: "demo-shikishi-sakura-long",
      name: "樱吹雪 · Copic 签绘色纸",
      code: "SHK-SAKURA",
      thumbnailUrl: assetUrl(`${DEMO_SHIKISHI_ROOT}/sakura-long-thumb.webp`),
      frontTextureUrl: assetUrl(`${DEMO_SHIKISHI_ROOT}/sakura-long-front.webp`),
      signatureTextureUrl: assetUrl(`${DEMO_SHIKISHI_ROOT}/sakura-autograph.webp`),
      shikishiConfig: {
        widthMm: 182,
        heightMm: 212,
        depthMm: 2.0,
        foilMm: 2.0,
        artMode: "lineart",
        backdropPreset: "solid-pink",
        shadowStrength: 1.0
      }
    }
  ]
};
