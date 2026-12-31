import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import { Vector4 } from "@babylonjs/core/Maths/math.vector";
import { Geometry } from "@babylonjs/core/Meshes/geometry";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { sheetGeometry } from "../apet/geometry";
import { LENS_75, PRINT_75 } from "./profile";
import { lensFragment, lensVertex } from "./shader";
import { bindInk, type LensInk } from "./ink";

/** 整个透明体只绘制一次。背面、柱面和切边共用同一场景反射及一套毫米坐标。 */
export function createLensSheet(scene: Scene, microNormal: BaseTexture, ink?: LensInk) {
  const p = ink ? PRINT_75 : LENS_75;
  const mesh = new Mesh("apet-lens-75", scene);
  // 整片时弧高通常不足一个像素。用包围面发射光线求圆弧交点，避免细长三角形漏采。
  const shell = sheetGeometry(p.width, p.height, p.thickness, p.corner, p.bevel);
  const envelope = new Geometry("lens-envelope", scene, Object.assign(new VertexData(), shell));
  envelope.setVerticesData("zone", shell.normals.filter((_, i) => i % 3 === 2), false, 1);
  envelope.applyToMesh(mesh);
  const shader = new ShaderMaterial("apet-lens-material", scene, {
    vertexSource: lensVertex, fragmentSource: lensFragment
  }, {
    attributes: ["position", "normal", "uv", "zone"],
    defines: [
      ...(ink ? ["#define LENS_PRINT", `#define INK_COUNT ${ink.frameCount}`] : []),
      ...(scene.getEngine().getCaps().standardDerivatives ? ["#define LENS_DERIVATIVES"] : []),
      ...(scene.getEngine().getCaps().textureLOD ? ["#define LENS_LOD"] : [])
    ],
    uniforms: ["world", "worldViewProjection", "eye", "dimensions", "ior", "finish", "lens",
      "outputLinear", "probeInfo", "transparentHost", "lampPosition", "lampPower", "lampRange",
      "keyDirection", "keyPower", "violetDirection", "violetPower", ...(ink ? ["inkLayout", "inkCenters"] : [])],
    samplers: ["environment", "microNormal", ...(ink ? ["plate"] : [])]
  });
  shader.backFaceCulling = false;
  shader.setTexture("microNormal", microNormal);
  if (ink) bindInk(shader, ink);
  shader.setVector4("dimensions", new Vector4(p.width, p.height, p.corner, p.thickness));
  shader.setVector4("finish", new Vector4(p.roughness, p.edgeRoughness, p.normalStrength, p.absorption));
  shader.setFloat("ior", p.ior);
  shader.setVector4("lens", new Vector4(p.pitch, p.radius, p.sag, p.bevel));
  mesh.material = shader;
  return { mesh, shader };
}
