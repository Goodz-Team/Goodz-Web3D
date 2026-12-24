import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Engine } from "@babylonjs/core/Engines/engine";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { RawCubeTexture } from "@babylonjs/core/Materials/Textures/rawCubeTexture";
import { Scene } from "@babylonjs/core/scene";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { writeDebugLog } from "../debug/log";
import { assertCodeCreatedImageWithinLimit } from "../platform/imageLimits";

type UnityRawCubemapOptions = {
  decodeSrgbToLinearBytes?: boolean;
  linearFloatUpload?: boolean;
};

const UNITY_FRONT_LASER_CUBEMAP = {
  faceSize: 256,
  faceCount: 6,
  bytesPerPixel: 4
} as const;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function srgbByteToLinearByte(value: number) {
  const color = value / 255;
  const linear = color <= 0.04045 ? color / 12.92 : Math.pow((color + 0.055) / 1.055, 2.4);
  return Math.round(clamp(linear, 0, 1) * 255);
}

function srgbByteToLinearFloat(value: number) {
  const color = value / 255;
  return color <= 0.04045 ? color / 12.92 : Math.pow((color + 0.055) / 1.055, 2.4);
}

function srgbRgbaBytesToLinearBytes(bytes: Uint8Array) {
  const linearBytes = new Uint8Array(bytes.length);

  for (let index = 0; index < bytes.length; index += 4) {
    linearBytes[index] = srgbByteToLinearByte(bytes[index]);
    linearBytes[index + 1] = srgbByteToLinearByte(bytes[index + 1]);
    linearBytes[index + 2] = srgbByteToLinearByte(bytes[index + 2]);
    linearBytes[index + 3] = bytes[index + 3];
  }

  return linearBytes;
}

function srgbRgbaBytesToLinearFloats(bytes: Uint8Array) {
  const linearFloats = new Float32Array(bytes.length);

  for (let index = 0; index < bytes.length; index += 4) {
    linearFloats[index] = srgbByteToLinearFloat(bytes[index]);
    linearFloats[index + 1] = srgbByteToLinearFloat(bytes[index + 1]);
    linearFloats[index + 2] = srgbByteToLinearFloat(bytes[index + 2]);
    linearFloats[index + 3] = bytes[index + 3] / 255;
  }

  return linearFloats;
}

function canUseLinearFloatCubemap(scene: Scene, requested: boolean | undefined) {
  const caps = scene.getEngine().getCaps();
  return requested === true && caps.textureFloat && caps.textureFloatLinearFiltering;
}

function canUpdateRawCubeTexture(scene: Scene, texture: RawCubeTexture) {
  return !scene.isDisposed && texture.getScene() === scene && texture.getInternalTexture() !== null;
}

export function createUnityRawCubemapTexture(
  scene: Scene,
  texturePath: string,
  options: UnityRawCubemapOptions = {}
) {
  const decodeSrgbToLinearBytes = options.decodeSrgbToLinearBytes ?? true;
  const useLinearFloatUpload = canUseLinearFloatCubemap(scene, options.linearFloatUpload);
  const faceByteLength =
    UNITY_FRONT_LASER_CUBEMAP.faceSize * UNITY_FRONT_LASER_CUBEMAP.faceSize * UNITY_FRONT_LASER_CUBEMAP.bytesPerPixel;
  const emptyFaces = Array.from({ length: UNITY_FRONT_LASER_CUBEMAP.faceCount }, () =>
    useLinearFloatUpload ? new Float32Array(faceByteLength) : new Uint8Array(faceByteLength)
  );
  const texture = new RawCubeTexture(
    scene,
    emptyFaces,
    UNITY_FRONT_LASER_CUBEMAP.faceSize,
    Engine.TEXTUREFORMAT_RGBA,
    useLinearFloatUpload ? Engine.TEXTURETYPE_FLOAT : Engine.TEXTURETYPE_UNSIGNED_BYTE,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE
  );

  texture.gammaSpace = false;
  fetch(texturePath)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`${response.status} ${response.statusText}`);
      }
      return response.arrayBuffer();
    })
    .then((buffer) => {
      const bytes = new Uint8Array(buffer);
      const expectedLength = faceByteLength * UNITY_FRONT_LASER_CUBEMAP.faceCount;

      if (bytes.length !== expectedLength) {
        throw new Error(`Unexpected cubemap length: ${bytes.length}, expected ${expectedLength}`);
      }

      if (!canUpdateRawCubeTexture(scene, texture)) {
        return;
      }

      texture.update(
        Array.from({ length: UNITY_FRONT_LASER_CUBEMAP.faceCount }, (_, index) => {
          const faceBytes = bytes.slice(index * faceByteLength, (index + 1) * faceByteLength);

          if (useLinearFloatUpload) {
            return srgbRgbaBytesToLinearFloats(faceBytes);
          }

          return decodeSrgbToLinearBytes ? srgbRgbaBytesToLinearBytes(faceBytes) : faceBytes;
        }),
        Engine.TEXTUREFORMAT_RGBA,
        useLinearFloatUpload ? Engine.TEXTURETYPE_FLOAT : Engine.TEXTURETYPE_UNSIGNED_BYTE,
        false
      );
    })
    .catch((error) => {
      writeDebugLog("error", "unity.cubemap.load.failed", { texturePath, error });
    });

  return texture;
}

export function createUnitySolidColorCubemapTexture(scene: Scene, color: Color3) {
  const rgba = new Uint8Array([
    Math.round(clamp(color.r, 0, 1) * 255),
    Math.round(clamp(color.g, 0, 1) * 255),
    Math.round(clamp(color.b, 0, 1) * 255),
    255
  ]);
  const faces = Array.from({ length: 6 }, () => new Uint8Array(rgba));
  const texture = new RawCubeTexture(
    scene,
    faces,
    1,
    Engine.TEXTUREFORMAT_RGBA,
    Engine.TEXTURETYPE_UNSIGNED_BYTE,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE
  );
  texture.gammaSpace = false;
  return texture;
}

export function createUnityImportedTexture(
  scene: Scene,
  texturePath: string,
  samplingMode: number = Texture.BILINEAR_SAMPLINGMODE,
  noMipmap = false
) {
  return new Texture(texturePath, scene, noMipmap, false, samplingMode);
}

export function createUnityDefaultWhiteTexture(scene: Scene) {
  assertCodeCreatedImageWithinLimit("Unity default white texture", 1, 1);
  const texture = new DynamicTexture("unity-default-white-texture", { width: 1, height: 1 }, scene, false);
  const context = texture.getContext();
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, 1, 1);
  texture.update(false);
  texture.gammaSpace = false;
  return texture;
}

export function createUnityDefaultBlackTexture(scene: Scene) {
  assertCodeCreatedImageWithinLimit("Unity default black texture", 1, 1);
  const texture = new DynamicTexture("unity-default-black-texture", { width: 1, height: 1 }, scene, false);
  const context = texture.getContext();
  context.fillStyle = "#000000";
  context.fillRect(0, 0, 1, 1);
  texture.update(false);
  texture.gammaSpace = false;
  return texture;
}
