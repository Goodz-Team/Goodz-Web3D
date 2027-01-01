# GoodZ Web3D · Details / 详细内容 / 詳細

[English](../README.md) · [简体中文](../README.zh-CN.md) · [日本語](../README.ja.md)

## All categories / 全部品类 / 全カテゴリ

| Category<br>品类<br>カテゴリ | ID | Craft & Visual Highlights<br>工艺与视觉亮点<br>見どころ | Shader Family<br>着色器家族<br>シェーダー |
| :--- | :--- | :--- | :--- |
| 🏅 **Tin Badges**<br>🏅 **吧唧**<br>缶バッジ | [`batchi`](../src/categories/bathi/README.md) | Metallic base, laser foil, spot hot-stamping, sparkle toggle, brushed back & real-time pin shadows<br>金属底材、镭射层、局部烫金、可切换细闪、背面拉丝与别针实时阴影<br>金属の光沢、ラメ、部分箔、ピンの影 | `CardBag` |
| 🎨 **UGC Badges**<br>🎨 **UGC 吧唧**<br>オリジナル缶バッジ | [`ugc-badge`](../src/categories/ugc-badge/README.md) | Dynamic user artwork + switchable laser film / coating presets<br>支持动态传图 + 多套镀膜 / 镭射膜材质预设自由切换<br>自分の絵柄とフィルムの組み合わせ | `CardBag` |
| 📌 **Enamel Pins**<br>📌 **金属徽章**<br>ピンバッジ | [`enamel_pin`](../src/categories/enamel-pin/README.md) | Reflective metal and enamel relief. Plique-à-jour enamel keychains are also supported.<br>金属反光与珐琅浮雕，也能做空窗珐琅钥匙链<br>金属の光沢と七宝の凹凸。透かし七宝のキーホルダーにも対応 | `enamelPin*` |
| 🎞️ **Instant Film**<br>🎞️ **拍立得 / 相纸**<br>フォト風カード | [`instant_film`](../src/categories/film/README.md) | Film paper normal grain + gold / silver foil stamping<br>相纸表面法线肌理、烫金 / 烫银工艺反光<br>紙の質感と金・銀の箔押し | `CardBag` |
| 💎 **Acrylic Charms**<br>💎 **亚克力吊坠**<br>アクリルチャーム | [`acrylic`](../src/categories/acrylic/README.md) | Multi-pass glass refraction, glowing edge bevels, double-sided print + metallic keyring<br>多 Pass 玻璃折射、边缘高光、双面夹层贴纸 + 金属钥匙链五金<br>屈折、両面印刷、金属リング | `Glass` + `Sticker` + `CardBag`<br>`Glass`、`Sticker`、`CardBag` |
| 🧍 **Acrylic Standees**<br>🧍 **亚克力立牌**<br>アクリルスタンド | [`acrylic_stand`](../src/categories/standee/README.md) | Independent vertical stand & base plate, glass transparency & environment reflections<br>独立立牌与底座结构、玻璃透明折射与环境反射<br>切り抜いた本体と台座への映り込み | `Glass` + `Sticker`<br>`Glass`、`Sticker` |
| **Layered acrylic stand**<br>多层立牌<br>ジオラマアクリルスタンド | [`layered_standee`](../src/categories/layered-standee/catalog.ts) | Two to four plates in a slotted base, with cast shadows and continuous cut edges<br>两至四块竖板插入底座，带投影和连续的切边亮线<br>台座の溝に差し込む2〜4枚のパーツ。落ち影と切り口の光を表現 | `ShaderMaterial` |
| 🧊 **Acrylic Blocks**<br>🧊 **亚克力方砖**<br>アクリルブロック | [`acrylic_block`](../src/categories/acrylic-block/README.md) | Landscape / portrait thick acrylic blocks with side-wall refraction & edge highlights<br>横款 / 竖款双面印刷方砖、厚侧壁折射与边缘高光<br>厚みのある板の側面を通る光（縦型・横型） | `Glass` + `Sticker`<br>`Glass`、`Sticker` |
| 🃏 **Collectible Cards**<br>🃏 **多工艺卡牌**<br>コレクションカード | [`card`](../src/categories/card/README.md) | 24-stage Unlit craft pipeline (dual laser, gloss varnish, coating, hot-stamping, refraction, dual Fresnel)<br>24 阶段 Unlit 工艺管线（双层镭射、光油、覆膜、烫金、折光、双层 Fresnel）<br>ニス、箔、屈折などを重ねる24段階の処理 | `Card` + `CardBag`<br>`Card`、`CardBag` |
| ✨ **UGC Cards**<br>✨ **UGC 卡牌**<br>オリジナルカード | [`ugc-card`](../src/categories/ugc-card/README.md) | Dynamic front/back artwork & craft masks with lit card shaders & presets<br>动态正背卡图与工艺遮罩，支持光照卡牌与多套材质预设<br>表裏の絵柄と加工マスク | `CardBag` + `Card_Lit`<br>`CardBag`、`Card_Lit` |
| 🦋 **Lenticular Cards**<br>光栅卡<br>レンチキュラーカード | [`lenticular_card`](../src/categories/lenticular-card/README.md) | Tilt to reveal 2, 3, or 4 images on a 75 LPI portrait card or 2 on a landscape card<br>左右转动切换画面，75 线竖版支持双变、三变、四变，横版支持双图<br>左右に傾けると、75 LPI の縦型は 2～4 種類、横型は 2 種類の絵柄が切り替わります | `Lenticular` |
| 🖼️ **Shikishi Boards**<br>色纸<br>色紙 | [`shikishi`](../src/categories/shikishi/README.md) | Paper grain, metallic signatures and foil edges<br>纸张纹理、金属笔签名与箔边<br>紙の質感、メタリックなサインと箔の縁取り | `shikishi*` |
| 🪟 **Clear Cards**<br>🪟 **透卡**<br>クリアカード | [`clear_card`](../src/categories/clear-card/README.md) | Transparent resin, optional metal edging and double-sided prints<br>透明树脂、可选金属包边与双面印刷<br>透明な樹脂と両面印刷。金属の縁取りも選択可能 | `clearCard*` |
| 🛍️ **Foil Packs**<br>🛍️ **实物包装 / 吧唧包**<br>ブラインドパック | [`physical`](../src/categories/physical/pack/README.md) | Foil blind-bag pouch front/back shaders + replaceable collector seal sticker<br>盲袋袋身正背面镭射材质 + 可替换封口贴纸<br>表裏の金属光沢と貼り替えられるシール | `CardBag` |

## Layered acrylic stand / 多层立牌 / ジオラマアクリルスタンド

Open the [embed demo](../public/embed-demo.html?preset=layered-standee) and select **Layered acrylic stand**. In `cardDetail.card`, set `type` to `layered_standee`, `main_texture` to the base image URL and `plate_textures` to 2–4 image URLs in back-to-front order. Use the demo cutouts (rear disc, zero to two figures, front cloud). Slots are spaced automatically. Drag to rotate.

打开嵌入示例，选择多层立牌。在 `cardDetail.card` 中把 `type` 设为 `layered_standee`，`main_texture` 填底座图网址，`plate_textures` 从后到前填 2–4 张图的网址。图片须匹配示例的固定轮廓（后排圆盘、中间零至两个人形、前排云朵）。底座自动分配插槽，拖动即可旋转。

埋め込みデモで「ジオラマアクリルスタンド」を選びます。`cardDetail.card` の `type` を `layered_standee` に設定し、`main_texture` に台座の画像 URL、`plate_textures` に奥から手前の順で2〜4枚の画像 URL を指定します。デモの固定の輪郭（奥の円盤、中央の人物0〜2枚、手前の雲）に合わせてください。台座の溝は自動で配置されます。ドラッグで回転できます。

## Badge films / 吧唧膜 / 缶バッジのフィルム

Only `materials.Front[0]` changes between renders. The original flower was drawn with Canvas circles and Bézier curves. GoodZ Web3D rendered it with the same lighting, yaw −16° and pitch 10°.

用圆和贝塞尔曲线绘制同一朵花，固定光照、偏航角 −16° 和俯仰角 10°，只换膜。

円とベジェ曲線で描いた花を使い、照明と角度（左右 −16°、上下 10°）を固定してフィルムだけを替えました。

[Preset IDs / 预设编号 / プリセット一覧](../src/categories/ugc-badge/materials.ts)

<table>
  <tr>
    <td width="33%" valign="top">
      <img src="./media/Mat_BadgeLaserFilm_001.webp" width="280" alt="Broad diagonal streaks cross the petals." /><br />
      <code>Mat_BadgeLaserFilm_001</code><br />
      Broad diagonal streaks cross the petals.<br />
      斜向光带掠过花瓣。<br />
      斜めの光の帯が花びらを横切ります。
    </td>
    <td width="33%" valign="top">
      <img src="./media/Mat_BadgeLaserFilm_002.webp" width="280" alt="Tiny dots gather into a fine mesh." /><br />
      <code>Mat_BadgeLaserFilm_002</code><br />
      Tiny dots gather into a fine mesh.<br />
      小光点织成细密的网。<br />
      小さな光の粒が細かい網目を作ります。
    </td>
    <td width="33%" valign="top">
      <img src="./media/Mat_BadgeLaserFilm_003.webp" width="280" alt="Large round flecks overlap like confetti." /><br />
      <code>Mat_BadgeLaserFilm_003</code><br />
      Large round flecks overlap like confetti.<br />
      大片圆斑像彩纸一样交叠。<br />
      丸い光が紙吹雪のように重なります。
    </td>
  </tr>
</table>

<table>
  <tr>
    <td width="33%" valign="top">
      <img src="./media/Mat_BadgeLaserFilm_004.webp" width="280" alt="Alternating squares form a checkerboard." /><br />
      <code>Mat_BadgeLaserFilm_004</code><br />
      Alternating squares form a checkerboard.<br />
      明暗方格交替，像棋盘一样。<br />
      明るい四角と暗い四角が市松模様に並びます。
    </td>
    <td width="33%" valign="top">
      <img src="./media/Mat_BadgeLaserFilm_005.webp" width="280" alt="A smooth rainbow washes over the left petals." /><br />
      <code>Mat_BadgeLaserFilm_005</code><br />
      A smooth rainbow washes over the left petals.<br />
      左侧花瓣上浮现平滑的彩虹渐变。<br />
      左の花びらに滑らかな虹色が広がります。
    </td>
    <td width="33%" valign="top">
      <img src="./media/Mat_BadgeLaserFilm_006.webp" width="280" alt="Fine horizontal lines break the reflection into strips." /><br />
      <code>Mat_BadgeLaserFilm_006</code><br />
      Fine horizontal lines break the reflection into strips.<br />
      细横线把反光分成一条条亮纹。<br />
      細い横線に沿って、反射が縞模様に見えます。
    </td>
  </tr>
</table>

<table>
  <tr>
    <td width="33%" valign="top">
      <img src="./media/Mat_BadgeLaserFilm_007.webp" width="280" alt="Large stars stand out against the dark ground." /><br />
      <code>Mat_BadgeLaserFilm_007</code><br />
      Large stars stand out against the dark ground.<br />
      深色底上浮现醒目的大星星。<br />
      暗い地に大きな星が浮かびます。
    </td>
    <td width="33%" valign="top">
      <img src="./media/Mat_BadgeLaserFilm_008.webp" width="280" alt="Dense glitter sparkles around tiny stars." /><br />
      <code>Mat_BadgeLaserFilm_008</code><br />
      Dense glitter sparkles around tiny stars.<br />
      细碎闪粉围绕着小星星。<br />
      小さな星の周りで細かなラメが輝きます。
    </td>
    <td width="33%" valign="top">
      <img src="./media/Mat_BadgeLaserFilm_009.webp" width="280" alt="Isolated points of light leave most of the print clear." /><br />
      <code>Mat_BadgeLaserFilm_009</code><br />
      Isolated points of light leave most of the print clear.<br />
      零星亮点让大部分画面保持清晰。<br />
      光の粒がまばらで、絵柄がよく見えます。
    </td>
  </tr>
</table>

<table>
  <tr>
    <td width="33%" valign="top">
      <img src="./media/Mat_BadgeLaserFilm_010.webp" width="280" alt="Small hearts cluster along a diagonal band." /><br />
      <code>Mat_BadgeLaserFilm_010</code><br />
      Small hearts cluster along a diagonal band.<br />
      小爱心沿斜向光带聚在一起。<br />
      小さなハートが斜めに連なります。
    </td>
    <td width="33%" valign="top">
      <img src="./media/Mat_BadgeLaserFilm_011.webp" width="280" alt="Large heart outlines frame patches of color." /><br />
      <code>Mat_BadgeLaserFilm_011</code><br />
      Large heart outlines frame patches of color.<br />
      大爱心的轮廓圈出一片片色彩。<br />
      大きなハートの輪郭の内側に色が広がります。
    </td>
  </tr>
</table>
