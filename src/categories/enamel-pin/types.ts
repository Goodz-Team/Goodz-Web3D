import type { CatalogCategory, CatalogItemBase } from "../types";

export type EnamelPinSharedAssets = {
  textures: {
    reflectionProbeUrl: string;
    broochSandNormalUrl: string;
    broochSandSparkleUrl: string;
  };
};

export type EnamelPinItem = CatalogItemBase & {
  /** Packed ENBP static brooch mesh binary (stepped vitreous medallion + closed bar-pin fastener). */
  broochMeshUrl: string;
  /** Optional 3-channel front relief height map (R=raised lettering, G=gold rim, B=enamel inlay). */
  broochReliefTextureUrl?: string;
};

export type EnamelPinCategory = CatalogCategory<EnamelPinItem, EnamelPinSharedAssets> & {
  id: "enamel_pin";
};
