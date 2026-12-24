# categories/acrylic/shaders

亚克力专用 shader 端口，承接 Unity `Glass.shader`、`Glass_Low.shader` 和 `Glass_Sticker.shader`。这里只放 shader 字符串和公共片段，不创建 Babylon 材质实例；材质实例由 `../material/factory.ts` 创建，注册入口由 `index.ts` 提供给材质扩展调用。

## 文件说明

- `index.ts`：集中注册 shader 名称，供亚克力材质扩展创建 `ShaderMaterial`。
- `glass.ts`：Glass Forward、Glass Low Forward 和 Refraction fragment shader。Refraction pass 采样 `_GrabPassTransparent` 和材质级折射法线 scale；Glass Low Forward 对齐 Unity `Glass_Low.shader`，只负责玻璃本体高光、fresnel、laser、cubemap 和法线 scale。
- `sticker.ts`：`Glass_Sticker.shader` 对应的贴纸 fragment shader，处理正反贴图、主贴图 mip bias、贴纸法线 scale、alpha clip、透明混合和深度写入相关输出。
- `common.ts`：亚克力通用 vertex、varying、线性输出和光照公共片段。
- `pbrProbe.ts`：反射探针采样和 Unity cubemap mip 解码。
- `shadow.ts`：项目统一 directional shadow 采样片段，使用 16 点 tent 近似 Unity URP 高质量软阴影的接收端过滤。
- `colorCommon.ts`：颜色空间、饱和度、对比度和基础混合工具函数。

Unity 工程是 Linear Color Space。新增 shader 逻辑时要确认贴图是否已经按 linear 上传，避免在 shader 内重复做 sRGB 转换。
