# 实时阴影说明

本文记录 CardBag 系列实时 directional shadow map 的实现边界，采用 Linear Color Space 与实时 shadow map，不用贴图假阴影替代。

## 核心映射

| 概念 | Babylon 实现 |
| --- | --- |
| 主方向光 | `unity-directional-key` + `ShadowGenerator`（`UNITY_SHADOWS.mainDirectional`） |
| 辅方向光 | `unity-directional-violet` + `ShadowGenerator`（`UNITY_SHADOWS.additionalDirectional`） |
| 点光源 | 只保留灯光对象，不创建 shadow map |
| 投射阴影 | `registerMeshes()` 按 `shouldCastMesh` 添加 caster |
| 接收阴影 | 自定义 shader 通过 shadow uniforms 与 shadow map 采样计算 |

## 代码职责

- `config/unityScene.ts`：集中维护 `UNITY_SHADOWS` 参数与 WebGL 校准量。
- `rendering/unityShadows.ts`：创建并更新两个 Babylon `ShadowGenerator`（贴图尺寸、bias、软阴影采样半径、投影矩阵和 mesh 注册）。
- `rendering/unityShadowMaterial.ts`：统一管理 `directionalKey*` / `directionalViolet*` uniform 与 sampler 绑定。
- `cardbag/materialSystem.ts`：在 CardBag GLSL 中完成 shadow map 采样与光照混合。

## 调参约束

- 优先调整 `config/unityScene.ts` 中的 `UNITY_SHADOWS`，避免在 shader 中散落常量。
- `babylonBias` / `babylonNormalBias` 用于消除 WebGL shadow acne；`minimumVisibility` 用于防止背面在低光下被压黑。
- iOS WebKit 安全模式下跳过实时阴影以降低移动端显存压力。
