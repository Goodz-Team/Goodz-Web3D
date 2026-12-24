export const ACRYLIC_COLOR_FRAGMENT_COMMON = `
const vec3 LUMA = vec3(0.2126729, 0.7151522, 0.072175);
vec3 srgbToLinear(vec3 color) {
  vec3 c = max(color, vec3(0.0));
  vec3 lo = c / 12.92;
  vec3 hi = pow((c + vec3(0.055)) / 1.055, vec3(2.4));
  return mix(lo, hi, step(vec3(0.04045), c));
}
vec3 linearToSrgb(vec3 color) {
  vec3 c = max(color, vec3(0.0));
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), c));
}
vec3 saturateColor(vec3 color, float amount) {
  float gray = dot(color, LUMA);
  return mix(vec3(gray), color, amount);
}
vec3 unpackUnityNormal(vec4 packedNormal, float scaleValue) {
  packedNormal.w *= packedNormal.x;
  vec3 normalSample;
  normalSample.xy = packedNormal.wy * 2.0 - 1.0;
  normalSample.z = sqrt(max(1.0e-16, 1.0 - clamp(dot(normalSample.xy, normalSample.xy), 0.0, 1.0)));
  normalSample.xy *= scaleValue;
  normalSample.z = mix(1.0, normalSample.z, clamp(abs(scaleValue), 0.0, 1.0));
  return normalSample;
}`;
