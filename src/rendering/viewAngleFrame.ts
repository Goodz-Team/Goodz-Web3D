type Vec3 = readonly [number, number, number];

/** 将正面左右各 90° 范围内的角度阈值转换为选帧用的有符号正弦值。 */
export function angleSignalForDegrees(degrees: number): number {
  return Math.sin((degrees * Math.PI) / 180);
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/**
 * 下方 GLSL 的 CPU 参考计算。输入为同一空间内未归一化的「中心/片元位置 - 相机位置」，
 * tangent 取物体稳定的横轴。parallax 从 0 到 1 控制逐像素视差，保留符号供各品类选帧。
 * 统一以相机到中心的距离归一化，避免俯仰引起的片元距离变化推动换图边界。
 */
export function viewAngleSignal(eyeToCenter: Vec3, eyeToPixel: Vec3, tangent: Vec3, parallax: number): number {
  const alongCenter = dot(eyeToCenter, tangent);
  const alongPixel = dot(eyeToPixel, tangent);
  const along = alongCenter + (alongPixel - alongCenter) * Math.min(1, Math.max(0, parallax));
  const scale = Math.max(Math.hypot(...eyeToCenter), 1e-6) * Math.max(Math.hypot(...tangent), 1e-6);
  return Math.min(1, Math.max(-1, along / scale));
}

/** 两个阈值重合时直接切帧，避免 smoothstep 的未定义行为。 */
export function frameBlend(value: number, low: number, high: number): number {
  if (high <= low) return value < low ? 0 : 1;
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
}

export const VIEW_ANGLE_FRAME_GLSL = `
float viewAngleSignal(vec3 eyeToCenter, vec3 eyeToPixel, vec3 tangent, float parallax) {
  vec3 axis = tangent / max(length(tangent), 1e-6);
  vec3 ray = mix(eyeToCenter, eyeToPixel, clamp(parallax, 0.0, 1.0));
  return clamp(dot(ray, axis) / max(length(eyeToCenter), 1e-6), -1.0, 1.0);
}

float frameBlend(float value, float low, float high) {
  if (high <= low) return step(low, value);
  return smoothstep(low, high, value);
}
`;
