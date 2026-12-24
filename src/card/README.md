# card

Unity `LYP_FX/Card` shader 端口。和 `src/cardbag/` 平行存在：`cardbag/` 端口对应 `LYP_FX/CardBag`（场景化光照），`card/` 端口对应 `LYP_FX/Card`（Unlit，所有视觉高光由 cubemap + ramp + Fresnel 模拟）。

本目录只服务于 `categories/card/` 的 Face 和 Back 槽；Mid 槽使用 `LYP_FX/CardBag`，继续走 `src/cardbag/`。

## 主要文件

- `constants.ts`：`UNITY_CARD_ATTRIBUTES` / `UNITY_CARD_UNIFORMS` / `UNITY_CARD_SAMPLERS`，Babylon `ShaderMaterial` 的声明列表。每条 uniform/sampler 名称必须与 GLSL 一致。
- `types.ts`：`CardSurfaceConfig`、`CardMaterialAssets`、`CardMaterialSystemOptions` 与 `CardMaterialSystem`。
- `shaders.ts`：24 stage 的 GLSL 实现，按 stage 注释分段。
- `materialUniforms.ts`：将 `CardSurfaceConfig` 写入 `ShaderMaterial` uniform。
- `materialSystem.ts`：`createUnityCardMaterialSystem(scene, slots)` 工厂，按 mesh 子材质名（`CardFace` / `CardBack`）重新绑定。
- `index.ts`：对外 re-export。

## 维护原则

修改材质或 shader 时先核对参数与 GLSL 数学，保持 Linear Color Space，不做随意的视觉补偿。详细说明见 [unityMaterialPort.md](./unityMaterialPort.md)。
