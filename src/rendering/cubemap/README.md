# cubemap

共享 LDR 图像 Cubemap 模块，供 CardBag、Card、Card_Lit 和亚克力材质复用。最终统一上传 `RawCubeTexture` 的六面，运行时不生成或保存 cross 中间图。

- `types.ts`：源图布局、目标面尺寸、颜色解码、mipmap 和方向参数。
- `pixels.ts`：纯像素转换，按 `+X、-X、+Y、-Y、+Z、-Z` 排列六面，负责裁剪、全景采样、cross 拆面和双线性缩放。
- `texture.ts`：匿名 CORS 加载、尺寸检查、浮点能力回退和 GPU 上传。单图只转换一次，六面共享 CPU 像素数据；批次超过 16 毫秒时用定时器让出主线程。上传前检查 scene/texture 生命周期，转换异常写入 debug 日志。
- `pixels.test.mjs`、`texture.test.mjs`：方向、裁剪、颜色、设备能力及异步销毁测试；运行 `npm.cmd run test:cubemap`。

## 输入约定

| sourceMapping | 源图规则 |
| --- | --- |
| `singleFace` | 取左上角边长 `min(width, height)` 的正方形，缩放后复制六面；`cubeFaceInvertY`/`flipV` 开启时先纵向翻转再复制（六面一致） |
| `equirectangular` | 按原有 Unity 方向约定转换全景；横向环绕、纵向钳制 |
| `crossHorizontal` | 严格校验 4×3 正方形面图集；拆面和缩放不跨面采样 |

布局和 `faceSize` 必须显式指定，不按图片比例或文件名猜测。目标面最大边为 1024，并受 GPU 上限约束。源图默认最大边 1024；现成 2048×1536 cross 显式传 `maxEdge: 4096`。读取原图的 canvas 不作为额外导出资源。

```ts
createImageCubemapTexture(scene, url, {
  sourceMapping: "crossHorizontal",
  faceSize: 512,
  maxEdge: 4096,
  flipV: true,
  generateMipMaps: false
});
```

`flipV` 在 CPU 端翻转 DirectX cross 的 X/Z 面；`cubeFaceInvertY` 保留原有 Babylon 上传参数，不任意互换。单图和内容一致的 cross 使用相同 `flipV` 时生成相同六面。UGC Card_Lit 保留 `cubeFaceInvertY: true`，不新增 CPU 翻转。

默认解码 sRGB 后在 Linear 空间插值，alpha 不解码。`decodeSrgbToLinearBytes: false` 用于 Card_Lit 在 shader 内解码的路径，浮点上传也尊重该值。`gammaSpace` 为 false。mipmap 默认开启，调用方按 Unity importer 显式设置。

Unity `.rgba` 六面仍由 `cardbag/textures.ts` 加载，HDR EXR 探针仍由 `rendering/reflectionProbe.ts` 解码、拆面及预滤波。
