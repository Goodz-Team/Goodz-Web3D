# runtime

CardBag 资源中的 Cubemap 配置对象不作为图片路径递归校验；尺寸校验从扁平资源 URL 和品类显式 `imageTextureLimits` 收集图片。

`runtime` 是跨品类 3D viewer 运行层。这里负责 Babylon Engine/Scene、相机、灯光、反射探针、后处理、模型导入、shadow map、render loop、交互、framing 和生命周期清理，不放具体品类的材质 preset、静态资源路径或品类动态导入逻辑。

## 主要文件

- `cardBagViewer.ts`：共享 CardBag viewer 装配流程。品类通过配置传入 Unity 场景参数、资源路径、灯光、材质参数、交互 pivot、可选渲染倍率、贴图尺寸例外和扩展钩子。每个 viewer 会生成独立的后处理运行状态并同时传给 CardBag 材质和品类扩展，避免多实例之间串用 Linear output 或 Bloom alpha。创建 Engine 前会校验运行时图片尺寸：普通贴图最大边 1024，品类显式声明的 3D 谷子主图最大边 2048。Engine 创建后的初始化按事务处理：canvas 脱离文档时会在异步阶段终止，任一初始化错误都会先回滚 gesture、render loop、Scene 和 Engine，再保留原错误向上传递。默认关闭 Engine antialias/MSAA 和 `preserveDrawingBuffer`；iOS Safari 仍按平台策略预创建 native WebGL context 并保留 drawing buffer，同时单独跳过 `HDRFiltering.prefilter()`。WebGL 创建失败会抛出明确错误，不再让 mount 永久等待。`modelLoader.ts` 仅在模型扩展名为 `.obj` 时动态注册 OBJ 插件，GLB/GLTF 不加载 OBJ。
- `cardBagEngine.ts`：独立创建 Babylon Engine，封装 iOS Safari native context、back buffer、drawing buffer 检查、失败清理和 engine 日志；`cardBagViewer.ts` 只传入渲染倍率、抗锯齿、后处理开关和取消信号，不改变原初始化顺序。
- `viewerTypes.ts` 定义运行时接口。品类可按需提供效果分层或独立工艺开关，例如新吧唧的 `setSparkleEnabled`。
- `lifecycle/`：viewer 暂停、恢复、resize、WebGL context 事件和销毁清理。
- `interaction/`：通用旋转交互。
- `framing/` 负责移动端和嵌入式取景。`cardBagViewer.ts` 将条目的可选 `thumbnailRegion` 交给取景模块，调用方的 `displayRegion` 优先。品类可用 `frameWithProjection` 在投影中完成缩放和居中，以保留 Unity 的模型与相机相对位置。
- `mesh/`：mesh bounds、UV fallback、tangent 等几何工具。
- `capture/`：画面图像导出（展示区域 alpha map）。

## 阴影和扩展

透明背景统一使用全零清屏色 `(0, 0, 0, 0)`，不能只清零 alpha 而保留 RGB；隐藏底色经过 Linear-to-sRGB resolve 后仍有颜色值，可能在浏览器合成路径中露出 canvas 矩形。显式不透明模式保留 Linear 深灰清屏色，截图模块的透明捕获也遵循全零 RGBA 约束。

`cardBagViewer.ts` 可以让品类选择 shadow 注册使用导入 mesh 列表，或使用 runtime pass 创建后的完整 scene mesh 列表。`shouldCastMesh` 控制写入 shadow map 的 caster；`shouldMarkMeshShadowReceiver` 只控制 Babylon mesh 的 `receiveShadows` 标记。自定义 shader 是否采样阴影由各材质自己绑定 shadow uniforms 决定。品类模块可以用 dummy CardBag 配置接入这个通用 viewer，但真实 Glass/Sticker 渲染仍应放在品类材质扩展里。

启动阶段会并行开始反射探针加载和 GLB 导入，材质系统创建后也会提前生成 front base 动态贴图。维护初始化流程时，避免把这些首帧前的网络和解码步骤重新串行化，否则会拉长详情页 loading spinner 的时间；新增异步阶段时要同步补充 canvas 所有权和 `AbortSignal` 检查，避免已经卸载或取消的 embed viewer 继续申请 GPU 资源。详情和 EXR 请求可直接中止，模型导入等不可中止步骤在完成后立即短路并回滚。站内详情页会向 runtime 传入 loading timeline；`cardBagViewer.ts` 负责记录 engine、GLB 导入、反射探针等待、材质系统、mesh tune、shadow 注册和首帧渲染耗时。

`transparentCasters` 会转发到共享 shadow system。默认关闭；只有当 Unity 中会投射阴影的 `MeshRenderer` 被拆成透明 runtime pass 时才开启，例如 Acrylic Pattern GrabPass。
