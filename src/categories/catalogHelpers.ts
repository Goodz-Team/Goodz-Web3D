import { assetUrl } from "./assetUrl";
import type { CatalogItemBase } from "./types";

type CatalogItemBaseOptions = {
  root: string;
  id: string;
  categoryName: string;
  code: string;
  thumbnailFile?: string;
};

export function createCatalogItemBase({
  root,
  id,
  categoryName,
  code,
  thumbnailFile = "thumbnail.webp"
}: CatalogItemBaseOptions): CatalogItemBase {
  return {
    id,
    name: `${categoryName} ${code}`,
    code,
    thumbnailUrl: assetUrl(`${root}/${thumbnailFile}`)
  };
}
