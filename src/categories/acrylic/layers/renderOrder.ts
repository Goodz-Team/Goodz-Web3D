import type { Scene } from "@babylonjs/core/scene";
import type { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture";
import type { SubMesh } from "@babylonjs/core/Meshes/subMesh";
import { ACRYLIC_GRAB_RENDERING_GROUP, ACRYLIC_VISIBLE_RENDERING_GROUP } from "./layers";

type AcrylicRenderingOrderTarget = {
  setRenderingOrder(
    renderingGroupId: number,
    opaqueSortCompareFn: ((a: SubMesh, b: SubMesh) => number) | null,
    alphaTestSortCompareFn: ((a: SubMesh, b: SubMesh) => number) | null,
    transparentSortCompareFn: ((a: SubMesh, b: SubMesh) => number) | null
  ): void;
};

type SortedSubMesh = SubMesh & {
  _alphaIndex?: number;
  _distanceToCamera?: number;
};

function alphaIndexOf(subMesh: SortedSubMesh) {
  return subMesh._alphaIndex ?? subMesh.getMesh().alphaIndex;
}

function distanceToCameraOf(subMesh: SortedSubMesh) {
  return subMesh._distanceToCamera ?? 0;
}

function compareAlphaIndex(left: SortedSubMesh, right: SortedSubMesh) {
  const leftAlphaIndex = alphaIndexOf(left);
  const rightAlphaIndex = alphaIndexOf(right);

  if (leftAlphaIndex > rightAlphaIndex) {
    return 1;
  }

  if (leftAlphaIndex < rightAlphaIndex) {
    return -1;
  }

  return 0;
}

function compareBackToFront(left: SortedSubMesh, right: SortedSubMesh) {
  const leftDistance = distanceToCameraOf(left);
  const rightDistance = distanceToCameraOf(right);

  if (leftDistance < rightDistance) {
    return 1;
  }

  if (leftDistance > rightDistance) {
    return -1;
  }

  return 0;
}

function compareAcrylicTransparentSubMeshes(left: SubMesh, right: SubMesh) {
  const alphaSort = compareAlphaIndex(left, right);
  if (alphaSort !== 0) {
    return alphaSort;
  }

  return compareBackToFront(left, right);
}

export function applyAcrylicRenderingOrder(target: Scene | RenderTargetTexture) {
  const orderTarget = target as AcrylicRenderingOrderTarget;
  orderTarget.setRenderingOrder(ACRYLIC_GRAB_RENDERING_GROUP, null, null, compareAcrylicTransparentSubMeshes);
  orderTarget.setRenderingOrder(ACRYLIC_VISIBLE_RENDERING_GROUP, null, null, compareAcrylicTransparentSubMeshes);
}
