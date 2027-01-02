import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { layeredVertex, layeredFragment } from "../../finishes/layered";
import { unityPostOutputLinear } from "../../rendering/postProcessing";
import type { CardBagViewerSpec } from "../../runtime/cardBagViewer";
import { CLEAR_CARD_METAL_PRESETS } from "../clear-card/clearCardShaders";
import type { BathiItem } from "./catalog";

type AfterTune = NonNullable<CardBagViewerSpec["afterTuneMeshes"]>;

export function bindLayeredFront(
  { meshes, scene, postProcessing }: Parameters<AfterTune>[0], item: BathiItem, defaultPattern: string
): ReturnType<AfterTune> {
  const face = meshes.find(mesh => mesh.material?.name === "BadgeFront");
  if (!face) throw new Error("Missing BadgeFront in layered model");

  const maps = {
    artwork: item.frontTextureUrl,
    relief: item.normalTextureUrl,
    ink: item.laserMaskTextureUrl,
    pattern: item.laserMaskTextureUrl && (item.laserNormalTextureUrl || defaultPattern),
    foil: item.hotStampingMaskTextureUrl,
    varnish: item.glossOilMaskTextureUrl
  };
  const active = Object.entries(maps).filter((pair): pair is [string, string] => !!pair[1]);
  const finish = CLEAR_CARD_METAL_PRESETS[item.metalPreset ?? "gold"];
  const material = new ShaderMaterial("layered-front", scene, {
    vertexSource: layeredVertex,
    fragmentSource: layeredFragment
  }, {
    attributes: ["position", "normal", "tangent", "uv"],
    uniforms: ["world", "worldViewProjection", "eye", "linearOutput", "metal0", "metal1", "metal2", "metal3", "holo"],
    samplers: active.map(([name]) => name),
    defines: active.map(([name]) => "#define HAS_" + name.toUpperCase())
  });
  for (const [name, url] of active) {
    const texture = new Texture(url, scene, { invertY: false, samplingMode: Texture.TRILINEAR_SAMPLINGMODE });
    texture.gammaSpace = false;
    if (name !== "pattern") texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE;
    material.setTexture(name, texture);
  }
  finish.stops.forEach((rgb, index) => material.setColor3("metal" + index, new Color3(...rgb)));
  material.setFloat("holo", finish.holoStrength);
  face.material = material;
  return {
    update(_elapsed, eye) {
      material.setVector3("eye", eye);
      material.setFloat("linearOutput", unityPostOutputLinear(postProcessing));
    }
  };
}
