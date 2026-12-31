# embed

`embed` 是外部网页接入 Goodz-Web3D 查看器的 ESM 入口模块。它不渲染站点首页、目录或 hash 路由，只负责在调用方容器里挂载 3D viewer。

`mountGoodzViewer` 与 `mountGoodzViewerPreview` 接收同样的参数；普通入口读取 `card.main_texture`，预览入口读取 `card.main_texture_sample`。

## 主要文件

- `goodz-viewer.ts`：导出 ESM 接入 API（`mountGoodzViewer`、`mountGoodzViewerPreview`、`warmupGoodzViewerCommon`），管理双 canvas 切换、loading/error UI、实例级资源 base/version、预载（`preload`）、朝向控制（`setRotation` / `getRotation`）、截图/Alpha Map 导出与生命周期销毁。支持三种数据来源：`cardDetail`（推荐，直传 JSON 不依赖后端）、`cardId`（经 `/api/card-detail`）和 `ugcId`（经 `/api/ugc-detail`）。
- `cardDetailApi.ts`：请求 `/api/card-detail` 与 `/api/ugc-detail` 的类型定义与 fetch 封装。
- `cardDetailItem.ts` 将 `CardDetailResult` 转换为各品类（`batchi`、`instant_film`、`acrylic`、`acrylic_stand`、`card`、`physical`、`ugc-badge`、`ugc-card`、`lenticular_card`）的 viewer item。
- `embedSurface.ts`：嵌入样式、canvas、加载/错误提示、展示区域调试层及细闪开关。
- `embedDisposal.ts`：统一销毁 viewer、WebGL context 与相关 DOM/监听器。
- `serialTaskQueue.ts`：按调用顺序串行执行异步场景构建，单次失败不阻断后续任务。

## 光栅卡参数

在 `cardDetail.card` 中设置 `type: "lenticular_card"` 和 `lens_lpi: 75`。75 线竖卡的变数为 `1 + frame_textures.length`，正反两面共用印版。

| 字段 | 用途 |
| --- | --- |
| `main_texture` | 正视主图 A |
| `frame_textures[0]` | 图 B。双变时左右共用，三变和四变时向右拖动查看 |
| `frame_textures[1]` | 图 C。三变和四变时向左拖动查看 |
| `frame_textures[2]` | 图 D。四变时继续向任一侧拖动查看 |

附加图按顺序传 1、2 或 3 张，地址须为非空字符串。所有图的像素宽高须一致，每张最长边不超过 2048 像素。省略 `lens_lpi` 时使用横版双图模式，只读取第一张附加图。

`mountGoodzViewerPreview` 的正面只加载水印图 `main_texture_sample`。75 线竖版使用默认卡背，横版仍可通过 `main_texture_back` 指定卡背。详见[光栅卡完整示例](../categories/lenticular-card/README.md)。

## 路径与部署约定

- `npm run build` 同时输出应用页面和嵌入入口 `dist/embed/goodz-viewer.es.js`。
- 未传 `apiBaseUrl` 且未设置 `VITE_API_BASE` 时，生产构建默认从 `import.meta.url` 上一级推导部署根目录（部署时保持 `embed/` 与 `assets/` 同级）；本地开发模式回退到 `window.location.origin`。
- 嵌入 viewer 默认使用不透明清屏背景；传入 `transparentBackground: true` 时透出宿主页面底色。
