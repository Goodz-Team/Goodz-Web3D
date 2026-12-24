# physical/pack

实物品类 - 吧唧包（BadgeBag）展示模块。

## 主要文件

- `catalog.ts`：品类注册、共享资源映射与默认回退贴图配置（含 `displayType: "pack"`）。本地演示条目默认为空。
- `scene.ts`：相机、灯光、物体位置和反射探针参数。
- `materials.ts`：3 个 CardBag shader 材质参数（袋身正面 / 背面 / 贴纸）。
- `viewer.ts`：通过 `createCardBagViewer` 挂载 viewer，使用 `hardwareMaterialSlots` 处理贴纸材质槽。

## 模型与动态贴图

共享模型位于 `public/assets/shared/textures/bases/BadgeBag_001.glb`，包含 `Mat_BadgeBag_Front` / `Mat_BadgeBag_Sticker` / `Mat_BadgeBag_Back` 三个材质槽；模型通过 `centerImportedAsset: true` 在运行时居中。

`PhysicalPackItem` 支持三个可动态替换的贴图字段（Embed 模式经 `cardDetail` 传入）：

| 表面 | PhysicalPackItem 字段 | CardDetail 字段 | 用途 |
| --- | --- | --- | --- |
| 袋身正面 | `frontTextureUrl` | `main_texture` | CardBag `frontTexture` / 镭射层底图 |
| 袋身背面 | `backTextureUrl` | `main_texture_back` | CardBag `backBaseTexture` |
| 贴纸主图 | `stickerTextureUrl` | `packStickerImg` | sticker 硬件材质 `baseTextureUrl` |

`viewer.ts` 加载前通过 `probeImageUrl` 探测图片可用性；若某个 URL 加载失败，会回退到 `DEFAULT_PHYSICAL_PACK_ITEM` 的本地共享默认贴图并记录 debug 日志。动态贴图尺寸上限为 `4096×4096`。
