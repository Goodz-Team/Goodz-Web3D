# categories/acrylic/material

亚克力材质运行时模块，负责把 Unity `Glass.shader`、`Glass_Low.shader`、`Glass_Sticker.shader` 的 Inspector 参数、贴图、uniform 和 render state 绑定到 Babylon `ShaderMaterial`。这里不维护 CardBag shader 数学，钥匙链五金仍通过 `src/cardbag` 的共享材质系统处理。

## 文件说明

- `extension.ts`：亚克力吊坠材质扩展入口，注册 shader，创建抓屏贴图，替换 GLB 导入材质，并拆出 GrabPass、GlassRefractionPass 和 GlassForwardPass。
- `factory.ts`：创建 Glass Forward、Glass Low Forward、Glass Refraction 和 Glass_Sticker `ShaderMaterial`，声明 attributes、uniforms、samplers、材质实例，并让 Sticker 的 `_MainTex` 透明度按 Unity `_Clip/_Opacity` 参与 ShadowCaster。
- `presets.ts`：保存 Unity Glass、Glass_Low、Glass_Sticker 和钥匙链 CardBag 的 Inspector 参数 preset，包含法线、折射法线、主贴图的材质级 scale，以及必要时用于抗 minification 走样的主贴图 mip bias。
- `cardBagDummy.ts`：为亚克力吊坠和立牌生成共享 dummy CardBag 配置。玻璃品类主要材质由 Glass/Sticker pass 接管，但仍需要给 `runtime/cardBagViewer` 提供占位 front/back 贴图、CardBag dummy preset 和可选五金槽位。
- `uniforms.ts`：集中写入静态 uniform、贴图 scale、贴图 mip bias、灯光、反射探针、阴影和每帧相机位置相关 uniform。
- `runtime.ts`：创建运行时贴图，包括玻璃法线、laser cubemap、linear EXR 反射探针和 item 正反贴图。玻璃全景图通过 `rendering/cubemap` 加载，按 Unity importer 关闭 mipmap，设备支持时上传 Linear 浮点六面。
- `binding.ts`：按 GLB 导入材质名替换单材质和 `MultiMaterial` slot。
- `renderState.ts`：映射 Unity render queue、Cull、ZWrite、ZTest 和 Stencil 到 Babylon 材质状态。

修改这里时要保持 Glass Refraction 不绑定阴影采样，Glass Forward 和 Sticker 才接入项目统一的 directional shadow uniforms。`Glass_Low.shader` 是 forward-only 分支，材质工厂遇到 `unityShader: "Glass_Low"` 时只创建 Glass Low Forward，不创建 GlassRefractionPass。Sticker 的阴影通道必须沿用 Unity `Glass_Sticker.shader` 的 alpha clip 语义：先按 `_MainTex.a * _Opacity` 判断 `_Clip`，再进入 shadow map。

新增亚克力品类时，材质 preset 不能只给贴图 URL，还要同步 Unity `.mat` 中 `_MainTex`、`_NormalMap`、`_RefractionNormalMap` 的 scale，避免同一张纹理在不同材质上失去 Unity 的 tiling 表现。
