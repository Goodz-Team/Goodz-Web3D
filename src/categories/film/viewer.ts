import { probeImageUrl } from "../../platform/imageProbe";
import { createCardBagViewer } from "../../runtime/cardBagViewer";
import { ITEM_MAIN_IMAGE_MAX_EDGE } from "../../platform/imageLimits";
import type { ViewerRuntime } from "../../runtime/viewerTypes";
import { UNITY_PRE_REFLECTION_PROBE_004 } from "../../rendering/reflectionProbe";
import type { CategoryViewerOptions } from "../types";
import type { FilmItem, FilmSharedAssets } from "./catalog";
import {
  UNITY_FILM_BACK,
  UNITY_FILM_FACE,
  UNITY_FILM_FRONT_LASER_MASK_LAYER_ENABLED
} from "./materials";
import { FILM_CAMERA_H, FILM_CAMERA_V, FILM_LIGHTS, FILM_SCENE } from "./scene";

export async function createFilmViewer(
  canvas: HTMLCanvasElement,
  item: FilmItem,
  sharedAssets: FilmSharedAssets,
  options: CategoryViewerOptions = {}
): Promise<ViewerRuntime> {
  // const hasLaserMask = Boolean(item.hotStampingMaskTextureUrl);
  const frontConfig = item.frontConfig ?? UNITY_FILM_FACE;
  const [hasMask, hasNormal] = await Promise.all([
    probeImageUrl(item.hotStampingMaskTextureUrl),
    probeImageUrl(item.hotStampingNormalTextureUrl)
  ]);
  const hasHotStamping = hasMask && hasNormal;
  console.log(`[film] ${item.id} hotStamping=${hasHotStamping} url${item.hotStampingMaskTextureUrl} (mask=${hasMask}, normal=${hasNormal})`);

  // Use a shared texture as placeholder for laserMaskTexture when hot stamping is absent,
  // because laserMaskTexture is required by the material system but laserMask=0 in the shader
  // when frontLaserMaskLayerEnabled=false, so the actual texture content does not matter.
  const laserMaskPlaceholder = sharedAssets.textures.faceNormalTexture;
  return createCardBagViewer({
    canvas,
    item,
    renderDevicePixelRatio: options.renderDevicePixelRatio,
    loadingTimeline: options.loadingTimeline,
    signal: options.signal,
    displayRegion: options.displayRegion,
    displayRegionFitRatio: 0.82,
    transparentBackground: options.transparentBackground,
    debugPrefix: "film.",
    cameraName: "FilmCamera",
    stageRootName: "film-stage-root",
    objectRootName: "film-root",
    visualRootName: "film-unity-import-correction",
    assetRootName: "film-asset-root",
    modelUrl: sharedAssets.models.filmModelUrl,
    mobileFramingCentering: false,
    cameraByOrientation: {
      vertical: FILM_CAMERA_V,
      horizontal: FILM_CAMERA_H
    },
    scene: {
      ...FILM_SCENE,
      object: FILM_SCENE.film
    },
    reflectionProbe: {
      textureUrl: sharedAssets.textures.reflectionProbeUrl,
      definition: UNITY_PRE_REFLECTION_PROBE_004
    },
    lights: {
      directional: [
        {
          id: "key",
          name: "film-directional-key",
          config: FILM_LIGHTS.directionalKey
        },
        {
          id: "shadow",
          name: "film-directional-shadow",
          config: FILM_LIGHTS.directionalShadow
        },
        {
          id: "blue",
          name: "film-directional-blue",
          config: FILM_LIGHTS.directionalBlue
        }
      ],
      point: {
        name: "film-point",
        config: FILM_LIGHTS.point
      },
      material: {
        directionalKeyId: "key",
        directionalVioletId: "blue",
        directionalFillId: "shadow",
        shadowSources: {
          key: "none",
          violet: "none",
          fill: "primary"
        }
      },
      shadow: {
        keyLightId: "shadow"
      }
    },
    imageTextureLimits: [
      {
        url: item.frontTextureUrl,
        maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE,
        label: "3D 谷子主图"
      }
    ],
    materials: {
      assets: {
        frontTexture: item.frontTextureUrl,
        laserMaskTexture: item.hotStampingMaskTextureUrl,
        laserDistortTexture: sharedAssets.textures.faceHotStampingDistortTexture,
        laserNormalTexture: sharedAssets.textures.faceNormalTexture,
        laserEnvTexture: sharedAssets.textures.faceHotStampingCubemap,
        laserEnvCubemapOptions: { sourceMapping: "equirectangular", generateMipMaps: true },
        frontNormalTexture: sharedAssets.textures.faceNormalTexture,
        frontMultipleTexture: sharedAssets.textures.faceMultipleTexture,
        frontLaserCubemap: sharedAssets.textures.faceLaserCubemap,
        frontHotStampingMaskTexture: item.hotStampingMaskTextureUrl,
        frontHotStampingNormalTexture: hasHotStamping ? item.hotStampingNormalTextureUrl : laserMaskPlaceholder,
        frontHotStampingDistortTexture: sharedAssets.textures.faceHotStampingDistortTexture,
        frontHotStampingCubemap: sharedAssets.textures.faceHotStampingCubemap,
        frontHotStampingCubemapOptions: { sourceMapping: "equirectangular", generateMipMaps: true },
        backBaseTexture: sharedAssets.textures.backBaseTexture,
        backNormalTexture: sharedAssets.textures.backNormalTexture,
        backMultipleTexture: sharedAssets.textures.backMultipleTexture,
        hardwareNormalTexture: sharedAssets.textures.backNormalTexture
      },
      frontConfig,
      backConfig: UNITY_FILM_BACK,
      frontLaserMaskLayerEnabled: UNITY_FILM_FRONT_LASER_MASK_LAYER_ENABLED
    }
  });
}
