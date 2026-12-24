# app/ui/catalog

品类列表 UI。这里不读取 Unity runtime 细节，只展示 catalog 中整理好的条目名称、编号和缩略图。

- `catalog.ts`：渲染当前品类条目按钮。前两个缩略图 eager 加载，其余 lazy 加载，并使用 `decoding="async"`。
- `catalog.css`：约束列表网格、缩略图和文字样式；列表容器不会因单条目撑满整屏，所有品类共用同一套卡片尺寸。

列表只渲染传入 catalog 的 `thumbnailUrl`。仍保留本地演示的品类可指定共享缩略图；embed 条目使用卡牌详情的 `base_img_ui`，3D 主图和效果贴图也来自同一份数据。没有本地条目的品类不会出现在首页，其路由返回首页。
