# 跨品类共享资源

共享模型、配套 JSON 和跨品类贴图按用途归档到 4 个目录：

- `bases/`：GLB 模型（`Mod_Badge_003.glb`、`Mod_Badge_004.glb`、`Mod_Card.glb`、`Mod_Ugc_Card.glb`、`Mod_PolaroidFilm_001.glb`、`BadgeBag_001.glb`）、UV sidecar、`materialPresets.json`、`postProcessing.json` 及基础法线/默认底图。
- `laserTexs/`：镭射立方体贴图、通用法线、扰动图和渐变图。
- `surfaceTexs/`：烫金/光油/涂层通用扰动图、立方体贴图与标准遮罩。
- `opticsTexs/`：环境反射探针（EXR）、环境模糊贴图与光照渐变图。

新增或替换共享贴图时保持对应的颜色解码（Linear / sRGB）、采样模式和立方体贴图布局。
