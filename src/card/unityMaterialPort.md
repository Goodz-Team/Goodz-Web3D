# Material Port — LYP_FX/Card

`src/card/` 是 `LYP_FX/Card` shader 的 WebGL/GLSL 端口，服务于 `categories/card/` 的 Face/Back 槽。Mid 槽使用 `LYP_FX/CardBag`（`src/cardbag/`）。

## Shader 特征

`Card.shader` 为 **Unlit**（`UniversalMaterialType=Unlit`），不参与场景直接光照，效果由以下机制合成：
- **双层 Laser**：cubemap 反射 + 2D ramp 扫光
- **GlossOil 光油**：mask 驱动的高光层
- **Coating 覆膜**：clear-coat 风格镜面反射
- **HotStamping 烫金**：纯色 + cubemap 反射（金色/彩虹箔）
- **RefPattern 全息**：Rodrigues 旋转驱动的视差折射图案
- **双层 Fresnel**：边缘高光
- **LightRamp 三角波**：屏幕 X 方向扫光
- **自定义 Multiply Blend**：`CalculateContrast(0.5, clamp(main,0,0.5)) * laserColor`

## WebGL 采样器限制

为满足 WebGL2 `MAX_TEXTURE_IMAGE_UNITS = 16` 限制：
- 多张 2D 纹理合并进 `cardTexArray`（`sampler2DArray`）
- `coatingDistortTex` 复用 laser distort 通道
- `refPatternNormal` / `refPatternMaskTex` 在 `_RefPattern = 0` 时由 GPU 短路

## 线性颜色空间

整体遵循 Linear Workflow：
- `_MainTex`：shader 内通过 `srgbToLinear()` 解码
- mask / normal / ramp 纹理：标记 `gammaSpace = false` 上传，直接读取原始线性数据
- 立方贴图：经 `src/rendering/cubemap/` 解码到线性空间上传

## 验证

```bash
npm run check
npm test
npm run build
```
