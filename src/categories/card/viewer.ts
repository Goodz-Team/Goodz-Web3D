import { createCardBagViewer, type CardBagPostProcessingOptions } from "../../runtime/cardBagViewer";
import { ITEM_MAIN_IMAGE_MAX_EDGE } from "../../platform/imageLimits";
import type { ViewerRuntime } from "../../runtime/viewerTypes";
import { UNITY_PRE_REFLECTION_PROBE_002 } from "../../rendering/reflectionProbe";
import { createUnityCardMaterialSystem, type CardMaterialAssets, type CardTextureArrayAssets } from "../../card";
import type { CategoryViewerOptions } from "../types";
import type { CardItem, CardSharedAssets } from "./catalog";
import { assetUrl, type AssetUrlResolver } from "../assetUrl";
import {
  CARD_BACK_PRESETS,
  CARD_BACK_SHADER,
  CARD_FACE_PRESETS,
  CARD_FACE_SHADER,
  UNITY_CARD_BACK,
  UNITY_CARD_FACE,
  UNITY_CARD_FRONT_LASER_MASK_LAYER_ENABLED,
  UNITY_CARD_MID
} from "./materials";
import {
  CARD_BACK_PRESET_ASSETS,
  CARD_FACE_PRESET_ASSETS
} from "./unityPresetAssets";
import { CARD_CAMERA_H, CARD_CAMERA_V, CARD_LIGHTS, CARD_SCENE } from "./scene";
import {
  loadCardMaterialConfig,
  resolvePresetIdsFromGoodzMaterial,
  resolvePresetIdsFromMaterialCollection
} from "./materialConfig";

/** 将 CardMaterialAssets 中所有非空路径通过当前 viewer 的解析器转换为完整 URL。 */
function resolvePresetAssetUrls(assets: CardMaterialAssets, resolve: AssetUrlResolver): CardMaterialAssets {
  const result = { ...assets };
  for (const key of Object.keys(result) as Array<keyof CardMaterialAssets>) {
    const val = result[key];
    if (key !== "laserCubemapLayout" && typeof val === "string" && val) {
      (result as Record<string, string>)[key] = resolve(val);
    }
  }
  return result;
}

async function loadCardPostProcessingOverrides(
  url: string,
  signal?: AbortSignal
): Promise<CardBagPostProcessingOptions | undefined> {
  try {
    const response = await fetch(url, { signal });
    if (!response.ok) {
      return undefined;
    }
    const data = await response.json();
    return {
      bloom: data.bloom,
      liftGammaGain: data.liftGammaGain
    } as CardBagPostProcessingOptions;
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }
    return undefined;
  }
}

async function resolveCardPresetIds(item: CardItem, resolve: AssetUrlResolver, signal?: AbortSignal): Promise<{ facePresetId: string; backPresetId: string }> {
  // 优先使用服务器返回的完整材质集合对象
  if (item.materialCollection) {
    const resolved = resolvePresetIdsFromMaterialCollection(item.materialCollection);
    if (resolved) {
      return { facePresetId: resolved.frontPresetId, backPresetId: resolved.backPresetId };
    }
    console.warn("[card] materialCollection has no Front/Back entries, falling back");
  }

  if (item.goodzMaterial) {
    try {
      const config = await loadCardMaterialConfig(resolve, signal);
      const resolved = resolvePresetIdsFromGoodzMaterial(config, item.goodzMaterial);
      if (resolved) {
        return { facePresetId: resolved.frontPresetId, backPresetId: resolved.backPresetId };
      }
      console.warn(`[card] goodzMaterial "${item.goodzMaterial}" not found in config, falling back`);
    } catch (error) {
      console.warn("[card] Failed to load material config, falling back to preset IDs", error);
    }
  }
  return {
    facePresetId: item.frontPresetId ?? "face_5_yue_bo",
    backPresetId: item.backPresetId ?? "back_002"
  };
}

/**
 * Step 4 viewer.
 *
 * Mid slot continues to render through the existing CardBag port (Mid is
 * `LYP_FX/CardBag` in Unity). Face and Back slots are routed to the
 * dedicated `src/card/` port (`LYP_FX/Card`). The Card port currently has
 * stages 1, 2 and 24 implemented (Steps 5-7 will fill in the rest).
 *
 * The injection happens in `afterTuneMeshes`: cardbag tuneMeshes already ran,
 * so the Mid mesh is bound to its hardware-slot CardBag material. Building
 * the Card material system at this point and re-binding the Face/Back
 * primitives leaves Mid untouched and keeps the runtime contract intact.
 */
export async function createCardViewer(
  canvas: HTMLCanvasElement,
  item: CardItem,
  sharedAssets: CardSharedAssets,
  options: CategoryViewerOptions = {}
): Promise<ViewerRuntime> {
  const resolveAssetUrl = options.assetUrl ?? assetUrl;
  // Choose the concrete preset (shader parameters + texture assets). Face and
  // Back each have multiple Unity material balls; the item declares which one
  // to use, either via goodzMaterial (server config) or explicit preset IDs.
  // Fallbacks keep 5_YueBo / CardBack_002 working when nothing is set.
  const { facePresetId, backPresetId } = await resolveCardPresetIds(item, resolveAssetUrl, options.signal);

  const facePresetAssets = resolvePresetAssetUrls(CARD_FACE_PRESET_ASSETS[facePresetId] ?? CARD_FACE_PRESET_ASSETS["face_5_yue_bo"], resolveAssetUrl);
  const backPresetAssets = resolvePresetAssetUrls(CARD_BACK_PRESET_ASSETS[backPresetId] ?? CARD_BACK_PRESET_ASSETS["back_002"], resolveAssetUrl);

  const faceAssets: CardMaterialAssets = {
    ...facePresetAssets,
    mainTexture: item.frontTextureUrl,
    normalTexture: item.normalTextureUrl ?? facePresetAssets.normalTexture,
    laserMaskTexture: item.laserMaskTextureUrl ?? facePresetAssets.laserMaskTexture,
    laserNormalTexture: item.laserNormalTextureUrl ?? facePresetAssets.laserNormalTexture,
    glossOilMaskTexture: item.glossOilMaskTextureUrl ?? facePresetAssets.glossOilMaskTexture,
    coatingMaskTexture: item.coatingMaskTextureUrl ?? facePresetAssets.coatingMaskTexture,
    refPatternNormalTexture: item.refPatternNormalTextureUrl ?? facePresetAssets.refPatternNormalTexture,
    refPatternMaskTexture: item.refPatternMaskTextureUrl ?? facePresetAssets.refPatternMaskTexture,
    hotStampingMaskTexture: item.hotStampingMaskTextureUrl ?? facePresetAssets.hotStampingMaskTexture
  };

  const backAssets: CardMaterialAssets = {
    ...backPresetAssets,
    mainTexture: item.backTextureUrl ?? backPresetAssets.mainTexture,
    normalTexture: item.backNormalTextureUrl ?? backPresetAssets.normalTexture,
    laserMaskTexture: item.backLaserMaskTextureUrl ?? backPresetAssets.laserMaskTexture,
    glossOilMaskTexture: item.backGlossOilMaskTextureUrl ?? backPresetAssets.glossOilMaskTexture
  };
  const postProcessingOverrides = await loadCardPostProcessingOverrides(sharedAssets.postProcessingUrl, options.signal);

  return createCardBagViewer({
    canvas,
    item,
    renderDevicePixelRatio: options.renderDevicePixelRatio,
    loadingTimeline: options.loadingTimeline,
    signal: options.signal,
    displayRegion: options.displayRegion,
    displayRegionFitRatio: 0.82,
    transparentBackground: options.transparentBackground,
    debugPrefix: "card.",
    cameraName: "CardCamera",
    stageRootName: "card-stage-root",
    objectRootName: "card-root",
    visualRootName: "card-unity-import-correction",
    assetRootName: "card-asset-root",
    modelUrl: sharedAssets.models.cardModelUrl,
    mobileFramingCentering: false,
    cameraByOrientation: {
      vertical: CARD_CAMERA_V,
      horizontal: CARD_CAMERA_H
    },
    scene: {
      ...CARD_SCENE,
      object: CARD_SCENE.card
    },
    reflectionProbe: {
      textureUrl: resolveAssetUrl(UNITY_PRE_REFLECTION_PROBE_002.texture),
      definition: {
        ...UNITY_PRE_REFLECTION_PROBE_002,
        texture: resolveAssetUrl(UNITY_PRE_REFLECTION_PROBE_002.texture)
      }
    },
    lights: {
      directional: [
        { id: "key", name: "card-directional-key", config: CARD_LIGHTS.directionalKey },
        { id: "violet", name: "card-directional-violet", config: CARD_LIGHTS.directionalViolet },
        { id: "fill", name: "card-directional-fill", config: CARD_LIGHTS.directionalFill }
      ],
      material: {
        directionalKeyId: "key",
        directionalVioletId: "violet",
        directionalFillId: "fill",
        shadowSources: { key: "none", violet: "none", fill: "none" }
      },
      shadow: { keyLightId: "key" }
    },
    postProcessing: {
      // Card scene renders on a transparent background; allow bloom from bright
      // card edges to spill outside the card silhouette, matching Unity URP.
      bloomAlphaMask: false,
      ...postProcessingOverrides
    },
    imageTextureLimits: [
      { url: item.frontTextureUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "3D 谷子主图" },
      { url: faceAssets.laserMaskTexture, maxEdge: 4096 },
      { url: faceAssets.laserNormalTexture, maxEdge: 4096 },
      { url: faceAssets.hotStampingMaskTexture, maxEdge: 4096 },
      { url: faceAssets.coatingMaskTexture, maxEdge: 4096 },
      { url: faceAssets.glossOilMaskTexture, maxEdge: 4096 },
      { url: faceAssets.normalTexture, maxEdge: 4096 },
      { url: backAssets.mainTexture, maxEdge: 4096 },
      { url: backAssets.laserMaskTexture, maxEdge: 4096 },
      { url: backAssets.laserNormalTexture, maxEdge: 4096 },
      { url: backAssets.normalTexture, maxEdge: 4096 },
      { url: backAssets.glossOilMaskTexture, maxEdge: 4096 },
      { url: backAssets.hotStampingCubemap, maxEdge: 4096 },
      { url: faceAssets.laserCubemapEquirect, maxEdge: 4096 },
      { url: faceAssets.hotStampingCubemap, maxEdge: 4096 },
      { url: backAssets.laserCubemapEquirect, maxEdge: 4096 }
    ],
    materials: {
      // CardBag-side configs. Mid is the only slot that *should* keep
      // rendering through cardbag at the end of Step 4. Face/Back configs
      // here are still passed because cardbag's mesh-binding looks for
      // "front"/"back" in the material name and would otherwise leave the
      // Mat_Card* primitives on their fallback PBR materials. They get
      // overwritten by the Card port in `afterTuneMeshes` below.
      assets: {
        frontTexture: item.frontTextureUrl,
        laserMaskTexture: faceAssets.laserMaskTexture,
        laserDistortTexture: faceAssets.laserDistortTexture,
        laserNormalTexture: faceAssets.laserNormalTexture,
        laserEnvTexture: faceAssets.hotStampingCubemap,
        frontNormalTexture: faceAssets.normalTexture,
        frontMultipleTexture: sharedAssets.textures.multipleWhite,
        frontLaserCubemap: resolveAssetUrl("assets/shared/textures/laserTexs/Tex_Cubemap_001.rgba"),
        frontHotStampingMaskTexture: faceAssets.hotStampingMaskTexture,
        frontHotStampingNormalTexture: faceAssets.laserNormalTexture,
        frontHotStampingDistortTexture: faceAssets.hotStampingDistortTexture,
        frontHotStampingCubemap: faceAssets.hotStampingCubemap,
        backBaseTexture: backAssets.mainTexture,
        backNormalTexture: backAssets.normalTexture || sharedAssets.textures.midNormal,
        backMultipleTexture: sharedAssets.textures.multipleWhite,
        hardwareNormalTexture: sharedAssets.textures.midNormal
      },
      frontConfig: UNITY_CARD_FACE,
      backConfig: UNITY_CARD_BACK,
      frontLaserMaskLayerEnabled: UNITY_CARD_FRONT_LASER_MASK_LAYER_ENABLED,
      frontBaseTextureLimits: {
        frontMaxEdge: ITEM_MAIN_IMAGE_MAX_EDGE,
        maskMaxEdge: 4096
      },
      hardwareMaterialSlots: [
        {
          materialNameIncludes: "mid",
          materialName: "card-mid-cardbag",
          config: UNITY_CARD_MID
        }
      ]
    },
    afterTuneMeshes: async ({ scene, meshes, postProcessing }) => {
      // Build the Card port material system AFTER cardbag has finished its
      // tune pass. We then walk the loaded meshes and rebind Face/Back
      // primitives onto the LYP_FX/Card port; Mid stays on cardbag.

      // TextureArray assets for the 7 merged textures (saves 6 sampler slots).
      // They are derived from the selected preset's CardMaterialAssets.
      const faceTextureArray: CardTextureArrayAssets = {
        mainTexture: item.frontTextureUrl,
        normalTexture: faceAssets.normalTexture,
        laserNormalTexture: faceAssets.laserNormalTexture,
        laserMaskTexture: faceAssets.laserMaskTexture,
        glossOilMaskTexture: faceAssets.glossOilMaskTexture,
        coatingMaskTexture: faceAssets.coatingMaskTexture,
        hotStampingMaskTexture: faceAssets.hotStampingMaskTexture,
      };
      const backTextureArray: CardTextureArrayAssets = {
        mainTexture: backAssets.mainTexture,
        normalTexture: backAssets.normalTexture,
        laserNormalTexture: backAssets.laserNormalTexture,
        laserMaskTexture: backAssets.laserMaskTexture,
        glossOilMaskTexture: backAssets.glossOilMaskTexture,
        coatingMaskTexture: backAssets.coatingMaskTexture,
        hotStampingMaskTexture: backAssets.hotStampingMaskTexture,
      };

      const faceConfig = CARD_FACE_PRESETS[facePresetId] ?? CARD_FACE_SHADER;
      const backConfig = CARD_BACK_PRESETS[backPresetId] ?? CARD_BACK_SHADER;

      const cardSystem = await createUnityCardMaterialSystem(scene, [
        {
          materialNameIncludes: "front",
          materialName: `card-face-${facePresetId}`,
          config: faceConfig,
          assets: faceAssets,
          postProcessing,
          cardTextureArrayAssets: faceTextureArray
        },
        {
          materialNameIncludes: "back",
          materialName: `card-back-${backPresetId}`,
          config: backConfig,
          assets: backAssets,
          postProcessing,
          cardTextureArrayAssets: backTextureArray
        }
      ]);
      cardSystem.bindMeshes(meshes);

      return {
        update: (_elapsed, cameraPosition) => {
          const rootMatrix = meshes[0]?.parent?.getWorldMatrix() ?? meshes[0]?.getWorldMatrix();
          if (rootMatrix) cardSystem.update(cameraPosition, rootMatrix);
        }
      };
    }
  });
}

