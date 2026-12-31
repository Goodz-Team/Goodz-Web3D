import { sheetGeometry } from "../apet/geometry";
import { PRINT_75 } from "./profile";

export const PRINT_PAPER = { thickness: 0.20, bevel: 0.025 } as const;

/** 纸芯背面沿 -X 展开，移除柱镜后两面都能正向查看交错印版。 */
export function printPaperGeometry() {
  const { width, height, corner } = PRINT_75;
  const { thickness, bevel } = PRINT_PAPER;
  const rear: number[] = [];
  const data = sheetGeometry(width, height, thickness, corner, bevel, rear);
  for (const i of new Set(rear)) data.uvs[2 * i] = 1 - data.uvs[2 * i];
  data.indices.push(...rear);
  return data;
}
