# app/ui/viewer

Viewer 页面壳层。`shell.ts` 渲染返回按钮、标题和错误状态，并对动态文案做 HTML 转义。支持效果分层的条目在加载完成后显示 Debug 选择器，选中图层后自动收起面板。带原图的选项按比例显示整张图片。当前分层支持工艺开关时，勾选项直接更新材质并保持面板展开。`shell.css` 维护浮层样式。`loading.ts` 渲染加载遮罩并管理画布的可见状态，`loading.css` 维护遮罩和动画。

该目录不创建 Babylon runtime，也不持有品类材质参数。viewer 的创建、复用和销毁由 `app/viewerController.ts` 负责。
