<div align="center">

# ✨ Goodz-Web3D

**在浏览器里真实地「盘谷子、赏闪卡」—— 开源 WebGL 电子谷子与收藏卡牌 3D 渲染引擎**

*Bring physical collectibles & trading cards to life on the web — a Babylon.js WebGL 3D rendering engine for digital goods and cards.*

[![Website (Global)](https://img.shields.io/badge/Website_(Global)-goodz.com-5B8CFF.svg)](https://goodz.com/)
[![Website (CN)](https://img.shields.io/badge/Website_(CN)-goodz.work-FF6B81.svg)](https://goodz.work/)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](https://www.apache.org/licenses/LICENSE-2.0)
[![Babylon.js](https://img.shields.io/badge/Babylon.js-9.x-BB464B.svg)](https://www.babylonjs.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.x-3178C6.svg)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8.x-646CFF.svg)](https://vite.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.12-339933.svg)](https://nodejs.org/)

🌐 **官网**：国际站 [https://goodz.com/](https://goodz.com/) ｜ 国内站 [https://goodz.work/](https://goodz.work/)

</div>

---

## 为什么做 Goodz-Web3D？

实体谷子与收藏卡牌的灵魂从来不只是一张平面图，而是**指尖转动物件那一刻的光影流转**——

- **收藏卡牌 / 闪卡**在光线下交错浮现的**多层镭射、局部光油、烫金、覆膜、折光暗纹与双层 Fresnel 高光**；
- **吧唧**在不同角度下浮现的**细闪、镭射底纹、局部烫金**，以及背面金属拉丝与别针投下的微阴影；
- **拍立得相纸**表面的**珠光质感与烫金 / 烫银**；
- **厚亚克力挂件、立牌、方砖**切面中透出的**透明玻璃折射、边缘高光与双面夹层印刷**。

**Goodz-Web3D** 将这些实体周边与卡牌工艺搬进浏览器：基于 **Babylon.js + TypeScript + 自定义 GLSL 着色器**，采用完整的 **Linear Color Space** 渲染管线，让用户在桌面端与移动端都能零安装、低门槛地体验「电子谷子」与「3D 闪卡」的真实材质与手感。

---

## 支持的电子谷子与卡牌品类

引擎采用轻量 Catalog 注册 + 按品类动态 `import()` 懒加载架构，目前已覆盖 **9 大品类**：

| 品类 | ID | 工艺与视觉亮点 | 着色器家族 |
| :--- | :--- | :--- | :--- |
| 🏅 **吧唧** | `batchi` | 金属底材、镭射层、局部烫金、可切换细闪、背面拉丝与别针实时阴影 | `CardBag` |
| 🎨 **UGC 吧唧** | `ugc-badge` | 支持动态传图 + 多套镀膜 / 镭射膜材质预设自由切换 | `CardBag` |
| 🎞️ **拍立得 / 相纸** | `instant_film` | 相纸表面法线肌理、烫金 / 烫银工艺反光 | `CardBag` |
| 💎 **亚克力吊坠** | `acrylic` | 多 Pass 玻璃折射、边缘高光、双面夹层贴纸 + 金属钥匙链五金 | `Glass` + `Sticker` + `CardBag` |
| 🧍 **亚克力立牌** | `acrylic_stand` | 独立立牌与底座结构、玻璃透明折射与环境反射 | `Glass` + `Sticker` |
| 🧊 **亚克力方砖** | `acrylic_block` | 横款 / 竖款双面印刷方砖、厚侧壁折射与边缘高光 | `Glass` + `Sticker` |
| 🃏 **多工艺卡牌** | `card` | 24 阶段 Unlit 工艺管线（双层镭射、光油、覆膜、烫金、折光、双层 Fresnel） | `Card` + `CardBag` |
| ✨ **UGC 卡牌** | `ugc-card` | 动态正背卡图与工艺遮罩，支持光照卡牌与多套材质预设 | `CardBag` + `Card_Lit` |
| 🛍️ **实物包装 / 吧唧包** | `physical` | 盲袋袋身正背面镭射材质 + 可替换封口贴纸 | `CardBag` |

---

## 核心渲染与工程亮点

### 1. 全链路 Linear Color Space 管线
- 统一在线性色彩空间内完成贴图解码、HDR 箔面与高光能量叠加、环境反射和最终色调映射，告别「靠肉眼硬调参数」的发灰或过曝问题。
- 内置 **EXR 环境反射探针解码**（支持提前预取与后台渐进式 HDR Prefilter，大幅压缩首帧等待时间）、**实时方向光阴影贴图**与可配置的 **Bloom / Lift-Gamma-Gain** 后处理链。

### 2. 四套自研 GLSL 材质着色器家族
- **`CardBag` (`src/cardbag/`)**：光照金属、镭射立方体贴图反射、细闪、烫金与五金材质核心，供吧唧、相纸、盲袋与钥匙链复用。
- **`Card` (`src/card/`)**：Unlit 多阶段卡牌工艺着色器，通过 Cubemap + Ramp + Fresnel 精准还原复杂纸卡覆膜与折光层次。
- **`Card_Lit` (`src/categories/ugc-card/cardLit/`)**：利用 WebGL2 `sampler2DArray` 打包多张工艺贴图，在严格受限的纹理采样器上限内实现丰富光照卡面。
- **`Glass & Sticker` (`src/categories/acrylic/`)**：基于局部 `RenderTargetTexture` 只重绘玻璃背后的贴纸层以实现低开销折射，配合独立侧壁高光 Pass 还原厚亚克力立体感。

### 3. 为真实产品与移动端打磨的嵌入 SDK
除了独立的演示站点外，Goodz-Web3D 还内置开箱即用的 **ESM & iframe 嵌入能力（`embed/goodz-viewer.es.js`）**：
- **零后端也能跑**：支持直接传入 `cardDetail` JSON 与图片 URL，也支持对接 `/api/card-detail`、`/api/ugc-detail`。
- **丝滑轮播切换**：内置**双 Canvas 交叉淡入**与隐藏 Canvas 后台 `preload()` 预建场景，切换谷子不黑屏、不闪 loading。
- **丰富的交互与导出接口**：支持代码控制朝向（`setRotation` / `getRotation`）、自定义正方形取景框（`setDisplayRegion`）、透明背景悬浮展示，以及直接导出高清 **PNG 截图**与物体轮廓 **Alpha Map**。
- **移动端 & iOS Safari 专项兼容**：DPR 限制、视口自适应取景、WebGL 上下文丢失恢复以及 iOS WebKit 纹理/缓冲兼容保护。

---

## 嵌入使用一瞥

只需几行代码，就能把一枚可拖拽把玩的 3D 电子谷子嵌入任意网页：

```html
<div id="viewer" style="width: 480px; height: 480px;"></div>
<script type="module">
  import { mountGoodzViewer } from "./embed/goodz-viewer.es.js";

  const viewer = await mountGoodzViewer({
    container: document.getElementById("viewer"),
    cardDetail: {
      card: {
        id: 1,
        type: "ugc-badge",
        name: "My Custom Badge",
        base_img_ui: "https://example.com/badge-front.webp",
        main_texture: "https://example.com/badge-front.webp",
        main_texture_back: null
      },
      materialtbcollection_goodz: {
        id: "badge-001",
        Front: ["Mat_BadgeLaserFilm_001"],
        Middle: [],
        Back: [],
        Main: [],
        Front_DisplayCase: [],
        Middle_DisplayCase: [],
        Back_DisplayCase: []
      }
    },
    transparentBackground: true
  });

  // 平滑旋转到指定视角（单位：度）
  viewer.setRotation(25, -10, { animate: true });

  // 导出高清渲染图或透明轮廓 Alpha Map
  const screenshot = await viewer.getDisplayRegionScreenshot?.();
  const alphaMask = await viewer.getDisplayRegionAlphaMap?.();
</script>
```

---

## 架构概览

```text
Goodz-Web3D/
├── public/assets/        # 跨品类共享基础 3D 模型（GLB）、通用工艺贴图与 EXR 反射探针
├── src/
│   ├── app/              # 独立演示站壳层与 Hash 路由
│   ├── cardbag/          # CardBag 光照 / 金属 / 镭射 / 烫金着色器系统
│   ├── card/             # Card 多阶段 Unlit 卡牌工艺着色器
│   ├── categories/       # 9 大品类的场景配置、材质预设与懒加载 Viewer
│   ├── rendering/        # EXR 反射探针、实时阴影、后处理链与 Cubemap 工具
│   ├── runtime/          # 通用 Viewer 装配、拖拽旋转手势、移动端取景与截图导出
│   ├── embed/            # 外部接入 ESM SDK（双 Canvas 切换、预载、销毁）
│   └── platform/         # WebGL / iOS Safari 兼容层与 CORS / 贴图尺寸校验
└── server/               # 可选的 Express 5 静态托管与 API 代理服务
```

> **关于代码理解**：核心模块目录下都配有说明文档，想深入了解架构、材质参数或 Shader 实现，直接 `git clone` 下来让 AI 解读就好 😉
>
> **关于示例素材**：开源版本仅包含基础 3D 模型、反射探针和通用工艺效果贴图，不包含任何第三方版权卡图。你可以自由传入自己的原创插画，快速搭建专属的 3D 电子谷子展柜或抽卡展示页。

---

## About (English)

**Goodz-Web3D** is an open-source WebGL 3D collectibles and trading cards rendering engine built with **Babylon.js**, **TypeScript**, and **Vite** (Global: [goodz.com](https://goodz.com/) | China: [goodz.work](https://goodz.work/)). Designed for digital cards and merchandise ("goods" / *guzzi*)—including multi-effect collectible cards, tin badges, instant film prints, acrylic charms/standees/blocks, and foil packaging—it brings tactile physical craft effects (holo/laser foil, glitter, hot-stamping, gloss varnish, refraction patterns, thick acrylic refraction, and real-time shadows) to desktop and mobile browsers via a linear-color-space rendering pipeline and an embeddable ESM/iframe SDK.

*Want to dive into the codebase or shaders? Just `git clone` the repository and let AI walk you through it.*

---

## 当前状态 / Status

🚧 仓库已创建，已完成开源代码整理与脱敏，完整源码、运行说明与 CI 配置即将陆续推送，欢迎 Star 关注！

## 开源协议 / License

本项目计划采用 [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0) 开源。
