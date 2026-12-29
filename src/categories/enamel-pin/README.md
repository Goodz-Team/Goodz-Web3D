# enamel-pin（金属徽章）

金属徽章品类，基于标准 Unity 6 面 HDR 摄影棚反射探针（`ReflectionProbe_BroochStudio.exr`）与自定义 GLSL 浮雕视差着色器，在浏览器内实时渲染 3D 蓝珐琅镀金胸针（阶梯抛光金边、深蓝/纯黑玻璃珐琅、丝缎金内盘、颗粒喷砂黄铜背面与闭合别针扣）。

## 文件组成

- `broochGeometry.ts`：解析紧凑量化二进制模型（`ENBP` v1，单静态网格约 1.7 万三角面）并完成坐标系与绕序映射。
- `broochShaders.ts` / `broochMaterial.ts`：9 材质自定义 GLSL 着色器，直接通过 `samplerCube reflectionTex` 采样 HDR 预滤波摄影棚立方体贴图（统一 360° 空间光影），支持正面 6 步 POM 视差与 3×3 Sobel 倒角法线浮雕、颗粒喷砂背面及 PBR Neutral 高光滚降。
- `catalog.ts` / `scene.ts` / `viewer.ts` / `types.ts`：金属徽章条目注册、相机场景与 Goodz-Web3D 查看器接入。
