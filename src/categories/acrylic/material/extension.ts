import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Engine } from "@babylonjs/core/Engines/engine";
import { Material } from "@babylonjs/core/Materials/material";
import { Scene } from "@babylonjs/core/scene";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { UnityReflectionProbeRuntime } from "../../../rendering/reflectionProbe";
import type { UnityPostRuntimeState } from "../../../rendering/postProcessing";
import type { UnityCardBagShadowBinding } from "../../../rendering/unityShadows";
import type { AcrylicItem, AcrylicSharedAssets } from "../catalog";
import { createAcrylicMaterialReplacements } from "./factory";
import { replaceAcrylicMaterials } from "./binding";
import { applyAcrylicRenderingOrder } from "../layers/renderOrder";
import {
  ACRYLIC_GRAB_RENDERING_GROUP,
  ACRYLIC_VISIBLE_RENDERING_GROUP,
  UNITY_ACRYLIC_GLASS_LAYERS,
  UNITY_ACRYLIC_STICKER_LAYERS,
  isAcrylicBackOfGlassMesh,
  matchesUnityAcrylicMeshName,
  setUnityAcrylicRuntimeMeshMetadata,
  unityRenderQueueToAlphaIndex
} from "../layers/layers";
import type { UnityAcrylicRuntimePassName } from "../layers/layers";
import { createAcrylicRuntimeTextures } from "./runtime";
import {
  setAcrylicShadowUniforms,
  updateAcrylicRuntimeUniforms
} from "./uniforms";
import { registerUnityAcrylicMaterialShaders } from "../shaders";

type AcrylicMaterialExtensionOptions = {
  scene: Scene;
  engine: Engine;
  meshes: AbstractMesh[];
  item: AcrylicItem;
  sharedAssets: AcrylicSharedAssets;
  reflectionProbe: UnityReflectionProbeRuntime;
  shadows: UnityCardBagShadowBinding;
  postProcessing: UnityPostRuntimeState;
};

type StickerPassMeshOptions = {
  renderingGroupId: number;
  passName: Extract<UnityAcrylicRuntimePassName, "GrabPass">;
  hideSourceMeshes?: boolean;
  createPassMaterial: (material: ShaderMaterial, passName: string) => ShaderMaterial | null;
};

const ACRYLIC_REFRACTION_RTT_MAX_EDGE = 1024;

function getAcrylicRefractionRttSize(engine: Engine) {
  const renderWidth = Math.max(1, engine.getRenderWidth());
  const renderHeight = Math.max(1, engine.getRenderHeight());
  const aspect = renderWidth / renderHeight;

  if (renderWidth >= renderHeight) {
    return {
      width: ACRYLIC_REFRACTION_RTT_MAX_EDGE,
      height: Math.max(1, Math.floor(ACRYLIC_REFRACTION_RTT_MAX_EDGE / aspect))
    };
  }

  return {
    width: Math.max(1, Math.floor(ACRYLIC_REFRACTION_RTT_MAX_EDGE * aspect)),
    height: ACRYLIC_REFRACTION_RTT_MAX_EDGE
  };
}

function createAcrylicRefractionRenderTarget(scene: Scene, engine: Engine) {
  const { width, height } = getAcrylicRefractionRttSize(engine);
  const rtt = new RenderTargetTexture(
    "acrylic-refraction-rtt",
    { width, height },
    scene,
    {
      generateMipMaps: false,
      samplingMode: Texture.BILINEAR_SAMPLINGMODE,
      generateDepthBuffer: true,
      type: Engine.TEXTURETYPE_UNSIGNED_BYTE,
      gammaSpace: false,
      doNotChangeAspectRatio: false
    }
  );

  // 容器背景色 #050509，让 RTT 空白区域与屏幕背景一致。
  rtt.clearColor = new Color4(0.01960784, 0.01960784, 0.03529412, 1);
  scene.customRenderTargets.push(rtt);
  return rtt;
}

function fillAcrylicRefractionRenderList(
  rtt: RenderTargetTexture,
  meshes: readonly AbstractMesh[],
  stickerPassMeshes: readonly AbstractMesh[]
) {
  const renderList: AbstractMesh[] = [];
  meshes.forEach((mesh) => {
    if (isAcrylicBackOfGlassMesh(mesh)) {
      renderList.push(mesh);
    }
  });
  stickerPassMeshes.forEach((mesh) => renderList.push(mesh));
  rtt.renderList = renderList;
}

function alphaIndexOfMaterial(material: Material) {
  return (material as Material & { alphaIndex?: number }).alphaIndex ?? 0;
}

function createGlassRefractionPassMeshes(
  meshes: readonly AbstractMesh[],
  refractionMaterials: ReadonlyMap<string, ShaderMaterial>
) {
  UNITY_ACRYLIC_GLASS_LAYERS.forEach((layer) => {
    const material = refractionMaterials.get(layer.materialName);
    if (!material) {
      return;
    }

    meshes.forEach((mesh) => {
      if (!matchesUnityAcrylicMeshName(mesh.name, layer.unityMeshName)) {
        return;
      }

      const passMesh = mesh.clone(`${layer.unityMeshName}.${layer.materialName}.GlassRefractionPass`, mesh.parent, true);
      if (!passMesh) {
        return;
      }

      passMesh.material = material;
      passMesh.alphaIndex = alphaIndexOfMaterial(material);
      passMesh.receiveShadows = false;
      passMesh.isPickable = false;
      passMesh.renderingGroupId = ACRYLIC_VISIBLE_RENDERING_GROUP;
      setUnityAcrylicRuntimeMeshMetadata(passMesh, {
        unityMeshName: layer.unityMeshName,
        unityMaterialName: layer.materialName,
        unitySurface: layer.unitySurface,
        runtimePassName: "GlassRefractionPass"
      });
    });
  });
}

function createStickerPassMeshes(
  meshes: readonly AbstractMesh[],
  stickerMaterials: ReadonlyMap<string, ShaderMaterial>,
  {
    renderingGroupId,
    passName,
    hideSourceMeshes = true,
    createPassMaterial
  }: StickerPassMeshOptions
) {
  const sourceMeshes = new Set<AbstractMesh>();
  const passMeshes: AbstractMesh[] = [];

  UNITY_ACRYLIC_STICKER_LAYERS.forEach((layer) => {
    const material = stickerMaterials.get(layer.materialName);
    if (!material) {
      return;
    }

    meshes.forEach((mesh) => {
      if (!matchesUnityAcrylicMeshName(mesh.name, layer.unityMeshName)) {
        return;
      }

      const passMesh = mesh.clone(
        `${layer.unityMeshName}[${layer.materialSlot}].${layer.materialName}.${passName}`,
        mesh.parent,
        true
      );
      if (!passMesh) {
        return;
      }

      const targetSubMeshIndex = Math.min(layer.materialSlot, Math.max(passMesh.subMeshes.length - 1, 0));
      passMesh.subMeshes = passMesh.subMeshes.filter((_, index) => index === targetSubMeshIndex);
      const passMaterial = createPassMaterial(material, passName);
      if (!passMaterial) {
        passMesh.dispose();
        return;
      }

      sourceMeshes.add(mesh);
      passMesh.material = passMaterial;
      passMesh.alphaIndex = unityRenderQueueToAlphaIndex(layer.config.renderQueue);
      passMesh.receiveShadows = false;
      passMesh.isPickable = false;
      passMesh.isVisible = true;
      passMesh.setEnabled(true);
      passMesh.renderingGroupId = renderingGroupId;
      setUnityAcrylicRuntimeMeshMetadata(passMesh, {
        unityMeshName: layer.unityMeshName,
        unityMaterialName: layer.materialName,
        unitySurface: layer.unitySurface,
        unityMaterialSlot: layer.materialSlot,
        runtimePassName: passName
      });
      passMeshes.push(passMesh);
    });
  });

  if (hideSourceMeshes) {
    sourceMeshes.forEach((mesh) => {
      mesh.isVisible = false;
      mesh.receiveShadows = false;
    });
  }

  return passMeshes;
}

function createGrabStickerPassMeshes(
  meshes: readonly AbstractMesh[],
  stickerMaterials: ReadonlyMap<string, ShaderMaterial>
) {
  return createStickerPassMeshes(meshes, stickerMaterials, {
    renderingGroupId: ACRYLIC_GRAB_RENDERING_GROUP,
    passName: "GrabPass",
    hideSourceMeshes: true,
    createPassMaterial: (material) => material
  });
}

function setGlassMeshesRenderingGroup(meshes: readonly AbstractMesh[]) {
  UNITY_ACRYLIC_GLASS_LAYERS.forEach((layer) => {
    meshes.forEach((mesh) => {
      if (matchesUnityAcrylicMeshName(mesh.name, layer.unityMeshName)) {
        mesh.renderingGroupId = ACRYLIC_VISIBLE_RENDERING_GROUP;
        if (mesh.material) {
          mesh.alphaIndex = alphaIndexOfMaterial(mesh.material);
        }
        setUnityAcrylicRuntimeMeshMetadata(mesh, {
          unityMeshName: layer.unityMeshName,
          unityMaterialName: layer.materialName,
          unitySurface: layer.unitySurface,
          runtimePassName: "GlassForwardPass"
        });
      }
    });
  });
}

export function createAcrylicMaterialExtension({
  scene,
  engine,
  meshes,
  item,
  sharedAssets,
  reflectionProbe,
  shadows,
  postProcessing
}: AcrylicMaterialExtensionOptions) {
  registerUnityAcrylicMaterialShaders();
  applyAcrylicRenderingOrder(scene);
  scene.setRenderingAutoClearDepthStencil(ACRYLIC_VISIBLE_RENDERING_GROUP, false, false, false);

  const refractionTexture = createAcrylicRefractionRenderTarget(scene, engine);
  applyAcrylicRenderingOrder(refractionTexture);
  refractionTexture.setRenderingAutoClearDepthStencil(ACRYLIC_VISIBLE_RENDERING_GROUP, false);
  const { runtime: textures, stickers } = createAcrylicRuntimeTextures(scene, item, sharedAssets, reflectionProbe);
  const materialLibrary = createAcrylicMaterialReplacements({
    scene,
    textures,
    stickers,
    reflectionProbe,
    shadows,
    refractionTexture
  });

  replaceAcrylicMaterials(meshes, materialLibrary.replacements);
  const stickerPassMeshes = createGrabStickerPassMeshes(meshes, materialLibrary.stickerMaterials);
  createGlassRefractionPassMeshes(meshes, materialLibrary.glassRefractionMaterials);
  setGlassMeshesRenderingGroup(meshes);
  fillAcrylicRefractionRenderList(refractionTexture, meshes, stickerPassMeshes);

  return {
    update(_elapsed: number, cameraPosition: Vector3) {
      materialLibrary.runtimeMaterials.forEach((material) => {
        updateAcrylicRuntimeUniforms(material, cameraPosition, postProcessing);
      });
      materialLibrary.shadowReceiverMaterials.forEach((material) => {
        setAcrylicShadowUniforms(material, shadows, materialLibrary.shadowFallbackTexture);
      });
    }
  };
}
