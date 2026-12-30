# shikishi

色纸（Shikishi / Copic 签绘色纸）品类实现，默认加载预导出的标准 glTF 2.0 模型（`public/assets/shikishi/shared/models/shikishi-182x212.glb`），并支持通用批量生产管线：仅传入**人物图**与**想要的签名文字**即可直接生成完整的 3D 色纸。

- `types.ts`：色纸品类配置、共享模型/贴图与条目类型（支持 `modelUrl`、`frontTextureUrl`、`signatureText`、`artMode`、`artFit`、`signatureFinish`、`foilFinish`、自定义尺寸等）。
- `shikishiGeometry.ts`：标准 182×212×2 mm（及自定义尺寸回退）三层裱装纸板 + 四条 36 点截面金箔包边网格构建器，可通过 `scripts/export-procedural-glbs.mjs` 导出 `.glb`。
- `shikishiTextures.ts`：内存生成并缓存 1024×1024 纸纤维/拉丝噪声贴图；支持 `createShikishiSignatureTextTexture()` 将任意多行文字实时栅格化为书法笔触金属笔遮罩，并自动识别线稿/彩图（`detectShikishiArtIsColor`）。
- `shikishiShaders.ts`：自动适配 glTF 右手系 `.glb` 与程序化左手系网格；支持透明 PNG 人物底图合成、黑白线稿抗锯齿与彩色 Copic 插画渲染、金/银/朱印签名、金/银箔包边与纯粉色背景实时 3 层软阴影（无需额外背景贴图）。
- `shikishiMaterial.ts`：管理双 pass 材质、动态文字签名/外部遮罩切换、逐帧投影四角同步与透明背景自动隐藏。
- `scene.ts` / `catalog.ts` / `viewer.ts`：远摄相机参数、4x MSAA 中性后处理、默认「樱吹雪 · Copic 签绘色纸（长发）」条目与 `createCardBagViewer` 装配入口。
