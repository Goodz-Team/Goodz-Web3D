import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import { Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { CARD_SCENE } from "../../card/scene";
import { sheetCommon, sheetVertex } from "../apet/apetShader";
import type { LoadedPrintFrames } from "../textures";
import { createLensSheet } from "./index";
import { bareInk, bindInk, createLensInk, type LensInk } from "./ink";
import { sampleLighting, paperSurface, printedEdge } from "./lighting";
import { PRINT_PAPER, printPaperGeometry } from "./paper";
import { PRINT_75 } from "./profile";
import { lightUniforms, mountSheet, updateLighting, type Lights } from "./surface";

// 纸芯居中，正反两面共用同一张印版和同一个柱镜材质。
export async function createPrintedCard(
  scene: Scene, original: AbstractMesh[], face: AbstractMesh,
  microNormal: BaseTexture, environment: BaseTexture, probe: Vector4,
  frames: LoadedPrintFrames, signal?: AbortSignal
) {
  const { camera, card } = CARD_SCENE;
  const eyeToPaperMm = Vector3.Distance(camera.position, card.position) / card.importScale;
  const ink = await createLensInk(scene, frames, eyeToPaperMm, signal);
  const sheet = mountSheet(createLensSheet(scene, microNormal, ink), face, environment, probe);
  const paper = createPaper(scene, face, microNormal, ink);
  const { center } = face.getBoundingInfo().boundingBox;
  paper.mesh.position.set(center.x, center.y, 0);
  // 两侧平分原有 0.65 mm 外形厚度。局部毫米坐标不缩放，保留原有柱镜光路和印版节距。
  sheet.mesh.scaling.z = 0.5;
  const offset = (PRINT_PAPER.thickness + PRINT_75.thickness * sheet.mesh.scaling.z) / 2;
  sheet.mesh.position.set(center.x, center.y, offset);
  // 绕竖轴翻转整套局部坐标，图案、视线和反光方向一起翻转。
  const rear = sheet.mesh.clone("apet-lens-75-back", face, true);
  rear.rotation.y = Math.PI;
  rear.position.z = -offset;
  for (const mesh of original) if (mesh.getTotalVertices() > 0) mesh.isVisible = false;
  // 取景与 Alpha Map 共用加载列表，隐藏的 GLB 不能提供成品的剪影。
  original.push(sheet.mesh, rear, paper.mesh);
  const materials = [sheet.shader, paper.shader];
  return (eye: Vector3, outputLinear: number, lights: Lights) => updateLighting(materials, eye, outputLinear, lights);
}

function createPaper(scene: Scene, face: AbstractMesh, microNormal: BaseTexture, ink: LensInk) {
  const { width, height, corner, ior } = PRINT_75;
  const mesh = new Mesh("paper-stock", scene);
  Object.assign(new VertexData(), printPaperGeometry()).applyToMesh(mesh);
  const derivatives = scene.getEngine().getCaps().standardDerivatives;
  const shader = new ShaderMaterial(mesh.name + "-material", scene, {
    vertexSource: sheetVertex,
    fragmentSource: (derivatives ? "#extension GL_OES_standard_derivatives : enable\n#define LENS_DERIVATIVES\n" : "")
      + sheetCommon + sampleLighting + bareInk + printedEdge + paperSurface
  }, {
    defines: [`#define INK_COUNT ${ink.frameCount}`],
    attributes: ["position", "normal", "uv"],
    uniforms: ["world", "worldViewProjection", "eye", "dimensions", "ior", "outputLinear", ...lightUniforms,
      "inkLayout", "inkCenters"],
    samplers: ["plate", "microNormal"]
  });
  shader.backFaceCulling = false;
  shader.setVector4("dimensions", new Vector4(width, height, corner, PRINT_PAPER.thickness));
  shader.setFloat("ior", ior);
  shader.setTexture("microNormal", microNormal);
  bindInk(shader, ink);
  mesh.material = shader;
  mesh.parent = face;
  return { mesh, shader };
}
