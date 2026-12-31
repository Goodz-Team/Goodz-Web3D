import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import { Vector4 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { apetFragment, clearBackground, defaultReflection, sheetCommon, sheetVertex } from "./apetShader";
import { sheetGeometry } from "./geometry";
import { APET_SIZE, resolveApetProfile, type ApetProfile } from "./profile";

export interface ApetSheetOptions {
  name?: string;
  width?: number;
  height?: number;
  corner?: number;
  profile?: Partial<ApetProfile>;
  /** 可选的表面微法线，所有纹理均由调用方持有。 */
  microNormal?: BaseTexture;
  /** 调用方可提供场景光照和背景取样 GLSL。 */
  surroundings?: {
    declarations?: string;
    reflection?: string;
    background?: string;
    uniforms?: string[];
    samplers?: string[];
  };
}

/** 独立透明片。局部坐标单位为 mm，原点在片材中心，正面朝 +Z。 */
export function createApetSheet(scene: Scene, options: ApetSheetOptions = {}) {
  const {
    name = "apet-sheet", width = APET_SIZE.width, height = APET_SIZE.height, corner = APET_SIZE.corner,
    microNormal, surroundings = {}
  } = options;
  const p = resolveApetProfile(options.profile);
  const data = sheetGeometry(width, height, p.thickness, corner, p.bevel);
  const dimensions = new Vector4(width, height, corner, p.thickness);
  const mesh = new Mesh(name, scene);
  const vertices = new VertexData();
  Object.assign(vertices, data);
  vertices.applyToMesh(mesh, true);
  const shader = new ShaderMaterial(name + "-material", scene, {
    vertexSource: sheetVertex,
    fragmentSource: [sheetCommon, surroundings.declarations, surroundings.reflection ?? defaultReflection,
      surroundings.background ?? clearBackground, apetFragment].join("\n")
  }, {
    // 有背景取样时由片材计算完整的出射颜色。透明宿主需要将直通 alpha 留给画布合成。
    needAlphaBlending: !surroundings.background && scene.clearColor.a > 0,
    defines: microNormal ? ["#define SHEET_NORMAL"] : [],
    attributes: ["position", "normal", "uv"],
    uniforms: ["world", "worldViewProjection", "eye", "dimensions", "ior", "bevel", "finish", "outputLinear",
      ...(surroundings.uniforms ?? [])],
    samplers: [...(microNormal ? ["microNormal"] : []), ...(surroundings.samplers ?? [])]
  });
  // 由片面法线筛掉背向片元，支持 glTF 中翻转绕序的父节点，避免两面重复混合。
  shader.backFaceCulling = false;
  shader.setVector4("dimensions", dimensions);
  shader.setVector4("finish", new Vector4(p.roughness, p.edgeRoughness, p.normalStrength, p.absorption));
  shader.setFloat("ior", p.ior);
  shader.setFloat("bevel", p.bevel);
  shader.setFloat("outputLinear", 0);
  if (microNormal) shader.setTexture("microNormal", microNormal);
  mesh.material = shader;
  mesh.onBeforeRenderObservable.add(() => {
    if (scene.activeCamera) shader.setVector3("eye", scene.activeCamera.globalPosition);
  });
  const positions = new Float32Array(data.positions);
  return {
    mesh, shader,
    get thickness() { return dimensions.w; },
    setThickness(mm: number) {
      if (mm === dimensions.w) return;
      resolveApetProfile({ ...p, thickness: mm });
      // 两侧端面分别平移，保持切边倒圆的半径、UV 和法线不变。
      const offset = (mm - p.thickness) / 2;
      for (let i = 2; i < positions.length; i += 3) {
        const z = data.positions[i];
        positions[i] = z + Math.sign(z) * offset;
      }
      mesh.updateVerticesData("position", positions, true);
      dimensions.w = mm;
      shader.setVector4("dimensions", dimensions);
    },
    dispose() {
      mesh.dispose();
      shader.dispose(false, false);
    }
  };
}
