import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Vector2, Vector4 } from "@babylonjs/core/Maths/math.vector";
import { applyCardFresnelUniforms, applyCardRampUniforms } from "../../../card/materialUniforms";
import { replaceSurfaceMaterial } from "../../../cardbag/meshBinding";
import { createUnityImportedTexture } from "../../../cardbag/textures";
import { ITEM_MAIN_IMAGE_MAX_EDGE } from "../../../platform/imageLimits";
import { unityPostOutputLinear } from "../../../rendering/postProcessing";
import type { CardBagViewerSpec } from "../../../runtime/cardBagViewer";
import type { AssetUrlResolver } from "../../assetUrl";
import type { CardItem, CardSharedAssets } from "../catalog";
import { CARD_FACE_SHADER, UNITY_CARD_FACE, UNITY_CARD_MID } from "../materials";
import { CARD_CAMERA_H, CARD_CAMERA_V } from "../scene";
import { vertexSource, fragmentSource } from "./shaders";

export function filmCardSpec(
  frontUrl: string,
  film: NonNullable<CardItem["filmCard"]>,
  textures: CardSharedAssets["textures"],
  resolve: AssetUrlResolver
) {
  const { width, height, frameThickness, filmThickness, cornerRadius } = film;
  const mid = { ...UNITY_CARD_MID, baseTexture: undefined };
  return {
    modelUrl: film.modelUrl,
    cameraByOrientation: {
      vertical: { ...CARD_CAMERA_V, fovDegrees: 30 },
      horizontal: { ...CARD_CAMERA_H, fovDegrees: 30 }
    },
    postProcessing: {
      bloom: { intensity: 0, dirtIntensity: 0 },
      liftGammaGain: { lift: 0, gamma: 0, gain: 0 }
    },
    imageTextureLimits: [
      { url: frontUrl, maxEdge: ITEM_MAIN_IMAGE_MAX_EDGE, label: "仿胶片卡主图" },
      { url: film.frameMaskUrl },
      { url: textures.lightRamp },
      { url: textures.glossOilDistort },
      { url: textures.faceHotStampingCubemap, maxEdge: 4096 }
    ],
    materials: {
      frontSurfaceMode: "external",
      backSurfaceMode: "external",
      frontConfig: UNITY_CARD_FACE,
      frontLaserMaskLayerEnabled: false,
      assets: {
        frontTexture: frontUrl,
        laserDistortTexture: textures.laserDistort,
        laserNormalTexture: textures.faceLaserNormal,
        laserEnvTexture: textures.faceHotStampingCubemap,
        frontNormalTexture: textures.midNormal,
        frontMultipleTexture: textures.multipleWhite,
        frontLaserCubemap: resolve("assets/shared/textures/laserTexs/Tex_Cubemap_001.rgba"),
        hardwareNormalTexture: textures.midNormal
      },
      hardwareMaterialSlots: [{ materialNameIncludes: "mid", materialName: "film-mid", config: mid }]
    },
    afterTuneMeshes({ scene, meshes, postProcessing }) {
      const whiteBackground = scene.clearColor.a !== 0;
      if (whiteBackground) scene.clearColor.set(1, 1, 1, 1);
      const print = new ShaderMaterial("film-print", scene, { vertexSource, fragmentSource }, {
        attributes: ["position", "normal", "uv"],
        uniforms: [
          "world", "worldViewProjection", "cameraPosition", "outputLinear",
          "aperture", "apertureRadii", "cornerRadiusUV", "halfThickness",
          "lightRampPivot", "rampAngle", "lightRampScale", "defaultDistortScaleGloss",
          "glossOilDistortTexST", "defaultLightColor",
          "fresnelEnabled", "fresnelRange", "fresnelRangeSub", "fresnelPower", "fresnelSoft", "fresnelSoftSub"
        ],
        samplers: ["portrait", "frameMask", "lightRampTex", "glossOilDistortTex"],
        defines: [
          ...(whiteBackground ? ["#define FILM_WHITE_BACKGROUND"] : []),
          ...(scene.getEngine().getCaps().standardDerivatives ? ["#define FILM_DERIVATIVES"] : [])
        ],
        // Transparent canvases need straight alpha for the host page to composite.
        needAlphaBlending: whiteBackground
      });
      print.forceDepthWrite = true;
      print.setVector4("aperture", new Vector4(...film.opening));
      print.setVector4("apertureRadii", new Vector4(...film.radii));
      print.setVector2("cornerRadiusUV", new Vector2(cornerRadius / width, cornerRadius / height));
      print.setVector2("halfThickness", new Vector2(frameThickness / 2, filmThickness / 2));
      print.setFloat("outputLinear", unityPostOutputLinear(postProcessing));
      const { ramp, fresnel, glossOil, lightColor, defaultLightPower, allLightPower } = CARD_FACE_SHADER;
      applyCardRampUniforms(print, ramp);
      applyCardFresnelUniforms(print, fresnel);
      print.setColor3("defaultLightColor", lightColor.scale(defaultLightPower * allLightPower));
      const { scale, offset } = glossOil.distortTexST;
      print.setVector4("glossOilDistortTexST", new Vector4(scale.x, scale.y, offset.x, offset.y));
      for (const [name, url] of [["lightRampTex", textures.lightRamp], ["glossOilDistortTex", textures.glossOilDistort]]) {
        const texture = createUnityImportedTexture(scene, url);
        texture.gammaSpace = false;
        texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE;
        print.setTexture(name, texture);
      }
      for (const [name, url] of [["portrait", frontUrl], ["frameMask", film.frameMaskUrl]]) {
        const texture = new Texture(url, scene, false, false, Texture.TRILINEAR_SAMPLINGMODE);
        texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE;
        print.setTexture(name, texture);
      }
      for (const mesh of meshes) {
        replaceSurfaceMaterial(mesh, name => name === "CardFace" || name === "CardBack", print);
      }
    }
  } satisfies Partial<CardBagViewerSpec>;
}
