import { Camera } from "@babylonjs/core/Cameras/camera";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline";
import { Effect } from "@babylonjs/core/Materials/effect";
import { Engine } from "@babylonjs/core/Engines/engine";
import { FxaaPostProcess } from "@babylonjs/core/PostProcesses/fxaaPostProcess";
import { ImageProcessingConfiguration } from "@babylonjs/core/Materials/imageProcessingConfiguration";
import { PostProcess } from "@babylonjs/core/PostProcesses/postProcess";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Scene } from "@babylonjs/core/scene";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Vector2 } from "@babylonjs/core/Maths/math.vector";
import { getUnityPostDebugOptions, getUnityPostOverrides } from "../debug/options";

// Unity URP post volume values recreated in Babylon. Keep conversions in linear workflow.
export const UNITY_POST = {
  active: true,
  linearOutputActive: true,
  msaaSamples: 1,
  bloom: {
    active: true,
    // Values mirror PostSettings/DefaultVolume.asset (ChouKa_001 scene).
    threshold: 1.1,
    intensity: 2.5,
    scatter: 0.8,
    // The referenced Unity GUID is unresolved in the current Assets tree, so URP falls back to Texture2D.blackTexture.
    dirtTextureUrl: null as string | null,
    dirtIntensity: 2.5
  },
  liftGammaGain: {
    active: true,
    lift: new Color4(1, 1, 1, 0),
    // Values mirror PostSettings/DefaultVolume.asset (ChouKa_001 scene).
    gamma: new Color4(1, 1, 1, -0.14912334),
    gain: new Color4(1, 1, 1, 0)
  }
};

export type UnityPostRuntimeState = {
  active: boolean;
  linearOutputActive: boolean;
  bloomActive: boolean;
};

export function createUnityPostRuntimeState(active: boolean): UnityPostRuntimeState {
  return {
    active,
    linearOutputActive: false,
    bloomActive: active && UNITY_POST.bloom.active
  };
}

export function unityPostOutputLinear(state: UnityPostRuntimeState) {
  return state.linearOutputActive ? 1 : 0;
}

export function unityPostBloomAlphaMask(state: UnityPostRuntimeState) {
  return state.active && state.bloomActive ? 1 : 0;
}

export type UnityPostProcessingBloomOverrides = {
  threshold?: number;
  intensity?: number;
  scatter?: number;
  dirtTextureUrl?: string | null;
  dirtIntensity?: number;
};

export type UnityPostProcessingLiftGammaGainOverrides = {
  lift?: number;
  gamma?: number;
  gain?: number;
};

const UNITY_BLOOM_PYRAMID = {
  downscale: 0.5,
  maxIterations: 6,
  clamp: 65472,
  thresholdKneeScale: 0.5
} as const;

function gammaToLinearSpace(value: number) {
  if (value <= 0.04045) {
    return value / 12.92;
  }

  return Math.pow((value + 0.055) / 1.055, 2.4);
}

function unityLuminance(color: Color3) {
  return color.r * 0.2126729 + color.g * 0.7151522 + color.b * 0.072175;
}

function prepareUnityLiftGammaGain(liftValue: Color4, gammaValue: Color4, gainValue: Color4) {
  // Unity stores lift/gamma/gain controls in inspector-friendly gamma values; shaders consume linear values.
  const lift = new Color3(
    gammaToLinearSpace(liftValue.r) * 0.15,
    gammaToLinearSpace(liftValue.g) * 0.15,
    gammaToLinearSpace(liftValue.b) * 0.15
  );
  const liftLuma = unityLuminance(lift);
  lift.r = lift.r - liftLuma + liftValue.a;
  lift.g = lift.g - liftLuma + liftValue.a;
  lift.b = lift.b - liftLuma + liftValue.a;

  const gamma = new Color3(
    gammaToLinearSpace(gammaValue.r) * 0.8,
    gammaToLinearSpace(gammaValue.g) * 0.8,
    gammaToLinearSpace(gammaValue.b) * 0.8
  );
  const gammaLuma = unityLuminance(gamma);
  const gammaWeight = gammaValue.a + 1;
  gamma.r = 1 / Math.max(gamma.r - gammaLuma + gammaWeight, 1e-3);
  gamma.g = 1 / Math.max(gamma.g - gammaLuma + gammaWeight, 1e-3);
  gamma.b = 1 / Math.max(gamma.b - gammaLuma + gammaWeight, 1e-3);

  const gain = new Color3(
    gammaToLinearSpace(gainValue.r) * 0.8,
    gammaToLinearSpace(gainValue.g) * 0.8,
    gammaToLinearSpace(gainValue.b) * 0.8
  );
  const gainLuma = unityLuminance(gain);
  const gainWeight = gainValue.a + 1;
  gain.r = gain.r - gainLuma + gainWeight;
  gain.g = gain.g - gainLuma + gainWeight;
  gain.b = gain.b - gainLuma + gainWeight;

  return { lift, gamma, gain };
}

function unityBloomScatterToRadius(scatter: number) {
  return 0.05 + (0.95 - 0.05) * scatter;
}

function unityGammaToLinearSpace(value: number) {
  if (value <= 0) {
    return 0;
  }

  if (value <= 0.04045) {
    return value / 12.92;
  }

  return Math.pow((value + 0.055) / 1.055, 2.4);
}

function clampNumber(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function getUnityBloomMipCount(engine: Engine) {
  const tw = Math.max(1, engine.getRenderWidth(true) * UNITY_BLOOM_PYRAMID.downscale);
  const th = Math.max(1, engine.getRenderHeight(true) * UNITY_BLOOM_PYRAMID.downscale);
  const iterations = Math.floor(Math.log2(Math.max(tw, th)) - 1);
  return clampNumber(iterations, 1, UNITY_BLOOM_PYRAMID.maxIterations);
}

function getUnityLensDirtScaleOffset(engine: Engine, lensDirtTexture: Texture) {
  const dirtSize = lensDirtTexture.getSize();
  const dirtRatio = dirtSize.width > 0 && dirtSize.height > 0 ? dirtSize.width / dirtSize.height : 1;
  const screenRatio = engine.getRenderWidth(true) / engine.getRenderHeight(true);
  const scaleOffset = {
    scaleX: 1,
    scaleY: 1,
    offsetX: 0,
    offsetY: 0
  };

  if (dirtRatio > screenRatio) {
    scaleOffset.scaleX = screenRatio / dirtRatio;
    scaleOffset.offsetX = (1 - scaleOffset.scaleX) * 0.5;
  } else if (screenRatio > dirtRatio) {
    scaleOffset.scaleY = dirtRatio / screenRatio;
    scaleOffset.offsetY = (1 - scaleOffset.scaleY) * 0.5;
  }

  return scaleOffset;
}

function registerUnityPostProcessShaders() {
  // Custom passes mirror URP bloom/lift-gamma-gain closely enough to preserve the badge highlight stack.
  Effect.ShadersStore["unitySceneCopyPixelShader"] = `
varying vec2 vUV;
uniform sampler2D textureSampler;
void main(void) {
  gl_FragColor = texture2D(textureSampler, vUV);
}`;

  Effect.ShadersStore["unityLinearResolvePixelShader"] = `
varying vec2 vUV;
uniform sampler2D textureSampler;
vec3 linearToSrgb(vec3 color) {
  vec3 c = max(color, vec3(0.0));
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(c, vec3(1.0 / 2.4)) - vec3(0.055);
  return mix(lo, hi, step(vec3(0.0031308), c));
}
void main(void) {
  vec4 source = texture2D(textureSampler, vUV);
  gl_FragColor = vec4(linearToSrgb(source.rgb), source.a);
}`;

  Effect.ShadersStore["unityBloomPrefilterPixelShader"] = `
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform float threshold;
uniform float thresholdKnee;
uniform float clampMax;
uniform float exposure;
uniform float bloomAlphaMask;
void main(void) {
  vec4 source = texture2D(textureSampler, vUV);
  vec3 color = min(vec3(clampMax), source.rgb * exposure);
  float brightness = max(max(color.r, color.g), color.b);
  float softness = clamp(brightness - threshold + thresholdKnee, 0.0, 2.0 * thresholdKnee);
  softness = (softness * softness) / (4.0 * thresholdKnee + 0.0001);
  float multiplier = max(brightness - threshold, softness) / max(brightness, 0.0001);
  float alphaMultiplier = mix(1.0, source.a, bloomAlphaMask);
  gl_FragColor = vec4(max(color * multiplier * alphaMultiplier, vec3(0.0)), source.a);
}`;

  Effect.ShadersStore["unityBloomBlurPixelShader"] = `
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform vec2 texelSize;
uniform vec2 direction;
vec4 sampleBloom(vec2 uv) {
  return texture2D(textureSampler, clamp(uv, vec2(0.0), vec2(1.0)));
}
void main(void) {
  vec3 color;
  float alpha;
  if (direction.x > 0.5) {
    vec4 s0 = sampleBloom(vUV - vec2(texelSize.x * 4.0, 0.0));
    vec4 s1 = sampleBloom(vUV - vec2(texelSize.x * 3.0, 0.0));
    vec4 s2 = sampleBloom(vUV - vec2(texelSize.x * 2.0, 0.0));
    vec4 s3 = sampleBloom(vUV - vec2(texelSize.x, 0.0));
    vec4 s4 = sampleBloom(vUV);
    vec4 s5 = sampleBloom(vUV + vec2(texelSize.x, 0.0));
    vec4 s6 = sampleBloom(vUV + vec2(texelSize.x * 2.0, 0.0));
    vec4 s7 = sampleBloom(vUV + vec2(texelSize.x * 3.0, 0.0));
    vec4 s8 = sampleBloom(vUV + vec2(texelSize.x * 4.0, 0.0));
    color = s0.rgb * 0.01621622 + s1.rgb * 0.05405405 + s2.rgb * 0.12162162 +
            s3.rgb * 0.19459459 + s4.rgb * 0.22702703 + s5.rgb * 0.19459459 +
            s6.rgb * 0.12162162 + s7.rgb * 0.05405405 + s8.rgb * 0.01621622;
    alpha = s0.a * 0.01621622 + s1.a * 0.05405405 + s2.a * 0.12162162 +
            s3.a * 0.19459459 + s4.a * 0.22702703 + s5.a * 0.19459459 +
            s6.a * 0.12162162 + s7.a * 0.05405405 + s8.a * 0.01621622;
  } else {
    vec4 s0 = sampleBloom(vUV - vec2(0.0, texelSize.y * 3.23076923));
    vec4 s1 = sampleBloom(vUV - vec2(0.0, texelSize.y * 1.38461538));
    vec4 s2 = sampleBloom(vUV);
    vec4 s3 = sampleBloom(vUV + vec2(0.0, texelSize.y * 1.38461538));
    vec4 s4 = sampleBloom(vUV + vec2(0.0, texelSize.y * 3.23076923));
    color = s0.rgb * 0.07027027 + s1.rgb * 0.31621622 + s2.rgb * 0.22702703 +
            s3.rgb * 0.31621622 + s4.rgb * 0.07027027;
    alpha = s0.a * 0.07027027 + s1.a * 0.31621622 + s2.a * 0.22702703 +
            s3.a * 0.31621622 + s4.a * 0.07027027;
  }

  gl_FragColor = vec4(max(color, vec3(0.0)), alpha);
}`;

  Effect.ShadersStore["unityBloomUpsamplePixelShader"] = `
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform sampler2D lowMipSampler;
uniform float scatter;
void main(void) {
  vec4 high = texture2D(textureSampler, vUV);
  vec4 low = texture2D(lowMipSampler, vUV);
  gl_FragColor = vec4(mix(high.rgb, low.rgb, scatter), mix(high.a, low.a, scatter));
}`;

  Effect.ShadersStore["unityBloomMergePixelShader"] = `
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform sampler2D sceneTexture;
uniform sampler2D lensDirtTexture;
uniform float bloomIntensity;
uniform float dirtIntensity;
uniform float dirtStrength;
uniform float dirtScaleX;
uniform float dirtScaleY;
uniform float dirtOffsetX;
uniform float dirtOffsetY;
vec3 srgbToLinear(vec3 color) {
  vec3 c = max(color, vec3(0.0));
  vec3 lo = c / 12.92;
  vec3 hi = pow((c + vec3(0.055)) / 1.055, vec3(2.4));
  return mix(lo, hi, step(vec3(0.04045), c));
}
void main(void) {
  vec4 sceneColor = texture2D(sceneTexture, vUV);
  vec3 bloom = texture2D(textureSampler, vUV).rgb * bloomIntensity;
  vec2 dirtUv = vUV * vec2(dirtScaleX, dirtScaleY) + vec2(dirtOffsetX, dirtOffsetY);
  vec3 dirt = srgbToLinear(texture2D(lensDirtTexture, dirtUv).rgb);
  gl_FragColor = vec4(sceneColor.rgb + bloom + dirt * bloom * dirtIntensity * dirtStrength, sceneColor.a);
}`;

  Effect.ShadersStore["unityLiftGammaGainPixelShader"] = `
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform vec3 lift;
uniform vec3 gamma;
uniform vec3 gain;
vec3 linearToSrgb(vec3 color) {
  vec3 c = max(color, vec3(0.0));
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(c, vec3(1.0 / 2.4)) - vec3(0.055);
  return mix(lo, hi, step(vec3(0.0031308), c));
}
void main(void) {
  vec4 source = texture2D(textureSampler, vUV);
  // URP LDR color grading calls ApplyTonemap before the internal LUT; with Tonemapping=None
  // that still clamps HDR post-bloom color into 0..1 before Lift/Gamma/Gain.
  vec3 color = clamp(source.rgb, vec3(0.0), vec3(1.0)) * gain + lift;
  color = sign(color) * pow(abs(color), gamma);
  gl_FragColor = vec4(linearToSrgb(color), source.a);
}`;
}

function createUnityBloomPostProcess(
  name: string,
  fragment: string,
  parameters: string[],
  samplers: string[] | null,
  size: number,
  camera: Camera,
  engine: Engine
) {
  const caps = engine.getCaps();
  const textureType = caps.textureHalfFloatRender
    ? Engine.TEXTURETYPE_HALF_FLOAT
    : caps.textureFloatRender
      ? Engine.TEXTURETYPE_FLOAT
      : Engine.TEXTURETYPE_UNSIGNED_BYTE;
  return new PostProcess(
    name,
    fragment,
    parameters,
    samplers,
    size,
    camera,
    Texture.BILINEAR_SAMPLINGMODE,
    engine,
    false,
    undefined,
    textureType
  );
}

function createUnityBloomHoldPass(name: string, size: number, camera: Camera, engine: Engine) {
  // Babylon's post-process chain reuses intermediate targets. These copy passes keep each bloom mip output stable
  // for later explicit setTextureFromPostProcessOutput bindings; removing them shifts the final bloom pixels.
  createUnityBloomPostProcess(name, "unitySceneCopy", [], null, size, camera, engine);
}

function prepareUnityImageProcessing(scene: Scene) {
  // Babylon's default image processing is disabled so only Unity-style passes affect final color.
  scene.imageProcessingConfiguration.toneMappingEnabled = false;
  scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  scene.imageProcessingConfiguration.exposure = 1;
  scene.imageProcessingConfiguration.contrast = 1;
  scene.imageProcessingConfiguration.vignetteEnabled = false;
}

type EffectiveBloomConfig = {
  intensity: number;
  threshold: number;
  scatter: number;
  dirtTextureUrl: string | null;
  dirtIntensity: number;
};

function createUnityBloomPyramid(
  scene: Scene,
  camera: Camera,
  engine: Engine,
  dirtStrength: number,
  bloomAlphaMask: number,
  effectiveBloom: EffectiveBloomConfig,
  effectiveMsaaSamples: number
) {
  const lensDirtTexture = effectiveBloom.dirtTextureUrl
    ? new Texture(effectiveBloom.dirtTextureUrl, scene, true, false, Texture.BILINEAR_SAMPLINGMODE)
    : RawTexture.CreateRGBATexture(
        new Uint8Array([0, 0, 0, 255]),
        1,
        1,
        scene,
        false,
        false,
        Texture.NEAREST_SAMPLINGMODE
      );
  lensDirtTexture.gammaSpace = false;

  // URP bloom builds a downsample/upsample pyramid instead of a single blur pass.
  const scatter = unityBloomScatterToRadius(effectiveBloom.scatter);
  const mipCount = getUnityBloomMipCount(engine);
  const sceneCopy = createUnityBloomPostProcess("unity-bloom-scene-copy", "unitySceneCopy", [], null, 1, camera, engine);
  sceneCopy.samples = effectiveMsaaSamples;

  const threshold = unityGammaToLinearSpace(effectiveBloom.threshold);
  const prefilter = createUnityBloomPostProcess(
    "unity-bloom-prefilter",
    "unityBloomPrefilter",
    ["threshold", "thresholdKnee", "clampMax", "exposure", "bloomAlphaMask"],
    null,
    UNITY_BLOOM_PYRAMID.downscale,
    camera,
    engine
  );
  prefilter.externalTextureSamplerBinding = true;
  prefilter.onApply = (effect) => {
    effect.setTextureFromPostProcess("textureSampler", sceneCopy);
    effect.setFloat("threshold", threshold);
    effect.setFloat("thresholdKnee", threshold * UNITY_BLOOM_PYRAMID.thresholdKneeScale);
    effect.setFloat("clampMax", UNITY_BLOOM_PYRAMID.clamp);
    effect.setFloat("exposure", scene.imageProcessingConfiguration.exposure);
    effect.setFloat("bloomAlphaMask", bloomAlphaMask);
  };

  const mipScale = (index: number) => UNITY_BLOOM_PYRAMID.downscale / Math.pow(2, index);
  const downMips: PostProcess[] = [prefilter];
  createUnityBloomHoldPass("unity-bloom-hold-down-0", mipScale(0), camera, engine);

  for (let i = 1; i < mipCount; i += 1) {
    const highMipInput = downMips[i - 1];
    const blurH = createUnityBloomPostProcess(
      `unity-bloom-down-${i}-h`,
      "unityBloomBlur",
      ["texelSize", "direction"],
      null,
      mipScale(i),
      camera,
      engine
    );
    blurH.externalTextureSamplerBinding = true;
    blurH.onApply = (effect) => {
      effect.setTextureFromPostProcessOutput("textureSampler", highMipInput);
      effect.setVector2("texelSize", new Vector2(1 / blurH.width, 1 / blurH.height));
      effect.setVector2("direction", new Vector2(1, 0));
    };

    const blurV = createUnityBloomPostProcess(
      `unity-bloom-down-${i}-v`,
      "unityBloomBlur",
      ["texelSize", "direction"],
      null,
      mipScale(i),
      camera,
      engine
    );
    blurV.onApply = (effect) => {
      effect.setVector2("texelSize", new Vector2(1 / blurV.width, 1 / blurV.height));
      effect.setVector2("direction", new Vector2(0, 1));
    };
    downMips.push(blurV);
    createUnityBloomHoldPass(`unity-bloom-hold-down-${i}`, mipScale(i), camera, engine);
  }

  let lowMip = downMips[mipCount - 1];
  let finalBloom = lowMip;
  for (let i = mipCount - 2; i >= 0; i -= 1) {
    const highMip = downMips[i];
    const lowMipInput = lowMip;
    const upsample = createUnityBloomPostProcess(
      `unity-bloom-up-${i}`,
      "unityBloomUpsample",
      ["scatter"],
      ["lowMipSampler"],
      mipScale(i),
      camera,
      engine
    );
    upsample.externalTextureSamplerBinding = true;
    upsample.onApply = (effect) => {
      effect.setFloat("scatter", scatter);
      effect.setTextureFromPostProcessOutput("textureSampler", highMip);
      effect.setTextureFromPostProcessOutput("lowMipSampler", lowMipInput);
    };
    lowMip = upsample;
    finalBloom = upsample;
    createUnityBloomHoldPass(`unity-bloom-hold-up-${i}`, mipScale(i), camera, engine);
  }

  const merge = createUnityBloomPostProcess(
    "unity-bloom-merge",
    "unityBloomMerge",
    [
      "bloomIntensity",
      "dirtIntensity",
      "dirtStrength",
      "dirtScaleX",
      "dirtScaleY",
      "dirtOffsetX",
      "dirtOffsetY"
    ],
    ["sceneTexture", "lensDirtTexture"],
    1,
    camera,
    engine
  );
  merge.externalTextureSamplerBinding = true;
  merge.onApply = (effect) => {
    const dirtScaleOffset = getUnityLensDirtScaleOffset(engine, lensDirtTexture);
    // sceneCopy outputs into the half-res prefilter target, so bind its input to keep the main image full-res.
    effect.setTextureFromPostProcess("sceneTexture", sceneCopy);
    effect.setTextureFromPostProcessOutput("textureSampler", finalBloom);
    effect.setTexture("lensDirtTexture", lensDirtTexture);
    effect.setFloat("bloomIntensity", effectiveBloom.intensity);
    effect.setFloat("dirtIntensity", effectiveBloom.dirtIntensity);
    effect.setFloat("dirtStrength", dirtStrength);
    effect.setFloat("dirtScaleX", dirtScaleOffset.scaleX);
    effect.setFloat("dirtScaleY", dirtScaleOffset.scaleY);
    effect.setFloat("dirtOffsetX", dirtScaleOffset.offsetX);
    effect.setFloat("dirtOffsetY", dirtScaleOffset.offsetY);
  };
}

function resolveEffectiveMsaaSamples(engine: Engine, requested?: number) {
  const target = requested ?? UNITY_POST.msaaSamples;
  if (target <= 1 || engine.webGLVersion < 2) {
    return 1;
  }
  const maxSamples = Math.max(1, engine.getCaps().maxMSAASamples || 1);
  return clampNumber(Math.round(target), 1, maxSamples);
}

export function applyUnityPostProcessing(
  scene: Scene,
  camera: Camera,
  engine: Engine,
  options: {
    lensDirtScale: number;
    bloomAlphaMask?: boolean;
    bloom?: UnityPostProcessingBloomOverrides;
    liftGammaGain?: UnityPostProcessingLiftGammaGainOverrides;
    msaaSamples?: number;
    fxaaEnabled?: boolean;
  }
): UnityPostRuntimeState {
  prepareUnityImageProcessing(scene);

  registerUnityPostProcessShaders();
  const postDebug = getUnityPostDebugOptions();
  const postOverrides = getUnityPostOverrides();
  const bloomOverrides = options.bloom;
  const liftGammaGainOverrides = options.liftGammaGain;
  const effectiveMsaaSamples = resolveEffectiveMsaaSamples(engine, options.msaaSamples);

  const effectiveBloom: EffectiveBloomConfig = {
    intensity: postOverrides.bloomIntensity ?? bloomOverrides?.intensity ?? UNITY_POST.bloom.intensity,
    threshold: postOverrides.bloomThreshold ?? bloomOverrides?.threshold ?? UNITY_POST.bloom.threshold,
    scatter: postOverrides.bloomScatter ?? bloomOverrides?.scatter ?? UNITY_POST.bloom.scatter,
    dirtTextureUrl: bloomOverrides?.dirtTextureUrl ?? UNITY_POST.bloom.dirtTextureUrl,
    dirtIntensity: bloomOverrides?.dirtIntensity ?? UNITY_POST.bloom.dirtIntensity
  };
  const effectiveLiftGammaGain = prepareUnityLiftGammaGain(
    new Color4(1, 1, 1, postOverrides.lift ?? liftGammaGainOverrides?.lift ?? UNITY_POST.liftGammaGain.lift.a),
    new Color4(1, 1, 1, postOverrides.gamma ?? liftGammaGainOverrides?.gamma ?? UNITY_POST.liftGammaGain.gamma.a),
    new Color4(1, 1, 1, postOverrides.gain ?? liftGammaGainOverrides?.gain ?? UNITY_POST.liftGammaGain.gain.a)
  );

  const pipeline = new DefaultRenderingPipeline("unity-post-volume", true, scene, [camera]);
  pipeline.samples = effectiveMsaaSamples;
  pipeline.fxaaEnabled = false;
  pipeline.imageProcessingEnabled = false;
  pipeline.sharpenEnabled = false;
  pipeline.glowLayerEnabled = false;
  pipeline.bloomEnabled = false;
  pipeline.grainEnabled = false;

  // Both bloom and lens dirt are multiplied by the effective intensity in the merge pass.
  const applyBloom = UNITY_POST.bloom.active && postDebug.bloomEnabled && effectiveBloom.intensity !== 0;
  const applyLiftGammaGain = UNITY_POST.liftGammaGain.active && postDebug.liftGammaGainEnabled;

  if (applyBloom) {
    createUnityBloomPyramid(
      scene,
      camera,
      engine,
      options.lensDirtScale,
      (options.bloomAlphaMask ?? true) ? 1 : 0,
      effectiveBloom,
      effectiveMsaaSamples
    );
  } else {
    const sceneCopy = createUnityBloomPostProcess(
      "unity-post-scene-copy",
      "unitySceneCopy",
      [],
      null,
      1,
      camera,
      engine
    );
    sceneCopy.samples = effectiveMsaaSamples;
  }

  if (applyLiftGammaGain) {
    const liftGammaGainPost = createUnityBloomPostProcess(
      "unity-lift-gamma-gain",
      "unityLiftGammaGain",
      ["lift", "gamma", "gain"],
      null,
      1,
      camera,
      engine
    );

    liftGammaGainPost.onApply = (effect) => {
      effect.setColor3("lift", effectiveLiftGammaGain.lift);
      effect.setColor3("gamma", effectiveLiftGammaGain.gamma);
      effect.setColor3("gain", effectiveLiftGammaGain.gain);
    };
  } else {
    createUnityBloomPostProcess("unity-post-final-resolve", "unityLinearResolve", [], null, 1, camera, engine);
  }

  if (options.fxaaEnabled) {
    new FxaaPostProcess("unity-post-fxaa", 1, camera, Texture.BILINEAR_SAMPLINGMODE, engine, false);
  }

  return { active: true, linearOutputActive: true, bloomActive: applyBloom };
}

export function applyUnityLinearResolve(
  scene: Scene,
  camera: Camera,
  engine: Engine,
  options?: { msaaSamples?: number; fxaaEnabled?: boolean }
) {
  prepareUnityImageProcessing(scene);
  registerUnityPostProcessShaders();
  const resolvePost = createUnityBloomPostProcess(
    "unity-linear-resolve",
    "unityLinearResolve",
    [],
    null,
    1,
    camera,
    engine
  );
  resolvePost.samples = resolveEffectiveMsaaSamples(engine, options?.msaaSamples);
  if (options?.fxaaEnabled) {
    new FxaaPostProcess("unity-linear-fxaa", 1, camera, Texture.BILINEAR_SAMPLINGMODE, engine, false);
  }
}
