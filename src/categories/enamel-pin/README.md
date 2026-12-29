# enamel-pin（金属徽章）

金属徽章品类默认共用六面 HDR 摄影棚反射探针（`ReflectionProbe_BroochStudio.exr`），支持按条目覆写独立探针，均以单/多部件 `ENBP` v1 网格加载，并完整支持 Embed SDK（`mountGoodzViewer({ cardDetail })`）。

- **星月轨迹 · 蓝珐琅镀金胸针**（`moon-tides`）在蓝釉外圈和金色内盘上用三通道视差浮雕呈现刻度、星芒、弯月和星轨，背面保留喷砂黄铜与闭合别针扣。
- **柚子狸猫 · 烤漆金属徽章**（`yuzu-tanuki`）用玫瑰金色铜边分隔彩色烤漆，背面保留磨砂背板和带压印的蝴蝶扣。贴图存储弯月面法线、接触遮蔽和金属壁反射遮罩。`uv2.x` 的值为 6 时表示铜边，最高位为 1 时低 15 位以 RGB555 编码烤漆颜色。每个三角形的三个顶点共用一个材质值。
- **空窗珐琅 · 彩色花窗金属徽章（Plique-à-jour）**：通用参数化空窗珐琅渲染管线（通过 `pliqueConfig` / Embed SDK `plique_config` 支持任意外形尺寸 `uvSpan`、厚度/高度编码、自动立体凸起与 0～4 颗任意位置背扣），示例采用水密流形单部件 `ENBP` v1 网格（约 2.1 万面，含 1.98 倒角金边、5 颗真 3D 凸起金珠与双橡胶背扣），配合 5 张 2 的幂无损 WebP 数据贴图、正反高度场视差（POM）、双界面玻璃折射与比尔-朗伯色散吸收、背扣透光遮挡阴影以及可开关并调节强度的居中柔光背光，完整复原空窗珐琅花窗通透质感。
- **冰蓝灵兔 · 空窗珐琅钥匙链（Enamel Charm 通用管线）**：全参数化、色系/合金无关的多材质空窗珐琅挂件/钥匙链渲染管线（`shaderStyle: "enamel-charm"`，通过 `charmConfig` / Embed SDK `enamel_charm_config` 参数化合金色、主/副件光学平面变换与透光/散射色系、玻璃珠孔道与色系、镜面金属铃铛、编织挂绳配色与柔色无阴影纸纹背景；金边倒角与内壁反射、珐琅散射/金壁反光、玻璃珠焦散与高光均由配置色自动物理推导），支持按条目独立指定标准 Unity 6 面 HDR 摄影棚反射探针（示例采用新建的 `ReflectionProbe_FeatherWashiStudio.exr` 和纸冰羽金箔意境探针，不影响其他徽章共用的 `ReflectionProbe_BroochStudio.exr`），配合 5 组独立轻量化 GLSL 着色器（5 部件 `ENBP` v1 网格 + 2048×2048 无损 RGBA 光学弯月面/距离场/色浆密度贴图），完整复原洁净无瑕的抛光 18K 金线、默认柔和背光下的双界面透光珐琅与多层悬浮云母闪粉、穿孔玻璃珠光路追踪、镜面银铃与编织挂绳质感。

## 重新生成星月轨迹和柚子狸猫的演示资源

从仓库根目录运行以下脚本。仅重新制模时需要 Python、NumPy、Pillow 和 SciPy，柚子狸猫还需要 Shapely 2.1 或更高版本。

```sh
python scripts/build-moon-tides.py
python scripts/build-yuzu-tanuki.py
```

脚本将模型和正面工艺贴图写入 `public/assets/demo/enamel-pin/`。柚子狸猫脚本从现有 `yuzu-tanuki.bin` 复用别针、弹片和蝴蝶扣，运行前请保留该文件。背扣压印贴图独立存放。两张 `*-thumb.png` 均取自查看器的 3D 渲染，修改设计后需另行截取。

## 文件组成

- `broochGeometry.ts`：解析紧凑量化二进制模型（`ENBP` v1，支持单/多部件与 `uv2=(kind, item)` 编码）并完成坐标系与绕序映射。
- `broochShaders.ts` / `bakedEnamelShaders.ts` / `pliqueAJourShaders.ts` / `enamelCharmShaders.ts` / `broochMaterial.ts`：自定义 GLSL 着色器与材质控制器。
- `catalog.ts` / `scene.ts` / `viewer.ts` / `types.ts`：金属徽章条目注册、纹理限制校验、相机场景与 Goodz-Web3D 查看器接入。
