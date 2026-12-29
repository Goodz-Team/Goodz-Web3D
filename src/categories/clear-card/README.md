# clear-card（透卡）

透明树脂 / 亚克力透卡品类，支持参数化外形尺寸、圆角厚度、折射视差、浮雕金边、彩透面板与内嵌插画烫金/细闪工艺，并完整支持 Embed SDK（`mountGoodzViewer({ cardDetail })`）：

- **汐 · Moontide 透明金边水牌**：水密圆角树脂薄片网格（1:2.4 竖牌比例，圆角半径 0.074，倒角高光棱边），配合无损三通道浮雕金边遮罩图、直通 Alpha 美人鱼内嵌插画、无缝水波焦散贴图与自定义透明树脂 GLSL 着色器，完整还原透明窗口、紫透彩窗、四重闪粉 24K 铸金边框（半日「汐」字、六芒星、花边金绳、新月与弧形「MOONTIDE」铭牌）、折射内印刷视差、插画描金线、青蓝镭射闪点及角部星芒高光。

## 文件组成

- `clearCardGeometry.ts`：程序化构建水密流形圆角透明薄片 3D 网格（遵循 Babylon 左手坐标系与外向法线绕序）。
- `clearCardShaders.ts` / `clearCardMaterial.ts`：参数化透明树脂与铸金浮雕 GLSL 着色器及贴图加载/状态管理。
- `catalog.ts` / `scene.ts` / `viewer.ts` / `types.ts`：透卡条目注册、纹理尺寸限制、长焦摄影棚相机场景与 Goodz-Web3D 查看器接入。
