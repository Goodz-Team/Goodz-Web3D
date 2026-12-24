# categories/acrylic/geometry

亚克力几何修正模块，处理 Unity Pattern OBJ 与 GLB 导入后的坐标和绕序差异。

`patternGeometry.ts` 会在材质 pass 创建前还原 Pattern OBJ 几何语义。Unity 源 `Face.obj` 位于本地 `z=-0.0101` 且法线朝 `-Z`，`Back.obj` 位于本地 `z=+0.0101` 且法线朝 `+Z`；GLB 导入后符号相反，所以运行时会翻转 Pattern 顶点 z、normal z、tangent z 和三角形绕序。

这里是为了让贴纸 pass 与 Unity 的正反面、深度写入和遮挡关系对齐，不负责材质参数。
