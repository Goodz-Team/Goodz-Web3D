# categories/acrylic

亚克力吊坠品类模块，路由为 `#/acrylic`，资源根目录为 `public/assets/acrylic`。本模块按 Unity `Acrylic_ChouKa.unity` 还原亚克力玻璃、贴纸、GrabScreen 折射和钥匙链五金。

亚克力的钥匙链继续复用 `src/cardbag` 的 CardBag shader 配置 `UNITY_ACRYLIC_KEYRING`；玻璃与贴纸材质由本模块的 `material/` 和 `shaders/` 承接 Unity `Glass.shader`、`Glass_Sticker.shader` 以及 `GrabScreenFeatureU6` 的流程。不要把 CardBag shader 拆到亚克力目录里，也不要因为亚克力特殊流程影响吧唧和相纸的共用实现。

## 目录边界

- `catalog.ts`：注册 WTS 亚克力条目，绑定每个 item 的 GLB、正反贴图和共享材质资源。
- `scene.ts`：保存从 `Acrylic_ChouKa.unity` 提取的相机、灯光、物体 transform 和反射探针参数。
- `viewer.ts`：装配 `runtime/cardBagViewer`，接入亚克力网格过滤、钥匙链修正、Pattern 几何修正、阴影和材质扩展；每个 item 的 `front.webp` / `back.webp` 作为 3D 谷子主贴图可到 2048，其余共享运行时贴图仍按 1024 校验。
- `material/`：创建 Glass / Glass_Sticker 运行时材质，绑定贴图、uniform、render state 和透明 pass。
- `material/extension.ts`：创建 `RenderTargetTexture`，只渲染玻璃背后的贴纸/背板 mesh，供玻璃折射 pass 采样；不再全屏抓取 framebuffer。
- `grab-screen/`：保留给 `standee` 品类复用，acrylic 本身不再使用 grab-screen。
- `layers/`：维护 Unity mesh/material/side 映射、透明绘制顺序和阴影参与规则。
- `geometry/`：修正 Pattern OBJ 导入后的 z、normal、tangent 和三角形绕序。
- `keyring/`：覆盖钥匙链本地 transform，补齐主环 mesh-space 缺口角度。
- `shaders/`：存放亚克力专用 shader 端口，Glass 拆成 Refraction 与 Forward 两段，Sticker 对应 `Glass_Sticker.shader`。

## 还原注意

亚克力必须按 Linear Color Space 处理贴图采样、HDR 反射探针和后处理叠加。`ReflectionProbe_002.exr` 作为 linear HDR 数据上传，运行时 Glass、Sticker 与钥匙链五金都避免二次 shader-side `srgbToLinear`。

新增或调整亚克力效果时，优先对照 Unity shader 和场景参数：材质 pass、相机和谷子位置、灯光参数、后处理、反射探针、阴影开关都要同步自查。完整视觉校验手动触发即可；局部路径改动先跑构建和针对性检查。

新增 WTS 条目时将模型放到 `public/assets/shared/textures/bases/wts1-acrylic-<index>.glb`，将正反贴图放到对应的 `items/wts1-acrylic-<index>/`，再更新 `catalog.ts`。
