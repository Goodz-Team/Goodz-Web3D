import type { ImageCubemapMapping } from "./types";

const CROSS_POSITIONS = [[2, 1], [0, 1], [1, 0], [1, 2], [1, 1], [3, 1]] as const;
const BYTE_TO_UNIT = Float64Array.from({ length: 256 }, (_, byte) => byte / 255);
const SRGB_TO_LINEAR = Float64Array.from({ length: 256 }, (_, byte) => {
  const value = byte / 255;
  return value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
});

export function validateCubemapImageLayout(width: number, height: number, mapping: ImageCubemapMapping) {
  if (mapping === "crossHorizontal" && (width % 4 !== 0 || height % 3 !== 0 || width / 4 !== height / 3)) {
    throw new Error(`Expected a 4x3 square-face cross cubemap, got ${width}x${height}`);
  }
}

export function convertCubemapImageFace(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  faceIndex: number,
  faceSize: number,
  mapping: ImageCubemapMapping,
  decodeSrgb: boolean,
  floatUpload: boolean,
  flipV = false
): Uint8Array | Float32Array {
  const face = floatUpload ? new Float32Array(faceSize * faceSize * 4) : new Uint8Array(faceSize * faceSize * 4);
  const sourceSize = mapping === "crossHorizontal" ? width / 4 : Math.min(width, height);
  const [column, row] = mapping === "crossHorizontal" ? CROSS_POSITIONS[faceIndex] : [0, 0];
  const flipRow = flipV && faceIndex !== 2 && faceIndex !== 3;
  for (let y = 0; y < faceSize; y++) {
    for (let x = 0; x < faceSize; x++) {
      let sx: number;
      let sy: number;
      if (mapping === "equirectangular") {
        const u = 2 * (x + 0.5) / faceSize - 1;
        const v = 2 * (y + 0.5) / faceSize - 1;
        let dx: number; let dy: number; let dz: number;
        switch (faceIndex) {
          case 0: dx = 1; dy = -v; dz = -u; break;
          case 1: dx = -1; dy = -v; dz = u; break;
          case 2: dx = u; dy = 1; dz = v; break;
          case 3: dx = u; dy = -1; dz = -v; break;
          case 4: dx = u; dy = -v; dz = 1; break;
          default: dx = -u; dy = -v; dz = -1; break;
        }
        const length = Math.hypot(dx, dy, dz);
        const eu = ((Math.atan2(dx, dz) / (Math.PI * 2) + 0.5) % 1 + 1) % 1;
        sx = eu * width - 0.5;
        sy = (0.5 - Math.asin(dy / length) / Math.PI) * height - 0.5;
      } else {
        // Unity 非 cross 的单面源图取左上正方形，不能读取被裁掉的矩形区域。
        sx = Math.max(0, Math.min(sourceSize - 1, (x + 0.5) * sourceSize / faceSize - 0.5));
        sy = Math.max(0, Math.min(sourceSize - 1, (y + 0.5) * sourceSize / faceSize - 0.5));
      }
      const sampleWidth = mapping === "equirectangular" ? width : sourceSize;
      const sampleHeight = mapping === "equirectangular" ? height : sourceSize;
      const px = mapping === "equirectangular" ? ((sx % width) + width) % width : sx;
      const py = Math.max(0, Math.min(sampleHeight - 1, sy));
      const x0 = Math.floor(px); const y0 = Math.floor(py);
      const x1 = mapping === "equirectangular" ? (x0 + 1) % sampleWidth : Math.min(x0 + 1, sampleWidth - 1);
      const y1 = Math.min(y0 + 1, sampleHeight - 1);
      const tx = px - x0; const ty = py - y0;
      const top = ((row * sourceSize + y0) * width + column * sourceSize) * 4;
      const bottom = ((row * sourceSize + y1) * width + column * sourceSize) * 4;
      const i00 = top + x0 * 4; const i10 = top + x1 * 4;
      const i01 = bottom + x0 * 4; const i11 = bottom + x1 * 4;
      const w00 = (1 - tx) * (1 - ty); const w10 = tx * (1 - ty);
      const w01 = (1 - tx) * ty; const w11 = tx * ty;
      const target = ((flipRow ? faceSize - 1 - y : y) * faceSize + x) * 4;
      for (let channel = 0; channel < 4; channel++) {
        // Linear workflow：先解码各采样点，再在线性空间插值；alpha 不解码。
        const values = decodeSrgb && channel !== 3 ? SRGB_TO_LINEAR : BYTE_TO_UNIT;
        const value = values[source[i00 + channel]] * w00 + values[source[i10 + channel]] * w10
          + values[source[i01 + channel]] * w01 + values[source[i11 + channel]] * w11;
        face[target + channel] = floatUpload ? value : Math.round(value * 255);
      }
    }
  }
  return face;
}
