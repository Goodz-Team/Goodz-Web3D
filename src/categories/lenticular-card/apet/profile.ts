/** 横版卡片的外轮廓，单位 mm。 */
export const APET_SIZE = Object.freeze({ width: 88, height: 63.5, corner: 2.1 });

/** 片材几何用 mm，吸收系数用 mm⁻¹。粗糙度为 GGX 的 α，微观斜率与吸收为预览估值。 */
export const APET_CLEAR = Object.freeze({
  thickness: 0.65, bevel: 0.045, ior: 1.57,
  roughness: 0.046, edgeRoughness: 0.20, normalStrength: 0.061, absorption: 0.011
});

export type ApetProfile = { [K in keyof typeof APET_CLEAR]: number };

export function resolveApetProfile(values: Partial<ApetProfile> = {}): ApetProfile {
  const p = { ...APET_CLEAR, ...values };
  if (!Object.values(p).every(Number.isFinite) || p.ior <= 1 || p.thickness <= 2 * p.bevel ||
      p.bevel <= 0 || p.absorption < 0 || p.normalStrength < 0 ||
      p.roughness <= 0 || p.roughness > 1 || p.edgeRoughness <= 0 || p.edgeRoughness > 1) {
    throw new RangeError("APET 光学参数或厚度超出有效范围");
  }
  return p;
}
