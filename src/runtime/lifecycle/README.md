# runtime/lifecycle

Viewer 生命周期模块。`cardBagViewerLifecycle.ts` 负责绑定和清理 canvas WebGL context 事件、页面 bfcache 暂停/恢复、窗口 resize、canvas `ResizeObserver`、`visualViewport` framing 触发，以及 route-change/pagehide 时的 Babylon runtime 销毁。`setActive()` 控制 embed 激活态，`visibilitychange` 和 `IntersectionObserver` 分别处理页面不可见与视口离开；只有激活、页面可见且位于视口内时才运行 render loop，预载完成和旧画面淡出期间只保留像素、暂停 GPU 工作。`viewerResourceLifecycle.ts` 负责判断初始化中的 canvas 是否仍连接文档，并统一 gesture、render loop、Scene、Engine 的清理顺序；初始化失败时先等待晚到模型导入 settled 再释放，单步清理失败不会阻断后续资源释放。lifecycle 返回的 runtime 对象还挂载 `getDisplayRegionAlphaMap()` / `getDisplayRegionScreenshot()`，转发到 `capture/` 模块导出谷子剪影或真实画面截图（截图按 `displayRegionRef.current` 裁剪，手机窄屏模式下自动透明背景，判定复用 framing 的 `isMobileNarrowViewport`），已销毁时返回 null。

这里不创建 Engine/Scene，不修改材质、灯光、shader 或 Unity 参数；它只消费已经创建好或正在初始化的 runtime 资源和 framing 回调。容器尺寸变化时要同步 Babylon back buffer、显式渲染倍率和 framing，保证外部弹窗、卡片嵌入时不会因为 canvas DPI 没更新而变糊。需要新增生命周期事件或资源释放顺序时优先放在这里，避免 `runtime/cardBagViewer.ts` 继续堆叠清理逻辑。
