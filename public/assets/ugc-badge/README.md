# assets/ugc-badge

本目录只保存 UGC 吧唧共享的镀膜贴图。默认主图和本地材质演示的缩略图都复用 `public/assets/shared/textures/bases/Tex_Badge_002.webp`，不再生成条目私有缩略图。

- `shared/textures/BadgeLaserFilm/`：仅属于 UGC 吧唧的 normal/distort 贴图；两张像素相同的 `Tex_BadgeLaserFilm_002*` 统一引用 `Tex_BadgeLaserFilm_002_001.webp`。`Mat_BadgeLaserFilm_007` 的两张源图使用 `_runtime` 后缀保存降采样版。
- 跨品类共享目录：black、noise、镭射法线、通用法线和低分辨率 Laser_004 只保存一份。`Mat_BadgeFront_001` 的 distort/normal 共用 `Tex_Eff_Noise_014.webp`；`Mat_BadgeFront_002` 的 LaserNormal_001/002 共用 `Tex_LaserNormal_001.webp`，材质各自保留 tiling 和采样参数。

模型、背面、pin、smooth、主反射 cubemap 继续复用普通吧唧与跨品类资源。embed 的条目主图、缩略图和可选背面图由卡牌详情字段提供。新增资源使用 `npm run test:assets` 检查引用和图片内容重复。
