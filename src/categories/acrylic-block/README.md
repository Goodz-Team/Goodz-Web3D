# 亚克力方砖

`#/acrylic_block` 展示横款 / 竖款双面印刷亚克力方砖（独立正反贴纸 + 透明玻璃厚侧壁折射）。本地共享模型位于 `public/assets/acrylic-block/`。

| 条目 | Unity 预制体 | 宽 × 高 × 厚 | 相机组 |
| --- | --- | --- | --- |
| 横款 | Pre_Acrylic_Cube_001 | 1.5 × 1 × 0.15 | Acrylic_V |
| 竖款 | Pre_Acrylic_Cube_002 | 1 × 1.5 × 0.15 | Acrylic_H |

- `catalog.ts` 绑定 `public/assets/acrylic-block` 中的模型和渲染缩略图。GLB 由 `Base/Models/Mod_Acrylic_Cube_00{1,2}_001.fbx` 分别导出，烘焙旋转和缩放，保留中心原点、法线、切线和 UV。Unity 的 `Tex_Cubemap_Noise_005` 转码后与共享的 `Tex_Eff_Noise_005.webp` 相同，按单图六面加载。
- `scene.ts` 按预制体选择相机和 Rotater。两组都用 30° 视场角和 −31° 初始水平旋转。竖款所在的 Acrylic_H 在 Unity 中默认关闭，单独展示时启用其相机参数。
- `presets.ts` 和 `material.ts` 将 Face、Back 分别绑定到 `cube-00x-front.webp`、`cube-00x-back.webp`。每面按 Unity 的两个 Glass_Sticker 材质槽绘制，队列为 2450，写入深度。抓屏后，Circle 侧壁按 2602、2603 顺序绘制 004 系列 Glass 折射与高光。
- 示例图取自本机图片包，横款使用 3∶2，竖款使用 2∶3，长边最多 2048。GLB 已包含背面 UV 方向，换图时无需镜像。贴纸保留 mipmap，颜色由 Sticker shader 解码到线性空间。
- `viewer.ts` 复用 CardBag 查看器的转盘、线性 HDR 探针、阴影和 DefaultVolume 后处理。两款共用 Pre_Light_UGCAcrylic 中照到方砖的两盏方向光和 Pre_ReflectionProbe_002_002。

运行 `node --import tsx --test src/categories/acrylic-block/block.test.mjs` 检查模型、场景和侧壁材质。
