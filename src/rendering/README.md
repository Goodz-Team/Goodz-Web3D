# rendering

`rendering` 负责 Unity 场景级渲染能力，供 `runtime` 和各品类材质复用。维护时把场景级能力留在这里，把品类数值留在 `categories/*/scene.ts`，把 shader 采样数学留在对应 shader 模块。

## 主要文件

- [`viewAngleFrame.ts`](./viewAngleFrame.ts) 提供按视角选帧的 TypeScript 参考计算和 GLSL 函数。将相机到物体中心和片元的向量投影到同一水平轴，得到带方向的信号。用 `angleSignalForDegrees` 转换角度阈值，再用 `frameBlend` 求帧权重。是否对信号取绝对值、切换角度和视差幅度由品类自行决定。

- `cubemap/`：共享 LDR 图像 Cubemap 转换与加载；显式区分单面、全景和 horizontal cross，统一 Linear 解码、目标面尺寸、设备能力和异步生命周期处理。HDR EXR 探针保持独立流程。

- `reflectionProbe.ts`：读取 Unity 导出的 EXR 反射探针 atlas，拆成 Babylon cube texture，并按品类 probe definition 处理 HDR filtering、mipmap、强度和方向；站内详情页 loading timeline 会细分记录 EXR fetch、decode、atlas split 和 prefilter 耗时。为缩短首帧时间，`prefetchUnityReflectionProbeData` 把 fetch/解码/拆面提前到引擎创建前（不需要 engine），`deferPrefilter` 让 HDR 预滤波后台执行——材质先拿到未滤波的 cube（等同 generated-mips），预滤波完成后同一纹理对象原地升级。吧唧默认使用 `Pre_ReflectionProbe_001`，`Mat_BadgeFront_002` 使用 `Pre_ReflectionProbe_002`，相纸使用 `Pre_ReflectionProbe_004`，亚克力吊坠使用 `Pre_ReflectionProbe_002`，亚克力立牌使用 `Pre_ReflectionProbe_002_002`；吧唧 002、亚克力吊坠、亚克力立牌和卡牌复用同一张 `ReflectionProbe_002.exr`，但各自保留 Unity 预制体里的 probe 名称和 box size。
- `reflectionProbeFaces.ts`：处理 Cubemap 六面的纯像素方向转换和边缘修补。Unity EXR atlas 拆面后先按 probe definition 在 CPU 端完成 Y 翻转，再对最终方向执行 seamless fixup；上传 `RawCubeTexture` 时不得再次翻转。
- `postProcessing.ts`：维护 Unity Linear Color Space 的最终 resolve，以及当前实际启用的 Bloom 和 Lift/Gamma/Gain，并为每个 viewer 派生不可共享的输出状态供材质绑定。品类传入的后处理覆盖仅作用于当前 viewer 实例，不得改写 `UNITY_POST` 默认值；`UNITY_POST.msaaSamples` 默认保持为 1，需要边缘抗锯齿的品类（如 `enamel_pin`）可按实例传入 `msaaSamples`（WebGL2 自动钳位到 `maxMSAASamples`）与末级 `fxaaEnabled`；即使为了对比关闭 Bloom 或 Lift/Gamma/Gain，也要保留 Linear-to-sRGB 的最终转换语义。
- `unityShadows.ts`：创建共享 realtime directional shadow maps。这个模块必须保留 `shadowGeneratorSceneComponent` 的 side-effect import，否则深路径拆包后 Babylon 不会注册阴影 scene component。
- `unityShadowMaterial.ts`：把 shadow map、矩阵、bias、softness 和 shadow source uniforms 写入自定义 shader。导出的 uniform 列表按 vertex/fragment 组合，避免 Refraction 这类不采样阴影的 pass 绑定不存在的 shadow sampler。
- `unityShadows.md`：记录吧唧背面别针阴影的还原说明。

## 约束

Unity 反射探针 atlas 在上传 cube 前会先解码成 linear float pixels。即使 Unity `.meta` 里显示 `sRGBTexture: 1`，这些 EXR probe 的 runtime definition 也保持 `srgbTexture=false`，避免 CardBag、Glass 和 Sticker shader 在 URP-style BRDF 计算前重复做 `srgbToLinear`。

`cubeFaceInvertY` 描述 Unity 导出 atlas 到 WebGL Cubemap 的数据方向转换，不再直接传给 Babylon 上传接口。需要翻转时必须先转换六面的像素行，再执行 seam fixup，避免修补到错误的相邻边。

`ReflectionProbe_002.exr` 同时服务吧唧 002 材质、亚克力吊坠、亚克力立牌和卡牌；物理包装场景也读取同一 probe definition 的反射强度。单个品类的亮度校准不能通过修改这张共享 probe 的贴图、强度、解码或 specular scale 完成，否则会影响其他品类当前对齐的效果；如需继续修正立牌，只能先定位立牌 `Glass_Low`、材质或场景差异，再做立牌范围内的改动。

Bloom 金字塔里的 `unity-bloom-hold-down-*` / `unity-bloom-hold-up-*` 是 Babylon 后处理链的中间纹理保留 pass，不是关闭态冗余配置。它们用于稳定后续 `setTextureFromPostProcessOutput` 绑定；删除后截图像素会在高光、边缘和激光纹理区域发生可测差异。

URL debug 参数统一在 `src/debug/options.ts` 解析，`rendering` 只消费解析后的 Unity 后处理隔离选项。
