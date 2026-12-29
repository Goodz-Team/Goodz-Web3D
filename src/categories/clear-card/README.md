# clear-card（透卡）

完全数据驱动的通用透明树脂 / 亚克力透卡渲染管线，支持任意外形轮廓、多种金属镀层、显式工艺遮罩、多色彩透染色、正反双面印刷及可配置自然背景，并完整接入 Embed SDK（`mountGoodzViewer({ cardDetail })`）。

## 通用能力一览

- **几何与异形轮廓**：
  - 默认程序化水密圆角薄片（`halfWidth` / `halfHeight` / `halfThickness` / `cornerRadius` / `bevelWidth`）；
  - 任意 2D 异形模切轮廓（`silhouettePoints`，支持凹凸多边形耳切三角化与 3 段倒角水密侧壁，如拱窗、票根、心形、花边）；
  - 支持外部自定义 3D 模型（`modelUrl` / Embed SDK `base_3d_web`）直接绑定透卡着色器。
- **多金属合金预设与自定义色阶**：内置 `gold`（24K 铸金）、`silver`（铂银）、`rose-gold`（玫瑰金）、`champagne`（香槟金）、`gunmetal`（枪灰黑镍）、`holo-silver`（镭射彩银）六套预设，支持 `metalPalette` 自定义四段合金曲线与彩虹偏移强度，且内置 4-tap RGSS 亚像素超细金属颗粒采样。
- **无框晶透边缘 / 金属包边自适应**：`edgeMetalMode` 支持 `"auto"`（按外缘 `mould.r` 自动判定金属侧壁或晶透亚克力高光棱边）、`"metal"`、`"clear"`；`mouldTextureUrl` 可省略以渲染纯无框透明亚克力透卡。
- **显式工艺遮罩 + 启发式回退**：支持可选 `effectMaskTextureUrl`（`R`=烫金/描金线、`G`=全色域镭射闪点、`B`=局部磨砂/雾面树脂），未提供时自动回退到插画颜色启发式识别。
- **多色彩透染色图**：支持可选 `tintMapTextureUrl`（RGBA：逐像素彩透色与透明度，实现渐变/花窗多色透卡），未提供时使用统一 `tintColor`。
- **单面透印 / 正反双面印刷**：支持 `"single-translucent"`（单层内印、背面折射镜像）与 `"double-sided"`（传入 `backFigureTextureUrl` / `main_texture_back` 自动启用，背面左右正向阅读并带白墨遮挡权重 `printBackingOpacity`）。
- **可切换摄影棚背景**：`backdropPreset` 支持 `"patterned-studio"`（自然日光亚麻与菱格暗纹，实时透卡折射）、`"matte-studio"`（纯素日光棚）、`"dark-studio"`（深色丝绒光晕）与 `"transparent"`（全透明，Embed SDK `transparentBackground: true` 时自动启用）。

## 内置示例

- **汐 · Moontide 透明金边水牌**：1:2.4 竖牌圆角薄片 + 无损三通道浮雕金边遮罩图 + 直通 Alpha 美人鱼内嵌插画 + 无缝水波焦散贴图。

## 文件组成

- `clearCardGeometry.ts`：程序化构建水密流形圆角 / 任意凹凸多边形异形透明薄片网格（含耳切三角化与 Babylon 左手外向绕序）。
- `clearCardShaders.ts` / `clearCardMaterial.ts`：完全参数化的透明树脂、多合金铸金、双面印刷、显式工艺遮罩与共享折射背景着色器及材质控制器。
- `catalog.ts` / `scene.ts` / `viewer.ts` / `types.ts`：条目注册、纹理校验、长焦相机场景、外部模型/程序化网格统一装配与查看器接入。
