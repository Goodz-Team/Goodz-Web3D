import { ACRYLIC_CATEGORY, type AcrylicItem, type AcrylicSharedAssets } from "../acrylic/catalog";
import { assetUrl } from "../assetUrl";
import type { CatalogCategory } from "../types";

export type BlockItem = AcrylicItem & {
  id: "cube-001" | "cube-002";
};

export type BlockAssets = AcrylicSharedAssets & { noiseCubeUrl: string };
export type BlockCategory = CatalogCategory<BlockItem, BlockAssets> & { id: "acrylic_block" };

const name = "亚克力方砖";

export const BLOCK_CATEGORY: BlockCategory = {
  id: "acrylic_block",
  name,
  sharedAssets: {
    textures: {
      ...ACRYLIC_CATEGORY.sharedAssets.textures,
      glassCircleRefractionNormalTextureUrl: assetUrl("assets/shared/textures/bases/Tex_Normal_002.webp")
    },
    noiseCubeUrl: assetUrl("assets/shared/textures/surfaceTexs/Tex_Eff_Noise_005.webp")
  },
  items: [
    {
      id: "cube-001",
      name: "暮色天文台 · 横款方砖",
      code: "DEMO-K01",
      thumbnailUrl: assetUrl("assets/demo/block/cube-001-thumb.webp"),
      modelUrl: assetUrl("assets/acrylic-block/cube-001.glb"),
      frontTextureUrl: assetUrl("assets/demo/block/cube-001-front.webp"),
      backTextureUrl: assetUrl("assets/demo/block/cube-001-front.webp")
    },
    {
      id: "cube-002",
      name: "樱花晶球 · 竖款方砖",
      code: "DEMO-K02",
      thumbnailUrl: assetUrl("assets/demo/block/cube-002-thumb.webp"),
      modelUrl: assetUrl("assets/acrylic-block/cube-002.glb"),
      frontTextureUrl: assetUrl("assets/demo/block/cube-002-front.webp"),
      backTextureUrl: assetUrl("assets/demo/block/cube-002-front.webp")
    }
  ]
};
