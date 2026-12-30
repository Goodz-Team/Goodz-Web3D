import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import {
  applyUnityShadowMaterialUniforms, UNITY_SHADOW_SHADER_SAMPLERS, UNITY_SHADOW_SHADER_UNIFORMS
} from "../../rendering/unityShadowMaterial";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector2, Vector4, type Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { isFrontSurfaceMaterialName, replaceSurfaceMaterial } from "../../cardbag/meshBinding";
import { createUnityDefaultWhiteTexture, createUnityImportedTexture, createUnitySolidColorCubemapTexture } from "../../cardbag/textures";
import { unityPostOutputLinear } from "../../rendering/postProcessing";
import type { CardBagViewerSpec } from "../../runtime/cardBagViewer";
import { LENTICULAR_PRESET, lenticularLensDepth } from "./materials";
import { lenticularFragment, lenticularVertex } from "./shaders";
import { createPrintedCard } from "./lenticular-lens/printedCard";
import { artworkWindow } from "./artwork";
import type { loadLenticularFrames } from "./textures";

function frameTexture(scene: Scene, image: HTMLImageElement) {
  // 直接上传已解码并校验过的图片。翻转方向与 glTF 的 UV 一致，sRGB 在片元中解码。
  const texture = new Texture(image.src, scene, {
    buffer: image,
    invertY: false,
    samplingMode: Texture.TRILINEAR_SAMPLINGMODE
  });
  texture.gammaSpace = false;
  texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE;
  return texture;
}

type ViewerContext = Parameters<NonNullable<CardBagViewerSpec["afterTuneMeshes"]>>[0];

export const lightNames = { key: "lenticular-key", violet: "lenticular-violet", softbox: "lenticular-softbox" };

function createStudio({ scene, meshes, reflectionProbe }: ViewerContext, grainTextureUrl: string) {
  const face = meshes.find(mesh => mesh.material && isFrontSurfaceMaterialName(mesh.material.name));
  if (!face) throw new Error("Missing CardFace in lenticular card model");
  const optics = LENTICULAR_PRESET;
  const environment = reflectionProbe.texture ?? createUnitySolidColorCubemapTexture(scene, Color3.Black());
  // 与共享材质使用同一地址、翻转方式及 mip 链，复用 Babylon 的纹理缓存。
  const grainNormal = createUnityImportedTexture(scene, grainTextureUrl, Texture.TRILINEAR_SAMPLINGMODE);
  grainNormal.gammaSpace = false;
  const probeMip = reflectionProbe.prefilterMode === "none" ? 0 : Math.max(0, Math.min(
    reflectionProbe.specularMipScale,
    optics.roughness * (1.7 - 0.7 * optics.roughness) * reflectionProbe.specularMipScale + reflectionProbe.specularMipBias
  ));
  const probeParams = new Vector4(
    reflectionProbe.enabled ? reflectionProbe.specularScale : 0, probeMip,
    reflectionProbe.directionTransform === "unityGenerated" ? 1 : 0, reflectionProbe.srgbDecode ? 1 : 0
  );
  const key = scene.getLightByName(lightNames.key);
  const violet = scene.getLightByName(lightNames.violet);
  const softbox = scene.getLightByName(lightNames.softbox);
  if (!(key instanceof DirectionalLight) || !(violet instanceof DirectionalLight) || !(softbox instanceof PointLight)) {
    throw new Error("Missing lenticular studio lights");
  }
  const softboxColor = Color3.Black();
  const keyColor = Color3.Black();
  const violetColor = Color3.Black();
  const lights = {
    keyDirection: key.direction, violetDirection: violet.direction,
    lampPosition: softbox.position, lampRange: softbox.range,
    keyPower: Color3.Black(), violetPower: Color3.Black(), lampPower: Color3.Black()
  };
  const syncLights = () => {
    key.diffuse.scaleToRef(key.isEnabled() && key.direction.lengthSquared() > 1e-10 ? key.intensity : 0, keyColor);
    violet.diffuse.scaleToRef(violet.isEnabled() && violet.direction.lengthSquared() > 1e-10 ? violet.intensity : 0, violetColor);
    softbox.diffuse.scaleToRef(softbox.isEnabled() ? softbox.intensity : 0, softboxColor);
  };
  const sheetLights = () => {
    syncLights();
    lights.keyDirection = key.direction;
    lights.violetDirection = violet.direction;
    lights.lampPosition = softbox.position;
    lights.lampRange = softbox.range;
    keyColor.scaleToRef(optics.lightExposure, lights.keyPower);
    violetColor.scaleToRef(optics.lightExposure, lights.violetPower);
    softboxColor.scaleToRef(optics.lightExposure, lights.lampPower);
    return lights;
  };

  return { face, grainNormal, environment, probeParams, key, violet, softbox, keyColor, violetColor,
    softboxColor, syncLights, sheetLights };
}

export async function bindLenticularFace(
  context: ViewerContext, grainTextureUrl: string, frames: Awaited<ReturnType<typeof loadLenticularFrames>>,
  printed: boolean, signal?: AbortSignal
) {
  const { scene, meshes, postProcessing, shadows } = context;
  const { face, grainNormal, environment, probeParams, key, violet, softbox, keyColor, violetColor,
    softboxColor, syncLights, sheetLights } = createStudio(context, grainTextureUrl);
  if (printed) {
    const update = await createPrintedCard(scene, meshes, face, grainNormal, environment, probeParams, frames, signal);
    return (eye: Vector3) => update(eye, unityPostOutputLinear(postProcessing), sheetLights());
  }

  const { switchAngle, ridgeFadeStart, ridgeFadeEnd, ...optics } = LENTICULAR_PRESET;
  const bounds = face.getBoundingInfo().boundingBox;
  const caps = scene.getEngine().getCaps();
  const useShadows = shadows.enabled && caps.maxFragmentUniformVectors >= 64 &&
    caps.maxVaryingVectors >= 7 && caps.maxTexturesImageUnits >= 6;
  const defines = [];
  if (caps.standardDerivatives) defines.push("#define HAS_DERIVATIVES");
  if (caps.textureLOD) defines.push("#define HAS_PROBE_LOD");
  if (useShadows) defines.push("#define HAS_LENS_SHADOWS");
  const material = new ShaderMaterial("lenticular-face", scene, {
    vertexSource: lenticularVertex,
    fragmentSource: lenticularFragment
  }, {
    defines,
    attributes: ["position", "normal", "uv"],
    uniforms: [
      "world", "worldViewProjection", "eye", "cardCenter", "lensDepth", "ridgeFade",
      "outputLinear", "flip",
      "keyDirection", "keyRadiance", "violetDirection", "violetRadiance",
      "probeParams", "cardAspect", "artworkUV", "softboxPosition", "softboxRadiance", "softboxRange",
      ...Object.keys(optics), ...(useShadows ? UNITY_SHADOW_SHADER_UNIFORMS : [])
    ],
    samplers: ["frameA", "frameB", "environment", "grainNormal", ...(useShadows ? UNITY_SHADOW_SHADER_SAMPLERS : [])]
  });
  const front = frameTexture(scene, frames.front);
  material.setTexture("frameA", front);
  material.setTexture("frameB", frames.second ? frameTexture(scene, frames.second) : front);
  material.setTexture("environment", environment);
  material.setTexture("grainNormal", grainNormal);
  const aspect = bounds.extendSize.x / bounds.extendSize.y;
  const crop = artworkWindow(frames.front.naturalWidth, frames.front.naturalHeight, aspect, frames.artworkCenterY);
  material.setFloat("cardAspect", aspect);
  material.setVector4("artworkUV", new Vector4(crop.x, crop.y, crop.width, crop.height));
  material.setVector4("probeParams", probeParams);
  const white = useShadows ? createUnityDefaultWhiteTexture(scene) : null;
  const center = bounds.center.clone();
  center.z = 0; // 共享卡模型绕厚度中点旋转，正面有半个厚度的偏移。
  material.setVector3("cardCenter", center);
  material.setFloat("lensDepth", lenticularLensDepth(switchAngle, optics.refractiveIndex));
  material.setVector2("ridgeFade", new Vector2(ridgeFadeStart, ridgeFadeEnd));
  for (const [key, value] of Object.entries(optics)) material.setFloat(key, value);
  material.setFloat("flip", frames.second ? 1 : 0);
  replaceSurfaceMaterial(face, isFrontSurfaceMaterialName, material);

  return (camera: Vector3) => {
    syncLights();
    material.setVector3("keyDirection", key.direction);
    material.setVector3("violetDirection", violet.direction);
    material.setColor3("keyRadiance", keyColor);
    material.setColor3("violetRadiance", violetColor);
    material.setVector3("softboxPosition", softbox.position);
    material.setColor3("softboxRadiance", softboxColor);
    material.setFloat("softboxRange", softbox.range);
    if (white) applyUnityShadowMaterialUniforms(material, shadows, white);
    material.setVector3("eye", camera);
    material.setFloat("outputLinear", unityPostOutputLinear(postProcessing));
  };
}
