# categories/card

卡片品类模块，路由为 `#/card`。

## 主要文件

- `catalog.ts` 注册本地卡片、模型、效果贴图和后处理配置。带 `filmCard` 的条目按需加载仿胶片卡材质。
- `unityPresetAssets.ts`：各材质 preset 的共享效果贴图路径和 `laserCubemapLayout`；单卡专属贴图（主图、法线、各工艺遮罩）由运行时条目或接口提供。
- `unityMaterialPresets.ts`：各稀有度材质 preset 参数。
- `materialConfig.ts`：加载 `assets/shared/textures/bases/materialPresets.json` 并解析 Front/Middle/Back 材质映射。
- `scene.ts`：相机、灯光占位和卡牌变换参数。
- `materials.ts`：三套基础材质 preset（`UNITY_CARD_FACE` / `UNITY_CARD_MID` / `UNITY_CARD_BACK`）。Face/Back 走 `src/card/`，Mid 走 `src/cardbag/`。
- `viewer.ts`：装配 `createCardBagViewer`，按 mesh 材质名（`CardFace` / `CardMid` / `CardBack`）绑定对应材质系统。

## 仿胶片卡

打开 `#/card/lotus-rain`，在白底预览中拖动《荷塘青雨》卡片可观察珠光白框、开窗厚度和背面白墨。正反面共用印刷坐标，侧边使用 CardBag 材质。遮罩的 R、G、B 通道分别控制青色印刷、粉色纹样和白墨覆盖率。

主图、遮罩与缩略图位于 `public/assets/demo/card/film-card/`。主图使用透明 WebP，最长边不超过 2048 像素。顶部透明区域露出磨砂胶片，柳枝和远景透光，人物和前景荷花由白墨衬底。换图时需将白墨遮罩对齐到左侧裁去 4%、底部裁去 6% 后的构图。

查看器直接加载 `public/assets/shared/textures/bases/Mod_FilmCard.glb`。着色器使用 `catalog.ts` 里的尺寸匹配模型。开窗 `opening` 按 640 × 1000 设计坐标记录左上角、宽和高，`radii` 从左上角起顺时针排列。
