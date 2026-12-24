# categories/acrylic/keyring

亚克力钥匙链 transform 修正模块。`keyringTransforms.ts` 负责在材质系统接管前覆盖 `Keyring_001*` 的本地坐标、旋转和缩放。

`Acrylic_ChouKa.unity` 实例化的是 `Pre_Keyring_002.prefab`，链条扣数值以 prefab 中的 `m_LocalRotation` quaternion 为准，并保留 `m_LocalEulerAnglesHint` 作为 Inspector 对照记录。主环 `Keyring_001` 的 Transform quaternion 是 identity，但其 MeshFilter 指向 `Mod_Keyring_001.fbx` 内的 `Keyring_001` 网格；Web 运行时只补齐这层 mesh-space 缺口角度，不改变主环平面姿态。

钥匙链材质仍走 CardBag shader，不在这里实现新的五金 shader。
