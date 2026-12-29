import { Constants } from "@babylonjs/core/Engines/constants";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Scene } from "@babylonjs/core/scene";
import {
  createUnityDefaultBlackTexture,
  createUnitySolidColorCubemapTexture
} from "../../cardbag/textures";
import type { UnityPostRuntimeState } from "../../rendering/postProcessing";
import type { UnityReflectionProbeRuntime } from "../../rendering/reflectionProbe";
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

export type BroochTextureUrls = {
  sandNormalUrl: string;
  sandSparkleUrl: string;
  reliefTextureUrl?: string;
};

export type BroochMaterialSystemOptions = {
  scene: Scene;
  textures: BroochTextureUrls;
  reflectionProbe: UnityReflectionProbeRuntime;
  postProcessing: UnityPostRuntimeState;
};

export type BroochMaterialController = {
  bindMeshes(meshes: readonly AbstractMesh[]): void;
  update(cameraPosition: Vector3): void;
  dispose(): void;
};

function createSandTexture(scene: Scene, url: string, name: string): Texture {
  const tex = new Texture(url, scene, false, false, Texture.TRILINEAR_SAMPLINGMODE);
  tex.name = name;
  tex.gammaSpace = false;
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = 8;
  return tex;
}

function createReliefTexture(scene: Scene, url: string): Texture {
  const tex = new Texture(url, scene, false, false, Texture.TRILINEAR_SAMPLINGMODE);
  tex.name = "enamel-brooch-front-relief";
  tex.gammaSpace = false;
  tex.wrapU = Texture.CLAMP_ADDRESSMODE;
  tex.wrapV = Texture.CLAMP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = 8;
  return tex;
}

export function createBroochMaterialSystem(
  options: BroochMaterialSystemOptions
): BroochMaterialController {
  const { scene, textures, reflectionProbe, postProcessing } = options;

  registerEnamelBroochShader();

  const fallbackCube = reflectionProbe.texture
    ? null
    : createUnitySolidColorCubemapTexture(scene, new Color3(0.85, 0.85, 0.85));
  const sandNormalTex = createSandTexture(scene, textures.sandNormalUrl, "enamel-brooch-sand-normal");
  const sandSparkleTex = createSandTexture(scene, textures.sandSparkleUrl, "enamel-brooch-sand-sparkle");
  const reliefTex = textures.reliefTextureUrl ? createReliefTexture(scene, textures.reliefTextureUrl) : null;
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
