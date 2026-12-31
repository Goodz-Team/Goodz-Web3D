# categories

谷子品类目录。分两层：轻量 catalog 供首页、目录和路由使用；具体 3D viewer 只在进入条目详情或外部嵌入挂载时动态加载。

## 公共文件

- `catalog.ts`：注册全部品类的轻量数据，导出 `GOODZ_CATEGORIES`、`LOCAL_DEMO_CATEGORIES`、`getCategory` 和 `getCategoryItem`。
- `index.ts`：对应用层导出 catalog 能力，并提供按品类动态导入的 `createGoodzViewer`。
- `types.ts`：catalog、item 和 viewer options 的共享类型。
- `assetUrl.ts`：为本地资源添加部署 base、可选目录分流源站（见 `config/assetOrigins.ts`）和实例版本参数。
- `catalogHelpers.ts`：封装条目通用字段和缩略图 URL 生成。

## 品类列表

- `bathi/`：吧唧，复用 `CardBag.shader` 端口。
- `enamel-pin/`：金属徽章，轻量级 3D 阶梯珐琅胸针网格 + 浮雕视差贴图 + 双侧柔光箱金属着色器。
- `clear-card/`：透卡，程序化水密圆角透明树脂薄片 + 浮雕铸金边框 / 彩透面板 / 折射内印刷着色器。
- `shikishi/`：色纸，默认加载标准 182×212 mm `.glb` 模型，支持 Copic 纸纤维/动态文字金属笔签名/背面洒金和纸着色器与纯粉底色实时投影背景。
- `film/`：相纸，复用 `CardBag.shader` 端口与烫金/烫银参数。
- `acrylic/`：亚克力吊坠，钥匙链复用 CardBag，玻璃与贴纸使用 Glass/Sticker shader。
- `standee/`：亚克力立牌，复用 Glass/Sticker shader 并维护立牌场景和底座参数。
- `acrylic-block/`：亚克力方砖，支持横款/竖款共享模型、独立正反贴纸与玻璃侧壁折射。
- [`card/`](./card/README.md) 包含普通卡牌与仿胶片卡。普通卡正反面使用 `src/card/`，仿胶片卡使用独立的开窗模型和印刷材质，两者的侧边均使用 `src/cardbag/`。
- `physical/pack/`：实物吧唧包，复用 `CardBag.shader` 端口。
- `ugc-badge/`：UGC 吧唧，按材质名切换正面镀膜/镭射效果。
- `ugc-card/`：UGC 卡牌，支持 CardBag 与 Card_Lit 正背面材质。
- [`lenticular-card/`](./lenticular-card/README.md) 实现光栅卡，品类 ID 为 `lenticular_card`。75 线竖版根据主图和附加图的总数自动生成双变、三变或四变印版，正反两面共用。横版支持双图。

新增品类时先补 catalog、场景参数、材质 preset、资源映射和 viewer spec，通过本目录注册表接入，不要在 `app/` 或 `main.ts` 中硬编码品类分支。
