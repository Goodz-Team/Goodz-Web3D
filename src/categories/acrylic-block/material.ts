import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { createUnityImportedTexture, createUnityRawCubemapTexture } from "../../cardbag/textures";
import { createImageCubemapTexture } from "../../rendering/cubemap/texture";
import type { CardBagViewerSpec } from "../../runtime/cardBagViewer";
import { createAcrylicGrabTexture } from "../acrylic/grab-screen/grabScreen";
import { ACRYLIC_GRAB_RENDERING_GROUP, ACRYLIC_VISIBLE_RENDERING_GROUP } from "../acrylic/layers/layers";
import { applyAcrylicRenderingOrder } from "../acrylic/layers/renderOrder";
import { createAcrylicMaterialReplacements } from "../acrylic/material/factory";
import { setAcrylicShadowUniforms, updateAcrylicRuntimeUniforms } from "../acrylic/material/uniforms";
import { registerUnityAcrylicMaterialShaders } from "../acrylic/shaders";
import { materialAlphaIndex } from "../standee/layers";
import type { BlockAssets, BlockItem } from "./catalog";
import { BLOCK_GLASS, BLOCK_STICKERS } from "./presets";
import { BLOCK_LIGHTS } from "./scene";

type BlockContext = Parameters<NonNullable<CardBagViewerSpec["afterTuneMeshes"]>>[0];

export function bindBlockGlass(
  { scene, engine, meshes, reflectionProbe, shadows, postProcessing }: BlockContext,
  { textures, noiseCubeUrl }: BlockAssets,
  item: BlockItem
) {
  registerUnityAcrylicMaterialShaders();
  applyAcrylicRenderingOrder(scene);
  scene.setRenderingAutoClearDepthStencil(ACRYLIC_VISIBLE_RENDERING_GROUP, false);

  const glassCube = createImageCubemapTexture(scene, textures.glassCubeTextureUrl, {
    sourceMapping: "equirectangular", faceSize: 256, linearFloatUpload: true, generateMipMaps: false
  });
  const laserCube = createImageCubemapTexture(scene, noiseCubeUrl, {
    sourceMapping: "singleFace", faceSize: 512, linearFloatUpload: true, generateMipMaps: false
  });
  const normal = createUnityImportedTexture(scene, textures.glassRefractionNormalTextureUrl, undefined, true);
  const refraction = createUnityImportedTexture(scene, textures.glassCircleRefractionNormalTextureUrl, undefined, true);
  const stickerNormal = createUnityImportedTexture(scene, textures.backNormalTexture);
  normal.gammaSpace = refraction.gammaSpace = stickerNormal.gammaSpace = false;
  const stickers = {
    front: createUnityImportedTexture(scene, item.frontTextureUrl, Texture.TRILINEAR_SAMPLINGMODE),
    back: createUnityImportedTexture(scene, item.backTextureUrl, Texture.TRILINEAR_SAMPLINGMODE)
  };
  for (const texture of Object.values(stickers)) {
    texture.hasAlpha = true;
    texture.gammaSpace = false;
    texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE;
    texture.anisotropicFilteringLevel = 8;
  }
  const library = createAcrylicMaterialReplacements({
    scene, reflectionProbe, shadows,
    lighting: BLOCK_LIGHTS,
    refractionTexture: createAcrylicGrabTexture(scene, engine),
    layers: { glass: BLOCK_GLASS, stickers: BLOCK_STICKERS },
    textures: {
      glassCube, laserCube,
      reflectionProbe: reflectionProbe.texture ?? glassCube,
      glassNormal: normal,
      glassRefractionNormal: refraction,
      glassCircleRefractionNormal: refraction,
      stickerNormal
    },
    stickers
  });

  const stickerLaser = createUnityRawCubemapTexture(scene, textures.frontLaserCubemap, {
    linearFloatUpload: true
  });
  for (const material of library.stickerMaterials.values()) {
    material.setTexture("laserTex", stickerLaser);
  }
  const edgePasses = library.runtimeMaterials.filter((material) => !library.stickerMaterials.has(material.name));

  for (const mesh of meshes) {
    if (!mesh.getTotalVertices()) continue;
    const edge = mesh.name.endsWith("_Circle");
    const side = mesh.name.endsWith("_Face") ? "front" : "back";
    const passes = edge ? edgePasses : BLOCK_STICKERS
      .filter((layer) => layer.textureSide === side)
      .map((layer) => library.stickerMaterials.get(layer.materialName)!);
    passes.forEach((material, index) => {
      const pass = index === 0 ? mesh : mesh.clone(`${mesh.name}.${material.name}`, mesh.parent, true);
      if (!pass) throw new Error(`无法创建方砖玻璃层 ${material.name}`);
      pass.material = material;
      pass.alphaIndex = materialAlphaIndex(material);
      pass.renderingGroupId = edge ? ACRYLIC_VISIBLE_RENDERING_GROUP : ACRYLIC_GRAB_RENDERING_GROUP;
      pass.isPickable = false;
    });
  }

  return {
    update(_elapsed: number, cameraPosition: Vector3) {
      for (const material of library.runtimeMaterials) {
        updateAcrylicRuntimeUniforms(material, cameraPosition, postProcessing);
      }
      for (const material of library.shadowReceiverMaterials) {
        setAcrylicShadowUniforms(material, shadows, library.shadowFallbackTexture);
      }
    }
  };
}
