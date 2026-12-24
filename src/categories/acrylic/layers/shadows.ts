import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import {
  getUnityAcrylicRuntimeMeshMetadata,
  isAcrylicKeyringRenderableMesh
} from "./layers";

function isRuntimeShadowRenderable(mesh: AbstractMesh) {
  return mesh.getTotalVertices() > 0 && mesh.isEnabled() && mesh.isVisible;
}

export function shouldAcrylicMeshCastUnityShadow(mesh: AbstractMesh) {
  if (!isRuntimeShadowRenderable(mesh)) {
    return false;
  }

  if (isAcrylicKeyringRenderableMesh(mesh)) {
    return true;
  }

  const metadata = getUnityAcrylicRuntimeMeshMetadata(mesh);
  return metadata?.runtimePassName === "GrabPass";
}

export function shouldAcrylicMeshReceiveUnityShadow(mesh: AbstractMesh) {
  if (!isRuntimeShadowRenderable(mesh)) {
    return false;
  }

  if (isAcrylicKeyringRenderableMesh(mesh)) {
    return true;
  }

  const metadata = getUnityAcrylicRuntimeMeshMetadata(mesh);
  return metadata?.runtimePassName === "GrabPass" ||
    metadata?.runtimePassName === "GlassForwardPass";
}
