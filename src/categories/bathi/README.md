# categories/bathi

Laser02 的 NoiseCell03 复用 `rendering/cubemap` 的 `singleFace` 路径，将正方形源图纵向翻转后复制为六面（对齐 Unity 导入的面朝向）并关闭 Cubemap mipmap。`Pre_Badge_004` 使用 Unity 的 1024×1024 原图和面尺寸。Shiroko 正面的遮罩按 Unity 导入设置启用 sRGB 和 mipmap，在最近的 mip 层内双线性采样。`Tex_LaserNormal_001` 在第 0 级做线性空间双线性采样。旧吧唧使用 256×256 Cubemap 面。

吧唧品类模块，路由为 `#/batchi`，资源根目录为 `public/assets/bathi`。

- `catalog.ts`：吧唧条目、贴图和运行时共享资源。默认模型/UV 为 `Mod_Badge_003`，另提供 `Pre_Badge_004` 的 `Mod_Badge_004`、新背面底图、版权贴纸和正面法线；镭射法线和正面 multiple 从跨品类 `assets/shared/textures` 读取。`pukd1-1` 通过完整 Front/Middle/Back 数据选择新吧唧。
- `scene.ts` 保存 Unity 相机、灯光、物体位置和反射探针参数。主方向光使用 Unity 的 7000 K 色温，按 sRGB 保存并由 CardBag 转回线性空间。Shiroko 使用 `Badge_ChouKa.unity` 中的零度初始旋转，各屏幕方向共用 `Camera_V` 的观察位置。横屏按观察距离换算 FOV，以保持吧唧的显示大小。`BATHI_FRONT_002_BLOOM` 保存 Volume 的 Bloom 参数，Lens Dirt 贴图为 `public/assets/post/lens-dirt.webp`。
- `materials.ts` 保存吧唧的 `LYP_FX/CardBag` 材质预设。Shiroko 正面使用 `Mat_BadgeFront_BA_Shiroko` 的 Laser02、粗糙度和烫金参数。Laser02 强度沿用 Unity 的 `250`，扰动贴图叠加强度为 `0`。细闪随底色参与 PBR 光照，环境探针镜面反射中的细闪增量按预览系数 `0.2` 缩放。新背面与五金使用 `Pre_Badge_004` 各材质的 FakeLight 参数。普通吧唧和 UGC 复用旧背面与五金预设。
- `materialConfig.ts`：解析 `materials.Front/Middle/Back`。Front 选择正面、模型/UV 和探针；Middle 分别解析主 Pin、第二 Pin 和 Smooth；Back 选择背面。缺省或未知 ID 回退旧吧唧 `Mod_Badge_003 + Mat_BadgeBack + Mat_BadgePin + Mat_BadgeSmooth`，传入部位独立覆盖。
- `viewer.ts`：把解析后的模型、UV、正面法线、背面贴图及材质 preset 组装成 `CardBagViewerSpec`；仅 Middle 提供第二 Pin 时绑定 `BadgePin_02`。`pukd1-1` 使用本地 `shared/pre-badge-004` 正面主图与 LaserMask，其他条目保持原有动态资源。Shiroko 文字的烫金 Cubemap 按 Unity 导入结果取 `Tex_Cubemap_Laser_006.jpg` 左上正方形并复制到六面，上传时翻转纵向，关闭 mipmap。该原图单独允许 2048，其他共享运行时贴图仍按 1024 校验。
- `fbxUvs.ts`：吧唧专属 FBX/Unity 背面 UV sidecar 应用逻辑；材质名优先精确匹配，再按子串兼容旧资源，避免 `BadgePin_02` 误用 `BadgePin`。sidecar 不可用时才回退生成背面 UV。

`Pre_Badge_004` 正面的 `_HotStampingMaskTex` 优先读取条目 `hot_stamping_texture`，通过 R 通道控制烫金范围。`Mat_BadgeBack_001` 将 `back_texture` 绑定到 `_MainAddTex`，按贴图 Alpha 与背面底图线性混合。

`Pre_Badge_004` 的移动端和嵌入式展示区域通过相机投影取景，画布缩放和居中保持烫金的反射方向。`viewer.ts` 仅为该模型提供 `setSparkleEnabled`，即时切换正面 Laser02 及其底色、金属度遮罩，保留主镭射和烫金。

新增吧唧条目时优先补 `public/assets/bathi/items/<id>`，再把 code 加入 catalog。shader 数学继续在 `src/cardbag` 维护，不在本目录复制。

## 分层正面 · Mat_BadgeFront_Layered

把以下 JSON 作为 `mountGoodzViewer` 的 `cardDetail` 传入。示例路径相对于构建目录根部的页面。只保留 `main_texture` 这张工艺底图也能展示哑面印刷。模型、背面和别针默认使用 `Mod_Badge_004` 组合，可通过 `Back` 和 `Middle` 指定其他背面与五金。

```json
{
  "card": {
    "id": 1,
    "name": "Astrolabe",
    "type": "batchi",
    "base_img_ui": "./assets/demo/badge/astrolabe-thumb.webp",
    "main_texture": "./assets/demo/badge/astrolabe-front.webp",
    "masking_ink_texture": "./assets/demo/badge/astrolabe-laser-mask.webp",
    "hot_stamping_texture": "./assets/demo/badge/astrolabe-hot-stamping-mask.webp",
    "gloss_varnish_texture": "./assets/demo/badge/astrolabe-gloss-mask.webp",
    "goodz_material": "gold"
  },
  "materials": { "Front": ["Mat_BadgeFront_Layered"] }
}
```

所有位置图与正方形原画对齐，按红色通道读取，灰度表示覆盖程度。镭射透过油墨，烫金覆盖印刷与镭射，亮油位于最上层。省略某张位置图就关闭对应工艺。

| card 字段 | 用途 |
| --- | --- |
| `main_texture` | 必填的正方形印刷原画 |
| `masking_ink_texture` | 黑色透出镭射，白色用白墨遮住 |
| `hot_stamping_texture` | 白色区域烫金，黑色区域不烫 |
| `gloss_varnish_texture` | 白色区域上亮油，黑色区域保持底层效果 |
| `normal_map_texture` | 可选压纹法线图，未提供时不加压纹 |
| `holographic_texture` | 可选的单张镭射花纹法线图，默认使用内置花纹，仅在有镭射遮罩时生效 |
| `goodz_material` | 烫金色可选 `gold`、`silver`、`rose-gold`、`champagne`、`gunmetal`、`holo-silver`。省略或名称未知时使用 `gold` |

`layeredFront.ts` 通过 `frontSurfaceMode: "external"` 仅接管 `BadgeFront`。可复用的印刷与表面工艺计算在 [layered.ts](../../finishes/layered.ts)。原有正面和未知正面名称的回退行为保持不变。
