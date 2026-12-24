# app/ui/home

首页入口 UI。`home.ts` 渲染品类入口按钮，`home.css` 负责首屏布局、按钮尺寸和响应式网格。

文案从 `../copy.ts` 读取。首页使用 `LOCAL_DEMO_CATEGORIES`，只展示仍有本地演示条目的品类；仅供 embed 使用的空品类不显示入口。
