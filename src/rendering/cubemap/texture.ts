import { Engine } from "@babylonjs/core/Engines/engine";
import { RawCubeTexture } from "@babylonjs/core/Materials/Textures/rawCubeTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Scene } from "@babylonjs/core/scene";
import { writeDebugLog } from "../../debug/log";
import { assertImageElementWithinLimit, CODE_CREATED_IMAGE_MAX_EDGE, DEFAULT_IMAGE_MAX_EDGE } from "../../platform/imageLimits";
import { convertCubemapImageFace, validateCubemapImageLayout } from "./pixels";
import type { ImageCubemapOptions } from "./types";

export function createImageCubemapTexture(scene: Scene, texturePath: string, options: ImageCubemapOptions) {
  const { faceSize, sourceMapping } = options;
  const caps = scene.getEngine().getCaps();
  const maxFaceSize = Math.min(CODE_CREATED_IMAGE_MAX_EDGE, caps.maxCubemapTextureSize);
  if (!Number.isInteger(faceSize) || faceSize < 1 || faceSize > maxFaceSize) {
    throw new Error(`Cubemap face size must be an integer from 1 to ${maxFaceSize}, got ${faceSize}`);
  }
  const floatUpload = options.linearFloatUpload === true && caps.textureFloat && caps.textureFloatLinearFiltering;
  const type = floatUpload ? Engine.TEXTURETYPE_FLOAT : Engine.TEXTURETYPE_UNSIGNED_BYTE;
  const mipmaps = options.generateMipMaps ?? true;
  const invertY = options.cubeFaceInvertY ?? false;
  const empty = floatUpload ? new Float32Array(faceSize * faceSize * 4) : new Uint8Array(faceSize * faceSize * 4);
  const texture = new RawCubeTexture(scene, Array(6).fill(empty), faceSize, Engine.TEXTUREFORMAT_RGBA,
    type, mipmaps, invertY, mipmaps ? Texture.TRILINEAR_SAMPLINGMODE : Texture.BILINEAR_SAMPLINGMODE);
  texture.name = texturePath;
  texture.gammaSpace = false;
  const alive = () => !scene.isDisposed && texture.getScene() === scene && texture.getInternalTexture() !== null;
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.onload = () => {
    void (async () => {
      try {
        if (!alive()) return;
        assertImageElementWithinLimit(image, { url: texturePath, maxEdge: options.maxEdge ?? DEFAULT_IMAGE_MAX_EDGE, label: "Cubemap 源图" });
        validateCubemapImageLayout(image.naturalWidth, image.naturalHeight, sourceMapping);
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) throw new Error("Cannot create cubemap source canvas");
        context.drawImage(image, 0, 0);
        const source = context.getImageData(0, 0, canvas.width, canvas.height).data;
        const faces: (Uint8Array | Float32Array)[] = [];
        let batchStarted = performance.now();
        for (let index = 0; index < 6; index++) {
          // singleFace 时 Unity 六面内容一致（含 ±Y），翻转后的面 0 复制到全部六面。
          if (sourceMapping === "singleFace" && index > 0) faces.push(faces[0]);
          else faces.push(convertCubemapImageFace(source, canvas.width, canvas.height, index, faceSize,
            sourceMapping, options.decodeSrgbToLinearBytes ?? true, floatUpload, options.flipV));
          // 只在实际超出帧预算时让出主线程，后台标签页也能完成转换。
          if (index < 5 && performance.now() - batchStarted >= 16) {
            await new Promise(resolve => setTimeout(resolve, 0));
            batchStarted = performance.now();
          }
          if (!alive()) return;
        }
        texture.update(faces, Engine.TEXTUREFORMAT_RGBA, type, invertY);
      } catch (error) {
        writeDebugLog("error", "cubemap.image.load.failed", { texturePath, sourceMapping, error });
      }
    })();
  };
  image.onerror = () => writeDebugLog("error", "cubemap.image.load.failed", { texturePath, sourceMapping });
  image.src = texturePath;
  return texture;
}
