import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { Engine } from "@babylonjs/core/Engines/engine";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { Scene } from "@babylonjs/core/scene";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import "@babylonjs/core/Materials/Textures/Loaders/exrTextureLoader";
import "@babylonjs/loaders/glTF/2.0";
import { importModelWithOptionalObjLoader } from "./modelLoader";
import {
  createUnityCardBagMaterialSystem,
  type UnityCardBagDirectionalShadowSources,
  type UnityCardBagLightConfig,
  type UnityCardBagMaterialOptions,
  UNITY_SCALE
} from "../cardbag/materialSystem";
import {
  ENABLE_UNITY_POST_PROCESSING,
  ENABLE_UNITY_REFLECTION_PROBE,
  DISABLE_IOS_HDR_PREFILTER,
  USE_IOS_WEBKIT_SAFE_MODE,
  IOS_RENDER_SKIP_REASON,
  REFLECTION_PROBE_SKIP_REASON,
  UNITY_SHADOWS
} from "../config/unityScene";
import {
  loadingDurationSince,
  writeLoadingTimelineMark,
  type LoadingTimelineContext
} from "../debug/loadingTimeline";
import { writeDebugLog } from "../debug/log";
import { DEBUG_BUILD_ID, getUnityPostDebugOptions } from "../debug/options";
import { syncEngineBackBufferSize } from "../platform/webgl";
import { getParallelShaderCompileScope } from "../platform/babylonShaderCompileGuard";
import { createCardBagEngine } from "./cardBagEngine";
import { warmupShaderMaterials } from "./shaderWarmup";
import {
  collectImageSourceLimits,
  validateImageSourceLimits,
  type ImageSourceLimit
} from "../platform/imageLimits";
import {
  applyUnityLinearResolve,
  applyUnityPostProcessing,
  createUnityPostRuntimeState,
  UNITY_POST,
  type UnityPostRuntimeState,
  type UnityPostProcessingBloomOverrides,
  type UnityPostProcessingLiftGammaGainOverrides
} from "../rendering/postProcessing";
import {
  createUnityReflectionProbe,
  prefetchUnityReflectionProbeData,
  UNITY_PRE_REFLECTION_PROBE_001,
  type UnityReflectionProbeDefinition,
  type UnityReflectionProbeRuntime
} from "../rendering/reflectionProbe";
import {
  createUnityCardBagShadowSystem,
  type UnityCardBagShadowBinding,
  type UnityDirectionalShadowSettings
} from "../rendering/unityShadows";
import { createMobileObjectFramingController } from "./framing/mobileFraming";
import { createTurntableGestureController } from "./interaction/turntableGesture";
import { createCardBagViewerLifecycle } from "./lifecycle/cardBagViewerLifecycle";
import {
  assertViewerCanvasConnected,
  disposeBabylonRuntimeResourcesAfterModelImport
} from "./lifecycle/viewerResourceLifecycle";
import { ensureUnityTangents, getHierarchyBounds } from "./mesh/geometry";
import type { DisplayRegion, ThumbnailRegion, ViewerRuntime } from "./viewerTypes";

type CardBagRenderableItem = {
  id: string;
  name: string;
  thumbnailUrl: string;
  thumbnailRegion?: ThumbnailRegion;
};

export type CardBagCameraScene = {
  fovDegrees: number;
  nearClip: number;
  farClip: number;
  rotationDegrees: Vector3;
  position: Vector3;
  /** When true, vertical FOV is recalculated on resize to preserve horizontal FOV. */
  preserveHorizontalFov?: boolean;
  /** Reference aspect ratio (width/height) at which fovDegrees was measured. */
  referenceAspectRatio?: number;
};

type CardBagObjectScene = {
  position: Vector3;
  localEulerDegrees: Vector3;
  importScale: number;
};

type CardBagViewerScene = {
  renderSettings: {
    ambientIntensity: number;
    reflectionIntensity: number;
    environmentReflectionColor?: Color3;
    environmentReflectionIntensity?: number;
  };
  camera: CardBagCameraScene;
  object: CardBagObjectScene;
  autoRotate: {
    initialYawDegrees: number;
  };
};

type CardBagPointLightConfig = {
  position: Vector3;
  color: Color3;
  intensity: number;
  range: number;
};

type CardBagDirectionalLightSpec = {
  id: string;
  name: string;
  config: UnityCardBagLightConfig & {
    position: Vector3;
  };
};

type CardBagPointLightSpec = {
  name: string;
  config: CardBagPointLightConfig;
};

type CardBagViewerLights = {
  directional: CardBagDirectionalLightSpec[];
  point?: CardBagPointLightSpec;
  material: {
    directionalKeyId: string;
    directionalVioletId: string;
    directionalFillId?: string;
    shadowSources?: Partial<UnityCardBagDirectionalShadowSources>;
  };
  shadow: {
    enabled?: boolean;
    keyLightId: string;
    violetLightId?: string;
    keySettings?: UnityDirectionalShadowSettings;
    violetSettings?: UnityDirectionalShadowSettings;
    meshSource?: "loaded" | "scene";
    transparentCasters?: boolean;
    shouldCastMesh?: (mesh: AbstractMesh) => boolean;
    shouldMarkMeshShadowReceiver?: (mesh: AbstractMesh) => boolean;
  };
};

type CardBagViewerExtension = {
  update?: (elapsed: number, cameraPosition: Vector3) => void;
};

export type CardBagPostProcessingBloomOverrides = UnityPostProcessingBloomOverrides;

export type CardBagPostProcessingLiftGammaGainOverrides = UnityPostProcessingLiftGammaGainOverrides;

export type CardBagPostProcessingOptions = {
  bloomAlphaMask?: boolean;
  bloom?: CardBagPostProcessingBloomOverrides;
  liftGammaGain?: CardBagPostProcessingLiftGammaGainOverrides;
  msaaSamples?: number;
  fxaaEnabled?: boolean;
};

type CardBagViewerMaterialRuntimeKey =
  | "reflectionProbeEnabled"
  | "reflectionIntensity"
  | "reflectionTexture"
  | "reflectionMipScale"
  | "reflectionMipBias"
  | "reflectionSeamSmoothness"
  | "reflectionCubeSize"
  | "reflectionLodGenerationScale"
  | "reflectionDirectionTransform"
  | "reflectionSrgbDecode"
  | "directionalKey"
  | "directionalViolet"
  | "directionalFill"
  | "directionalShadowSources"
  | "shadows"
  | "environmentReflectionColor"
  | "environmentReflectionIntensity"
  | "postProcessing";

type CardBagViewerMaterialOptions = UnityCardBagMaterialOptions extends infer T
  ? T extends unknown
    ? Omit<T, CardBagViewerMaterialRuntimeKey>
    : never
  : never;

export type CardBagViewerSpec = {
  canvas: HTMLCanvasElement;
  item: CardBagRenderableItem;
  debugPrefix?: string;
  cameraName: string;
  stageRootName: string;
  objectRootName: string;
  visualRootName: string;
  assetRootName: string;
  modelUrl?: string;
  /** Optional procedural mesh builder when the category does not load an external GLB/OBJ model. */
  createProceduralMeshes?: (scene: Scene) => Promise<AbstractMesh[]> | AbstractMesh[];
  renderDevicePixelRatio?: number;
  loadingTimeline?: LoadingTimelineContext;
  signal?: AbortSignal;
  centerImportedAsset?: boolean;
  visualRootYawDegrees?: number;
  scene: CardBagViewerScene;
  cameraByOrientation?: {
    vertical: CardBagCameraScene;
    horizontal: CardBagCameraScene;
  };
  reflectionProbe: {
    textureUrl: string;
    definition?: UnityReflectionProbeDefinition;
  };
  lights: CardBagViewerLights;
  interaction?: {
    pitchEnabled?: boolean;
    pitchPivot?: "modelBoundsCenter";
    yawPivot?: "modelBoundsCenter";
  };
  mobileFramingCentering?: boolean;
  frameWithProjection?: boolean;
  engineAntialias?: boolean;
  /** 在首帧前并行预热可见材质与 HDR 反射。只用于已验证的独立渲染场景。 */
  parallelShaderWarmup?: boolean;
  assetRotation?: { x?: number; y?: number; z?: number };
  postProcessing?: CardBagPostProcessingOptions;
  imageTextureLimits?: ImageSourceLimit[];
  /**
   * Target square region in CSS pixels relative to the container top-left.
   * When set, the viewer frames the object to fit inside this region instead
   * of filling the full container.
   */
  displayRegion?: DisplayRegion;
  /** displayRegion 模式下物体占目标区域的比例，按品类配置；缺省用 framing 默认值 */
  displayRegionFitRatio?: number;
  /** 3D 背景是否透明（透出页面底色）。默认 false，使用不透明清屏色 */
  transparentBackground?: boolean;
  materials?: CardBagViewerMaterialOptions | null;
  beforeTuneMeshes?: (context: { meshes: AbstractMesh[] }) => Promise<void> | void;
  /**
   * Filter which meshes participate in mobile framing / centering calculations.
   * Meshes excluded here are still rendered; they are only ignored for framing.
   */
  framingMeshFilter?: (mesh: AbstractMesh) => boolean;
  afterTuneMeshes?: (context: {
    scene: Scene;
    engine: Engine;
    camera: FreeCamera;
    meshes: AbstractMesh[];
    reflectionProbe: UnityReflectionProbeRuntime;
    shadows: UnityCardBagShadowBinding;
    postProcessing: UnityPostRuntimeState;
  }) => Promise<CardBagViewerExtension | void> | CardBagViewerExtension | void;
};

function debugEvent(prefix: string | undefined, name: string) {
  return `${prefix ?? ""}${name}`;
}

function getDirectionalLight(
  lights: Map<string, DirectionalLight>,
  id: string,
  usage: string
) {
  const light = lights.get(id);

  if (!light) {
    throw new Error(`Missing CardBag ${usage} directional light: ${id}`);
  }

  return light;
}

/**
 * Compute the vertical FOV needed to preserve a target horizontal FOV
 * when the viewport aspect ratio changes.
 *
 * Babylon.js camera.fov is vertical; horizontal FOV is derived as:
 *   hfov = 2 * atan(tan(vfov / 2) * aspect)
 *
 * Given a reference aspect where vfov is known, solve for the vfov that
 * yields the same hfov at a new aspect:
 *   new_vfov = 2 * atan(tan(ref_vfov / 2) / new_aspect)
 */
function computeVerticalFovForHorizontalFov(
  refFovDegrees: number,
  refAspectRatio: number,
  currentAspectRatio: number
): number {
  const halfRefVfovRad = (refFovDegrees * Math.PI) / 360;
  return (2 * Math.atan((Math.tan(halfRefVfovRad) * refAspectRatio) / currentAspectRatio) * 180) / Math.PI;
}

export async function createCardBagViewer({
  canvas,
  item,
  debugPrefix,
  cameraName,
  stageRootName,
  objectRootName,
  visualRootName,
  assetRootName,
  modelUrl,
  createProceduralMeshes,
  renderDevicePixelRatio,
  loadingTimeline,
  centerImportedAsset = true,
  visualRootYawDegrees = 180,
  scene: sceneConfig,
  reflectionProbe: reflectionProbeConfig,
  lights: lightSpecs,
  interaction,
  engineAntialias: requestedEngineAntialias,
  parallelShaderWarmup,
  postProcessing,
  imageTextureLimits,
  displayRegion,
  displayRegionFitRatio,
  transparentBackground = false,
  materials,
  beforeTuneMeshes,
  afterTuneMeshes,
  framingMeshFilter,
  cameraByOrientation,
  mobileFramingCentering = true,
  frameWithProjection,
  signal
}: CardBagViewerSpec): Promise<ViewerRuntime> {
  const displayRegionRef: { current: DisplayRegion | undefined } = { current: displayRegion };

  writeLoadingTimelineMark("loading.runtime.start", loadingTimeline, {
    modelUrl
  });

  canvas.hidden = false;
  canvas.style.display = "block";

  writeDebugLog("info", debugEvent(debugPrefix, "bootstrap.module.ready"), {
    debugBuildId: DEBUG_BUILD_ID,
    itemId: item.id,
    devicePixelRatio: window.devicePixelRatio,
    canvasClientSize: {
      width: canvas.clientWidth,
      height: canvas.clientHeight
    }
  });

  const imageValidationStartedAt = performance.now();
  const imageSources = [
    ...(materials
      ? collectImageSourceLimits(Object.values(materials.assets).filter((value) => typeof value === "string"))
      : []),
    ...(imageTextureLimits ?? [])
  ];
  writeLoadingTimelineMark("loading.runtime.imageLimits.start", loadingTimeline, {
    imageSourceCount: imageSources.length
  });
  // 反射探针的 fetch/EXR 解码/图集拆分不依赖 engine,和引擎初始化、模型加载并行
  const reflectionProbePrefetchedData = ENABLE_UNITY_REFLECTION_PROBE
    ? prefetchUnityReflectionProbeData(
        reflectionProbeConfig.textureUrl,
        reflectionProbeConfig.definition ?? UNITY_PRE_REFLECTION_PROBE_001,
        loadingTimeline,
        signal
      )
    : undefined;
  void reflectionProbePrefetchedData?.catch(() => undefined);

  // 校验和引擎初始化/模型加载/反射探针并行,材质系统创建前再 await
  const imageValidationPromise = validateImageSourceLimits(imageSources, signal).then(() => {
    writeLoadingTimelineMark("loading.runtime.imageLimits.done", loadingTimeline, {
      durationMs: loadingDurationSince(imageValidationStartedAt)
    });
  });
  void imageValidationPromise.catch(() => undefined);
  assertViewerCanvasConnected(canvas, signal);

  const postDebug = getUnityPostDebugOptions();
  const enableRuntimeUnityPostProcessing = ENABLE_UNITY_POST_PROCESSING && postDebug.postEnabled;
  const engine = await createCardBagEngine({
    canvas,
    item,
    debugPrefix,
    renderDevicePixelRatio,
    loadingTimeline,
    engineAntialias: requestedEngineAntialias,
    postProcessingEnabled: enableRuntimeUnityPostProcessing,
    signal
  });
  let unityPostRuntime = createUnityPostRuntimeState(enableRuntimeUnityPostProcessing);

  let sceneForCleanup: Scene | null = null;
  let gestureForCleanup: ReturnType<typeof createTurntableGestureController> | null = null;
  let importModelPromise: Promise<{ meshes: AbstractMesh[] }> | null = null;

  try {
  assertViewerCanvasConnected(canvas, signal);
  const scene = new Scene(engine);
  sceneForCleanup = scene;
  (window as Window & { __scene?: Scene }).__scene = scene;
  // 透明背景的 RGB 也必须清零，避免浏览器合成时把隐藏的底色叠到宿主页面上。
  scene.clearColor = transparentBackground
    ? new Color4(0, 0, 0, 0)
    : new Color4(0.0021, 0.0021, 0.0021, 1);
  scene.ambientColor = new Color3(
    sceneConfig.renderSettings.ambientIntensity,
    sceneConfig.renderSettings.ambientIntensity,
    sceneConfig.renderSettings.ambientIntensity
  );

  function applyCameraConfig(config: CardBagCameraScene) {
    camera.position.copyFrom(config.position);
    camera.rotation = new Vector3(
      (config.rotationDegrees.x * Math.PI) / 180,
      (config.rotationDegrees.y * Math.PI) / 180,
      (config.rotationDegrees.z * Math.PI) / 180
    );
    const vFovDegrees =
      config.preserveHorizontalFov && config.referenceAspectRatio
        ? computeVerticalFovForHorizontalFov(
            config.fovDegrees,
            config.referenceAspectRatio,
            canvas.clientWidth / canvas.clientHeight || 1
          )
        : config.fovDegrees;
    camera.fov = (vFovDegrees * Math.PI) / 180;
    camera.minZ = config.nearClip;
    camera.maxZ = config.farClip;
  }

  function getEffectiveCameraConfig(): CardBagCameraScene {
    if (!cameraByOrientation) return sceneConfig.camera;
    const isPortrait = canvas.clientHeight > canvas.clientWidth;
    return isPortrait ? cameraByOrientation.vertical : cameraByOrientation.horizontal;
  }

  const effectiveCamera = getEffectiveCameraConfig();
  const camera = new FreeCamera(cameraName, effectiveCamera.position.clone(), scene);
  applyCameraConfig(effectiveCamera);
  camera.inputs.clear();

  const withParallelCompilation = parallelShaderWarmup && !USE_IOS_WEBKIT_SAFE_MODE
    ? getParallelShaderCompileScope(engine)
    : undefined;
  const reflectionProbeStartedAt = performance.now();
  writeLoadingTimelineMark("loading.runtime.reflectionProbe.start", loadingTimeline, {
    textureUrl: reflectionProbeConfig.textureUrl
  });
  const reflectionProbePromise = createUnityReflectionProbe(scene, {
    enabled: ENABLE_UNITY_REFLECTION_PROBE,
    intensity: sceneConfig.renderSettings.reflectionIntensity,
    disableHdrPrefilter: DISABLE_IOS_HDR_PREFILTER || engine.webGLVersion < 2,
    textureUrl: reflectionProbeConfig.textureUrl,
    definition: reflectionProbeConfig.definition,
    prefetchedData: reflectionProbePrefetchedData,
    deferPrefilter: withParallelCompilation ? "warmup" : true,
    loadingTimeline
  }).then((reflectionProbe) => {
    writeDebugLog("info", debugEvent(debugPrefix, "unity.reflectionProbe.result"), {
      requested: ENABLE_UNITY_REFLECTION_PROBE,
      enabled: reflectionProbe.enabled,
      skipped: Boolean(REFLECTION_PROBE_SKIP_REASON),
      skipReason: REFLECTION_PROBE_SKIP_REASON,
      fallback: ENABLE_UNITY_REFLECTION_PROBE && !reflectionProbe.enabled,
      prefilterMode: reflectionProbe.prefilterMode,
      specularScale: reflectionProbe.specularScale,
      specularMipScale: reflectionProbe.specularMipScale,
      specularMipBias: reflectionProbe.specularMipBias,
      srgbDecode: reflectionProbe.srgbDecode
    });
    writeLoadingTimelineMark("loading.runtime.reflectionProbe.done", loadingTimeline, {
      durationMs: loadingDurationSince(reflectionProbeStartedAt),
      enabled: reflectionProbe.enabled,
      prefilterMode: reflectionProbe.prefilterMode
    });
    return reflectionProbe;
  });

  const importModelStartedAt = performance.now();
  writeLoadingTimelineMark("loading.runtime.modelImport.start", loadingTimeline, {
    modelUrl: modelUrl ?? "procedural"
  });
  if (modelUrl) {
    const modelExtension = modelUrl.match(/\.(glb|gltf|obj|stl)$/i)?.[0]?.toLowerCase() ?? ".glb";
    importModelPromise = importModelWithOptionalObjLoader(modelUrl, scene, modelExtension).then((result) => {
      writeDebugLog("info", debugEvent(debugPrefix, "unity.importMesh.done"), {
        meshCount: result.meshes.length,
        materialCount: result.meshes.filter((mesh) => mesh.material).length
      });
      writeLoadingTimelineMark("loading.runtime.modelImport.done", loadingTimeline, {
        durationMs: loadingDurationSince(importModelStartedAt),
        meshCount: result.meshes.length,
        materialCount: result.meshes.filter((mesh) => mesh.material).length
      });
      return result;
    }).catch((error) => {
      writeLoadingTimelineMark("loading.runtime.modelImport.error", loadingTimeline, {
        durationMs: loadingDurationSince(importModelStartedAt)
      });
      throw error;
    });
  } else if (createProceduralMeshes) {
    importModelPromise = Promise.resolve(createProceduralMeshes(scene)).then((meshes) => {
      writeDebugLog("info", debugEvent(debugPrefix, "unity.proceduralMesh.done"), {
        meshCount: meshes.length
      });
      writeLoadingTimelineMark("loading.runtime.modelImport.done", loadingTimeline, {
        durationMs: loadingDurationSince(importModelStartedAt),
        meshCount: meshes.length,
        materialCount: 0
      });
      return { meshes };
    }).catch((error) => {
      writeLoadingTimelineMark("loading.runtime.modelImport.error", loadingTimeline, {
        durationMs: loadingDurationSince(importModelStartedAt)
      });
      throw error;
    });
  } else {
    throw new Error("createCardBagViewer requires either modelUrl or createProceduralMeshes");
  }
  void importModelPromise.catch(() => undefined);

  if (sceneConfig.renderSettings.ambientIntensity > 0) {
    const fill = new HemisphericLight(`${objectRootName}-soft-ambient-fill`, new Vector3(0, 1, 0), scene);
    fill.intensity = sceneConfig.renderSettings.ambientIntensity;
    fill.diffuse = new Color3(0.48, 0.55, 0.75);
    fill.groundColor = new Color3(0.08, 0.05, 0.09);
  }

  const directionalLights = new Map<string, DirectionalLight>();
  lightSpecs.directional.forEach((lightSpec) => {
    const light = new DirectionalLight(lightSpec.name, lightSpec.config.direction, scene);
    light.position = lightSpec.config.position.clone();
    light.diffuse = lightSpec.config.color;
    light.specular = lightSpec.config.color;
    light.intensity = lightSpec.config.intensity * UNITY_SCALE.lightIntensity;
    directionalLights.set(lightSpec.id, light);
  });

  if (lightSpecs.point && lightSpecs.point.config.intensity > 0) {
    const point = new PointLight(lightSpecs.point.name, lightSpecs.point.config.position, scene);
    point.diffuse = lightSpecs.point.config.color;
    point.specular = lightSpecs.point.config.color;
    point.intensity = lightSpecs.point.config.intensity * UNITY_SCALE.lightIntensity;
    point.range = lightSpecs.point.config.range;
  }

  const shadowKeyLight = getDirectionalLight(directionalLights, lightSpecs.shadow.keyLightId, "shadow key");
  const shadowVioletLight = lightSpecs.shadow.violetLightId
    ? getDirectionalLight(directionalLights, lightSpecs.shadow.violetLightId, "shadow violet")
    : null;
  const materialDirectionalKey = lightSpecs.directional.find(
    (lightSpec) => lightSpec.id === lightSpecs.material.directionalKeyId
  )?.config;
  const materialDirectionalViolet = lightSpecs.directional.find(
    (lightSpec) => lightSpec.id === lightSpecs.material.directionalVioletId
  )?.config;
  const materialDirectionalFill = lightSpecs.material.directionalFillId
    ? lightSpecs.directional.find((lightSpec) => lightSpec.id === lightSpecs.material.directionalFillId)?.config
    : undefined;

  if (!materialDirectionalKey || !materialDirectionalViolet) {
    throw new Error("Missing CardBag material directional light config");
  }

  if (lightSpecs.material.directionalFillId && !materialDirectionalFill) {
    throw new Error("Missing CardBag material fill light config");
  }

  const enableRuntimeUnityShadows = UNITY_SHADOWS.enabled && lightSpecs.shadow.enabled !== false;
  const shadowSystem = createUnityCardBagShadowSystem({
    scene,
    camera,
    enabled: enableRuntimeUnityShadows,
    keyLight: shadowKeyLight,
    violetLight: shadowVioletLight,
    keySettings: lightSpecs.shadow.keySettings,
    violetSettings: lightSpecs.shadow.violetSettings,
    transparentCasters: lightSpecs.shadow.transparentCasters,
    shouldCastMesh: lightSpecs.shadow.shouldCastMesh,
    shouldMarkMeshShadowReceiver: lightSpecs.shadow.shouldMarkMeshShadowReceiver
  });
  writeDebugLog("info", debugEvent(debugPrefix, "unity.shadows.setup"), {
    ...shadowSystem.getDebugState(),
    skipped: UNITY_SHADOWS.enabled && !enableRuntimeUnityShadows,
    skipReason: lightSpecs.shadow.enabled === false ? "disabled-by-viewer" : null
  });

  const postProcessingStartedAt = performance.now();
  writeLoadingTimelineMark("loading.runtime.postProcessing.start", loadingTimeline, {
    enabled: enableRuntimeUnityPostProcessing
  });

  if (enableRuntimeUnityPostProcessing) {
    try {
      unityPostRuntime = applyUnityPostProcessing(scene, camera, engine, {
        lensDirtScale: UNITY_SCALE.lensDirtScale,
        bloomAlphaMask: postProcessing?.bloomAlphaMask ?? true,
        bloom: postProcessing?.bloom,
        liftGammaGain: postProcessing?.liftGammaGain,
        msaaSamples: postProcessing?.msaaSamples,
        fxaaEnabled: postProcessing?.fxaaEnabled
      });
      writeDebugLog("info", debugEvent(debugPrefix, "unity.postProcessing.apply.done"), {
        bloom: unityPostRuntime.bloomActive,
        liftGammaGain: UNITY_POST.liftGammaGain.active,
        msaaSamples: postProcessing?.msaaSamples ?? UNITY_POST.msaaSamples,
        fxaaEnabled: Boolean(postProcessing?.fxaaEnabled)
      });
      writeLoadingTimelineMark("loading.runtime.postProcessing.done", loadingTimeline, {
        durationMs: loadingDurationSince(postProcessingStartedAt),
        mode: "unity-post"
      });
    } catch (error) {
      unityPostRuntime = createUnityPostRuntimeState(false);
      writeLoadingTimelineMark("loading.runtime.postProcessing.error", loadingTimeline, {
        durationMs: loadingDurationSince(postProcessingStartedAt),
        mode: "unity-post"
      });
      writeDebugLog("warn", debugEvent(debugPrefix, "unity.postProcessing.failed"), error);
    }
  } else {
    try {
      applyUnityLinearResolve(scene, camera, engine, {
        msaaSamples: postProcessing?.msaaSamples,
        fxaaEnabled: postProcessing?.fxaaEnabled
      });
      unityPostRuntime = {
        active: false,
        linearOutputActive: true,
        bloomActive: false
      };
      writeDebugLog("info", debugEvent(debugPrefix, "unity.linearResolve.apply.done"));
      writeLoadingTimelineMark("loading.runtime.postProcessing.done", loadingTimeline, {
        durationMs: loadingDurationSince(postProcessingStartedAt),
        mode: "linear-resolve"
      });
    } catch (error) {
      unityPostRuntime = createUnityPostRuntimeState(false);
      writeLoadingTimelineMark("loading.runtime.postProcessing.error", loadingTimeline, {
        durationMs: loadingDurationSince(postProcessingStartedAt),
        mode: "linear-resolve"
      });
      writeDebugLog("warn", debugEvent(debugPrefix, "unity.linearResolve.failed"), error);
    }
  }

  const stageRoot = new TransformNode(stageRootName, scene);
  const stageRootBasePosition = stageRoot.position.clone();
  const stageRootBaseScaling = stageRoot.scaling.clone();
  const objectRoot = new TransformNode(objectRootName, scene);
  objectRoot.parent = stageRoot;
  objectRoot.position = sceneConfig.object.position.clone();
  const rotationYParam = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "").get("cardRotationY");
  const overrideInitialYawDegrees = rotationYParam
    ? Number.parseFloat(rotationYParam)
    : sceneConfig.autoRotate.initialYawDegrees;
  const yawPivotRoot = interaction?.yawPivot === "modelBoundsCenter"
    ? new TransformNode(`${objectRootName}-yaw-pivot`, scene)
    : objectRoot;
  if (yawPivotRoot !== objectRoot) {
    yawPivotRoot.parent = objectRoot;
  }
  const pitchPivotRoot = interaction?.pitchPivot === "modelBoundsCenter"
    ? new TransformNode(`${objectRootName}-pitch-pivot`, scene)
    : null;
  if (pitchPivotRoot) {
    pitchPivotRoot.parent = yawPivotRoot;
  }
  const objectVisualRoot = new TransformNode(visualRootName, scene);
  objectVisualRoot.parent = pitchPivotRoot ?? yawPivotRoot;
  objectVisualRoot.rotation.y = (visualRootYawDegrees * Math.PI) / 180;

  const gesture = createTurntableGestureController({
    canvas,
    objectRoot,
    pitchRoot: pitchPivotRoot ?? undefined,
    yawRoot: yawPivotRoot === objectRoot ? undefined : yawPivotRoot,
    localEulerDegrees: sceneConfig.object.localEulerDegrees,
    initialYawDegrees: overrideInitialYawDegrees,
    pitchEnabled: interaction?.pitchEnabled,
    invertYaw: !!(sceneConfig as Record<string, unknown>).invertYaw
  });
  gestureForCleanup = gesture;

  const mobileFraming = createMobileObjectFramingController({
    canvas,
    engine,
    scene,
    camera,
    stageRoot,
    stageRootBasePosition,
    stageRootBaseScaling,
    objectRoot,
    importScale: sceneConfig.object.importScale,
    mobileFramingCentering,
    frameWithProjection,
    displayRegionRef,
    thumbnailRegion: item.thumbnailRegion,
    displayRegionFitRatio,
    syncEngine: () => syncEngineBackBufferSize(engine, canvas, { renderDevicePixelRatio }),
    writeDebugLog,
    debugEventName: debugEvent(debugPrefix, "unity.mobileFraming.done")
  });

  const viewerExtensionRef: { current: CardBagViewerExtension | void } = { current: undefined };
  writeLoadingTimelineMark("loading.runtime.reflectionProbe.await.start", loadingTimeline);
  const reflectionProbe = await reflectionProbePromise;
  assertViewerCanvasConnected(canvas, signal);
  writeLoadingTimelineMark("loading.runtime.reflectionProbe.await.done", loadingTimeline);
  await imageValidationPromise;
  assertViewerCanvasConnected(canvas, signal);

  const materialSystemStartedAt = performance.now();
  writeDebugLog("info", debugEvent(debugPrefix, "unity.materialSystem.start"), {
    iosRenderReason: IOS_RENDER_SKIP_REASON,
    reflectionProbeEnabled: reflectionProbe.enabled,
    postProcessingEnabled: enableRuntimeUnityPostProcessing
  });
  writeLoadingTimelineMark("loading.runtime.materialSystem.start", loadingTimeline, {
    reflectionProbeEnabled: reflectionProbe.enabled
  });
  const cardBagMaterials = materials
    ? createUnityCardBagMaterialSystem(scene, {
        ...materials,
        reflectionProbeEnabled: reflectionProbe.enabled,
        reflectionIntensity: reflectionProbe.specularScale,
        environmentReflectionColor: sceneConfig.renderSettings.environmentReflectionColor,
        environmentReflectionIntensity: sceneConfig.renderSettings.environmentReflectionIntensity ?? 0,
        postProcessing: unityPostRuntime,
        reflectionTexture: reflectionProbe.texture,
        reflectionMipScale: reflectionProbe.specularMipScale,
        reflectionMipBias: reflectionProbe.specularMipBias,
        reflectionSeamSmoothness: reflectionProbe.specularSeamSmoothness,
        reflectionCubeSize: reflectionProbe.specularCubeSize,
        reflectionLodGenerationScale: reflectionProbe.specularLodGenerationScale,
        reflectionDirectionTransform: reflectionProbe.directionTransform,
        reflectionSrgbDecode: reflectionProbe.srgbDecode,
        directionalKey: materialDirectionalKey,
        directionalViolet: materialDirectionalViolet,
        directionalFill: materialDirectionalFill,
        directionalShadowSources: lightSpecs.material.shadowSources,
        shadows: shadowSystem.binding
      })
    : null;
  writeDebugLog("info", debugEvent(debugPrefix, "unity.materialSystem.done"), {
    sceneMaterials: scene.materials.length,
    sceneTextures: scene.textures.length
  });
  writeLoadingTimelineMark("loading.runtime.materialSystem.done", loadingTimeline, {
    durationMs: loadingDurationSince(materialSystemStartedAt),
    sceneMaterials: scene.materials.length,
    sceneTextures: scene.textures.length
  });
  const frontBaseTextureStartedAt = performance.now();
  writeLoadingTimelineMark("loading.runtime.frontBaseTexture.start", loadingTimeline);
  const frontBaseTexturePromise = cardBagMaterials
    ? cardBagMaterials.createFrontBaseTexture()
    : Promise.resolve(null);
  void frontBaseTexturePromise.catch(() => undefined);

  async function loadCardBagModel() {
    writeLoadingTimelineMark("loading.runtime.modelImport.await.start", loadingTimeline);
    if (!importModelPromise) {
      throw new Error("CardBag model import was not started");
    }
    const result = await importModelPromise;
    assertViewerCanvasConnected(canvas, signal);
    writeLoadingTimelineMark("loading.runtime.modelImport.await.done", loadingTimeline);

    const modelBindStartedAt = performance.now();
    const assetRoot = new TransformNode(assetRootName, scene);
    const importedRoots = result.meshes.filter((mesh) => !mesh.parent);
    importedRoots.forEach((mesh) => {
      mesh.parent = assetRoot;
    });

    const bounds = getHierarchyBounds(result.meshes);
    const center = bounds.min.add(bounds.max).scale(0.5);
    if (centerImportedAsset) {
      assetRoot.position = center.scale(-1);
    }
    if (
      (interaction?.yawPivot === "modelBoundsCenter" && yawPivotRoot !== objectRoot) ||
      (interaction?.pitchPivot === "modelBoundsCenter" && pitchPivotRoot)
    ) {
      const interactionPivot = centerImportedAsset ? Vector3.Zero() : center.clone();
      if (yawPivotRoot !== objectRoot) {
        yawPivotRoot.position = interactionPivot;
      }
      if (pitchPivotRoot) {
        pitchPivotRoot.position = yawPivotRoot === objectRoot ? interactionPivot : Vector3.Zero();
      }
      objectVisualRoot.position = interactionPivot.scale(-1);
      writeDebugLog("info", debugEvent(debugPrefix, "unity.interactionPivot.done"), {
        yawPivot: yawPivotRoot === objectRoot ? null : {
          x: interactionPivot.x,
          y: interactionPivot.y,
          z: interactionPivot.z
        },
        pitchPivot: !pitchPivotRoot ? null : {
          x: interactionPivot.x,
          y: interactionPivot.y,
          z: interactionPivot.z
        }
      });
    }
    assetRoot.parent = objectVisualRoot;
    objectRoot.scaling.setAll(sceneConfig.object.importScale);
    writeLoadingTimelineMark("loading.runtime.modelBind.done", loadingTimeline, {
      durationMs: loadingDurationSince(modelBindStartedAt),
      meshCount: result.meshes.length
    });

    let frontBaseTexture: Awaited<typeof frontBaseTexturePromise>;
    try {
      frontBaseTexture = await frontBaseTexturePromise;
      assertViewerCanvasConnected(canvas, signal);
      writeLoadingTimelineMark("loading.runtime.frontBaseTexture.done", loadingTimeline, {
        durationMs: loadingDurationSince(frontBaseTextureStartedAt),
        created: Boolean(frontBaseTexture)
      });
    } catch (error) {
      writeLoadingTimelineMark("loading.runtime.frontBaseTexture.error", loadingTimeline, {
        durationMs: loadingDurationSince(frontBaseTextureStartedAt)
      });
      throw error;
    }

    if (frontBaseTexture) {
      writeDebugLog("info", debugEvent(debugPrefix, "unity.frontBaseTexture.done"), {
        name: frontBaseTexture.name,
        size: frontBaseTexture.getSize()
      });
    } else if (cardBagMaterials) {
      writeDebugLog("warn", debugEvent(debugPrefix, "unity.frontBaseTexture.skipped"), {
        reason: REFLECTION_PROBE_SKIP_REASON ?? "runtime-disabled"
      });
    }

    const beforeTuneMeshesStartedAt = performance.now();
    writeLoadingTimelineMark("loading.runtime.beforeTuneMeshes.start", loadingTimeline);
    await beforeTuneMeshes?.({ meshes: result.meshes });
    assertViewerCanvasConnected(canvas, signal);
    writeLoadingTimelineMark("loading.runtime.beforeTuneMeshes.done", loadingTimeline, {
      durationMs: loadingDurationSince(beforeTuneMeshesStartedAt)
    });

    const tuneMeshesStartedAt = performance.now();
    writeLoadingTimelineMark("loading.runtime.meshTune.start", loadingTimeline);
    ensureUnityTangents(result.meshes);
    cardBagMaterials?.tuneMeshes(result.meshes, frontBaseTexture);
    writeLoadingTimelineMark("loading.runtime.meshTune.done", loadingTimeline, {
      durationMs: loadingDurationSince(tuneMeshesStartedAt)
    });

    const afterTuneMeshesStartedAt = performance.now();
    writeLoadingTimelineMark("loading.runtime.afterTuneMeshes.start", loadingTimeline);
    viewerExtensionRef.current = await afterTuneMeshes?.({
      scene,
      engine,
      camera,
      meshes: result.meshes,
      reflectionProbe,
      shadows: shadowSystem.binding,
      postProcessing: unityPostRuntime
    });
    assertViewerCanvasConnected(canvas, signal);
    writeLoadingTimelineMark("loading.runtime.afterTuneMeshes.done", loadingTimeline, {
      durationMs: loadingDurationSince(afterTuneMeshesStartedAt),
      hasExtension: Boolean(viewerExtensionRef.current)
    });
    writeDebugLog("info", debugEvent(debugPrefix, "unity.materials.done"), {
      sceneMeshes: scene.meshes.length,
      sceneMaterials: scene.materials.length,
      textures: scene.textures.length
    });
    return result.meshes;
  }

  const loadedMeshes = await loadCardBagModel();
  assertViewerCanvasConnected(canvas, signal);
  if (withParallelCompilation) {
    const startedAt = performance.now();
    writeLoadingTimelineMark("loading.runtime.shaderWarmup.start", loadingTimeline);
    await withParallelCompilation(() => warmupShaderMaterials(engine, loadedMeshes, reflectionProbe.warmupPrefilter, signal));
    assertViewerCanvasConnected(canvas, signal);
    writeLoadingTimelineMark("loading.runtime.shaderWarmup.done", loadingTimeline, {
      durationMs: loadingDurationSince(startedAt)
    });
  }
  const framingMeshes = loadedMeshes.filter(framingMeshFilter ?? (() => true));
  const shadowMeshes = lightSpecs.shadow.meshSource === "scene" ? scene.meshes : loadedMeshes;
  const shadowMeshesStartedAt = performance.now();
  writeLoadingTimelineMark("loading.runtime.shadowMeshes.start", loadingTimeline);
  const shadowCasterCount = shadowSystem.registerMeshes(shadowMeshes);
  writeDebugLog("info", debugEvent(debugPrefix, "unity.shadows.meshes.done"), {
    enabled: enableRuntimeUnityShadows,
    meshSource: lightSpecs.shadow.meshSource ?? "loaded",
    transparentCasters: lightSpecs.shadow.transparentCasters ?? false,
    shadowMeshCount: shadowMeshes.length,
    shadowCasterCount
  });
  writeLoadingTimelineMark("loading.runtime.shadowMeshes.done", loadingTimeline, {
    durationMs: loadingDurationSince(shadowMeshesStartedAt),
    shadowMeshCount: shadowMeshes.length,
    shadowCasterCount
  });
  // Re-sync engine dimensions and camera FOV before first framing.
  // Async operations (model/texture loading) may have caused the canvas
  // CSS dimensions to change since the initial sync at engine creation.
  syncEngineBackBufferSize(engine, canvas, { renderDevicePixelRatio });
  applyCameraConfig(getEffectiveCameraConfig());
  mobileFraming.center(framingMeshes);

  let mobileFramingFrame: number | null = null;
  function cancelMobileFraming() {
    if (mobileFramingFrame !== null) {
      window.cancelAnimationFrame(mobileFramingFrame);
      mobileFramingFrame = null;
    }
  }

  function scheduleMobileFraming() {
    cancelMobileFraming();
    mobileFramingFrame = window.requestAnimationFrame(() => {
      mobileFramingFrame = window.requestAnimationFrame(() => {
        mobileFramingFrame = null;
        mobileFraming.center(framingMeshes);
      });
    });
  }

  const bootTime = performance.now();
  let firstFrameLogged = false;

  scene.onBeforeRenderObservable.add(() => {
    const elapsed = (performance.now() - bootTime) * 0.001;
    stageRoot.rotation.y = 0;
    gesture.applyRotation();
    cardBagMaterials?.update(camera.globalPosition);
    viewerExtensionRef.current?.update?.(elapsed, camera.globalPosition);
  });

  const renderFrame = () => {
    try {
      const renderStartedAt = performance.now();
      scene.render();
      const renderDurationMs = loadingDurationSince(renderStartedAt);

      if (!firstFrameLogged) {
        firstFrameLogged = true;
        mobileFraming.center(framingMeshes);
        scheduleMobileFraming();
        const notReadyTextures = scene.textures.filter((texture) => !texture.isReady());
        writeLoadingTimelineMark("loading.runtime.firstFrame.done", loadingTimeline, {
          renderDurationMs,
          totalMs: loadingDurationSince(loadingTimeline?.loadingStartedAt ?? renderStartedAt),
          meshCount: scene.meshes.length,
          materialCount: scene.materials.length,
          textureCount: scene.textures.length,
          notReadyTextureCount: notReadyTextures.length,
          notReadyTextures: notReadyTextures.map((texture) => texture.name || texture.getClassName()).slice(0, 12)
        });
        writeDebugLog("info", debugEvent(debugPrefix, "render.firstFrame"), {
          renderWidth: engine.getRenderWidth(),
          renderHeight: engine.getRenderHeight(),
          drawingBufferWidth: engine.getRenderWidth(true),
          drawingBufferHeight: engine.getRenderHeight(true),
          meshCount: scene.meshes.length,
          materialCount: scene.materials.length,
          textureCount: scene.textures.length
        });
      }
    } catch (error) {
      writeDebugLog("error", debugEvent(debugPrefix, "render.frame.failed"), error);
      throw error;
    }
  };

  renderFrame();
  engine.runRenderLoop(renderFrame);

  const runtime = createCardBagViewerLifecycle({
    canvas,
    engine,
    scene,
    gesture,
    renderFrame,
    loadedMeshes,
    cancelMobileFraming,
    scheduleMobileFraming,
    displayRegionRef,
    debugEventName: (name) => debugEvent(debugPrefix, name),
    renderDevicePixelRatio,
    onResize: cameraByOrientation
      ? (() => {
          let lastOrientation: "vertical" | "horizontal" =
            canvas.clientHeight > canvas.clientWidth ? "vertical" : "horizontal";
          return () => {
            const current: "vertical" | "horizontal" =
              canvas.clientHeight > canvas.clientWidth ? "vertical" : "horizontal";
            const orientationChanged = current !== lastOrientation;
            if (orientationChanged) {
              lastOrientation = current;
            }
            const config = cameraByOrientation[current];
            // Re-apply on every resize when horizontal FOV must be preserved,
            // since vertical FOV depends on the current aspect ratio.
            if (orientationChanged || config.preserveHorizontalFov) {
              applyCameraConfig(config);
            }
          };
        })()
      : undefined
  });
  return runtime;
  } catch (error) {
    await disposeBabylonRuntimeResourcesAfterModelImport({
      modelImport: importModelPromise,
      engine,
      scene: sceneForCleanup,
      gesture: gestureForCleanup,
      onCleanupError: (cleanupError, step) => {
        writeDebugLog("warn", debugEvent(debugPrefix, "bootstrap.disposeStepFailed"), {
          step,
          error: cleanupError
        });
      }
    });
    throw error;
  }
}
