# 透明 APET 片材

透明平片的默认尺寸为 **88 × 63.5 mm**，厚 **0.65 mm**。[75 线双变光栅卡](../README.md)沿用片材的厚度和折射率，将宽高对调为 **63.5 × 88 mm**，正面带竖向柱镜。运行 `npm run dev` 后，在[成品详情](http://localhost:5173/#/lenticular_card/apet-75-print)中转动卡片，观察换图和边缘反光。

[片材模块](./index.ts)只依赖 Babylon 和本目录的代码。单独创建片材时无须提供卡图、模型或外部纹理。

## 在项目内复用

新建 Babylon 场景和相机后，直接创建片材即可。下例的导入路径以 `src/categories/<品类>/` 为起点。

```ts
import { createApetSheet } from "../lenticular-card/apet";

const sheet = createApetSheet(scene);
sheet.mesh.rotation.y = -0.25;
sheet.setThickness(0.5); // 可选，改为 0.5 mm 厚的样片

// 移除样件时释放它拥有的网格和材质
sheet.dispose();
```

- [APET_SIZE](./profile.ts) 定义平片的默认宽、高和外圆角半径，依次为 88、63.5 和 2.1 mm。可通过 `width`、`height` 和 `corner` 覆盖默认值。局部原点在片材中央，正面朝 +Z，UV 原点位于左上。父节点可做等比缩放来适配场景单位。
- [几何](./geometry.ts) 生成封闭的正面、背面、侧壁和倒圆。`setThickness` 保持中面固定，同步更新网格、包围盒和着色器光程。多片之间互相独立。
- [着色器](./apetShader.ts) 在平面区计算两界面的菲涅耳反射、片内折射偏移、吸收和内部多次反射。正反面共用光学参数，切边采用粗糙散射近似。可通过 `microNormal` 传入表面微法线纹理，纹理由调用方释放。
- [APET_CLEAR](./profile.ts) 默认厚度为 0.65 mm，折射率为 1.57，切边倒圆为 0.045 mm。通过 `profile` 调整参数时，倒圆须小于厚度的一半。粗糙度、微起伏、吸收和切边均为预览估值。要匹配某个批次，需要用实物样片校准。

## 场景接入

未传入场景照明时采用半球环境光近似。创建片材前请设好 `scene.clearColor.a`。不透明场景默认使用 alpha 混合，可看到片后物体。全透明场景默认将直通 alpha 写入画布，适合设置了 `premultipliedAlpha: false` 的网页宿主。两种默认合成都无法移动背景采样点。需要折射位移时，通过 `surroundings.background` 提供片后取样函数。

`surroundings` 供项目内的渲染代码传入 GLSL，所有颜色都在线性空间计算。通过 `uniforms` 和 `samplers` 注册额外名字，使用 `sheet.shader` 绑定值。启用项目线性后处理时设置 `sheet.shader.setFloat("outputLinear", 1)`，默认直接输出 sRGB。

| 可选函数 | 约定 |
| --- | --- |
| `vec4 apetBackground(vec3 at, vec3 ray)` | 局部出射点和出射方向。返回线性背景色及命中标记。命中给 1，交给透明宿主合成时给 0。|
| `vec3 apetReflection(vec3 N, vec3 V, float width, float r, float edge)` | 世界空间表面法线、指向相机的单位向量、粗糙度、双面反射率和切边覆盖率。返回已计入反射率的反射光。|
