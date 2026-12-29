import type { CatalogCategory, CatalogItemBase } from "../types";

export type EnamelPinSharedAssets = {
  textures: {
    reflectionProbeUrl: string;
    broochSandNormalUrl: string;
    broochSandSparkleUrl: string;
  };
};

export type EnamelPinShaderStyle = "brooch-vitreous" | "baked-enamel-edge";

export type EnamelPinItem = CatalogItemBase & {
  /** Packed ENBP static brooch/badge mesh binary. */
  broochMeshUrl: string;
  /** Optional 3-channel front relief height map (NMCN POM) or front AO/wall-reflection shade map (baked-enamel). */
  broochReliefTextureUrl?: string;
  /** Optional baked high-poly front enamel meniscus normal map (`normal_map_texture` in Embed SDK). */
  enamelNormalTextureUrl?: string;
  /** Optional embossed die normal map for back clutch insert (`normal_map_texture_back` in Embed SDK). */
  stampNormalTextureUrl?: string;
  /** Optional per-item HDR ReflectionProbe EXR overriding the category shared probe. */
  reflectionProbeUrl?: string;
  /** Material shader preset; defaults to `"brooch-vitreous"` for backwards compatibility. */
  shaderStyle?: EnamelPinShaderStyle;
};

export type EnamelPinCategory = CatalogCategory<EnamelPinItem, EnamelPinSharedAssets> & {
  id: "enamel_pin";
};
