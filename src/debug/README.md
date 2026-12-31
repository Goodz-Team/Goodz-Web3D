# debug

本目录是项目的通用 debug 入口，维护运行时日志、debug build id、后处理和卡面调试参数。各品类在自己的渲染模块中使用相应参数。

## 文件边界

- `log.ts`：统一日志入口 `writeDebugLog`、内存日志环形缓冲、`?debug` 下的 `Copy logs` 按钮，以及页面注入 collector 的兼容。
- `loadingTimeline.ts`：生成详情页 loading trace，并为各阶段日志补充 `traceId`、`elapsedMs` 和阶段耗时。
- `options.ts`：通用 debug URL 参数和解析逻辑，包括 Unity 后处理隔离选项与 `DEBUG_BUILD_ID`。

## 日志用法

运行时记录事件：

```ts
import { writeDebugLog } from "../debug/log";

writeDebugLog("info", "module.eventName", { detail: true });
writeDebugLog("warn", "module.recovered", error);
writeDebugLog("error", "module.failed", error);
```

日志规则：

- 普通访问会记录最近 180 条日志到内存，但只把 `error` 输出到 console。
- URL 带 `?debug` 时会输出详细 console 日志，并在右下角显示 `Copy logs`。
- 页面或自动化可以注入 `window.__badgeDebugLog(level, ...args)` 收集日志。
- 任意时候都可以调用 `window.__badgeDebugGetLog()` 获取 JSON 快照。
- 详情页 loading 打点统一使用 `loading.*` 事件名；同一次进入详情页会共享一个 `traceId`，`elapsedMs` 表示距离 loading shell 出现的时间。

## URL 参数

所有 query 参数必须在 hash 前面，例如：

```text
http://127.0.0.1:5173/?debug&unityPostDebug=1&unityBloom=0#/acrylic/wts1-acrylic-1
```

| 参数 | 用法 | 说明 |
| --- | --- | --- |
| `debug` | `?debug#/batchi/pukd1-3` | 打开详细日志输出和 `Copy logs` 按钮。 |
| `unityPostDebug` | `?unityPostDebug=1` | 启用 Unity 后处理隔离参数；不带它时后处理保持默认还原路径。 |
| `unityPost` | `?unityPostDebug=1&unityPost=0` | 关闭完整 Unity 后处理，只保留必要的 Linear resolve 对比路径。可用关闭值：`0`、`false`、`off`。 |
| `unityBloom` | `?unityPostDebug=1&unityBloom=0` | 只关闭 Bloom，用于隔离 Bloom 对 HDR/透明边缘的影响。 |
| `unityLiftGammaGain` | `?unityPostDebug=1&unityLiftGammaGain=0` | 只关闭 Lift/Gamma/Gain，用于隔离色彩校正影响。 |
| `cardDebug` | `?cardDebug=3` | 卡牌 shader 诊断模式（`0` 关闭，`1–36` 为常规 stage 隔离，`60–64` 为 RefPattern 诊断）。 |

`verify` 是 Playwright 验证脚本使用的运行标记，不参与 runtime debug 逻辑。

## 常用排查配方

运行 `npm run dev` 后，打开[带日志的光栅卡详情](http://localhost:5173/?debug#/lenticular_card/apet-75-print)查看加载过程。换图和固定角度检查可在 [Embed SDK 演练场](http://localhost:5173/embed-demo.html?preset=demo-apet-75-print)进行，详见[光栅卡说明](../categories/lenticular-card/README.md#嵌入与换图)。

查看运行时日志：

```text
?debug#/batchi/pukd1-3
```

对比完全无 Unity 后处理但仍保留 Linear Color Space resolve：

```text
?debug&unityPostDebug=1&unityPost=0#/acrylic/wts1-acrylic-1
```

只隔离 Bloom：

```text
?debug&unityPostDebug=1&unityBloom=0#/instant_film/atr1-6
```

## 维护要求

新增或修改 debug 参数时必须同步更新：

1. `options.ts` 的 `DEBUG_QUERY_PARAMS` 和对应 parser。
2. 本 README 的 URL 参数表和常用排查配方。
3. `scripts/check-debug-docs.cjs` 的检查结果。

提交前运行：

```bash
npm.cmd run docs:debug:check
npm.cmd exec tsc -- --noEmit
npm.cmd run build
```
