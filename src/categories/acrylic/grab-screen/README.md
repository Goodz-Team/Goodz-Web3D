# categories/acrylic/grab-screen

抓屏工具模块，模拟 Unity `URP-HighFidelity-Renderer` 中 `GrabScreenFeatureU6` 的行为。Pattern pass 绘制后，当前 framebuffer 会被 resolve 到 `_GrabPassTransparent`，并且不会清空相机 framebuffer，所以普通 Pattern 透明结果仍保留在画面里。

## 文件说明

- `grabScreen.ts`：创建 `_GrabPassTransparent` 对应的 `RawTexture`，在 Grab rendering group 结束时抓取当前 framebuffer。最终给玻璃采样的抓屏输出最大边保持 1024；内部 WebGL resolve 只用于合法处理多采样 framebuffer，不作为可复用图片资产。
- `webglState.ts`：封装 WebGL framebuffer、program、VAO、viewport、texture unit 和常用开关的保存/恢复。

## 使用方

当前主要由 `standee` 品类使用。`acrylic` 已改用 `RenderTargetTexture` 只渲染玻璃背后的 mesh，避免每帧全屏抓屏；但 `grab-screen` 作为通用工具仍保留，供需要全屏抓屏的品类复用。

这里直接触碰 WebGL 状态，改动后要特别确认 Babylon 状态恢复完整，否则后续透明 pass、阴影或后处理可能被污染。
