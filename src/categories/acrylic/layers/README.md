# categories/acrylic/layers

亚克力 Unity 层映射模块，维护导入 mesh、Unity material、表面方向、运行时 pass、渲染组、透明排序和阴影参与关系。

## 文件说明

- `layers.ts`：定义玻璃层、贴纸层、运行时 pass metadata、钥匙链识别和导入 mesh 白名单。
- `renderOrder.ts`：维护透明队列排序，同一 render queue 内按 Unity `SortingCriteria.CommonTransparent` 的 back-to-front 顺序绘制。
- `shadows.ts`：按 `Acrylic_ChouKa.unity` 的 MeshRenderer shadow flags 约束 Pattern、Glass 和钥匙链的投射/接收阴影行为。

新增材质层时先补 `layers.ts` 的 Unity 映射，再确认 render queue、ZWrite、ZTest、Cull 和阴影行为是否和 Unity 一致。
