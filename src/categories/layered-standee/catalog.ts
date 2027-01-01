import { assetUrl } from "../assetUrl";
import type { CatalogCategory, CatalogItemBase } from "../types";
import layout from "./layout.json";

export type Plate = (typeof layout.plates)[number];
export type LayeredStandeeItem = CatalogItemBase & typeof layout & { baseUrl: string };
export type LayeredStandeeCategory = CatalogCategory<LayeredStandeeItem, null> & {
  id: "layered_standee";
};

export const LAYERED_STANDEE_CATEGORY: LayeredStandeeCategory = {
  id: "layered_standee",
  name: "多层立牌",
  sharedAssets: null,
  items: [{
    id: "demo-starry-sky",
    name: "星空漫游",
    code: "LAYERED-01",
    thumbnailUrl: assetUrl("assets/demo/layered-standee/back.webp"),
    baseUrl: assetUrl("assets/demo/layered-standee/base.webp"),
    ...layout,
    plates: layout.plates.map(plate => ({ ...plate, image: assetUrl(`assets/demo/${plate.image}`) }))
  }]
};

export function orderedPlates(plates: Plate[]) {
  if (plates.length < 2 || plates.length > 4) {
    throw new RangeError(`Layered acrylic stand requires 2 to 4 plates, received ${plates.length}.`);
  }
  return [...plates].sort((a, b) => a.z - b.z);
}
