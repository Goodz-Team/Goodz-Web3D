# config

`config` 维护全局运行开关、平台策略与可选静态资源源站配置。

## 主要文件

- `unityScene.ts`：运行时开关、WebGL/iOS 平台标记、后处理与反射探针启停、iOS HDR prefilter 策略，以及默认/显式渲染倍率和硬件缩放级别。
- `assetOrigins.ts`：可选的共享资源目录 CDN 源站映射（`ASSET_DIRECTORY_ORIGINS` 默认为空，全部资源跟随 viewer 部署根目录；如需分流可在此按目录前缀配置 HTTPS 源站，并允许匿名 CORS）。

## 约束

- iOS WebKit 标记用于 canvas/back buffer 稳定性检查、平台日志、iOS Safari native WebGL context 预创建，以及单独关闭 Babylon `HDRFiltering.prefilter()`。
- URL debug 参数和日志入口统一在 `src/debug/` 维护。各品类场景数值分别放在对应的 `src/categories/*/scene.ts` 中。
