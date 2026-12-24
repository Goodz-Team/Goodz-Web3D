# public/assets/acrylic

亚克力吊坠条目贴图目录，模型从共享 `bases/` 读取。

- `../shared/textures/bases/wts1-acrylic-<index>.glb`：各 WTS 条目的玻璃、贴纸和钥匙链几何。
- `items/wts1-acrylic-*`：每个 WTS 条目的贴图目录。
  - `front.webp` / `back.webp`：3D 贴纸正反面贴图。
  - `thumbnail.webp`：目录页缩略图，不参与 3D 材质采样。
- 通用 Glass、Glass_Sticker 和钥匙链五金贴图从 `../shared/textures/` 读取，包括 `ReflectionProbe_002.exr`、通用 cubemap、normal 和 fallback 贴图。

新增 WTS 条目时，将贴图放到对应的 `items/wts1-acrylic-<index>`，模型以 GLB 格式放到共享 `bases/`。更新 `src/categories/acrylic/catalog.ts` 后运行 `npm run assets:thumbnails`。
