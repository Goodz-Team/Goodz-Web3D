import { Effect } from "@babylonjs/core/Materials/effect";
import {
  ACRYLIC_COMMON_VERTEX_SHADER,
  ACRYLIC_REFRACTION_VERTEX_SHADER
} from "./common";
import {
  ACRYLIC_GLASS_FORWARD_FRAGMENT_SHADER,
  ACRYLIC_GLASS_LOW_FORWARD_FRAGMENT_SHADER,
  ACRYLIC_GLASS_REFRACTION_FRAGMENT_SHADER
} from "./glass";
import { ACRYLIC_STICKER_FRAGMENT_SHADER } from "./sticker";

export function registerUnityAcrylicMaterialShaders() {
  Effect.ShadersStore["acrylicCommonVertexShader"] = ACRYLIC_COMMON_VERTEX_SHADER;
  Effect.ShadersStore["acrylicRefractionVertexShader"] = ACRYLIC_REFRACTION_VERTEX_SHADER;
  Effect.ShadersStore["acrylicGlassRefractionFragmentShader"] = ACRYLIC_GLASS_REFRACTION_FRAGMENT_SHADER;
  Effect.ShadersStore["acrylicGlassForwardFragmentShader"] = ACRYLIC_GLASS_FORWARD_FRAGMENT_SHADER;
  Effect.ShadersStore["acrylicGlassLowForwardFragmentShader"] = ACRYLIC_GLASS_LOW_FORWARD_FRAGMENT_SHADER;
  Effect.ShadersStore["acrylicStickerFragmentShader"] = ACRYLIC_STICKER_FRAGMENT_SHADER;
}
