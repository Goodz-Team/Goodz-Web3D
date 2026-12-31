import { angleSignalForDegrees } from "../../rendering/viewAngleFrame";

// 阈值用角度，条纹频率用卡面宽度内的周期数，衰减范围用实际渲染像素。
export const LENTICULAR_PRESET = {
  switchAngle: 12,
  refractiveIndex: 1.49,
  // 长度以单道柱镜间距为单位。半径与实验台 0.29 mm / 0.375 mm 相同。
  lensRadius: 0.29 / 0.375,
  ridgeCount: 240,
  // 印刷层的有效孔径与光斑半径。有限开口限制球差，避免端点串图。
  aperture: 0.112,
  spotRadius: 0.096,
  perspectiveFactor: 0.016,
  // 每道投影小于两像素时只保留全周期反射。充分放大后直接采样圆弧。
  ridgeFadeStart: 2,
  ridgeFadeEnd: 3.2,
  refractionStrength: 0.52,
  // 两个方向的高光宽度及场景低强度光源的材质曝光。
  roughness: 0.17,
  axialRoughness: 0.235,
  lightExposure: 27,
  reflectionStrength: 0.46,
  // 柱镜膜上的细纹只扰动受光法线，印刷层使用原始 UV。
  grainStrength: 0.34,
  coatRoughness: 0.068,
  coatStrength: 0.70,
  ambientFill: 0.24
};

// 正视时焦点在中央，临界角的主光线落在距中心 1/4 周期的油墨分界。
export function lenticularLensDepth(switchAngle: number, refractiveIndex: number) {
  const sinInside = angleSignalForDegrees(switchAngle) / refractiveIndex;
  return 0.25 * Math.sqrt(1 - sinInside * sinInside) / sinInside;
}
