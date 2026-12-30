import { Matrix } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";

// 从各自正对观察者的一面看，图像均向右、向下展开。背面绕 Y 翻转后局部 X 反向。
function mapFace(mesh: Mesh, side: 1 | -1) {
  const { center, extendSize } = mesh.getBoundingInfo().boundingBox;
  const positions = mesh.getVerticesData("position")!;
  const count = mesh.getTotalVertices();
  const uv = new Float32Array(count * 2);
  const tangents = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    uv[2 * i] = 0.5 + side * (positions[3 * i] - center.x) / (2 * extendSize.x);
    uv[2 * i + 1] = 0.5 - (positions[3 * i + 1] - center.y) / (2 * extendSize.y);
    tangents[4 * i] = side;
    tangents[4 * i + 3] = -1;
  }
  mesh.setVerticesData("uv", uv);
  mesh.setVerticesData("tangent", tangents);
}

/** 只处理 Mod_Ugc_Card 的三个图元。中框与背面共用材质名，按图元区分。 */
export function orientCardLandscape(meshes: AbstractMesh[], usePortraitBack = false) {
  const [rim, front, back] = [0, 1, 2].map(index =>
    meshes.find((mesh): mesh is Mesh =>
      mesh.name === `Mod_Card_primitive${index}` && mesh.getClassName() === "Mesh" && mesh.getTotalVertices() > 0
    )
  );
  if (!rim || !front || !back) return;
  const { center, extendSize } = rim.getBoundingInfo().boundingBox;
  if (extendSize.x >= extendSize.y) return;

  // 运行时已按原包围盒居中。只旋转顶点，保留圆角、厚度、转轴和着色器的水平 world[0]。
  const turn = Matrix.Translation(-center.x, -center.y, 0)
    .multiply(Matrix.RotationZ(Math.PI / 2))
    .multiply(Matrix.Translation(center.x, center.y, 0));
  for (const mesh of [rim, front, back]) {
    mesh.makeGeometryUnique().bakeTransformIntoVertices(turn);
    mesh.refreshBoundingInfo();
    mesh.computeWorldMatrix(true);
  }
  // 默认卡背的边框、标志与工艺遮罩整套随模型转动，避免拉扁。自定义横版卡背按正向铺设。
  mapFace(front, 1);
  if (!usePortraitBack) mapFace(back, -1);
}
