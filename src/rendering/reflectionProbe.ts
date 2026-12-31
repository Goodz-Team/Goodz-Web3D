import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Constants } from "@babylonjs/core/Engines/constants";
import { RawCubeTexture } from "@babylonjs/core/Materials/Textures/rawCubeTexture";
import { Scene } from "@babylonjs/core/scene";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { ReadExrDataAsync } from "@babylonjs/core/Materials/Textures/Loaders/exrTextureLoader";
import { HDRFiltering } from "@babylonjs/core/Materials/Textures/Filtering/hdrFiltering";
import type { Effect } from "@babylonjs/core/Materials/effect";
import type { EffectRenderer, EffectWrapper } from "@babylonjs/core/Materials/effectRenderer";
import type { Observer } from "@babylonjs/core/Misc/observable";
import { assetUrl } from "../categories/assetUrl";
import {
  loadingDurationSince,
  writeLoadingTimelineMark,
  type LoadingTimelineContext
} from "../debug/loadingTimeline";
import { writeDebugLog } from "../debug/log";
import {
  prepareUnityCubemapFaces,
  UNITY_REFLECTION_PROBE_CUBE_FACE_INVERT_Y
} from "./reflectionProbeFaces";

export type UnityReflectionProbeDefinition = {
  name: string;
  texture: string;
  position: Vector3;
  rotationDegrees: Vector3;
  resolution: number;
  boxSize: Vector3;
  boxOffset: Vector3;
  nearClip: number;
  farClip: number;
  shadowDistance: number;
  backgroundColor: Color4;
  intensityMultiplier: number;
  webSpecularScale: number;
  specularMipScale: number;
  specularMipBias: number;
  specularSeamSmoothness: number;
  specularSeamBlendPixels: number;
  specularLodGenerationScale: number;
  specularFilteringQuality: number;
  cubeFaceInvertY: boolean;
  cubeDirectionTransform: "raw" | "unityGenerated";
  srgbTexture: boolean;
  blendDistance: number;
  hdr: boolean;
  boxProjection: boolean;
  renderDynamicObjects: boolean;
};

// Unity reflection probe exports are HDR EXR data. ReadExrDataAsync returns
// linear float pixels, so shaders must not apply an extra sRGB decode.
export const UNITY_PRE_REFLECTION_PROBE_001 = {
  name: "Pre_ReflectionProbe_001",
  texture: assetUrl("assets/bathi/shared/textures/ReflectionProbe_001.exr"),
  position: new Vector3(0, 0, 0),
  rotationDegrees: new Vector3(0, 0, 0),
  resolution: 256,
  boxSize: new Vector3(10, 10, 10),
  boxOffset: new Vector3(0, 0, 0),
  nearClip: 0.3,
  farClip: 1000,
  shadowDistance: 100,
  backgroundColor: new Color4(0.19215687, 0.3019608, 0.4745098, 0),
  intensityMultiplier: 1,
  webSpecularScale: 1,
  specularMipScale: 6,
  specularMipBias: 0,
  specularSeamSmoothness: 0.14,
  specularSeamBlendPixels: 0,
  specularLodGenerationScale: 0.8,
  specularFilteringQuality: Constants.TEXTURE_FILTERING_QUALITY_OFFLINE,
  cubeFaceInvertY: UNITY_REFLECTION_PROBE_CUBE_FACE_INVERT_Y.Pre_ReflectionProbe_001,
  cubeDirectionTransform: "raw",
  srgbTexture: false,
  blendDistance: 1,
  hdr: true,
  boxProjection: false,
  renderDynamicObjects: false
} as const satisfies UnityReflectionProbeDefinition;

export const UNITY_PRE_REFLECTION_PROBE_004 = {
  ...UNITY_PRE_REFLECTION_PROBE_001,
  name: "Pre_ReflectionProbe_004",
  texture: assetUrl("assets/film/shared/textures/ReflectionProbe_004.exr"),
  intensityMultiplier: 0.75,
  webSpecularScale: 0.68
} as const satisfies UnityReflectionProbeDefinition;

// Extracted from Badge_ChouKa_002.unity / Pre_ReflectionProbe_003.prefab.
export const UNITY_PRE_REFLECTION_PROBE_003 = {
  ...UNITY_PRE_REFLECTION_PROBE_001,
  name: "Pre_ReflectionProbe_003",
  texture: assetUrl("assets/bathi/shared/textures/ReflectionProbe_003.exr"),
  intensityMultiplier: 0.85
} as const satisfies UnityReflectionProbeDefinition;

export const UNITY_PRE_REFLECTION_PROBE_002 = {
  ...UNITY_PRE_REFLECTION_PROBE_001,
  name: "Pre_ReflectionProbe_002",
  texture: assetUrl("assets/shared/textures/opticsTexs/ReflectionProbe_002.exr"),
  // Pre_ReflectionProbe_002.prefab 的 m_BoxSize 为 (10,10,10)；
  // (200,10,20) 是 Pre_ReflectionProbe_002_001.prefab 的值。
  boxSize: new Vector3(10, 10, 10),
  intensityMultiplier: 1,
  webSpecularScale: 1,
  cubeFaceInvertY: UNITY_REFLECTION_PROBE_CUBE_FACE_INVERT_Y.Pre_ReflectionProbe_002,
  cubeDirectionTransform: "raw",
  specularSeamBlendPixels: 1,
  srgbTexture: false
} as const satisfies UnityReflectionProbeDefinition;

export const UNITY_PRE_REFLECTION_PROBE_002_002 = {
  ...UNITY_PRE_REFLECTION_PROBE_002,
  name: "Pre_ReflectionProbe_002_002",
  texture: assetUrl("assets/shared/textures/opticsTexs/ReflectionProbe_002.exr"),
  boxSize: new Vector3(20, 20, 20)
} as const satisfies UnityReflectionProbeDefinition;

// Unity stores the horizontal cubemap atlas as +X, -X, +Y, -Y, +Z, -Z.
// Babylon's RawCubeTexture upload path follows WebGL cube face constants here,
// so the raw buffers must stay in that same order for textureCubeLod sampling.
const UNITY_ATLAS_TO_BABYLON_RAW_CUBE_FACE_ORDER = [
  0, // Unity right  -> WebGL +X
  1, // Unity left   -> WebGL -X
  2, // Unity up     -> WebGL +Y
  3, // Unity down   -> WebGL -Y
  4, // Unity front  -> WebGL +Z
  5  // Unity back   -> WebGL -Z
] as const;

export type UnityReflectionProbeRuntime = {
  enabled: boolean;
  texture: RawCubeTexture | null;
  prefilterMode: "none" | "hdr-filtering" | "generated-mips";
  /** 仅在显式指定预热阶段执行时返回，由查看器在首帧前启动并等待。 */
  warmupPrefilter?: (register?: (effect: Effect) => void) => Promise<void>;
  intensity: number;
  specularScale: number;
  specularMipScale: number;
  specularMipBias: number;
  specularSeamSmoothness: number;
  specularCubeSize: number;
  specularLodGenerationScale: number;
  directionTransform: UnityReflectionProbeDefinition["cubeDirectionTransform"];
  srgbDecode: boolean;
  boxSize: Vector3;
  boxOffset: Vector3;
};

type UnityReflectionProbeTexture = {
  texture: RawCubeTexture;
  prefilterMode: UnityReflectionProbeRuntime["prefilterMode"];
  warmupPrefilter?: UnityReflectionProbeRuntime["warmupPrefilter"];
};

function createUnityRawReflectionCube(
  scene: Scene,
  preparedCube: ReturnType<typeof prepareUnityCubemapFaces>,
  faceSize: number,
  intensity: number,
  definition: UnityReflectionProbeDefinition
) {
  const texture = new RawCubeTexture(
    scene,
    preparedCube.faces,
    faceSize,
    Constants.TEXTUREFORMAT_RGBA,
    Constants.TEXTURETYPE_FLOAT,
    true,
    preparedCube.uploadInvertY,
    Texture.TRILINEAR_SAMPLINGMODE
  );
  texture.name = definition.name;
  // Reflection probe EXR atlases are already linear after decode.
  texture.gammaSpace = false;
  texture.level = intensity;
  texture.anisotropicFilteringLevel = 8;
  texture.lodGenerationScale = definition.specularLodGenerationScale;
  texture.lodGenerationOffset = definition.specularMipBias;
  return texture;
}

function copyUnityCubemapAtlasFace(
  data: Float32Array,
  atlasWidth: number,
  faceSize: number,
  faceIndex: number
) {
  const faceData = new Float32Array(faceSize * faceSize * 4);
  const faceX = faceIndex * faceSize;

  for (let y = 0; y < faceSize; y += 1) {
    for (let x = 0; x < faceSize; x += 1) {
      const source = ((y * atlasWidth + faceX + x) * 4);
      const target = ((y * faceSize + x) * 4);
      faceData[target] = data[source];
      faceData[target + 1] = data[source + 1];
      faceData[target + 2] = data[source + 2];
      faceData[target + 3] = data[source + 3] ?? 1;
    }
  }

  return faceData;
}

export type UnityReflectionProbePrefetchedData = {
  preparedCube: ReturnType<typeof prepareUnityCubemapFaces>;
  faceSize: number;
};

// 提前发起反射探针的 fetch/EXR 解码/图集拆分(不需要 engine/scene),
// 和引擎初始化、模型加载并行,把这部分移出关键路径。
export async function prefetchUnityReflectionProbeData(
  textureUrl: string,
  definition: UnityReflectionProbeDefinition,
  loadingTimeline?: LoadingTimelineContext,
  signal?: AbortSignal
): Promise<UnityReflectionProbePrefetchedData> {
  const fetchStartedAt = performance.now();
  writeLoadingTimelineMark("loading.reflectionProbe.fetch.start", loadingTimeline, {
    textureUrl
  });
  const response = await fetch(textureUrl, { signal });
  if (!response.ok) {
    throw new Error(`Failed to load ${textureUrl}: ${response.status}`);
  }
  const buffer = await response.arrayBuffer();
  writeLoadingTimelineMark("loading.reflectionProbe.fetch.done", loadingTimeline, {
    durationMs: loadingDurationSince(fetchStartedAt),
    byteLength: buffer.byteLength
  });

  const decodeStartedAt = performance.now();
  const exr = await ReadExrDataAsync(buffer);
  writeLoadingTimelineMark("loading.reflectionProbe.exrDecode.done", loadingTimeline, {
    durationMs: loadingDurationSince(decodeStartedAt),
    width: exr.width,
    height: exr.height
  });
  const exrData = exr.data;

  if (!exrData || exr.height <= 0 || exr.width !== exr.height * 6) {
    throw new Error(
      `Expected a Unity 6-face cubemap atlas, got ${exr.width}x${exr.height}`
    );
  }

  const faceSize = exr.height;
  const atlasSplitStartedAt = performance.now();
  // The exported EXR is one horizontal atlas, so split it before building Babylon's cube texture.
  const preparedCube = prepareUnityCubemapFaces(
    UNITY_ATLAS_TO_BABYLON_RAW_CUBE_FACE_ORDER.map((faceIndex) =>
      copyUnityCubemapAtlasFace(exrData, exr.width, faceSize, faceIndex)
    ),
    faceSize,
    definition.cubeFaceInvertY,
    definition.specularSeamBlendPixels
  );
  writeLoadingTimelineMark("loading.reflectionProbe.atlasSplit.done", loadingTimeline, {
    durationMs: loadingDurationSince(atlasSplitStartedAt),
    faceSize,
    seamBlendPixels: definition.specularSeamBlendPixels
  });

  return { preparedCube, faceSize };
}

function prefilterCube(scene: Scene, texture: RawCubeTexture, quality: number) {
  return new HDRFiltering(scene.getEngine(), { quality, hdrScale: 1 }).prefilter(texture);
}

async function warmupReflectionCube(
  scene: Scene, texture: RawCubeTexture, quality: number, register?: (effect: Effect) => void
) {
  // Babylon 的异步初始化不会把着色器模块下载失败传给 prefilter()。
  await Promise.all([
    import("@babylonjs/core/Shaders/hdrFiltering.vertex.js"),
    import("@babylonjs/core/Shaders/hdrFiltering.fragment.js")
  ]);
  if (scene.isDisposed || !texture.getInternalTexture()) return;

  const filter = new HDRFiltering(scene.getEngine(), { quality, hdrScale: 1 });
  const work = filter.prefilter(texture);
  // Babylon 9.6 在第一个 await 前创建这两个资源，只有成功时才释放。
  // whenCompiledAsync() 对编译失败不作响应，须监听这一次滤波的 Effect。
  const { _effectWrapper: wrapper, _effectRenderer: renderer } = filter as unknown as {
    _effectWrapper?: EffectWrapper;
    _effectRenderer?: EffectRenderer;
  };
  const effect = wrapper?.effect;
  let observer: Observer<Effect> | undefined;
  try {
    // 创建 Effect 本身也可能失败，此时只分配了 renderer。
    if (!effect) return await work;
    register?.(effect);
    const failed = new Promise<never>((_, reject) => {
      observer = effect.onErrorObservable.add(() => reject(new Error(effect.getCompilationError())));
    });
    await Promise.race([work, failed]);
  } catch (error) {
    renderer?.dispose();
    // Wrapper 同步移除失败的 Effect，否则 areAllEffectsReady() 会一直返回 false。
    wrapper?.dispose();
    throw error;
  } finally {
    if (observer) effect?.onErrorObservable.remove(observer);
  }
}

function restoreReflectionProbe(scene: Scene, probe: UnityReflectionProbeTexture, quality: number) {
  const { texture } = probe;
  const engine = scene.getEngine();
  const lost = engine.onContextLostObservable.add(() => {
    const cube = texture.getInternalTexture();
    if (!cube) return;
    // HDRFiltering 会将 GPU 纹理改为半精度，但 Babylon 重建时使用的 EXR 六面仍是 Float32。
    cube.type = Constants.TEXTURETYPE_FLOAT;
    // 未做预滤波的 RawCubeTexture 在 Babylon 9.6 中不会自动注册到重建列表。
    const cache = engine.getLoadedTexturesCache();
    if (!cache.includes(cube)) cache.push(cube);
  });
  const restored = engine.onContextRestoredObservable.add(() => {
    if (probe.prefilterMode !== "hdr-filtering") return;
    // 只从原始六面恢复会丢失按粗糙度生成的各级反射。失败时仍可使用普通 mip。
    void prefilterCube(scene, texture, quality).catch(error => {
      writeDebugLog("warn", "unity.reflectionProbe.prefilterFallback", error);
    });
  });
  texture.onDisposeObservable.addOnce(() => {
    lost.remove();
    restored.remove();
  });
}

async function loadUnityReflectionProbeCube(
  scene: Scene,
  intensity: number,
  disableHdrPrefilter: boolean,
  textureUrl: string,
  definition: UnityReflectionProbeDefinition,
  loadingTimeline?: LoadingTimelineContext,
  prefetchedData?: Promise<UnityReflectionProbePrefetchedData>,
  deferPrefilter?: boolean | "warmup"
): Promise<UnityReflectionProbeTexture> {
  const { preparedCube, faceSize } = await (
    prefetchedData ?? prefetchUnityReflectionProbeData(textureUrl, definition, loadingTimeline)
  );

  const engine = scene.getEngine();
  const webGLVersion = (engine as { webGLVersion?: number }).webGLVersion ?? 2;

  if (disableHdrPrefilter || webGLVersion < 2) {
    writeLoadingTimelineMark("loading.reflectionProbe.prefilter.skipped", loadingTimeline, {
      disableHdrPrefilter,
      webGLVersion
    });
    return {
      texture: createUnityRawReflectionCube(
        scene,
        preparedCube,
        faceSize,
        intensity,
        definition
      ),
      prefilterMode: "generated-mips"
    };
  }

  const texture = createUnityRawReflectionCube(
    scene,
    preparedCube,
    faceSize,
    intensity,
    definition
  );

  if (deferPrefilter) {
    // 延迟预滤波:先把未滤波的纹理交给材质(它就是 generated-mips 等价物),
    // HDR 预滤波在后台完成后原地升级,不再阻塞材质系统创建。
    const probe: UnityReflectionProbeTexture = { texture, prefilterMode: "hdr-filtering" };
    const prefilter = async (register?: (effect: Effect) => void) => {
      const prefilterStartedAt = performance.now();
      writeLoadingTimelineMark("loading.reflectionProbe.prefilter.start", loadingTimeline, {
        quality: definition.specularFilteringQuality,
        deferred: true
      });
      try {
        if (deferPrefilter === "warmup") {
          await warmupReflectionCube(scene, texture, definition.specularFilteringQuality, register);
        } else {
          await prefilterCube(scene, texture, definition.specularFilteringQuality);
        }
        writeLoadingTimelineMark("loading.reflectionProbe.prefilter.done", loadingTimeline, {
          durationMs: loadingDurationSince(prefilterStartedAt),
          deferred: true
        });
      } catch (error) {
        probe.prefilterMode = "generated-mips";
        writeLoadingTimelineMark("loading.reflectionProbe.prefilter.error", loadingTimeline);
        writeDebugLog("warn", "unity.reflectionProbe.prefilterFallback", error);
      }
    };
    // 启用并行预热时，同一批提交滤波与卡面程序，避免在制版前同步等待 HDR 链接。
    if (deferPrefilter === "warmup") probe.warmupPrefilter = prefilter;
    else void prefilter();
    return probe;
  }

  try {
    const prefilterStartedAt = performance.now();
    writeLoadingTimelineMark("loading.reflectionProbe.prefilter.start", loadingTimeline, {
      quality: definition.specularFilteringQuality
    });
    await prefilterCube(scene, texture, definition.specularFilteringQuality);
    writeLoadingTimelineMark("loading.reflectionProbe.prefilter.done", loadingTimeline, {
      durationMs: loadingDurationSince(prefilterStartedAt)
    });
  } catch (error) {
    writeLoadingTimelineMark("loading.reflectionProbe.prefilter.error", loadingTimeline);
    writeDebugLog("warn", "unity.reflectionProbe.prefilterFallback", error);
    texture.dispose();
    return {
      texture: createUnityRawReflectionCube(
        scene,
        preparedCube,
        faceSize,
        intensity,
        definition
      ),
      prefilterMode: "generated-mips"
    };
  }

  return {
    texture,
    prefilterMode: "hdr-filtering"
  };
}

function createNoReflectionProbeRuntime(
  intensity: number,
  definition: UnityReflectionProbeDefinition
): UnityReflectionProbeRuntime {
  return {
    enabled: false,
    texture: null,
    prefilterMode: "none",
    intensity,
    specularScale: 0,
    specularMipScale: definition.specularMipScale,
    specularMipBias: definition.specularMipBias,
    specularSeamSmoothness: definition.specularSeamSmoothness,
    specularCubeSize: definition.resolution,
    specularLodGenerationScale: definition.specularLodGenerationScale,
    directionTransform: definition.cubeDirectionTransform,
    srgbDecode: definition.srgbTexture,
    boxSize: definition.boxSize.clone(),
    boxOffset: definition.boxOffset.clone()
  };
}

export async function createUnityReflectionProbe(
  scene: Scene,
  options: {
    enabled: boolean;
    intensity?: number;
    disableHdrPrefilter?: boolean;
    textureUrl?: string;
    definition?: UnityReflectionProbeDefinition;
    loadingTimeline?: LoadingTimelineContext;
    /** 由调用方提前发起的 fetch/解码/拆分(和引擎初始化并行) */
    prefetchedData?: Promise<UnityReflectionProbePrefetchedData>;
    /** true 立即在后台执行，"warmup" 交给首帧预热阶段执行。 */
    deferPrefilter?: boolean | "warmup";
  }
): Promise<UnityReflectionProbeRuntime> {
  const definition = options.definition ?? UNITY_PRE_REFLECTION_PROBE_001;
  const intensity = options.intensity ?? definition.intensityMultiplier;

  if (!options.enabled) {
    return createNoReflectionProbeRuntime(intensity, definition);
  }

  let probeTexture: UnityReflectionProbeTexture;
  try {
    probeTexture = await loadUnityReflectionProbeCube(
      scene,
      intensity,
      options.disableHdrPrefilter ?? false,
      options.textureUrl ?? definition.texture,
      definition,
      options.loadingTimeline,
      options.prefetchedData,
      options.deferPrefilter
    );
  } catch (error) {
    writeLoadingTimelineMark("loading.reflectionProbe.error", options.loadingTimeline);
    writeDebugLog("warn", "unity.reflectionProbe.disabledFallback", error);
    return createNoReflectionProbeRuntime(intensity, definition);
  }

  const { texture } = probeTexture;
  restoreReflectionProbe(scene, probeTexture, definition.specularFilteringQuality);
  scene.environmentTexture = texture;

  return {
    enabled: true,
    texture,
    get prefilterMode() { return probeTexture.prefilterMode; },
    warmupPrefilter: probeTexture.warmupPrefilter,
    intensity,
    specularScale: intensity * definition.webSpecularScale,
    specularMipScale: definition.specularMipScale,
    specularMipBias: definition.specularMipBias,
    specularSeamSmoothness: definition.specularSeamSmoothness,
    specularCubeSize: definition.resolution,
    specularLodGenerationScale: definition.specularLodGenerationScale,
    directionTransform: definition.cubeDirectionTransform,
    srgbDecode: definition.srgbTexture,
    boxSize: definition.boxSize.clone(),
    boxOffset: definition.boxOffset.clone()
  };
}
