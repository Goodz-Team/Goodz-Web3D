import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { MultiMaterial } from "@babylonjs/core/Materials/multiMaterial";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";

export function isFrontSurfaceMaterialName(materialName: string) {
  const name = materialName.toLowerCase();
  return name.includes("front") || name.includes("face");
}

export function isBackSurfaceMaterialName(materialName: string) {
  return materialName.toLowerCase().includes("back");
}

export function replaceSurfaceMaterial(
  mesh: AbstractMesh,
  predicate: (materialName: string) => boolean,
  replacement: ShaderMaterial
) {
  const material = mesh.material;

  if (material instanceof MultiMaterial) {
    material.subMaterials.forEach((subMaterial, index) => {
      if (subMaterial && predicate(subMaterial.name)) {
        material.subMaterials[index] = replacement;
      }
    });
    return;
  }

  if (material instanceof PBRMaterial && predicate(material.name)) {
    mesh.material = replacement;
    return;
  }

  // cardbag tune 阶段已把表面换成 ShaderMaterial 的，允许再次按名字替换
  //（例如品类特效在 afterTuneMeshes 中覆盖 cardbag front）。
  if (material instanceof ShaderMaterial && predicate(material.name)) {
    mesh.material = replacement;
  }
}

export function replaceHardwareMaterial(
  mesh: AbstractMesh,
  replacementForName: (materialName: string) => ShaderMaterial | null
) {
  const material = mesh.material;

  if (material instanceof MultiMaterial) {
    material.subMaterials.forEach((subMaterial, index) => {
      const replacement = subMaterial ? replacementForName(subMaterial.name) : null;
      if (replacement) {
        material.subMaterials[index] = replacement;
      }
    });
    return;
  }

  if (material instanceof PBRMaterial) {
    const replacement = replacementForName(material.name);
    if (replacement) {
      mesh.material = replacement;
    }
  }
}
