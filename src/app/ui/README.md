# app/ui

页面 UI 模块。每个子目录只放自己的 HTML render 函数和 CSS；跨页面复用的文案放在 `copy.ts`。

- `copy.ts`：品牌名、标题、返回按钮、loading/error 和 aria 后缀等共享 UI 文案。
- `home/`：品类入口页。
- `catalog/`：单个品类的条目列表页。
- `viewer/`：3D viewer 顶层操作栏、loading overlay 和 canvas 可见性工具。

UI 组件只消费 `categories` 暴露的品类和条目数据，不接触 shader、灯光、反射探针或模型导入细节。
