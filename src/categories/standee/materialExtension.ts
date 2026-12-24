import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { UnityReflectionProbeRuntime } from "../../rendering/reflectionProbe";
import type { UnityPostRuntimeState } from "../../rendering/postProcessing";
import type { UnityCardBagShadowBinding } from "../../rendering/unityShadows";
import {
  createUnityImportedTexture,
  createUnityRawCubemapTexture,
} from "../../cardbag/textures";
import {
  ACRYLIC_GRAB_RENDERING_GROUP,
  ACRYLIC_VISIBLE_RENDERING_GROUP,
  getUnityAcrylicRuntimeMeshMetadata,
  unityRenderQueueToAlphaIndex
} from "../acrylic/layers/layers";
import { applyAcrylicRenderingOrder } from "../acrylic/layers/renderOrder";
import { createAcrylicGrabTexture } from "../acrylic/grab-screen/grabScreen";
import { registerUnityAcrylicMaterialShaders } from "../acrylic/shaders";
import type { AcrylicRuntimeTextures, AcrylicStickerTextures } from "../acrylic/material/runtime";
import { createAcrylicMaterialReplacements } from "../acrylic/material/factory";
import {
  setAcrylicShadowUniforms,
  updateAcrylicRuntimeUniforms
} from "../acrylic/material/uniforms";
import type { StandeeItem, StandeeSharedAssets } from "./catalog";
import { STANDEE_LIGHTS } from "./scene";
import {
  materialAlphaIndex,
  matchesUnityStandeeMeshName,
  setStandeeRuntimeMeshMetadata,
  STANDEE_MATERIAL_LAYER_SET,
  STANDEE_RUNTIME_GLASS_LAYERS,
  STANDEE_RUNTIME_STICKER_LAYERS,
  type StandeeGlassLayer,
  type StandeeRuntimePassName,
  type StandeeStickerLayer
} from "./layers";
import { createImageCubemapTexture } from "../../rendering/cubemap/texture";

type StandeeMaterialExtensionOptions = {
  scene: Scene;
  engine: Engine;
  meshes: AbstractMesh[];
  item: StandeeItem;
  sharedAssets: StandeeSharedAssets;
  reflectionProbe: UnityReflectionProbeRuntime;
  shadows: UnityCardBagShadowBinding;
  postProcessing: UnityPostRuntimeState;
};

const STANDEE_STICKER_ANISOTROPY = 16;
const STANDEE_STAND_STICKER_RECEIVER_BIAS = 0.006;
const STANDEE_STAND_MAIN_GLASS_DEPTH_OFFSET_UNITS = 8;
const STANDEE_BOTTOM_STICKER_RECEIVER_BIAS = 0.0012;

function createStandeeStickerTexture(scene: Scene, texturePath: string) {
  const texture = new Texture(texturePath, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
  texture.hasAlpha = true;
  texture.gammaSpace = false;
  texture.wrapU = Texture.CLAMP_ADDRESSMODE;
  texture.wrapV = Texture.CLAMP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = STANDEE_STICKER_ANISOTROPY;
  return texture;
}

function createStandeeRuntimeTextures(
  scene: Scene,
  item: StandeeItem,
  sharedAssets: StandeeSharedAssets,
  reflectionProbe: UnityReflectionProbeRuntime
) {
  const glassCube = createImageCubemapTexture(scene, sharedAssets.textures.glassCubeTextureUrl, {
    linearFloatUpload: true,
    sourceMapping: "equirectangular", faceSize: 256, generateMipMaps: false
  });
  const laserCube = createUnityRawCubemapTexture(scene, sharedAssets.textures.frontLaserCubemap, {
    linearFloatUpload: true
  });
  const glassNormal = createUnityImportedTexture(scene, sharedAssets.textures.glassNormalTextureUrl);
  const glassRefractionNormal = createUnityImportedTexture(scene, sharedAssets.textures.glassRefractionNormalTextureUrl);
  const glassCircleRefractionNormal = createUnityImportedTexture(
    scene,
    sharedAssets.textures.glassCircleRefractionNormalTextureUrl
  );
  const stickerNormal = createUnityImportedTexture(scene, sharedAssets.textures.backNormalTexture);
  const standSticker = createStandeeStickerTexture(scene, item.frontTextureUrl);
  const bottomBackSticker = createStandeeStickerTexture(scene, sharedAssets.textures.bottomBackTextureUrl);
  const bottomFaceSticker = createStandeeStickerTexture(scene, sharedAssets.textures.bottomFaceTextureUrl);

  [
    glassNormal,
    glassRefractionNormal,
    glassCircleRefractionNormal,
    stickerNormal,
    standSticker,
    bottomBackSticker,
    bottomFaceSticker
  ].forEach((texture) => {
    texture.gammaSpace = false;
    texture.anisotropicFilteringLevel = STANDEE_STICKER_ANISOTROPY;
  });

  return {
    runtime: {
      glassCube,
      laserCube,
      reflectionProbe: reflectionProbe.texture ?? glassCube,
      glassNormal,
      glassRefractionNormal,
      glassCircleRefractionNormal,
      stickerNormal
    } satisfies AcrylicRuntimeTextures,
    stickers: {
      front: standSticker,
      back: bottomBackSticker,
      stand: standSticker,
      bottomBack: bottomBackSticker,
      bottomFace: bottomFaceSticker
    } satisfies AcrylicStickerTextures
  };
}

function applyShadowReceiverBias(material: ShaderMaterial, receiverBias: number) {
  material.setFloat("directionalKeyShadowBias", receiverBias);
  material.setFloat("directionalVioletShadowBias", receiverBias);
}

function applyStandGlassDepthOffset(material: ShaderMaterial) {
  material.zOffset = 0;
  material.zOffsetUnits = STANDEE_STAND_MAIN_GLASS_DEPTH_OFFSET_UNITS;
}

function cloneStandMainGlassDepthOffsetMaterial(layer: StandeeGlassLayer, material: ShaderMaterial) {
  const depthOffsetMaterial = material.clone(`${layer.unityMeshName}.${layer.materialName}.DepthOffset`);
  (depthOffsetMaterial as ShaderMaterial & { alphaIndex?: number }).alphaIndex = materialAlphaIndex(material);
  applyStandGlassDepthOffset(depthOffsetMaterial);
  return depthOffsetMaterial;
}

function isRuntimeShadowRenderable(mesh: AbstractMesh) {
  return mesh.getTotalVertices() > 0 && mesh.isEnabled() && mesh.isVisible;
}

function isUnityStandeeShadowCasterPass(
  metadata: ReturnType<typeof getUnityAcrylicRuntimeMeshMetadata>
) {
  if (metadata?.runtimePassName === "GrabPass") {
    return true;
  }

  if (metadata?.runtimePassName !== "GlassForwardPass") {
    return false;
  }

  return metadata.unityMeshName === "stand_Circle" ||
    metadata.unityMeshName === "bottom_Circle";
}

export function shouldStandeeMeshCastUnityShadow(mesh: AbstractMesh) {
  if (!isRuntimeShadowRenderable(mesh)) {
    return false;
  }

  const metadata = getUnityAcrylicRuntimeMeshMetadata(mesh);
  return isUnityStandeeShadowCasterPass(metadata);
}

export function shouldStandeeMeshReceiveUnityShadow(mesh: AbstractMesh) {
  if (!isRuntimeShadowRenderable(mesh)) {
    return false;
  }

  const metadata = getUnityAcrylicRuntimeMeshMetadata(mesh);
  return metadata?.runtimePassName === "GrabPass" ||
    metadata?.runtimePassName === "GlassForwardPass";
}

function isolateMaterialSlot(mesh: AbstractMesh, materialSlot: number) {
  if (mesh.subMeshes.length <= 1) {
    return;
  }

  const targetSubMeshIndex = Math.min(materialSlot, Math.max(mesh.subMeshes.length - 1, 0));
  mesh.subMeshes = mesh.subMeshes.filter((_, index) => index === targetSubMeshIndex);
}

function createLayerPassMesh(
  mesh: AbstractMesh,
  layer: StandeeGlassLayer | StandeeStickerLayer,
  material: ShaderMaterial,
  passName: StandeeRuntimePassName,
  renderingGroupId: number
) {
  const passMesh = mesh.clone(`${layer.unityMeshName}[${layer.materialSlot}].${layer.materialName}.${passName}`, mesh.parent, true);
  if (!passMesh) {
    return null;
  }

  isolateMaterialSlot(passMesh, layer.materialSlot);
  passMesh.material = material;
  passMesh.alphaIndex = passName === "GrabPass"
    ? unityRenderQueueToAlphaIndex(layer.config.renderQueue)
    : materialAlphaIndex(material);
  passMesh.receiveShadows = false;
  passMesh.isPickable = false;
  passMesh.isVisible = true;
  passMesh.setEnabled(true);
  passMesh.renderingGroupId = renderingGroupId;
  setStandeeRuntimeMeshMetadata(passMesh, layer, passName);
  return passMesh;
}

function createStandeeStickerPassMeshes(
  meshes: readonly AbstractMesh[],
  stickerMaterials: ReadonlyMap<string, ShaderMaterial>
) {
  const sourceMeshes = new Set<AbstractMesh>();

  STANDEE_RUNTIME_STICKER_LAYERS.forEach((layer) => {
    const material = stickerMaterials.get(layer.materialName);
    if (!material) {
      return;
    }

    meshes.forEach((mesh) => {
      if (!matchesUnityStandeeMeshName(mesh.name, layer.unityMeshName)) {
        return;
      }

      const passMesh = createLayerPassMesh(mesh, layer, material, "GrabPass", ACRYLIC_GRAB_RENDERING_GROUP);
      if (passMesh) {
        sourceMeshes.add(mesh);
      }
    });
  });

  sourceMeshes.forEach((mesh) => {
    mesh.isVisible = false;
    mesh.receiveShadows = false;
  });
}

function createStandeeGlassPassMeshes(
  meshes: readonly AbstractMesh[],
  resolveForwardMaterial: (layer: StandeeGlassLayer) => ShaderMaterial | null,
  refractionMaterials: ReadonlyMap<string, ShaderMaterial>
) {
  const sourceMeshes = new Set<AbstractMesh>();

  STANDEE_RUNTIME_GLASS_LAYERS.forEach((layer) => {
    const forwardMaterial = resolveForwardMaterial(layer);
    const refractionMaterial = refractionMaterials.get(layer.materialName);
    if (!forwardMaterial) {
      return;
    }

    meshes.forEach((mesh) => {
      if (!matchesUnityStandeeMeshName(mesh.name, layer.unityMeshName)) {
        return;
      }

      if (refractionMaterial) {
        createLayerPassMesh(mesh, layer, refractionMaterial, "GlassRefractionPass", ACRYLIC_VISIBLE_RENDERING_GROUP);
      }

      const forwardPass = createLayerPassMesh(mesh, layer, forwardMaterial, "GlassForwardPass", ACRYLIC_VISIBLE_RENDERING_GROUP);
      if (forwardPass) {
        sourceMeshes.add(mesh);
      }
    });
  });

  sourceMeshes.forEach((mesh) => {
    mesh.isVisible = false;
    mesh.receiveShadows = false;
  });
}

export function hideStandeeMeshesExceptRenderableLayers(meshes: AbstractMesh[]) {
  const renderableNames = new Set([
    ...STANDEE_RUNTIME_GLASS_LAYERS.map((layer) => layer.unityMeshName.toLowerCase()),
    ...STANDEE_RUNTIME_STICKER_LAYERS.map((layer) => layer.unityMeshName.toLowerCase())
  ]);
  const hiddenMeshNames: string[] = [];

  for (let index = meshes.length - 1; index >= 0; index -= 1) {
    const mesh = meshes[index];
    const normalizedName = mesh.name.toLowerCase();
    if (mesh.getTotalVertices() <= 0 || renderableNames.has(normalizedName)) {
      continue;
    }

    mesh.setEnabled(false);
    mesh.isVisible = false;
    mesh.receiveShadows = false;
    hiddenMeshNames.unshift(mesh.name);
    meshes.splice(index, 1);
  }

  return hiddenMeshNames;
}

export function createStandeeMaterialExtension({
  scene,
  engine,
  meshes,
  item,
  sharedAssets,
  reflectionProbe,
  shadows,
  postProcessing
}: StandeeMaterialExtensionOptions) {
  registerUnityAcrylicMaterialShaders();
  applyAcrylicRenderingOrder(scene);
  scene.setRenderingAutoClearDepthStencil(ACRYLIC_VISIBLE_RENDERING_GROUP, false, false, false);

  const grabTexture = createAcrylicGrabTexture(scene, engine);
  const { runtime: textures, stickers } = createStandeeRuntimeTextures(scene, item, sharedAssets, reflectionProbe);
  const materialLibrary = createAcrylicMaterialReplacements({
    scene,
    textures,
    stickers,
    reflectionProbe,
    shadows,
    refractionTexture: grabTexture,
    layers: STANDEE_MATERIAL_LAYER_SET,
    lighting: STANDEE_LIGHTS
  });
  const standStickerMaterialNames = new Set(
    STANDEE_RUNTIME_STICKER_LAYERS
      .filter((layer) => layer.unityMeshName === "stand_Back" || layer.unityMeshName === "stand_Face")
      .map((layer) => layer.materialName)
  );
  const bottomStickerMaterialNames = new Set(
    STANDEE_RUNTIME_STICKER_LAYERS
      .filter((layer) => layer.unityMeshName === "bottom_Back" || layer.unityMeshName === "bottom_Face")
      .map((layer) => layer.materialName)
  );
  const standStickerShadowReceiverMaterials: ShaderMaterial[] = [];
  const bottomStickerShadowReceiverMaterials: ShaderMaterial[] = [];
  const standMainGlassDepthOffsetMaterials: ShaderMaterial[] = [];
  const shadowReceiverMaterials = materialLibrary.shadowReceiverMaterials.filter((material) => {
    if (standStickerMaterialNames.has(material.name)) {
      standStickerShadowReceiverMaterials.push(material);
      applyShadowReceiverBias(material, STANDEE_STAND_STICKER_RECEIVER_BIAS);
      return false;
    }

    if (bottomStickerMaterialNames.has(material.name)) {
      bottomStickerShadowReceiverMaterials.push(material);
      applyShadowReceiverBias(material, STANDEE_BOTTOM_STICKER_RECEIVER_BIAS);
      return false;
    }

    return true;
  });
  const glassForwardMaterials = new Map<string, ShaderMaterial>();
  STANDEE_MATERIAL_LAYER_SET.glass.forEach((layer) => {
    const material = materialLibrary.replacements.get(layer.materialName);
    if (material instanceof ShaderMaterial) {
      glassForwardMaterials.set(layer.materialName, material);
    }
  });
  const resolveGlassForwardMaterial = (layer: StandeeGlassLayer) => {
    const material = glassForwardMaterials.get(layer.materialName);
    if (!material) {
      return null;
    }

    if (layer.unityMeshName !== "stand_Main") {
      return material;
    }

    // stand_Main and bottom_Main share Unity material names; clone before applying stand-only depth state.
    const depthOffsetMaterial = cloneStandMainGlassDepthOffsetMaterial(layer, material);
    standMainGlassDepthOffsetMaterials.push(depthOffsetMaterial);
    return depthOffsetMaterial;
  };

  createStandeeStickerPassMeshes(meshes, materialLibrary.stickerMaterials);
  createStandeeGlassPassMeshes(
    meshes,
    resolveGlassForwardMaterial,
    materialLibrary.glassRefractionMaterials
  );

  return {
    update(_elapsed: number, cameraPosition: Vector3) {
      materialLibrary.runtimeMaterials.forEach((material) => {
        updateAcrylicRuntimeUniforms(material, cameraPosition, postProcessing);
      });
      standMainGlassDepthOffsetMaterials.forEach((material) => {
        updateAcrylicRuntimeUniforms(material, cameraPosition, postProcessing);
      });
      shadowReceiverMaterials.forEach((material) => {
        setAcrylicShadowUniforms(material, shadows, materialLibrary.shadowFallbackTexture);
      });
      standStickerShadowReceiverMaterials.forEach((material) => {
        setAcrylicShadowUniforms(material, shadows, materialLibrary.shadowFallbackTexture);
        applyShadowReceiverBias(material, STANDEE_STAND_STICKER_RECEIVER_BIAS);
      });
      standMainGlassDepthOffsetMaterials.forEach((material) => {
        setAcrylicShadowUniforms(material, shadows, materialLibrary.shadowFallbackTexture);
        applyStandGlassDepthOffset(material);
      });
      bottomStickerShadowReceiverMaterials.forEach((material) => {
        setAcrylicShadowUniforms(material, shadows, materialLibrary.shadowFallbackTexture);
        applyShadowReceiverBias(material, STANDEE_BOTTOM_STICKER_RECEIVER_BIAS);
      });
    }
  };
}
