# public/assets

本目录存放运行时共享 3D 模型、通用效果贴图、反射探针和后处理资源。构建时 Vite 会将其原样复制到站点根目录的 `assets/`。

## 目录结构

- `shared/textures/`：跨品类复用的 GLB 模型、材质 preset 配置和通用效果贴图，详见 [共享资源说明](./shared/textures/README.md)。
- `bathi/`、`film/`、`acrylic/`、`acrylic-block/`、`standee/`、`physical/`、`ugc-badge/`、`ugc-card/`：各品类专用共享纹理与模型目录。
- `post/`：后处理贴图（如镜头污渍 `lens-dirt.webp`）。

具体的商品主图、缩略图和单品专属遮罩由外部嵌入 `cardDetail` / 后端 API 或后续添加的本地演示条目提供，不存放在共享资源目录中。如需按目录分流到外部 CDN，可在 `src/config/assetOrigins.ts` 配置对应源站。
