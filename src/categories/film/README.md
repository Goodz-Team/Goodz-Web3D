# categories/film

相纸品类模块，路由为 `#/instant_film/<itemId>`，静态资源根目录为
`public/assets/film`。模型、反射探针和基础贴图由所有相纸共用，商品正面图、烫印遮罩和法线由条目提供。

- `catalog.ts`：相纸条目与公共资源。`ATR1_6_SP` 的内部 id 为 `atr1_6_sp`，并显式绑定正面材质 preset。
- `materials.ts` 提供 Unity `LYP_FX/CardBag` 的相纸参数。烫银预设 `UNITY_FILM_FACE_003`
  将烫印反射饱和度设为 0，默认烫金预设 `UNITY_FILM_FACE` 保留原色（饱和度 1）。
- `scene.ts`：从 Unity `PolaroidFilm_Chouka.unity` 提取的相机、灯光、相纸 transform 和反射探针参数；`FILM_CAMERA_V_003` 还原
  `PolaroidFilm_Chouka_01.unity` 的竖屏相机，且只供 `ATR1_6_SP` 使用。
- `viewer.ts`：组装公共 CardBag viewer，并优先采用条目 `frontConfig`；没有该字段时回退默认相纸参数。Laser_005 通过共享 Cubemap 加载器显式声明全景输入，按 Unity importer 保留 mipmap。

嵌入模式使用 `cardDetail` 提供的贴图。当 `materials.Front[0]` 为 `Mat_PolaroidFilmFace_003` 时使用烫银预设，其余情况沿用默认烫金材质。
