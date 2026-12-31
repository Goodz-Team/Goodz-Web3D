import { APET_CLEAR, APET_SIZE } from "../apet/profile";
import { LENTICULAR_CONFIG } from "../config";

const lpi = LENTICULAR_CONFIG.lensLpi;
const pitch = 25.4 / lpi;
// 近轴平行光在平背附近聚焦的初值，单位 mm。实际曲率仍待实物测量。
const { thickness, ior } = APET_CLEAR;
const radius = thickness * (ior - 1) / ior;
const sag = radius - Math.sqrt(radius * radius - (pitch / 2) ** 2);

/** 厚度从平背量到峰顶。按实际节距裁边，卡宽不必是节距的整数倍。 */
export const LENS_75 = Object.freeze({ ...APET_SIZE, ...APET_CLEAR, lpi, pitch, radius, sag });

// 成品与裸底图共用竖向外形。单独展示的透明样片仍按原方向摆放。
export const PRINT_75 = Object.freeze({ ...LENS_75, width: LENS_75.height, height: LENS_75.width });
