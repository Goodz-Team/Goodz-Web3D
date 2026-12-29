import { Constants } from "@babylonjs/core/Engines/constants";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector2, Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Scene } from "@babylonjs/core/scene";
import {
  createUnityDefaultBlackTexture,
  createUnitySolidColorCubemapTexture
} from "../../cardbag/textures";
import type { UnityPostRuntimeState } from "../../rendering/postProcessing";
import type { UnityReflectionProbeRuntime } from "../../rendering/reflectionProbe";
import {
  ENAMEL_BAKED_EDGE_ATTRIBUTES,
  ENAMEL_BAKED_EDGE_SAMPLERS,
  ENAMEL_BAKED_EDGE_SHADER_NAME,
  ENAMEL_BAKED_EDGE_UNIFORMS,
  registerBakedEnamelEdgeShader
} from "./bakedEnamelShaders";
import {
  BROOCH_CENTER_Z_OFFSET,
  BROOCH_RELIEF_DOMAIN,
  BROOCH_UNIT_SCALE
} from "./broochGeometry";
import {
  ENAMEL_BROOCH_ATTRIBUTES,
  ENAMEL_BROOCH_SAMPLERS,
  ENAMEL_BROOCH_SHADER_NAME,
  ENAMEL_BROOCH_UNIFORMS,
  registerEnamelBroochShader
} from "./broochShaders";
import type { EnamelPinShaderStyle } from "./types";

export type BroochTextureUrls = {
  sandNormalUrl: string;
  sandSparkleUrl: string;
  reliefTextureUrl?: string;
  enamelNormalTextureUrl?: string;
  stampNormalTextureUrl?: string;
};

export type BroochMaterialSystemOptions = {
  scene: Scene;
  textures: BroochTextureUrls;
  reflectionProbe: UnityReflectionProbeRuntime;
  postProcessing: UnityPostRuntimeState;
  shaderStyle?: EnamelPinShaderStyle;
};

export type BroochMaterialController = {
  bindMeshes(meshes: readonly AbstractMesh[]): void;
  update(cameraPosition: Vector3): void;
  dispose(): void;
};

function createDataTexture(
  scene: Scene,
  url: string,
  name: string,
  wrapU: number,
  wrapV: number
): Texture {
  const tex = new Texture(url, scene, false, false, Texture.TRILINEAR_SAMPLINGMODE);
  tex.name = name;
  tex.gammaSpace = false;
  tex.wrapU = wrapU;
  tex.wrapV = wrapV;
  tex.anisotropicFilteringLevel = 8;
  return tex;
}

export function createBroochMaterialSystem(
  options: BroochMaterialSystemOptions
): BroochMaterialController {
  const { scene, textures, reflectionProbe, postProcessing, shaderStyle = "brooch-vitreous" } = options;

  const fallbackCube = reflectionProbe.texture
    ? null
    : createUnitySolidColorCubemapTexture(scene, new Color3(0.85, 0.85, 0.85));

  if (shaderStyle === "baked-enamel-edge") {
    registerBakedEnamelEdgeShader();

    const fallbackBlack = createUnityDefaultBlackTexture(scene);
    const shadeTex = textures.reliefTextureUrl
      ? createDataTexture(
          scene,
          textures.reliefTextureUrl,
          "enamel-baked-shade-map",
          Texture.CLAMP_ADDRESSMODE,
          Texture.CLAMP_ADDRESSMODE
        )
      : null;
    const enamelNormalTex = textures.enamelNormalTextureUrl
      ? createDataTexture(
          scene,
          textures.enamelNormalTextureUrl,
          "enamel-baked-meniscus-normal",
          Texture.CLAMP_ADDRESSMODE,
          Texture.CLAMP_ADDRESSMODE
        )
      : null;
    const stampTex = textures.stampNormalTextureUrl
      ? createDataTexture(
          scene,
          textures.stampNormalTextureUrl,
          "enamel-baked-stamp-normal",
          Texture.CLAMP_ADDRESSMODE,
          Texture.CLAMP_ADDRESSMODE
        )
      : null;

    const bodyMaterial = new ShaderMaterial(
      "enamel-baked-edge-body-mat",
      scene,
      ENAMEL_BAKED_EDGE_SHADER_NAME,
      {
        attributes: [...ENAMEL_BAKED_EDGE_ATTRIBUTES],
        uniforms: [...ENAMEL_BAKED_EDGE_UNIFORMS],
        samplers: [...ENAMEL_BAKED_EDGE_SAMPLERS]
      }
    );
    bodyMaterial.backFaceCulling = true;
    bodyMaterial.alphaMode = Constants.ALPHA_DISABLE;
    bodyMaterial.setTexture("reflectionTex", reflectionProbe.texture ?? fallbackCube!);
    bodyMaterial.setTexture("shadeTex", shadeTex ?? fallbackBlack);
    bodyMaterial.setTexture("enamelNormalTex", enamelNormalTex ?? fallbackBlack);
    bodyMaterial.setTexture("stampTex", stampTex ?? fallbackBlack);
    bodyMaterial.setFloat("broochScale", BROOCH_UNIT_SCALE);
    bodyMaterial.setFloat("reflectionSpecularScale", reflectionProbe.enabled ? reflectionProbe.specularScale : 1);
    bodyMaterial.setFloat("reflectionSrgb", reflectionProbe.srgbDecode ? 1 : 0);
    bodyMaterial.setFloat("reflectionMipScale", reflectionProbe.specularMipScale);
    bodyMaterial.setFloat("reflectionMipBias", reflectionProbe.specularMipBias);
    bodyMaterial.setFloat("reflectionCubeSize", reflectionProbe.specularCubeSize);
    bodyMaterial.setFloat("reflectionLodGenerationScale", reflectionProbe.specularLodGenerationScale);
    bodyMaterial.setFloat("hasEnamelNormalMap", enamelNormalTex ? 1 : 0);
    bodyMaterial.setFloat("hasStampNormalMap", stampTex ? 1 : 0);
    bodyMaterial.setFloat("slide", 0);
    bodyMaterial.setVector2("lamp", new Vector2(0, 0));
    bodyMaterial.setFloat("outputLinear", 1);

    const syncUniforms = (cameraPosition: Vector3) => {
      bodyMaterial.setVector3("cameraPosition", cameraPosition);
      bodyMaterial.setFloat("outputLinear", postProcessing.linearOutputActive ? 1 : 0);
    };

    syncUniforms(Vector3.Zero());

    return {
      bindMeshes(meshes) {
        for (const mesh of meshes) {
          if (mesh.getTotalVertices() === 0) continue;
          mesh.material = bodyMaterial;
        }
      },
      update(cameraPosition) {
        syncUniforms(cameraPosition);
      },
      dispose() {
        bodyMaterial.dispose(true, false);
        fallbackCube?.dispose();
        shadeTex?.dispose();
        enamelNormalTex?.dispose();
        stampTex?.dispose();
        fallbackBlack.dispose();
      }
    };
  }

  registerEnamelBroochShader();

  const sandNormalTex = createDataTexture(
    scene,
    textures.sandNormalUrl,
    "enamel-brooch-sand-normal",
    Texture.WRAP_ADDRESSMODE,
    Texture.WRAP_ADDRESSMODE
  );
  const sandSparkleTex = createDataTexture(
    scene,
    textures.sandSparkleUrl,
    "enamel-brooch-sand-sparkle",
    Texture.WRAP_ADDRESSMODE,
    Texture.WRAP_ADDRESSMODE
  );
  const reliefTex = textures.reliefTextureUrl
    ? createDataTexture(
        scene,
        textures.reliefTextureUrl,
        "enamel-brooch-front-relief",
        Texture.CLAMP_ADDRESSMODE,
        Texture.CLAMP_ADDRESSMODE
      )
    : null;
  const fallbackBlack = reliefTex ? null : createUnityDefaultBlackTexture(scene);

  const bodyMaterial = new ShaderMaterial("enamel-brooch-body-mat", scene, ENAMEL_BROOCH_SHADER_NAME, {
    attributes: [...ENAMEL_BROOCH_ATTRIBUTES],
    uniforms: [...ENAMEL_BROOCH_UNIFORMS],
    samplers: [...ENAMEL_BROOCH_SAMPLERS]
  });
  bodyMaterial.backFaceCulling = true;
  bodyMaterial.alphaMode = Constants.ALPHA_DISABLE;
  bodyMaterial.setTexture("reflectionTex", reflectionProbe.texture ?? fallbackCube!);
  bodyMaterial.setTexture("sandNormalTex", sandNormalTex);
  bodyMaterial.setTexture("sandSparkleTex", sandSparkleTex);
  bodyMaterial.setTexture("reliefTex", reliefTex ?? fallbackBlack!);
  bodyMaterial.setFloat("broochScale", BROOCH_UNIT_SCALE);
  bodyMaterial.setVector3("partOriginBlender", new Vector3(0, 0, -BROOCH_CENTER_Z_OFFSET));
  bodyMaterial.setFloat("reflectionSpecularScale", reflectionProbe.enabled ? reflectionProbe.specularScale : 1);
  bodyMaterial.setFloat("reflectionSrgb", reflectionProbe.srgbDecode ? 1 : 0);
  bodyMaterial.setFloat("reflectionMipScale", reflectionProbe.specularMipScale);
  bodyMaterial.setFloat("reflectionMipBias", reflectionProbe.specularMipBias);
  bodyMaterial.setFloat("reflectionCubeSize", reflectionProbe.specularCubeSize);
  bodyMaterial.setFloat("reflectionLodGenerationScale", reflectionProbe.specularLodGenerationScale);
  bodyMaterial.setFloat("hasReliefMap", reliefTex ? 1 : 0);
  bodyMaterial.setVector4(
    "reliefDomain",
    new Vector4(
      BROOCH_RELIEF_DOMAIN.centerX,
      BROOCH_RELIEF_DOMAIN.centerZ,
      BROOCH_RELIEF_DOMAIN.span,
      1 / BROOCH_RELIEF_DOMAIN.resolution
    )
  );
  bodyMaterial.setFloat("outputLinear", 1);

  const syncUniforms = (cameraPosition: Vector3) => {
    bodyMaterial.setVector3("cameraPosition", cameraPosition);
    bodyMaterial.setFloat("outputLinear", postProcessing.linearOutputActive ? 1 : 0);
  };

  syncUniforms(Vector3.Zero());

  return {
    bindMeshes(meshes) {
      for (const mesh of meshes) {
        if (mesh.getTotalVertices() === 0) continue;
        mesh.material = bodyMaterial;
      }
    },
    update(cameraPosition) {
      syncUniforms(cameraPosition);
    },
    dispose() {
      bodyMaterial.dispose(true, false);
      fallbackCube?.dispose();
      sandNormalTex.dispose();
      sandSparkleTex.dispose();
      reliefTex?.dispose();
      fallbackBlack?.dispose();
    }
  };
}
