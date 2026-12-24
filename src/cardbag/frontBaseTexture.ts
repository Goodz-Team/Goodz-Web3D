import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Scene } from "@babylonjs/core/scene";
import {
  assertCodeCreatedImageWithinLimit,
  DEFAULT_IMAGE_MAX_EDGE,
  ITEM_MAIN_IMAGE_MAX_EDGE,
  constrainImageDimensions,
  loadImageElementWithLimit
} from "../platform/imageLimits";
import type { UnityCardBagFrontConfig } from "./types";

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

function srgbToLinearChannel(value: number) {
  return Math.pow(clamp01(value), 2.2);
}

function linearToSrgbChannel(value: number) {
  return Math.pow(clamp01(value), 1 / 2.2);
}

function saturateRgb(rgb: [number, number, number], amount: number): [number, number, number] {
  const gray = rgb[0] * 0.2126729 + rgb[1] * 0.7151522 + rgb[2] * 0.072175;
  return [
    gray + (rgb[0] - gray) * amount,
    gray + (rgb[1] - gray) * amount,
    gray + (rgb[2] - gray) * amount
  ];
}

export async function createUnityCardBagFrontBaseTexture({
  scene,
  frontTexture,
  laserMaskTexture,
  frontConfig,
  frontLaserMaskLayerEnabled,
  frontMaxEdge = ITEM_MAIN_IMAGE_MAX_EDGE,
  maskMaxEdge = DEFAULT_IMAGE_MAX_EDGE
}: {
  scene: Scene;
  frontTexture: string;
  laserMaskTexture?: string;
  frontConfig: UnityCardBagFrontConfig;
  frontLaserMaskLayerEnabled: boolean;
  frontMaxEdge?: number;
  maskMaxEdge?: number;
}) {
  const baseImage = await loadImageElementWithLimit({
    url: frontTexture,
    maxEdge: frontMaxEdge,
    label: "3D 谷子主图"
  });

  // Load mask image with fallback - if mask fails to load, use white (no masking effect)
  let maskLoadSucceeded = false;
  let maskImage: HTMLImageElement | null = null;
  if (laserMaskTexture) {
    try {
      maskImage = await loadImageElementWithLimit({
        url: laserMaskTexture,
        maxEdge: maskMaxEdge,
        label: "运行时贴图"
      });
      maskLoadSucceeded = true;
    } catch (error) {
      console.warn(`Failed to load mask texture: ${laserMaskTexture}, using white fallback`, error);
    }
  }

  const sourceWidth = baseImage.naturalWidth || baseImage.width;
  const sourceHeight = baseImage.naturalHeight || baseImage.height;
  const { width, height } = constrainImageDimensions(sourceWidth, sourceHeight);
  assertCodeCreatedImageWithinLimit("CardBag front base texture", width, height);
  const baseCanvas = document.createElement("canvas");
  const maskCanvas = document.createElement("canvas");
  baseCanvas.width = maskCanvas.width = width;
  baseCanvas.height = maskCanvas.height = height;

  const baseContext = baseCanvas.getContext("2d", { willReadFrequently: true });
  const maskContext = maskCanvas.getContext("2d", { willReadFrequently: true });

  if (!baseContext || !maskContext) {
    throw new Error("Unable to create source texture canvases");
  }

  baseContext.drawImage(baseImage, 0, 0, width, height);

  if (maskLoadSucceeded && maskImage) {
    maskContext.drawImage(maskImage, 0, 0, width, height);
  } else {
    // Fill with white when mask is unavailable - white means no masking effect
    maskContext.fillStyle = "white";
    maskContext.fillRect(0, 0, width, height);
  }

  const basePixels = baseContext.getImageData(0, 0, width, height);
  const maskPixels = maskContext.getImageData(0, 0, width, height);
  const data = basePixels.data;
  const mask = maskPixels.data;

  for (let i = 0; i < data.length; i += 4) {
    const source = saturateRgb(
      [
        Math.pow(srgbToLinearChannel(data[i] / 255), frontConfig.contrast),
        Math.pow(srgbToLinearChannel(data[i + 1] / 255), frontConfig.contrast),
        Math.pow(srgbToLinearChannel(data[i + 2] / 255), frontConfig.contrast)
      ],
      frontConfig.saturation
    );
    const maskLinear = srgbToLinearChannel(mask[i] / 255);
    const laserMask = Math.pow(Math.abs(1 - maskLinear), frontConfig.laser02.maskContrast);
    const sourceMatchedFactor = 1 - laserMask * (frontLaserMaskLayerEnabled ? frontConfig.laser02.mainLerp : 0);

    data[i] = Math.round(linearToSrgbChannel(source[0] * sourceMatchedFactor) * 255);
    data[i + 1] = Math.round(linearToSrgbChannel(source[1] * sourceMatchedFactor) * 255);
    data[i + 2] = Math.round(linearToSrgbChannel(source[2] * sourceMatchedFactor) * 255);
  }

  const sourceMatchedTexture = new DynamicTexture(
    "unity-card-bag-front-maintex-laser-main-lerp",
    { width, height },
    scene,
    true
  );
  sourceMatchedTexture.hasAlpha = true;
  sourceMatchedTexture.gammaSpace = true;
  const outputContext = sourceMatchedTexture.getContext();
  outputContext.putImageData(basePixels, 0, 0);
  sourceMatchedTexture.update(false);
  return sourceMatchedTexture;
}
