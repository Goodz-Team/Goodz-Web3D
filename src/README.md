# src

3D 谷子 Web 展示源码。入口是 `main.ts`，只负责启动 `app/bootstrap`。

- `app/`：hash 路由、页面调度、viewer 生命周期队列和 UI 组合。
- `categories/`：谷子品类定义。吧唧、相纸、亚克力吊坠和亚克力立牌各自维护 catalog、Unity 场景参数、材质 preset、资源映射和 viewer spec。
- `cardbag/`：共享 `LYP_FX/CardBag` shader port。吧唧、相纸和亚克力吊坠钥匙链五金都从这里复用材质系统。
- `runtime/`：跨品类 3D runtime 能力，包括 CardBag viewer 装配、旋转手势、移动端 framing 和 mesh/tangent 工具。
- `rendering/`：Unity 场景级渲染能力，包括反射探针、URP 后处理和 shadow map 绑定。
- `platform/`：浏览器/WebGL/iOS Safari 差异处理。
- `config/`：全局运行开关和平台策略，不放具体品类场景数值。
- `debug/`：项目唯一 debug 入口，集中维护日志、URL debug 参数、调试 build id 和排查文档。

原则：做 3D 谷子时先查 Unity 场景和 shader，以代码还原为主；只有明确走不通时才做视觉补偿。Unity 工程使用 Linear Color Space，贴图采样、HDR 叠加和后处理都按 linear workflow 处理。
