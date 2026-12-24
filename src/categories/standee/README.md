# categories/standee

亚克力立牌品类模块，路由为 `#/acrylic_stand`，资源根目录为 `public/assets/standee`。本模块按 Unity `DisplayCase_Single_001.unity` 和 `Pre_AcrylicStand_001.prefab` 保留立牌主体、底座、贴纸层、玻璃高光、透明排序和投影关系的映射；当前运行时可见名单渲染 `stand_Face`、`stand_Back`、`stand_Main`、`stand_Circle`、`bottom_Face`、`bottom_Back`、`bottom_Main` 和 `bottom_Circle`。

玻璃环境图复用 `rendering/cubemap`，显式声明全景布局和 256 面，按 Unity importer 关闭 mipmap，并保留设备支持时的 Linear 浮点上传。

## 文件说明

- `catalog.ts`：定义立牌 catalog、5 个 BA 条目资源和共享贴图路径。
- `scene.ts`：保存 Unity 场景里的相机、灯光、阴影、`Pre_ReflectionProbe_002_002` 反射探针强度和初始旋转参数。
- `presets.ts`：保存 `Glass.shader`、`Glass_Low.shader` 和 `Glass_Sticker.shader` 对应的 Inspector 参数，包括每个 Unity 材质的贴图 scale；底座贴纸额外记录 Web 侧 mip bias，避免斜视角下的细网格摩尔纹。
- `layers.ts`：描述 Unity 预制体里的 Main、Circle、Face、Back 网格和材质槽关系，并维护当前运行时可见层过滤。
- `materialExtension.ts`：复用 `categories/acrylic` 的 Glass/Sticker shader 端口，按 `layers.ts` 的运行时可见层创建贴纸 GrabPass 和玻璃 GlassForwardPass；贴纸纹理按 Unity `.png.meta` 保留 mipmap，Web 侧使用 trilinear 与高各向异性过滤压住斜视角 mip 跳变，并按 Unity 预制体的 cast shadow 配置筛选阴影 caster。
- `viewer.ts`：把共享 `runtime/cardBagViewer`、立牌场景、灯光、亚克力家族 dummy CardBag 配置、材质扩展、阴影规则和通用转盘交互装配成最终 viewer，并启用分轴 pivot；每个 item 的 `front.webp` 作为 3D 谷子主图可到 2048，底座共享贴图和其他运行时图片仍按 1024 校验。

立牌仍属于亚克力玻璃家族，shader 数学、linear workflow、反射探针和透明排序沿用 `categories/acrylic` 的实现。本目录只维护立牌特有的 Unity 场景参数、层表和材质 preset。更新 Unity 资源后先运行 `npm run assets:standee` 刷新 Unity 来源条目、共享底座贴图和列表缩略图，再检查本 README 是否仍和模块结构一致。BA 002-005 已整理为运行时资源，底座层继续复用 Unity `Pre_AcrylicStand_001` 的 `bottom0_*` 配置，底座贴图统一放在 `public/assets/standee/shared/textures`。

## 重要约束

- 交互必须沿用吧唧和相纸的通用上下限位转盘，不要为立牌单独关闭 pitch 或另写一套上下拖拽手感。
- 旋转 pivot 按拖拽方向分轴处理：横向拖拽产生的水平转动基于底座中心点，纵向拖拽产生的上下转动基于立牌上下高度中心点。
- 立牌主体和底座主玻璃仍使用 Unity `Glass_Low.shader`，Web 只创建 GlassForwardPass；`stand_Circle` 的 `Mat_Acrylic_Circle_Back_007` 和 `Mat_Acrylic_Circle_Face_007` 使用 Unity `Glass.shader`，需要同时创建 GlassForwardPass 和 GlassRefractionPass。不要把底座 `*_006` 圆形材质误切到普通 `Glass.shader`。
- 立牌使用 Unity `Pre_ReflectionProbe_002_002` 的定义，贴图仍是和亚克力吊坠相同的 `ReflectionProbe_002.exr`，强度保持 Unity 的 `1`。立牌亮度问题不能通过调共享 probe 贴图、解码或强度解决，避免影响吊坠效果。
- 材质贴图必须还原 Unity `.mat` 中的 tiling/scale。不要只记录贴图 URL；`_MainTex`、`_NormalMap`、`_RefractionNormalMap` 等贴图槽位的 scale 需要作为 per-material 参数传入 Web shader。
- 底座贴纸本身带大面积斜向三角网格和宽横竖设计线，贴图采样必须保留 Unity `enableMipMap: 1` 的行为；不要为了消除屏幕摩尔纹改掉原贴图里的设计线。
- 阴影 caster/receiver 必须对照 `Pre_AcrylicStand_001.prefab` 的 renderer 配置。贴纸层、`stand_Circle`、`bottom_Circle` 等 Unity 中 `m_CastShadows: 1` 的 renderer 要参与 Web 阴影；`stand_Main`、`bottom_Main` 主体玻璃在 Unity 中 `m_CastShadows: 0`，只能接收阴影，不能因为共用 `Glass_Low` pass 被误加为 caster。
- 底座上的接触暗部来自 Unity caster 投到 `bottom_Back/bottom_Face/bottom_Main/bottom_Circle` 接收面的实时阴影，不是额外贴图或 Web 侧显影补偿；贴纸投影需要保留 `_MainTex` alpha clip。
- WebGL 透明 shadow map 在贴纸与玻璃近共面时容易产生自接收条纹。修正时优先调接收端 bias 或贴纸材质局部 bias，不能直接关掉贴纸 caster，也不要改掉原始贴图设计线。
- `stand_Face/stand_Back` 贴纸接收阴影使用单独的 receiver bias，用来压住紫发、发丝等 alpha 边缘在斜视角下的自阴影黑纹；不要为了消除这类条纹直接关闭贴纸阴影。
- `stand_Face` 贴纸与 `stand_Main` 前表面只相差约 `0.0001` 本地 z。Unity 队列里贴纸 `renderQueue=2450` 且 `ZWrite=1`，主玻璃 `renderQueue=2603` 且 `ZWrite=0`，Web 侧必须让贴纸先写深度、主玻璃后画并用局部 depth offset 稳定落在贴纸后面，避免斜视角下主玻璃三角面在贴纸上闪动。`stand_Main` 和 `bottom_Main` 复用 `Mat_Acrylic_009` / `Mat_Acrylic_009_Front` 材质名，所以 depth offset 必须挂在 `stand_Main` 的 GlassForwardPass clone 材质上，不能直接改共享材质。
- 阴影和光照强度必须对照 `DisplayCase_Single_001.unity` 的灯光配置：主 Directional Light 强度为 `0.01`，使用实时软阴影且 shadow strength 为 `0.5`；第二盏 Directional Light 当前隐藏，不参与投影或材质补光。
- 主光软阴影对照 `URP-HighFidelity.asset` 的 High quality soft shadow，接收端按 16 点 tent 近似采样；立牌自身的 `babylonBias`、`babylonNormalBias`、`receiverBias` 和 `softnessTexels` 是按立牌底座近共面接收面单独校准的，用来压住旋转时的三角面 shadow acne，不要直接复用吧唧的小物件 bias。
