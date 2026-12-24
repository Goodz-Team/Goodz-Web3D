# ugc-badge

镭射源图 Laser_004 通过共享 `rendering/cubemap` 显式按 `singleFace` 取左上正方形，关闭 mipmap；CardBag shader 数学由共享材质家族维护。

UGC 吧唧的 FBX 背面 UV 处理复用 `categories/bathi/fbxUvs.ts` 的统一 helper：优先应用 Unity sidecar，缺失或加载失败时才生成 fallback UV。不要在 UGC 吧唧单独复制一套 UV fallback 分支。

UGC 吧唧品类模块，路由为 `#/ugc-badge`。Unity 参考场景是 `Badge_ChouKa_UGC.unity`，模型、背面、pin、smooth 复用普通吧唧；可替换内容集中在正面主图和 front 镀膜材质。

- `catalog.ts`：注册 UGC 吧唧示例与共享贴图。外部传入 `materials` 时，按 `Front` 顺序选择第一个 `unityMaterialName` 精确匹配的 preset；空值或未知名称回退 `Mat_BadgeFront_001`。`base_img_ui` 作为缩略图，`main_texture` 作为正面主图，`main_texture_back` 作为可选 `backTextureUrl` 覆盖背面基底贴图，缺省时回退共享的 `Tex_BadgeBack_002.jpg`。
- `materials.ts`：保存每个 front 镀膜材质的 Unity Inspector 参数、贴图运行时路径、tiling 和 offset。共享 normal、noise、black 和 Laser_004 直接引用 `assets/shared/textures`，catalog 只调用 `assetUrl` 拼接部署 base。`_LaserMaskTex` 主层为空时仍按 CardBag 默认 white 处理；`_LaserMaskTex02` 使用 `Tex_Eff_Black_001`。
- `scene.ts`：记录 UGC 吧唧场景参数。灯光、RenderSettings、局部 Reflection Probe 和相机 z 按 `Badge_ChouKa_UGC.unity` 还原；相机 x/y 与物体基准位置保持普通吧唧 `Badge_ChouKa.unity` 的基准，让共享的 `Mat_BadgeBack` 背面 cubemap 彩光位置与普通吧唧一致。
- `viewer.ts` 组装共享 `CardBagViewerSpec`，复用普通吧唧背面 UV、`ReflectionProbe_002.exr` 和 `DefaultVolume` 后处理。正面镀膜可能在条目地址解析后才选定，因此默认和指定材质的贴图都要通过当前实例的 `assetUrl` 解析，跨端口嵌入时跟随查看器的部署地址和资源版本。`viewer.test.mjs` 覆盖这两种材质及多实例地址隔离。

`Mat_BadgeBack`、`Mat_BadgeSmooth` 和 `Mat_BadgePin` 必须继续复用普通吧唧常量。继续对齐时按直接光、Reflection Probe、后处理、front 镀膜材质分层排查，不要把材质差异和场景差异混在一起调。
