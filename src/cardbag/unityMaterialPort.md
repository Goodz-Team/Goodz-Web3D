# Unity material port

`materials.ts` 是 goodz 中 Unity 吧唧材质的代码移植层。它的职责是按 Unity shader 和材质参数还原采样、颜色空间、HDR 叠加和镭射合成，不用视觉猜测替代 shader 语义。

## 架构与设计参考

基于 `LYP_FX/CardBag` shader 与 Linear Color Space 管线实现，支持 `Pre_Badge_003` / `Pre_Badge_004`、`Mat_BadgeFront_*`、`Mat_BadgeBack_*`、`Mat_BadgePin_*` 与 `Mat_BadgeSmooth_*` 材质参数。贴图采样、HDR 叠加和后处理均按 linear workflow 处理。

## 镭射 mask 语义

`_LaserMaskTex02` 不是普通透明度 mask。Unity shader 的核心语义是：

```hlsl
pow(abs(1.0 - SAMPLE_TEXTURE2D(_LaserMaskTex02, sampler_LaserMaskTex02, uv).r), _LaserMaskContrast02)
```

当前移植保持这个方向：

- 先按 Unity 贴图导入方式取得 mask 采样值。
- 在 Linear Color Space 下参与计算。
- 再执行 `1 - mask` 和 `_LaserMaskContrast02` 对比度幂运算。
- `pukd1-3` 的灰色 mask 区域需要保留可见亮片强度。

不要为了单张截图临时增加额外阈值或按白色底盘区域做特判。若需要继续调整，应先确认 Unity shader、贴图导入设置和材质参数，再改代码。

## 背面贴纸与假灯

`_MainAddTex` 在 Linear Color Space 下按 `add.rgb + source * (1 - add.a)` 混合，再进入 Laser 和 PBR 计算。`Pre_Badge_004` 使用透明版权贴纸，不能把贴图直接按 sRGB 相加。

`_FakeLight` 按 Unity 的顺序计算切线空间视角点积、世界法线的视图变换、绕轴旋转、`dot²` 和 `smoothstep`，再通过 `_FakeLightLerp` 决定假灯是否乘当前 BaseColor，最后在 PBR 前叠加。背面、Pin 和 Smooth 分别使用材质自己的颜色和强度，不共用视觉猜测参数。

WebGL 最多使用 16 个纹理单元。`baseAuxTex` 在正面承担 PrimaryLaserMask，在启用 MainAdd 的背面承担贴纸采样；启用 MainAdd 时 PrimaryLaserMask 固定为 1，避免贴纸 Alpha 误伤主激光。

## 直接光镜面

GGX 镜面项沿用 URP 的 `DirectBRDFSpecular` 公式，但返回值按 URP half 精度路径的同款上限 `clamp(specularTerm, 0, 1000)` 截断。Unity 编辑器输出的高光尖峰实测与该上限同量级（原始 HDR 最高约 12），不截断时 Web 尖峰可达约 60，跨过 bloom 膝点后形成 Unity 没有的辉光。

## 边界

`materials.ts` 拥有这些内容：

- Unity shader 数学和参数命名。
- 正面图、镭射 mask、背面、normal、multiple、cubemap、反射探针等贴图的颜色空间设置。
- CPU 侧 front base 预烘焙与 GPU shader 中相同语义的同步。

`viewer` 只传入当前条目的资源 URL 和共享资源 URL。

`catalog` 只声明资源位置，不参与材质解释。

## 验证

材质修改后至少检查：

1. `npm run build`
2. `npm run verify:render`
3. 对比 Unity 的 `pukd1-3`：灰色 mask 区域亮片强度、正面底盘效果、边缘 bloom、整体 Linear/HDR 观感。

如果视觉和代码语义冲突，以 Unity shader 和材质参数为第一来源；只有代码还原走不通时，再做视觉补偿。
