# capture

`capture` 负责从 viewer 画面导出图像数据。

## 主要文件

- `displayRegionAlphaMap.ts`：导出谷子展示区域的 alpha map。通过一次性离屏 RTT 只渲染谷子 mesh（`loadedMeshes`），用 `setMaterialForRendering` 统一替换为不透明白色材质、清屏色全透明，得到物品区域非透明、其余全透明的剪影；readPixels 后按行翻转（GL 左下角原点）写入 2D canvas，输出 PNG dataURL，物理像素分辨率（与 3D 画面一致）。传入 displayRegion 时裁剪到该正方形区域（坐标为 CSS 像素，输出边长 = region.width × DPR），与截图接口输出尺寸、区域一致；不传时输出完整 canvas 画面。
- `displayRegionScreenshot.ts`：导出当前画面截图（供 UI 显示）。临时把当前相机的 `outputRenderTarget` 指向一张一次性 RTT 并渲染一帧，再恢复原值——这样真实材质和完整相机后处理链（bloom、lift-gamma-gain 等）全部生效，输出与屏幕所见一致；不能改成 `customRenderTargets` 挂 RTT 的方式（后处理只在相机输出路径执行，且 RTT 先于激活 mesh 计算执行、不设 renderList 会渲出全清屏色黑图）。readPixels 按行翻转后写入 2D canvas，物理像素分辨率；传入 displayRegion 时裁剪到该正方形区域（坐标为 CSS 像素，按比例放大），否则输出完整画面，最终为 PNG dataURL。

## 和其他模块的关系

由 `lifecycle/cardBagViewerLifecycle.ts` 的 `getDisplayRegionAlphaMap()` / `getDisplayRegionScreenshot()` 调用，mesh 列表来自 `cardBagViewer.ts` 的 `loadedMeshes`，截图的裁剪区域来自 `displayRegionRef.current`，最终通过 embed 层 `MountedGoodzViewer` 的同名方法对外暴露。

## 注意事项

- 剪影使用统一替换材质，不依赖谷子自身材质的 alpha 写出，因此玻璃、贴纸等透明材质区域也会被标记为非透明。
- 剪影的 displayRegion 裁剪与截图接口共用同一套 CSS 像素坐标，两者输出区域逐像素对齐，剪影可直接作截图的遮罩。
- 剪影 RTT 挂在 `scene.customRenderTargets` 上随下一帧渲染完成，渲染循环暂停时由传入的 `renderFrame()` 补一帧；捕获结束后 RTT 和材质立即销毁。
- 截图的 `outputRenderTarget` 重定向是同步完成的（设置 → 渲一帧 → 恢复），发生在 render loop 两帧之间，屏幕不会闪空帧。
- 截图和剪影的 RTT 都用物理像素尺寸（CSS 尺寸 × `engine.getRenderWidth()/clientWidth`），清晰度与 3D 画面一致；displayRegion 坐标是 CSS 像素，裁剪时必须按同一比例放大——曾出现过 RTT 用物理尺寸但裁剪按 CSS 坐标导致高倍屏区域错位，也出现过 RTT 用 CSS 尺寸导致 DPR>1 截图比 3D 糊，两个方向都踩过坑。
- 截图支持 `transparentBackground`：捕获期间把 `scene.clearColor` alpha 临时置 0（渲完恢复），后处理链会保留 alpha（bloom 辉光为半透明像素）。由生命周期层在手机窄屏模式（`isMobileNarrowViewport`，与取景判定一致：视口短边 ≤768px 或触屏设备）下自动开启。
