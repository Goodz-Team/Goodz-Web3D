# ugc-card

UGC 卡牌品类模块，模型为 `public/assets/shared/textures/bases/Mod_Ugc_Card.glb`，贴图按材质效果放在 `public/assets/shared/textures`。

## 主要文件

- `catalog.ts`：注册本地示例、共享模型、贴图和反射探针，按 `materials.Front` 精确匹配 preset，空值或未知名称回退默认材质。
- `data.ts`：程序化创建的 item 带 `cardId` 时，从 `/api/card-detail` 读取数据并保留调用方的路由 id、材质集合和卡背设置；无 `cardId` 时不额外请求。
- `materials.ts`：保存 CardBag 正面、Card_Lit 正反面及中框材质参数与共享贴图清单。
- `scene.ts`：保存相机、transform、方向光、环境光、反射探针、阴影和后处理参数。
- `viewer.ts`：组装共享 `CardBagViewerSpec`，按数据选择 CardBag 或 Card_Lit 正面效果。
- `imageLimits.ts`：按当前条目选中的正反面材质校验贴图尺寸。
- `cardLit/`：`LYP_FX/Card_Lit` 的 Web shader port，包含正反面材质与 `sampler2DArray` 贴图阵列加载。

网络 PNG、JPEG 和 WebP 由浏览器解码，跨域资源需要允许匿名 CORS。贴图采样、HDR 叠加和输出保持线性工作流。
