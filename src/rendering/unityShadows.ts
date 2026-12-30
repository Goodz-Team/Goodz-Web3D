import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Camera } from "@babylonjs/core/Cameras/camera";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { Matrix, Vector2 } from "@babylonjs/core/Maths/math.vector";
import type { Nullable } from "@babylonjs/core/types";
import { Scene } from "@babylonjs/core/scene";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { UNITY_SHADOWS } from "../config/unityScene";

export type UnityDirectionalShadowSettings = {
  unityShadowType: number;
  unityStrength: number;
  unityBias: number;
  unityNormalBias: number;
  unitySoftShadowQuality: number;
  mapSize: number;
  frustumEdgeFalloff: number;
  shadowOrthoScale: number;
  babylonBias: number;
  babylonNormalBias: number;
  receiverBias: number;
  softnessTexels: number;
  minimumVisibility: number;
  strength: number;
};

export type UnityCardBagShadowLightBinding = {
  enabled: boolean;
  texture: Nullable<Texture>;
  getTransformMatrix: () => Matrix;
  depthValues: Vector2;
  texelSize: Vector2;
  depthIsFloat: boolean;
  receiverBias: number;
  softnessTexels: number;
  minimumVisibility: number;
  strength: number;
};

export type UnityCardBagShadowBinding = {
  enabled: boolean;
  depthIsFloat: boolean;
  key: UnityCardBagShadowLightBinding;
  violet: UnityCardBagShadowLightBinding;
};

type UnityCardBagShadowSystemOptions = {
  scene: Scene;
  camera: Camera;
  enabled: boolean;
  keyLight: DirectionalLight;
  violetLight?: DirectionalLight | null;
  keySettings?: UnityDirectionalShadowSettings;
  violetSettings?: UnityDirectionalShadowSettings;
  transparentCasters?: boolean;
  shouldCastMesh?: (mesh: AbstractMesh) => boolean;
  shouldMarkMeshShadowReceiver?: (mesh: AbstractMesh) => boolean;
};

const IDENTITY_MATRIX = Matrix.Identity();
const DISABLED_SHADOW_LIGHT: UnityCardBagShadowLightBinding = {
  enabled: false,
  texture: null,
  getTransformMatrix: () => IDENTITY_MATRIX,
  depthValues: new Vector2(1, 1),
  texelSize: new Vector2(1, 1),
  depthIsFloat: false,
  receiverBias: 0,
  softnessTexels: 0,
  minimumVisibility: 1,
  strength: 0
};

function canUseFloatShadowDepth(scene: Scene) {
  const caps = scene.getEngine().getCaps();
  return Boolean(
    (caps.textureHalfFloatRender && caps.textureHalfFloatLinearFiltering) ||
      (caps.textureFloatRender && caps.textureFloatLinearFiltering)
  );
}

function createDirectionalShadowBinding(
  camera: Camera,
  light: DirectionalLight,
  settings: UnityDirectionalShadowSettings,
  depthIsFloat: boolean,
  transparentCasters: boolean
) {
  light.autoUpdateExtends = true;
  light.autoCalcShadowZBounds = true;
  light.shadowOrthoScale = settings.shadowOrthoScale;

  // Both the shadow texture and its depth attachment must fit on this device.
  const { maxTextureSize, maxRenderTextureSize } = light.getScene().getEngine().getCaps();
  const targetSize = Math.min(settings.mapSize, maxTextureSize, maxRenderTextureSize);
  const generator = new ShadowGenerator(targetSize, light, false, camera);
  generator.bias = settings.babylonBias;
  generator.normalBias = settings.babylonNormalBias;
  generator.frustumEdgeFalloff = settings.frustumEdgeFalloff;
  generator.forceBackFacesOnly = false;
  generator.usePoissonSampling = true;
  generator.transparencyShadow = transparentCasters;

  const shadowMap = generator.getShadowMapForRendering() ?? generator.getShadowMap();
  const mapSize = shadowMap?.getSize().width ?? targetSize;
  const depthValues = new Vector2(1, 1);
  const updateDepthValues = () => {
    const depthMin = light.getDepthMinZ(camera);
    const depthMax = light.getDepthMaxZ(camera);
    depthValues.set(depthMin, depthMin + depthMax);
  };
  updateDepthValues();

  return {
    generator,
    mapSize,
    binding: {
      enabled: true,
      texture: shadowMap,
      getTransformMatrix: () => {
        const transformMatrix = generator.getTransformMatrix();
        updateDepthValues();
        return transformMatrix;
      },
      depthValues,
      texelSize: new Vector2(1 / mapSize, 1 / mapSize),
      depthIsFloat,
      receiverBias: settings.receiverBias,
      softnessTexels: settings.softnessTexels,
      minimumVisibility: settings.minimumVisibility,
      strength: settings.strength
    } satisfies UnityCardBagShadowLightBinding
  };
}

export function createUnityCardBagShadowSystem({
  scene,
  camera,
  enabled,
  keyLight,
  violetLight,
  keySettings = UNITY_SHADOWS.mainDirectional,
  violetSettings = UNITY_SHADOWS.additionalDirectional,
  transparentCasters = false,
  shouldCastMesh = () => true,
  shouldMarkMeshShadowReceiver = () => true
}: UnityCardBagShadowSystemOptions) {
  const depthIsFloat = canUseFloatShadowDepth(scene);
  const keyShadow = enabled
    ? createDirectionalShadowBinding(
        camera,
        keyLight,
        keySettings,
        depthIsFloat,
        transparentCasters
      )
    : null;
  const violetShadow = enabled && violetLight
    ? createDirectionalShadowBinding(
        camera,
        violetLight,
        violetSettings,
        depthIsFloat,
        transparentCasters
      )
    : null;

  const binding: UnityCardBagShadowBinding = {
    enabled,
    depthIsFloat,
    key: keyShadow?.binding ?? DISABLED_SHADOW_LIGHT,
    violet: violetShadow?.binding ?? DISABLED_SHADOW_LIGHT
  };

  function registerMeshes(meshes: readonly AbstractMesh[]) {
    if (!enabled) {
      return 0;
    }

    let registered = 0;
    const seen = new Set<AbstractMesh>();
    meshes.forEach((mesh) => {
      if (seen.has(mesh)) {
        return;
      }

      seen.add(mesh);

      if (mesh.getTotalVertices() <= 0) {
        return;
      }

      mesh.receiveShadows = shouldMarkMeshShadowReceiver(mesh);
      if (shouldCastMesh(mesh)) {
        keyShadow?.generator.addShadowCaster(mesh, false);
        violetShadow?.generator.addShadowCaster(mesh, false);
        registered += 1;
      }

    });

    return registered;
  }

  return {
    binding,
    registerMeshes,
    getDebugState() {
      return {
        enabled,
        depthIsFloat,
        transparentCasters,
        keyMapSize: keyShadow?.mapSize ?? 0,
        violetMapSize: violetShadow?.mapSize ?? 0,
        keyTexture: Boolean(keyShadow?.binding.texture),
        violetTexture: Boolean(violetShadow?.binding.texture)
      };
    }
  };
}
