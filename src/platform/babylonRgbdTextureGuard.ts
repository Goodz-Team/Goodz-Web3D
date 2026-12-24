import type { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { Effect } from "@babylonjs/core/Materials/effect.js";
import { RGBDTextureTools } from "@babylonjs/core/Misc/rgbdTextureTools.js";

const BABYLON_BRDF_TEXTURE_PREFIXES = [
  "EnvironmentBRDFTexture",
  "EnvironmentFuzzBRDFTexture",
  "OpenPBREnvironmentBRDFTexture"
] as const;

let installed = false;

function isBabylonBrdfTexture(texture: Texture) {
  return BABYLON_BRDF_TEXTURE_PREFIXES.some((prefix) => texture.name.startsWith(prefix));
}

function isDisposedRgbdPostProcessError(error: unknown) {
  return (
    error instanceof TypeError &&
    error.message.includes("postProcessManager") &&
    error.stack?.includes("rgbdTextureTools")
  );
}

export function installBabylonRgbdTextureGuard() {
  if (installed) {
    return;
  }

  installed = true;
  const expandRgbdTexture = RGBDTextureTools.ExpandRGBDTexture.bind(RGBDTextureTools);
  const executeWhenCompiled = Effect.prototype.executeWhenCompiled;

  RGBDTextureTools.ExpandRGBDTexture = (texture: Texture) => {
    const scene = texture.getScene();
    if (!scene || scene.isDisposed || texture.getInternalTexture() === null) {
      return;
    }

    // Babylon's built-in BRDF LUTs can stay RGBD-encoded; PBR shaders decode them during sampling.
    if (isBabylonBrdfTexture(texture)) {
      return;
    }

    expandRgbdTexture(texture);
  };

  Effect.prototype.executeWhenCompiled = function (this: Effect, func: (effect: Effect) => void) {
    executeWhenCompiled.call(this, (effect) => {
      try {
        func(effect);
      } catch (error) {
        if (isDisposedRgbdPostProcessError(error)) {
          return;
        }

        throw error;
      }
    });
  };
}
