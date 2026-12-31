# public

`public` 放 Vite 原样复制到构建产物根目录的静态资源和 iframe 嵌入入口页。

## 主要内容

- `embed-demo.html` 直接以 `cardDetail` JSON 调用 `mountGoodzViewer`，支持切换预设、编辑 JSON、旋转控制、透明背景切换以及截图 / Alpha Map 导出。可在本地对比 75 线光栅卡的[双变](http://localhost:5173/embed-demo.html?preset=demo-apet-75-print)、[三变](http://localhost:5173/embed-demo.html?preset=demo-cats-three)和[四变](http://localhost:5173/embed-demo.html?preset=demo-cats-four)预设，参见[光栅卡说明](../src/categories/lenticular-card/README.md)。
- `embed.html`：iframe 嵌入入口页，通过 URL 查询参数传入 `cardId` 或 `ugcId` 加载指定谷子，并支持 `apiBaseUrl`、`v`/`assetVersion`、`pixelRatio`、`preview=1`、`transparentBackground=true`、`showSparkleToggle=1` 以及 `regionWidth`/`regionCenterX`/`regionCenterY` 取景参数。本地开发预览时会自动回退到 `/src/embed/goodz-viewer.ts`。
- `assets/`：3D runtime 使用的跨品类共享模型、材质效果贴图、反射探针、后处理资源以及原创演示素材（`assets/demo/`）。具体目录划分见 [assets/README.md](./assets/README.md)。

真实外部页面推荐直接 import 构建后的 `/embed/goodz-viewer.es.js` 调用 `mountGoodzViewer`，也可以用 `/embed.html` 放进 iframe。
