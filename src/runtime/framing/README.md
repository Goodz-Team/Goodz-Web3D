# runtime/framing

移动端和窄容器 framing 工具。`mobileFraming.ts` 按投影后的屏幕包围盒缩放和居中 3D 物体，保持窄屏首帧可见，并只依赖传入的实际渲染 mesh 列表。

启用 `frameWithProjection` 的品类在裁剪空间缩放和平移，以保留取景前的视线和反射方向。每次重新取景都从相机的原始投影计算，适用于尺寸变化以及设置、更新或取消 `displayRegion`。

嵌入式 viewer 可能放在弹窗、卡片或其它非全屏容器里。计算居中目标时必须使用 `visualViewport` 和 canvas 实际显示矩形的交集，而不是直接把整个浏览器视口中心映射到 canvas 内，否则非全屏弹窗里的模型会偏到左上角；如果外部页面用 CSS transform 缩放弹窗，也要以显示矩形计算 render-to-screen 比例。

## displayRegion

`mobileFraming.ts` 支持外部传入 `DisplayRegionRef`，把 3D 物体的取景目标从完整容器改为一个正方形区域。

- 区域使用 CSS 像素，中心点相对于容器左上角。
- 物体按区域宽高的 `displayRegionFitRatio` 进行缩放，即四周保留边距。占比按品类在各自 `viewer.ts` 配置：卡牌/相纸 `0.82`，亚克力吊坠/亚克力立牌 `0.75`，吧唧 `0.72`；未配置时用默认值 `0.82`。
- 未传入或清除显式区域时，若条目有 `thumbnailRegion`，按画布短边等比还原缩略图中的推荐区域。调整窗口会重新换算，截图仍使用完整画布。
- 两种区域均缺失时，桌面沿用场景相机，移动端按 `MOBILE_BADGE_MAX_SCREEN_WIDTH / MOBILE_BADGE_MAX_SCREEN_HEIGHT` 取景且不会放大物体。
