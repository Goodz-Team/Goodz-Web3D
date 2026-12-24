# runtime/interaction

通用 3D 物体交互。当前 `turntableGesture.ts` 处理拖拽旋转、回弹和 URL 旋转调试参数，不绑定具体品类。

控制器同时暴露 `setRotation(yawDegrees, pitchDegrees?, { animate? })` 和 `getRotation()`，供外部（如轮播）编程控制朝向：yaw 与 `?cardRotationY` 同约定（0=正面，180=背面），动画走最短路径，用户拖动会打断动画。这两个方法经 `ViewerRuntime` 透出到 embed 的 mount handle。

`pitchEnabled` 默认开启，吧唧和相纸保持水平/垂直拖拽；品类需要只绕 Y 轴观察时通过 viewer spec 关闭 pitch。

`turntableGesture.ts` 支持可选 `pitchRoot` 和 `yawRoot`。未传入时上下拖拽产生的 pitch、横向拖拽产生的 yaw 都作用在同一个 `objectRoot` 上；传入后可以把上下拖拽和横向拖拽分别挂到不同 pivot。立牌使用 `pitchRoot`，让上下拖拽围绕立牌高度中心；横向拖拽仍留在底座根节点。
