# cardbag

共享 Unity `LYP_FX/CardBag` shader port。吧唧、相纸和 UGC 吧唧必须从这里复用材质系统；亚克力吊坠的钥匙链五金也复用这里的 CardBag 五金材质能力。不要因为品类不同拆出新的 CardBag shader，也不要为移动端另走 lite 诊断材质。

主激光 cubemap 由材质参数 `laser.cubemap = "generatedEnvironment"` 选择。图像来源统一交给 `rendering/cubemap`，`laserEnvCubemapOptions` 和 `frontHotStampingCubemapOptions` 声明布局、面尺寸和采样设置；默认按已有全景路径读取 256 面，关闭 mipmap，品类可覆盖。吧唧 NoiseCell03 和 UGC Laser_004 显式使用单面裁剪，相纸 Laser_005 显式开启 mipmap。CardBag shader 仍按 Unity 普通反射方向采样；热烫/镀银 cubemap 的 XZ 旋转逐项对应 Unity 行向量公式，五金保持 `_CullMode=2` 的背面剔除。

Laser02 沿用 Unity 的单点法线采样，再用扰动后的法线计算 Cubemap 反射。`laserNormalTextureMipMaps` 显式传入 `false` 时只上传原始级别。`laserMaskTextureSrgbMipMaps` 启用遮罩 mipmap，在最近的 mip 层内双线性采样。支持 sRGB mipmap 的 GPU 在过滤前完成解码，其他设备沿用 shader 解码。Laser02 与底图合成后进入 PBR 的底色。预览矫正参数 `laser02.reflectionScale` 只缩放细闪带来的环境探针镜面反射增量，默认 `1`。

- `materialSystem.ts`：装配 Babylon `ShaderMaterial`、贴图、mesh material slot 绑定和 imported PBR fallback 调整。`backSurfaceMode: "external"` 会把背面交给品类扩展，供 UGC 卡牌的 CardLit 材质接管；`frontSurfaceMode: "external"` 同理跳过 CardBag 正面材质（含正面专用贴图加载），供 UGC 卡牌的 Card_Lit 卡面接管，中框等硬件槽不受影响。背面可通过 `backAddTexture` 和 `mainAddTextureEnabled` 启用 Unity `_MainAddTex`；硬件可用 `normalTexture: "back"` 选择背面法线。
- `materialUniforms.ts`：集中写入 CardBag 的 direct light、shadow source、mask layer、hot-stamping、reflection probe、MainAdd 和 FakeLight uniforms。FakeLight 只在配置存在时开启，包含 Unity 的假灯点、旋转轴、视角周期、颜色和 Lerp 参数。剔除模式按各材质的 `cullMode` 设置：Unity `Off(0)` 关闭剔除，`Back(2)` 和未配置时保留背面剔除。输出颜色空间和 Bloom alpha 使用当前 viewer 的后处理状态，不读取其它 viewer 的状态。
- `types.ts` 定义材质、资源、灯光、硬件槽位和运行时接口。品类可通过 `onFrontLaserMaskLayerReady` 获取当前正面的 Laser02 开关，初始化和切换均由 `materialUniforms.ts` 写入同一组参数。UGC 可传入独立的主激光 mask，硬件槽位可用 `UnityCardBagHardwareConfig.baseTextureUrl` 指定袋身封口贴纸等贴图。
- `constants.ts`：shader attributes、uniforms、samplers 和 Unity/Web 缩放常量。
- `shaders.ts` 注册从 Unity/ASE 移植的 GLSL。`baseAuxTex` 复用同一个纹理单元传入主镭射遮罩或背面贴纸。背面启用贴纸时使用 `_MainAddTex`，在线性空间按贴纸 Alpha 混合背板颜色，主镭射遮罩取 1。其余背面使用 Unity 默认的白色 `_LaserMaskTex`。FakeLight 在 PBR 前加入 BaseColor。方向光颜色保留品类场景中的 Unity sRGB 数值，在 shader 内转为 Linear 后参与光照。Shiroko 的烫金反射用模型法线，PBR 继续使用正面法线贴图。
- `textures.ts` 提供 Unity raw RGBA cubemap、导入贴图、纯色环境 cubemap 和默认白黑贴图。导入贴图可按 Unity 配置指定采样模式。图像 Cubemap 的裁剪、转换和上传由 `rendering/cubemap` 负责。
- `frontBaseTexture.ts`：按 Unity linear workflow 生成正面 base texture；因外部 ESM 接入会跨域读取贴图，手动创建的 `Image` 必须使用 anonymous CORS 模式后再读像素。3D 谷子主图读取可到 2048，但生成的动态 base texture 会按比例压到 1024 内。
- `meshBinding.ts`：按 Unity 材质槽语义把 GLB material 替换成 CardBag shader material；也允许把 tune 阶段已生成的 CardBag ShaderMaterial 再次按名字替换（品类特效在 `afterTuneMeshes` 覆盖表面时走这条路径）。注意谓词按子串匹配，`"surface"` 中含 `"face"`，正面匹配需自行排除 back。
- `unityMaterialPort.md`：CardBag shader 移植说明。

维护原则：品类差异通过 `frontConfig`、可选的 `backConfig`、hardware slot、灯光映射、资源路径和反射探针参数传入。新增 shader 能力时先扩展本目录抽象，再由品类传参；运行时只能使用 CardBag shader 还原链路，历史诊断 fallback 不放在材质系统里。
