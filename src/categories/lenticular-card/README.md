# 光栅卡

光栅卡（`lenticular_card`）通过竖向柱镜在不同观察角度呈现两张图。75 线竖卡由两张原图自动生成交错印版，正反两面共用同一张印版和柱镜材质。

## 运行与预览

在仓库根目录运行 `npm install` 和 `npm run dev`，从[首页](http://localhost:5173/)的「光栅卡」分类进入作品详情。若 Vite 分配了其他端口，请替换下方链接中的端口。

| 作品 | 卡面尺寸 | 观察重点 |
| --- | --- | --- |
| [鲸跃日夜](http://localhost:5173/#/lenticular_card/tidal-reverie) | 63.5 × 88 mm 竖版 | 正视为月下跃鲸，侧视为落日鲸尾。两帧共用天体位置、海平线和边框 |
| [75 线双变光栅卡](http://localhost:5173/#/lenticular_card/apet-75-print) | 63.5 × 88 mm 竖版 | 两面正视都展翅，左右倾斜都收翅，翻面后图案仍朝上 |

点击详情页下方的「播放演示」，卡片会在左右 22° 之间缓慢摆动。点击「暂停演示」可停在任意角度，拖动卡面会接管旋转，点击「回正」可恢复正视。也可在 [SDK 演练场打开《鲸跃日夜》](http://localhost:5173/embed-demo.html?preset=demo-tidal-reverie)替换两张原图。

按住卡面左右慢转。以蝶翼为例，正视时展翅，约 12° 时可同时辨认两种轮廓，向任一侧转到约 20° 时收翅。上下翻动可观察高光和反射的变化。松手后卡片会回到最近的一面。竖卡在更大的角度下可能再次显出相邻周期的墨条。

## 嵌入与换图

打开 Embed SDK 演练场的 [75 线竖版预设](http://localhost:5173/embed-demo.html?preset=demo-apet-75-print)。在 JSON 的 `card` 对象中，替换 `main_texture` 和 `frame_textures[0]` 的图片地址，点击「应用 JSON」。左右拖动观察换图，点击「转背面」检查卡背。

准备两张像素宽高相同的正面图，每张最长边不超过 **2048 像素**。建议对齐背景、边框、文字和主体，只改变表情或动作。竖版会自动交错两张原图生成印版。横版推荐 **1760 × 1270 像素**。项目内的图片可放在 `public/assets/` 中，在编辑区使用 `./assets/` 开头的路径。跨域地址需允许匿名 CORS 请求。

两张图按[同一取景范围](./artwork.ts)等比裁切并铺满卡面。默认居中，横卡使用竖图时会裁掉上下部分。在 [catalog.ts](./catalog.ts) 注册横版作品时，可通过 `artworkCenterY` 调整纵向取景中心。该值从原图顶部向下计，0.5 表示居中。

| `cardDetail.card` 字段 | 传入内容 |
| --- | --- |
| `type` | 固定为 `lenticular_card` |
| `lens_lpi` | 填数字 `75` 使用竖版 75 线双变光栅卡，省略时沿用横版双图卡 |
| `id`、`name`、`base_img_ui` | 条目标识、名称和缩略图地址。缩略图可以复用图 A |
| `main_texture` | 图 A 的地址，必填 |
| `frame_textures[0]` | 图 B 的地址，竖版必填。当前版本仅读取数组第一项 |
| `main_texture_back` | 75 线竖卡忽略此字段，两面使用同样的图 A 和图 B。横版可自定义卡背，最长边不超过 2048 像素 |

以下 `cardDetail` 可直接粘贴到演练场，也可传给 `mountGoodzViewer`，参见[SDK 用法示例](../../../README.zh-CN.md#制作双图光栅卡)。可省略 `materials`。`id` 只标识数据，版式由 `lens_lpi` 决定。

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

图 B 缺失、加载失败、超限或宽高与图 A 不一致时，竖版无法生成印版，横版仍显示图 A。请先核对 `frame_textures[0]` 的请求、跨域设置及解码后的宽高。示范图仅限本仓库演示，正式使用请替换为自有或获授权的素材，详见 [NOTICE](../../../NOTICE)。

其他材质贴图的最长边限制为 1024 像素。使用 `mountGoodzViewerPreview` 时须提供 `main_texture_sample`。该模式只显示第一帧的水印预览图，不请求原始图 B。75 线预览保持竖版和 UGC 默认卡背，不生成交错印版。

## 固定角度检查

在 Embed SDK 演练场加载完成后，打开浏览器控制台。逐行运行以下命令，观察每次设置后的画面。第一个参数控制水平角度，第二个参数控制俯仰角度，单位为度。注释以 75 线竖卡为例，过渡角度会随观察距离略有变化。

```js
const v = window.goodzEmbedViewer
v.setRotation(0, 0, { animate: false })    // 正面看图 A
v.setRotation(9, 0, { animate: false })    // 图 A 为主，隐约看见图 B
v.setRotation(12, 0, { animate: false })   // 观察交错细条和两幅图的轮廓
v.setRotation(15, 0, { animate: false })   // 图 B 为主，仍能辨认图 A 的轮廓
v.setRotation(20, 0, { animate: false })   // 侧视图 B
v.setRotation(20, 25, { animate: false })  // 只改变俯仰角，仍显示图 B
v.setRotation(-20, 0, { animate: false })  // 另一侧图 B
// 75 线竖卡还可检查背面的双变效果
v.setRotation(180, 0, { animate: false })  // 背面正视图 A，文字方向与正面一致
v.setRotation(160, 0, { animate: false })  // 背面向一侧倾斜，图 B
v.setRotation(200, 0, { animate: false })  // 背面向另一侧倾斜，图 B
v.setRotation(0, 0, { animate: false })    // 回正恢复图 A
```

## 75 线竖卡的片材与印版

### 几何与光路

- **结构**　模型总厚 0.85 mm。中间是 0.20 mm 的双面相纸，正反两侧的 [APET 光栅片](./apet/README.md) 在模型中各占 0.325 mm。两面使用同一套 0.65 mm 光学参数，保持原有换图角度。这里区分展示厚度与光学计算厚度，实际双面制卡需按片材重新校准。
- **切边**　参照 UGC 卡牌的中框，将成品的倒圆和侧壁单独着色。光栅片与纸芯共用印版边缘两条墨色的平均值，保留随视角变化的磨切面反光。
- **柱镜**　[片材参数](./lenticular-lens/profile.ts)按 75 LPI 设置竖向柱镜，横向节距 `p = 25.4 / 75 ≈ 0.3387 mm`。取折射率 `n = 1.57`、柱顶到平背的光学模型厚度 `t = 0.65 mm`，按近轴平行光经圆柱面折射后聚焦在平背处估算，半径 `R ≈ t(n − 1) / n ≈ 0.2360 mm`，弧高 `R − √(R² − (p/2)²) ≈ 0.0716 mm`。
- **成像**　[柱镜光路](./lenticular-lens/optics.ts)考虑相邻柱镜的遮挡。[着色器](./lenticular-lens/shader.ts)解析求出观察光线与圆弧的交点，沿折射方向找到印版上的取样位置，同时计算环境反射、灯光高光和吸收。
- **反光抗混叠**　根据每道柱镜在当前位置占用的渲染像素数过滤反光。每柱不超过 2 像素时保留平均高光，2 至 5 像素时逐渐显出平滑的明暗起伏，5 至 9 像素时过渡到逐柱高光积分。近景对不足一像素的亮丝展宽并补偿亮度。环境倒影按投影宽度选取贴图层级，印版折射沿用独立的采样权重。

### 印版节距与分辨率

每道柱镜对应一组墨条。标称 75 LPI 的片材每英寸有 75 组，双变图 A、B 各占 4 列，每组 8 列，标称分辨率为 600 PPI。A 对准正视焦点，B 跨相邻组的分界，每行重复 `BBAAAABB`。

片材几何节距固定。[制版算法](./printPlate.ts)根据[默认镜头](../card/scene.ts)到纸面的距离（约 224 mm）估算[视觉线数](https://dplenticular.com/technology/prepress-process/)。为补偿离轴视线经柱顶折射后落点向卡外的偏移，印版节距取 `p × (1 + t / (n × D))`，其中 `D` 为眼睛到柱顶的距离。默认视距下约为 74.86 LPI，横向排入 188 组，边缘居中裁切。

| GPU 支持的纹理最大边长 | 每组列数 | 印版尺寸 | 约合分辨率 |
| --- | --- | --- | --- |
| ≥ 2075 像素 | 8，按 `BBAAAABB` 排列 | 1504 × 2075 像素 | 598.89 PPI |
| 1038 至 2074 像素 | 4，按 `BAAB` 排列 | 752 × 1038 像素 | 299.44 PPI |

纹理上限低于 1038 像素时，当前视距下无法生成印版。交错前分别对两张原图做横向抗锯齿，减少细金线断裂。[印版纹理](./lenticular-lens/ink.ts)只生成一次，转动时保持不变。采样时限制双线性过滤越过相邻墨条的范围，只在分界附近保留约 1/32 周期的抗锯齿。

这些数值用于屏幕预览。实际打样需根据片材、设备、纸张和观看距离重新测线与对位，可参考[制作教程的测线步骤](https://www.bilibili.com/video/BV18Z421e73x/?t=398)和[印刷贴合说明](https://dplenticular.com/products/adhesive-film/)。片材折射率参考 [APET 物性表](https://www.spartech.com/product-details/ultratuf/ultratuf-apet-fda)，曲率、粗糙度和吸收系数尚未用实物标定。

## 横版双图的渲染参数

[横版预设](./materials.ts)和[着色器](./shaders.ts)在同一取景坐标读取两张原图，根据折射落点与墨条分界的距离计算透光比例。光斑跨过分界时，两幅图按覆盖量在线性空间合成。俯仰角参与三维折射计算，中央光线的水平落点经过补偿。

| 参数 | 含义 |
| --- | --- |
| `ridgeCount`、`lensRadius` | 横卡沿 88 mm 宽边排布 240 道竖向柱镜，间距约 0.367 mm。圆弧半径约为间距的 0.773 倍，边缘法线偏转约 40° |
| `refractiveIndex`、`switchAngle` | 折射率 1.49，按 12° 主光线到达油墨分界推算等效厚度 |
| `aperture`、`spotRadius` | 透光采样的半孔径、印刷层上光斑的有效半径。后者增大会延长两图共存的角度范围 |
| `perspectiveFactor`、`refractionStrength` | 横向视差的保留比例、图案的局部折射偏移强度 |
| `roughness`、`axialRoughness` | 跨棱和沿棱方向的高光宽度 |
| `lightExposure`、`reflectionStrength` | 三盏灯的曝光系数、环境反射的强度 |
| `ambientFill` | 印刷层的环境底光，影响背向灯光时的亮度 |
| `grainStrength` | 外膜微法线偏转幅度，影响高光中的颗粒感 |
| `coatRoughness`、`coatStrength` | 覆膜反光的宽度和强度 |
| `ridgeFadeStart`、`ridgeFadeEnd` | 以渲染像素为单位，控制整周期平均反射与逐棱反光之间的平滑过渡 |

反射计算使用相机到当前片元的实际视线。单道柱镜不足 2 个渲染像素时，对四个分区的反射取平均。随画面放大，逐渐按像素覆盖比例加权，6 至 9 个渲染像素时过渡到实际圆弧交点。外膜用共享微法线贴图和宽窄两种 GGX 分布近似高光及其周围的光晕。印刷层的亮度随光源距离和入射方向变化，灯光不参与两图透光比例计算。

## 模块边界

- [catalog.ts](./catalog.ts) 注册本地示例，复用 UGC 卡牌模型和共享资源。[landscape.ts](./landscape.ts) 将横版作品的网格转向。正面和自定义横版卡背保持朝上，默认卡背及其工艺遮罩随模型旋转。
- [cardDetailItem.ts](../../embed/cardDetailItem.ts) 将 SDK 字段映射到双图卡。[textures.ts](./textures.ts) 加载并校验两幅原图。横版支持图 B 异常降级，竖版印版需要两张尺寸相同的原图。
- [viewer.ts](./viewer.ts) 装配相机、灯光和卡背。[materialSystem.ts](./materialSystem.ts) 绑定材质和反射探针，并逐帧同步两盏方向灯与一盏近处柔光灯。
- [apet/](./apet/) 提供独立的透明基材。[lenticular-lens/](./lenticular-lens/) 和 [printPlate.ts](./printPlate.ts) 实现竖卡的柱镜与印版。
