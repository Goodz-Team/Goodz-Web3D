import { probeImageUrl } from "../../../platform/imageProbe";
import { createCardBagViewer } from "../../../runtime/cardBagViewer";
import type { ImageSourceLimit } from "../../../platform/imageLimits";
import type { ViewerRuntime } from "../../../runtime/viewerTypes";
import { writeDebugLog } from "../../../debug/log";
import { assetUrl, resolveViewerAssetUrls } from "../../assetUrl";
import type { CategoryViewerOptions } from "../../types";
import { DEFAULT_PHYSICAL_PACK_ITEM, type PhysicalPackItem, type PhysicalPackSharedAssets } from "./catalog";
import {
  UNITY_PHYSICAL_PACK_CARD_BACK,
  UNITY_PHYSICAL_PACK_CARD_FRONT,
  UNITY_PHYSICAL_PACK_FRONT_LASER_MASK_LAYER_ENABLED,
  UNITY_PHYSICAL_PACK_STICKER
} from "./materials";
import {
  PHYSICAL_PACK_CAMERA_H,
  PHYSICAL_PACK_CAMERA_V,
  PHYSICAL_PACK_LIGHTS,
  PHYSICAL_PACK_SCENE
} from "./scene";

const PHYSICAL_PACK_SHARED_TEXTURE_MAX_EDGE = 4096;

function resolvePhysicalPackTexture(
  sourceUrl: string | undefined,
  fallbackUrl: string,
  label: string,
  debugPrefix: string
): string {
  const url = sourceUrl || fallbackUrl;

  if (sourceUrl && sourceUrl !== fallbackUrl) {
    writeDebugLog("info", `${debugPrefix}texture.resolve`, {
      label,
      url: sourceUrl,
      fallback: fallbackUrl
    });
  }

  return url;
}

export async function createPhysicalPackViewer(
  canvas: HTMLCanvasElement,
  item: PhysicalPackItem,
  sharedAssets: PhysicalPackSharedAssets,
  options: CategoryViewerOptions = {}
): Promise<ViewerRuntime> {
  const rawFrontUrl = item.frontTextureUrl || DEFAULT_PHYSICAL_PACK_ITEM.frontTextureUrl;
  const defaultBackUrl = resolveViewerAssetUrls(DEFAULT_PHYSICAL_PACK_ITEM.backTextureUrl, options.assetUrl ?? assetUrl);
  const rawBackUrl = item.backTextureUrl || defaultBackUrl;
  const rawStickerUrl = item.stickerTextureUrl || DEFAULT_PHYSICAL_PACK_ITEM.stickerTextureUrl;

  const [frontValid, backValid, stickerValid] = await Promise.all([
    probeImageUrl(rawFrontUrl),
    probeImageUrl(rawBackUrl),
    probeImageUrl(rawStickerUrl)
  ]);

  const frontTextureUrl = resolvePhysicalPackTexture(
    frontValid ? rawFrontUrl : undefined,
    DEFAULT_PHYSICAL_PACK_ITEM.frontTextureUrl,
    "front",
    "physical.pack."
  );
  const backTextureUrl = resolvePhysicalPackTexture(
    backValid ? rawBackUrl : undefined,
    defaultBackUrl,
    "back",
    "physical.pack."
  );
  const stickerTextureUrl = resolvePhysicalPackTexture(
    stickerValid ? rawStickerUrl : undefined,
    DEFAULT_PHYSICAL_PACK_ITEM.stickerTextureUrl,
    "sticker",
    "physical.pack."
  );

  if (!frontValid || !backValid || !stickerValid) {
    writeDebugLog("warn", "physical.pack.texture.fallback", {
      front: { requested: item.frontTextureUrl, valid: frontValid, used: frontTextureUrl },
      back: { requested: item.backTextureUrl, valid: backValid, used: backTextureUrl },
      sticker: { requested: item.stickerTextureUrl, valid: stickerValid, used: stickerTextureUrl }
    });
  }

  return createCardBagViewer({
    canvas,
    item,
    renderDevicePixelRatio: options.renderDevicePixelRatio,
    loadingTimeline: options.loadingTimeline,
    signal: options.signal,
    displayRegion: options.displayRegion,
    transparentBackground: options.transparentBackground,
    debugPrefix: "physical.pack.",
    cameraName: "PhysicalPackCamera",
    stageRootName: "physical-pack-stage-root",
    objectRootName: "physical-pack-root",
    visualRootName: "physical-pack-unity-import-correction",
    assetRootName: "physical-pack-asset-root",
    centerImportedAsset: true,
    visualRootYawDegrees: 0,
    mobileFramingCentering: false,
    modelUrl: sharedAssets.models.badgeBagModelUrl,
    cameraByOrientation: {
      vertical: PHYSICAL_PACK_CAMERA_V,
      horizontal: PHYSICAL_PACK_CAMERA_H
    },
    scene: PHYSICAL_PACK_SCENE,
    reflectionProbe: {
      textureUrl: sharedAssets.textures.reflectionProbeUrl
    },
    lights: {
      directional: [
        {
          id: "key",
          name: "physical-pack-directional-key",
          config: PHYSICAL_PACK_LIGHTS.directionalKey
        },
        {
          id: "violet",
          name: "physical-pack-directional-violet",
          config: PHYSICAL_PACK_LIGHTS.directionalViolet
        }
      ],
      point: {
        name: "physical-pack-point-cool",
        config: PHYSICAL_PACK_LIGHTS.point
      },
      material: {
        directionalKeyId: "key",
        directionalVioletId: "violet"
      },
      shadow: {
        keyLightId: "key",
        violetLightId: "violet"
      }
    },
    imageTextureLimits: [
      {
        url: frontTextureUrl,
        maxEdge: PHYSICAL_PACK_SHARED_TEXTURE_MAX_EDGE,
        label: "3D 谷子主图"
      },
      {
        url: stickerTextureUrl,
        maxEdge: PHYSICAL_PACK_SHARED_TEXTURE_MAX_EDGE,
        label: "3D 谷子贴纸主图"
      },
      {
        url: backTextureUrl,
        maxEdge: PHYSICAL_PACK_SHARED_TEXTURE_MAX_EDGE,
        label: "3D 谷子背面贴图"
      },
      ...Object.entries(sharedAssets.textures)
        .filter((entry): entry is [string, string] => typeof entry[1] === "string" && /\.(?:png|jpe?g|webp)(?:[?#].*)?$/i.test(entry[1]))
        .map<ImageSourceLimit>(([key, url]) => ({
          url,
          maxEdge: PHYSICAL_PACK_SHARED_TEXTURE_MAX_EDGE,
          label: `physical pack shared texture (${key})`
        }))
    ],
    materials: {
      assets: {
        frontTexture: frontTextureUrl,
        laserDistortTexture: sharedAssets.textures.laserDistortTexture,
        laserNormalTexture: sharedAssets.textures.laserNormalTexture,
        laserEnvTexture: sharedAssets.textures.laserEnvTexture,
        frontNormalTexture: sharedAssets.textures.frontNormalTexture,
        frontMultipleTexture: sharedAssets.textures.frontMultipleTexture,
        frontLaserCubemap: sharedAssets.textures.frontLaserCubemap,
        backBaseTexture: backTextureUrl,
        backNormalTexture: sharedAssets.textures.backNormalTexture,
        backMultipleTexture: sharedAssets.textures.backMultipleTexture,
        hardwareNormalTexture: sharedAssets.textures.hardwareNormalTexture
      },
      frontBaseTextureLimits: {
        frontMaxEdge: PHYSICAL_PACK_SHARED_TEXTURE_MAX_EDGE,
        maskMaxEdge: PHYSICAL_PACK_SHARED_TEXTURE_MAX_EDGE
      },
      frontConfig: UNITY_PHYSICAL_PACK_CARD_FRONT,
      backConfig: UNITY_PHYSICAL_PACK_CARD_BACK,
      frontLaserMaskLayerEnabled: UNITY_PHYSICAL_PACK_FRONT_LASER_MASK_LAYER_ENABLED,
      hardwareMaterialSlots: [
        {
          materialNameIncludes: "sticker",
          materialName: "unity-physical-pack-sticker",
          config: {
            ...UNITY_PHYSICAL_PACK_STICKER,
            baseTextureUrl: stickerTextureUrl
          }
        }
      ]
    }
  });
}
