import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Material } from "@babylonjs/core/Materials/material";
import { MultiMaterial } from "@babylonjs/core/Materials/multiMaterial";

function replacementForMaterial(materialName: string, replacements: ReadonlyMap<string, Material>) {
  const direct = replacements.get(materialName);
  if (direct) {
    return direct;
  }

  const normalizedName = materialName.toLowerCase();
  for (const [replacementName, replacement] of replacements) {
    if (normalizedName.includes(replacementName.toLowerCase())) {
      return replacement;
    }
  }

  return null;
}

function replaceMatchingMaterial(mesh: AbstractMesh, replacements: ReadonlyMap<string, Material>) {
  const material = mesh.material;

  if (material instanceof MultiMaterial) {
    material.subMaterials = material.subMaterials.map((subMaterial) => {
      if (!subMaterial) {
        return subMaterial;
      }

      return replacementForMaterial(subMaterial.name, replacements) ?? subMaterial;
    });
    return;
  }

  if (material) {
    mesh.material = replacementForMaterial(material.name, replacements) ?? material;
  }
}

export function replaceAcrylicMaterials(meshes: readonly AbstractMesh[], replacements: ReadonlyMap<string, Material>) {
  meshes.forEach((mesh) => replaceMatchingMaterial(mesh, replacements));
}
