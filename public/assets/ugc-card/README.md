# UGC 卡牌资源

`../shared/textures/bases/Mod_Ugc_Card.glb` 保留 CardMid、CardFace、CardBack 三个材质槽。CardBag 和 Card_Lit 的贴图由品类 catalog 与材质 preset 绑定，文件按材质效果存放在 [共享资源目录](../shared/textures/README.md)。

TikTok 本地演示用 `bases/` 的 A 图作正面、B 图作背面。主法线、光油、镭射、烫金和折光分别使用同类贴图目录。`Standard` 提供折光法线和遮罩，`Standard back` 提供卡背的法线及工艺遮罩。WebP 保留用户提供的原始编码。中框读取 `bases/Tex_CardFace_Main_OD1_Back_CN.webp`。

Azur 正面镭射使用 `laserTexs/Tex_Cubemap_Laser_004_UnityFace.webp`，背面使用同目录低分辨率 JPG 版本。线上卡牌继续从详情加载主图和工艺贴图，支持通过匿名 CORS 加载 WebP 及其他浏览器可解码格式。
