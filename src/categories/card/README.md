# categories/card

卡片品类模块，路由为 `#/card`。

## 主要文件

- `catalog.ts`：注册卡片品类和共享三槽资源（模型、效果贴图、后处理配置）。本地演示条目默认为空，通过 `items` 或外部嵌入 `cardDetail` 接入实际卡图。
- `unityPresetAssets.ts`：各材质 preset 的共享效果贴图路径和 `laserCubemapLayout`；单卡专属贴图（主图、法线、各工艺遮罩）由运行时条目或接口提供。
- `unityMaterialPresets.ts`：各稀有度材质 preset 参数。
- `materialConfig.ts`：加载 `assets/shared/textures/bases/materialPresets.json` 并解析 Front/Middle/Back 材质映射。
- `scene.ts`：相机、灯光占位和卡牌变换参数。
- `materials.ts`：三套基础材质 preset（`UNITY_CARD_FACE` / `UNITY_CARD_MID` / `UNITY_CARD_BACK`）。Face/Back 走 `src/card/`，Mid 走 `src/cardbag/`。
- `viewer.ts`：装配 `createCardBagViewer`，按 mesh 材质名（`CardFace` / `CardMid` / `CardBack`）绑定对应材质系统。
