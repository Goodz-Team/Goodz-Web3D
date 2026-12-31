# 光栅卡

**75 线竖版光栅卡支持双变、三变、四变。** 制作方按创作需要提供 2、3 或 4 张等尺寸的画面。查看器用主图和附加图的总数确定变数，自动生成交错印版。正反两面共用一组画面。

## 画面顺序

主图 A 放入 `main_texture`，其余画面按 B、C、D 的顺序放入 `frame_textures`。变数等于 `1 + frame_textures.length`，无需设置 `frame_count`。下表中的方向指从正视位置拖动卡片的方向。

| 规格 | 总图数 | 附加图顺序 | 正视 | 向右拖 | 向左拖 | 继续向任一侧拖 |
| --- | ---: | --- | --- | --- | --- | --- |
| 双变 | 2 | `[B]` | A | B | B | — |
| 三变 | 3 | `[B, C]` | A | B | C | — |
| 四变 | 4 | `[B, C, D]` | A | B | C | D |

## 素材要求

- 每幅画面提供一张完整图片。竖版推荐 **1270 × 1760 像素**，所有画面的像素宽高须完全一致，单张最长边不得超过 **2048 像素**。缩略图和卡背不计入变数。
- 可改变表情、动作、服装或场景。尽量保持背景、边框、文字与主体位置对齐，减少过渡时的重影。
- 所有画面按[同一取景范围](./artwork.ts)等比铺满卡面，超出部分居中裁切。向[本地目录](./catalog.ts)注册作品时，可用 `artworkCenterY` 调整垂直取景中心，0 表示顶端，0.5 表示居中。
- 本地素材放在 `public/assets/` 下，示例使用 `./assets/` 开头的地址。跨域图片需支持匿名 CORS。示例图仅限本仓库演示，正式使用请替换为自有或获授权的素材，详见 [NOTICE](../../../NOTICE)。

## 运行与预览

在仓库根目录运行 `npm install` 和 `npm run dev`，从[首页](http://localhost:5173/)的「光栅卡」进入展厅，或打开下方 SDK 演练场示例。若 Vite 分配了其他端口，请替换链接中的端口。

展厅内的 [四只猫](http://localhost:5173/#/lenticular_card/cats-four)、[鲸跃日夜](http://localhost:5173/#/lenticular_card/tidal-reverie)和[蝶翼](http://localhost:5173/#/lenticular_card/apet-75-print)均使用 63.5 × 88 mm 竖卡。按住卡面左右慢转，松手后回到最近的一面。上下翻动可观察高光和反射。

## 嵌入与换图

将任一示例的完整 JSON 粘贴到演练场，点击「应用 JSON」。接入 SDK 时将同一对象作为 `cardDetail` 传给 `mountGoodzViewer`，详见[制作光栅卡](../../../README.zh-CN.md#制作光栅卡)。可省略 `materials`。

| `cardDetail.card` 字段 | 传入内容 |
| --- | --- |
| `type` | 固定为 `lenticular_card` |
| `lens_lpi` | 竖版传数字 `75`。省略时使用横版双图模式 |
| `id`、`name`、`base_img_ui` | 条目标识、名称和缩略图地址。缩略图可以复用图 A |
| `main_texture` | 正视主图 A 的地址 |
| `frame_textures` | 竖版必填，按[画面顺序](#画面顺序)传入 1 至 3 个非空图片地址，不允许空槽 |
| `main_texture_back` | 竖版忽略此字段。横版可传自定义卡背，最长边不超过 2048 像素 |

### 双变

[蝶翼双变预设](http://localhost:5173/embed-demo.html?preset=demo-apet-75-print)正视时展翅，左右拖动都能看到收翅。

```json
{
  "card": {
    "id": "demo-apet-75-print",
    "type": "lenticular_card",
    "lens_lpi": 75,
    "name": "75 线双变光栅卡",
    "base_img_ui": "./assets/demo/card/apet/print-75.webp",
    "main_texture": "./assets/demo/card/moonwing/flight.webp",
    "frame_textures": ["./assets/demo/card/moonwing/rest.webp"]
  }
}
```

### 三变

[四只猫 · 三变预设](http://localhost:5173/embed-demo.html?preset=demo-cats-three)正视时橘猫举爪，右拖时灰猫歪头，左拖时白猫伸懒腰。

```json
{
  "card": {
    "id": "demo-cats-three",
    "type": "lenticular_card",
    "lens_lpi": 75,
    "name": "四只猫 · 三变",
    "base_img_ui": "./assets/demo/card/cats/orange.webp",
    "main_texture": "./assets/demo/card/cats/orange.webp",
    "frame_textures": [
      "./assets/demo/card/cats/gray.webp",
      "./assets/demo/card/cats/white.webp"
    ]
  }
}
```

### 四变

[四只猫 · 四变预设](http://localhost:5173/embed-demo.html?preset=demo-cats-four)在三变的基础上追加图 D。继续向任一侧拖动，可以看到奶牛猫打哈欠。

```json
{
  "card": {
    "id": "demo-cats-four",
    "type": "lenticular_card",
    "lens_lpi": 75,
    "name": "四只猫 · 四变",
    "base_img_ui": "./assets/demo/card/cats/orange.webp",
    "main_texture": "./assets/demo/card/cats/orange.webp",
    "frame_textures": [
      "./assets/demo/card/cats/gray.webp",
      "./assets/demo/card/cats/white.webp",
      "./assets/demo/card/cats/tuxedo.webp"
    ]
  }
}
```

### 兼容模式与错误处理

- **75 线竖版**　总图数超出范围、存在空槽、图片加载失败、尺寸超限或宽高不一致时停止制版并报错。出错时检查提示中的字段名、对应图片尺寸和跨域设置。
- **横版双图**　省略 `lens_lpi` 后只读取 `frame_textures[0]` 作为图 B。横版推荐 **1760 × 1270 像素**。图 B 缺失、加载失败、超限或与图 A 尺寸不符时仍显示图 A。
- **单图水印预览**　使用 `mountGoodzViewerPreview` 时须提供 `main_texture_sample`。正面只加载这张水印图，跳过 `main_texture` 和 `frame_textures`。75 线竖版使用 UGC 默认卡背，不生成交错印版。横版仍可通过 `main_texture_back` 指定卡背。

## 首次加载

75 线竖卡在支持 `KHR_parallel_shader_compile` 的设备上并行预热当前变数的柱镜、纸芯和环境反射程序。正反面复用同一柱镜程序。预热完成后，查看器先渲染一帧再移除加载遮罩。iOS 安全模式和不支持该扩展的设备沿用原加载流程。Bloom 有效强度为 0 时跳过泛光处理，保留调色与抗锯齿。

检查冷启动时，用全新浏览器配置打开详情页，从 `window.__badgeDebugGetLog()` 的 JSON 记录中对照 `loading.runtime.shaderWarmup.done`、`loading.runtime.firstFrame.done` 和 `loading.app.ready`。首帧的 `renderDurationMs` 仅统计首次渲染调用，预热时间计入整体等待时间。可用录屏核对预热期间转圈动画的连续性。

## 固定角度检查

演练场加载完成后，在浏览器控制台调用 `window.goodzEmbedViewer.setRotation(yaw, 0, { animate: false })`，将 `yaw` 替换为表中的角度数值。右拖对应负偏角，左拖对应正偏角。检查背面时加 180°，例如四变的 166° 对应背面图 B。

| 规格 | 正视 A | 向右拖 | 向左拖 | 两侧外端 |
| --- | --- | --- | --- | --- |
| 双变 | 0° | −20°，B | +20°，B | — |
| 三变 | 0° | −18°，B | +18°，C | — |
| 四变 | 0° | −14°，B | +14°，C | ±25°，D |

以上角度是默认视距下的观察点，过渡区会随视距和俯仰角变化。蝶翼双变在约 12° 时可同时看见两幅图的轮廓。继续大角度倾斜时，竖卡可能显出相邻周期的墨条。

各变数的墨条位置和分辨率档位见[规格配置](./config.ts)。[制版代码](./printPlate.ts)按设备纹理上限选择档位，[着色器](./lenticular-lens/ink.ts)按折射光线的落点采样各帧。
