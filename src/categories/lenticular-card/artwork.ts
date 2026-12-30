/** 在原图上取能覆盖卡面的最大等比区域。两帧和交错印版共用同一取景，UV 左上为原点。 */
export function artworkWindow(width: number, height: number, aspect: number, centerY = 0.5) {
  const sourceAspect = width / height;
  const w = Math.min(1, aspect / sourceAspect);
  const h = Math.min(1, sourceAspect / aspect);
  const y = Math.max(0, Math.min(1 - h, centerY - h / 2));
  return { x: (1 - w) / 2, y, width: w, height: h };
}
