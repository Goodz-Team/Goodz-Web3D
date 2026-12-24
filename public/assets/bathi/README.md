# public/assets/bathi

吧唧品类的静态贴图目录。跨品类 cubemap、法线和正面 multiple 放在 `../shared/textures/`，模型及 UV 放在该目录的 `bases/`。

- `items/pukd1-*`：每个吧唧条目的私有资源目录。
  - `front.webp`：3D 正面主贴图。
  - `laser-mask.webp`：当前条目的镭射遮罩。
  - `thumbnail.webp`：目录页缩略图，不参与 3D 材质采样。
- `../shared/textures/bases/Mod_Badge_003.glb` / `.uv.json`：默认旧吧唧模型和 UV，也供 UGC 吧唧使用。
- `../shared/textures/bases/Mod_Badge_004.glb` / `.uv.json`：`Mat_BadgeFront_BA_Shiroko` 选择的 `Pre_Badge_004` 模型和 UV，包含 Back、Front、Pin、Pin_02、Smooth 五个材质槽；sidecar 不可用时 runtime 才回退生成背面 UV。
- `shared/textures/`：吧唧专属的反射探针、镭射扰动、正面法线、multiple 和背面贴图。`Tex_BadgeBack_004.webp` 是新背面底图，`Tex_BadgeBack_BA_Text_002.webp` 是透明版权贴纸，`Tex_Badge_Normal_002.webp` 是 `Pre_Badge_004` 的正面法线。跨品类复用资源不要放回这里。
- `shared/pre-badge-004/` 保存 Shiroko 主图、LaserMask、Laser02 原图和烫金 cubemap。烫金遮罩见 `../shared/textures/surfaceTexs/Tex_Badge_BA_HotStampingMask_002.webp`，扭曲图复用 `surfaceTexs/Tex_Eff_Noise_016.jpg`。

新增吧唧条目时，先把条目资源放进 `items/<item-id>`，再更新 `src/categories/bathi/catalog.ts`，并运行 `npm run assets:thumbnails` 生成目录缩略图。
