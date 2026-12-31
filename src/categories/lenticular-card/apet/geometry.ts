const CORNER_STEPS = 16;
const BEVEL_STEPS = 6;

/** 圆角片材，尺寸和两种圆角半径均以 mm 计。原点在片材中心，正面朝 +Z。 */
export function sheetGeometry(
  width: number, height: number, thickness: number, radius: number, bevel: number,
  backIndices?: number[]
) {
  if (![width, height, thickness, radius, bevel].every(Number.isFinite) ||
      bevel <= 0 || 2 * bevel >= thickness || bevel >= radius || 2 * radius >= Math.min(width, height)) {
    throw new RangeError("片材须满足 0 < 倒圆半径 < 厚度/2，且倒圆半径 < 外轮廓圆角半径 < 短边/2");
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  function vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number) {
    const index = positions.length / 3;
    positions.push(x, y, z);
    normals.push(nx, ny, nz);
    // 所有环使用同一平面投影，倒圆处不拉伸或重排印刷条纹。
    uvs.push(0.5 + x / width, 0.5 - y / height);
    return index;
  }

  // 从右上角开始逆时针绕一圈。各截面的圆角共用圆心和径向，直边与圆角相切。
  const dx = width / 2 - radius;
  const dy = height / 2 - radius;
  const outline = [];
  for (let corner = 0; corner < 4; corner++) {
    const cx = corner === 0 || corner === 3 ? dx : -dx;
    const cy = corner < 2 ? dy : -dy;
    for (let i = 0; i <= CORNER_STEPS; i++) {
      const angle = (corner + i / CORNER_STEPS) * Math.PI / 2;
      outline.push({ cx, cy, nx: Math.cos(angle), ny: Math.sin(angle) });
    }
  }

  // 沿厚度依次生成背面倒圆、直侧壁、正面倒圆。环之间共享顶点和解析法线。
  const count = outline.length;
  const half = thickness / 2;
  for (const side of [-1, 1]) {
    for (let i = 0; i <= BEVEL_STEPS; i++) {
      const step = side < 0 ? BEVEL_STEPS - i : i;
      const angle = step * Math.PI / (2 * BEVEL_STEPS);
      const radial = step === BEVEL_STEPS ? 0 : Math.cos(angle);
      const axial = Math.sin(angle);
      const r = radius - bevel * (1 - radial);
      const z = side * (half - bevel * (1 - axial));
      const ring = positions.length / 3;
      for (const { cx, cy, nx, ny } of outline) {
        vertex(cx + r * nx, cy + r * ny, z, radial * nx, radial * ny, side * axial);
      }
      if (ring === 0) continue;
      for (let j = 0; j < count; j++) {
        const a = ring + j;
        const b = ring + (j + 1) % count;
        indices.push(a - count, b - count, a, b - count, b, a);
      }
    }
  }

  // 两个平面直接复用首尾环。三角形从外侧看均为逆时针。
  const frontRing = positions.length / 3 - count;
  const back = vertex(0, 0, -half, 0, 0, -1);
  const front = vertex(0, 0, half, 0, 0, 1);
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count;
    (backIndices ?? indices).push(back, next, i);
    indices.push(front, frontRing + i, frontRing + next);
  }
  return { positions, normals, uvs, indices };
}
