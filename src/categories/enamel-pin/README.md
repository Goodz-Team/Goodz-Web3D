# enamel-pin（金属徽章）

金属徽章品类，全品类共用一套标准 Unity 6 面 HDR 摄影棚反射探针（`ReflectionProbe_BroochStudio.exr`）与自定义 GLSL 浮雕/烤漆着色器，并完整支持 Embed SDK（`mountGoodzViewer({ cardDetail })`）：

- **蓝珐琅镀金胸针 · 别针扣**：阶梯抛光金边、深蓝/纯黑玻璃珐琅、丝缎金内盘、颗粒喷砂黄铜背面与闭合别针扣。
- **PEGATRON 5G · 烤漆金属徽章**：轻量化单部件 `ENBP` v1 网格（26 个金属件 100% 无损几何 + 17.7 万面烤漆池 QEM 减面，约 9.8 万面单次绘制），配合 2048×2048 高模烘焙烤漆弯月面法线图、接触 AO/金壁反射遮罩图、压印法线图及标准 Unity 6 面 HDR 摄影棚反射探针，在移动端与桌面端实时复原烤漆液面、拉丝香槟金、侧面分模线、磨砂背板阴影与镜面蝴蝶扣质感。
- **空窗珐琅 · 彩色花窗金属徽章（Plique-à-jour）**：通用参数化空窗珐琅渲染管线（通过 `pliqueConfig` / Embed SDK `plique_config` 支持任意外形尺寸 `uvSpan`、厚度/高度编码、自动立体凸起与 0～4 颗任意位置背扣），示例采用水密流形单部件 `ENBP` v1 网格（约 2.1 万面，含 1.98 倒角金边、5 颗真 3D 凸起金珠与双橡胶背扣），配合 5 张 2 的幂无损 WebP 数据贴图、正反高度场视差（POM）、双界面玻璃折射与比尔-朗伯色散吸收、背扣透光遮挡阴影以及可开关并调节强度的居中柔光背光，完整复原空窗珐琅花窗通透质感。

## 文件组成

- `broochGeometry.ts`：解析紧凑量化二进制模型（`ENBP` v1，支持单/多部件与 `uv2=(kind, item)` 编码）并完成坐标系与绕序映射。
- `broochShaders.ts` / `bakedEnamelShaders.ts` / `pliqueAJourShaders.ts` / `broochMaterial.ts`：统一基于 `samplerCube reflectionTex` HDR 立方体反射探针的自定义 GLSL 着色器。
- `catalog.ts` / `scene.ts` / `viewer.ts` / `types.ts`：金属徽章条目注册、纹理限制校验、相机场景与 Goodz-Web3D 查看器接入。
