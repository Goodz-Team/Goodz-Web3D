# app

应用壳层负责 DOM 根节点、hash 路由、首页/目录 UI 和站内 viewer 生命周期。这里保持轻量，不直接导入 Babylon、Unity shader 数学或具体品类 viewer。

- `bootstrap.ts`：读取 `#app` 和 `#renderCanvas`，根据 `#/`、`#/<category>`、`#/<category>/<item>` 渲染首页、目录或详情 shell。
- `router.ts`：把 hash 解析成强类型 route，只依赖轻量 catalog 数据；没有本地条目的品类返回首页，embed 仍可通过品类注册表创建 viewer。
- `viewerController.ts`：串行创建和销毁 3D viewer，处理 loading/ready/error 状态，并在详情页 loading 期间创建 `loading.*` timeline；图片尺寸超限会显示具体错误，其余错误保持通用失败文案。真正的品类 viewer 通过 `categories/index.ts` 动态导入。
- `app.css`：应用级基础样式、全屏 canvas 布局和通用导航按钮样式。
- `ui/`：页面 HTML/CSS 和通用文案。目录页只展示 catalog 中的缩略图、名称和编号，不读取 Unity runtime 细节。

维护时注意：`app` 可以静态依赖 catalog 和 UI，但不要静态依赖 `runtime/`、`rendering/`、`cardbag/` 或 `categories/*/viewer.ts`。这样首页和目录页不会同步阻塞下载 Babylon，详情页需要 3D viewer 时再通过 `categories/index.ts` 动态导入。
