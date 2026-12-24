# public/assets/film

相纸品类的静态资源目录。条目私有图放在 `items/`，相纸专属 Unity 共享资源放在 `shared/`，跨品类完全相同的 cubemap 放在 `../shared/textures/`。

- `items/atr1-*`：每张相纸自己的资源目录。
  - `front.webp`：3D 正面主贴图。
  - `hot-stamping-mask.png`：当前条目的烫金遮罩（可选，缺文件时 viewer 自动禁用该条目烫金）。
  - `hot-stamping-normal.webp`：当前条目的烫金法线（可选，缺文件时 viewer 自动禁用该条目烫金）。
  - `thumbnail.webp`：目录页缩略图，不参与 3D 材质采样。
- `../shared/textures/bases/Mod_PolaroidFilm_001.glb`：从 Unity `Mod_PolaroidFilm_001.fbx` 导出的相纸模型。
- `shared/textures/`：相纸 face/back 共用 normal、multiple、烫金 cubemap、反射探针和背面贴图。通用 `Tex_Cubemap_001.rgba` 由 `../shared/textures/` 提供。

不要把条目专属图面、mask 或 normal 放回 `shared/textures/`。新增相纸条目后更新 `src/categories/film/catalog.ts`，并运行 `npm run assets:thumbnails`。
