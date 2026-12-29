"""Generic asset packer for Plique-à-jour (空窗珐琅) stained-glass metal badges.

Supports TWO input modes:
  1. Standalone reference HTML (`--html <Plique-a-jour-360.html>` — default)
  2. Standalone artist-exported textures via `--config <badge.json>` specifying:
     - `textures`: `{ ink, front, back, data, glass, contour?, thumbnail? }`
     - `outputPrefix` / `outputDir`
     - `uvSpan`: `[width, height]` in badge units
     - `unitsPerBlenderUnit`, `halfThickness`, `bevelRadius`, `heightDecode`, `windowPlanes`
     - `clutches`: `[{ x, y, radius, angle }]` (0..4 moulded rubber clutches)

Automatically performs:
  - General sub-pixel Marching Squares outer silhouette contour extraction (works for ANY
    closed badge shape: circle, shield, crest, star, Gothic arch, irregular die-cut)
  - Automatic connected-component detection of raised 3D bosses/embossings (`z_front > z_shell`)
  - Watertight `ENBP` v1 static mesh generation (beveled outer rim + front POM shell +
    true 3D raised bosses + back POM shell + 0..4 watertight SDF rubber pin clutches)
  - Channel-independent POT lossless WebP packing (`exact=True`, `<= 2048px`)

Run:
  python scripts/pack-plique-a-jour-assets.py [sourceHtmlPath]
  python scripts/pack-plique-a-jour-assets.py --config path/to/badge-config.json
"""

from __future__ import annotations

import argparse
import base64
import io
import json
import math
import re
import struct
import time
from collections import defaultdict
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image
from scipy.ndimage import label, map_coordinates
from scipy.spatial import Delaunay

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SOURCE_HTML = Path(r"D:\workspace\codex\p\2026-12-29\360\outputs\Plique-a-jour-360.html")
DEFAULT_OUT_DIR = ROOT / "public" / "assets" / "demo" / "enamel-pin"

BROOCH_CENTER_Z_OFFSET = 0.305
POS_SCALE = 12500.0

DEFAULT_CONFIG: dict[str, Any] = {
    "outputPrefix": "plique-a-jour",
    "outputDir": str(DEFAULT_OUT_DIR),
    "unitsPerBlenderUnit": 165.0,
    "uvSpan": [520.0, 740.0],
    "halfThickness": 10.0,
    "bevelRadius": 1.98,
    "contourScale": 20.4,
    "heightDecode": [255.0 / 13.75, -5.0],
    "windowPlanes": [6.5, 11.79],
    "reliefBounds": [9.2, -6.2],
    "frontRimZ": 12.85,
    "frontShellZ": 13.58,
    "backRimZ": -10.02,
    "contourSegments": 244,
    "clutches": [
        {"x": 0.0, "y": 288.0, "radius": 43.0, "angle": -0.13},
        {"x": 0.0, "y": -51.0, "radius": 43.0, "angle": 0.21},
    ],
}


# ---------------------------------------------------------------------------
# 1. Input loading & channel-independent POT lossless WebP packing
# ---------------------------------------------------------------------------
def extract_embedded_html_assets(html_path: Path):
    html = html_path.read_text(encoding="utf-8")
    m_files = re.search(r"const files=\[(.*?)\];", html, re.S)
    if not m_files:
        raise RuntimeError(f"Could not find embedded texture array in {html_path}")
    urls = re.findall(r'"(data:image/[^;]+;base64,[^"]+)"', m_files.group(1))
    if len(urls) != 5:
        raise RuntimeError(f"Expected 5 embedded textures (tex0..tex4), found {len(urls)}")

    textures = []
    for u in urls:
        raw = base64.b64decode(u.split(",", 1)[1])
        textures.append(np.array(Image.open(io.BytesIO(raw)), dtype=np.uint8))

    m_sprites = re.search(r'<script id="sprites" type="text/plain">(.*?)</script>', html, re.S)
    sprites = m_sprites.group(1).strip().split("|") if m_sprites else []
    thumb_rgba = None
    if sprites:
        lit_idx = 72 if len(sprites) > 72 else 0
        thumb_rgba = Image.open(io.BytesIO(base64.b64decode(sprites[lit_idx]))).convert("RGBA")

    return {
        "ink": textures[0][:, :, :3],
        "contour": textures[0][:, :, 3],
        "front": textures[1],
        "back": textures[2],
        "data": textures[3][:, :, :3],
        "glass": textures[4],
        "thumb_rgba": thumb_rgba,
    }


def load_standalone_texture_assets(tex_cfg: dict[str, str], base_dir: Path):
    def read_img(key: str, mode: str) -> np.ndarray:
        p = Path(tex_cfg[key])
        if not p.is_absolute():
            p = base_dir / p
        return np.array(Image.open(p).convert(mode), dtype=np.uint8)

    ink_rgba = read_img("ink", "RGBA")
    if "contour" in tex_cfg and tex_cfg["contour"]:
        contour = read_img("contour", "L")
    else:
        contour = ink_rgba[:, :, 3]

    thumb_rgba = None
    if "thumbnail" in tex_cfg and tex_cfg["thumbnail"]:
        tp = Path(tex_cfg["thumbnail"])
        if not tp.is_absolute():
            tp = base_dir / tp
        thumb_rgba = Image.open(tp).convert("RGBA")

    return {
        "ink": ink_rgba[:, :, :3],
        "contour": contour,
        "front": read_img("front", "RGBA"),
        "back": read_img("back", "RGBA"),
        "data": read_img("data", "RGB"),
        "glass": read_img("glass", "RGBA"),
        "thumb_rgba": thumb_rgba,
    }


def resample_channels_unpremultiplied(
    arr: np.ndarray,
    out_w: int,
    out_h: int,
    resample: Image.Resampling = Image.Resampling.BILINEAR,
) -> np.ndarray:
    """Resize each channel independently in 8-bit grayscale so Pillow NEVER premultiplies RGB by Alpha."""
    chans = []
    for c in range(arr.shape[2]):
        ch = Image.fromarray(arr[:, :, c], mode="L").resize((out_w, out_h), resample)
        chans.append(np.array(ch, dtype=np.uint8))
    return np.stack(chans, axis=-1)


def renorm_coat_xy(arr: np.ndarray) -> np.ndarray:
    """Keep resampled RG normal xy inside the unit disk so decode() never clips."""
    out = arr.copy()
    vx = (out[:, :, 0].astype(np.float32) - 128.0) / 127.0
    vy = (out[:, :, 1].astype(np.float32) - 128.0) / 127.0
    r2 = vx * vx + vy * vy
    over = r2 > 0.992
    if np.any(over):
        s = np.sqrt(0.992 / r2[over])
        vx[over] *= s
        vy[over] *= s
        out[:, :, 0] = np.clip(np.rint(vx * 127.0 + 128.0), 0, 255).astype(np.uint8)
        out[:, :, 1] = np.clip(np.rint(vy * 127.0 + 128.0), 0, 255).astype(np.uint8)
    return out


def save_lossless_webp(arr: np.ndarray, path: Path, mode: str) -> None:
    im = Image.fromarray(arr, mode=mode)
    # exact=True guarantees libwebp preserves RGB values verbatim across all alpha levels
    im.save(path, format="WEBP", lossless=True, exact=True, method=4)
    print(f"Saved {path.name}: {im.size[0]}x{im.size[1]} {mode} ({path.stat().st_size / 1024:.1f} KB)")


def pack_textures(assets: dict[str, Any], out_dir: Path, prefix: str) -> None:
    ink = resample_channels_unpremultiplied(assets["ink"], 1024, 2048, Image.Resampling.LANCZOS)
    save_lossless_webp(ink, out_dir / f"{prefix}-ink.webp", "RGB")

    front = renorm_coat_xy(resample_channels_unpremultiplied(assets["front"], 1024, 2048, Image.Resampling.BILINEAR))
    save_lossless_webp(front, out_dir / f"{prefix}-front.webp", "RGBA")

    back = renorm_coat_xy(resample_channels_unpremultiplied(assets["back"], 1024, 2048, Image.Resampling.BILINEAR))
    save_lossless_webp(back, out_dir / f"{prefix}-back.webp", "RGBA")

    data_rgb = resample_channels_unpremultiplied(assets["data"], 1024, 2048, Image.Resampling.BILINEAR)
    save_lossless_webp(data_rgb, out_dir / f"{prefix}-data.webp", "RGB")

    glass = resample_channels_unpremultiplied(assets["glass"], 512, 1024, Image.Resampling.BILINEAR)
    save_lossless_webp(glass, out_dir / f"{prefix}-glass.webp", "RGBA")

    thumb_rgba = assets.get("thumb_rgba")
    if thumb_rgba is not None:
        thumb_size = 384
        bg = np.zeros((thumb_size, thumb_size, 3), dtype=np.float32)
        yy, xx = np.mgrid[0:thumb_size, 0:thumb_size]
        u = (xx + 0.5) / thumb_size - 0.5
        v = (yy + 0.5) / thumb_size - 0.5
        rad = np.hypot(u * 0.9, v + 0.04)
        glow = np.exp(-5.2 * rad * rad)
        bg[:, :, 0] = 10.0 + 36.0 * glow
        bg[:, :, 1] = 14.0 + 44.0 * glow
        bg[:, :, 2] = 22.0 + 58.0 * glow
        canvas = Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8), mode="RGB").convert("RGBA")

        scale = min((thumb_size * 0.86) / thumb_rgba.width, (thumb_size * 0.86) / thumb_rgba.height)
        target_w = max(1, int(round(thumb_rgba.width * scale)))
        target_h = max(1, int(round(thumb_rgba.height * scale)))
        sp_resized = thumb_rgba.resize((target_w, target_h), Image.Resampling.LANCZOS)
        canvas.alpha_composite(sp_resized, ((thumb_size - target_w) // 2, (thumb_size - target_h) // 2))
        thumb_path = out_dir / f"{prefix}-thumb.png"
        canvas.convert("RGB").save(thumb_path, format="PNG", optimize=True)
        print(f"Saved {thumb_path.name}: {thumb_size}x{thumb_size} ({thumb_path.stat().st_size / 1024:.1f} KB)")


# ---------------------------------------------------------------------------
# 2. Generic Field Samplers & General Marching Squares Silhouette Extractor
# ---------------------------------------------------------------------------
class BadgeFields:
    def __init__(self, contour_u8: np.ndarray, front_rgba: np.ndarray, cfg: dict[str, Any]):
        self.h, self.w = contour_u8.shape[:2]
        self.span_x = float(cfg["uvSpan"][0])
        self.span_y = float(cfg["uvSpan"][1])
        self.half_thick = float(cfg["halfThickness"])
        h_scale, h_off = float(cfg["heightDecode"][0]), float(cfg["heightDecode"][1])
        c_scale = float(cfg["contourScale"])
        self.contour_grid = (contour_u8.astype(np.float64) / 255.0 - 0.5) * c_scale
        self.z_front_grid = self.half_thick + (front_rgba[:, :, 3].astype(np.float64) / 255.0) * h_scale + h_off
        self.front_nx_grid = (front_rgba[:, :, 0].astype(np.float64) - 128.0) / 127.0
        self.front_ny_grid = (front_rgba[:, :, 1].astype(np.float64) - 128.0) / 127.0

    def _px_py_to_rc(self, px, py):
        u = np.atleast_1d(np.asarray(px, dtype=np.float64)) / self.span_x + 0.5
        v = 0.5 - np.atleast_1d(np.asarray(py, dtype=np.float64)) / self.span_y
        col = u * self.w - 0.5
        row = v * self.h - 0.5
        return row, col

    def sample_contour(self, px, py) -> np.ndarray:
        row, col = self._px_py_to_rc(px, py)
        res = map_coordinates(self.contour_grid, [row, col], order=1, mode="nearest")
        return res[0] if np.ndim(px) == 0 and np.ndim(py) == 0 else res

    def sample_z_front(self, px, py) -> np.ndarray:
        row, col = self._px_py_to_rc(px, py)
        res = map_coordinates(self.z_front_grid, [row, col], order=1, mode="nearest")
        return res[0] if np.ndim(px) == 0 and np.ndim(py) == 0 else res

    def sample_front_normal(self, px, py) -> np.ndarray:
        row, col = self._px_py_to_rc(px, py)
        nx = map_coordinates(self.front_nx_grid, [row, col], order=1, mode="nearest")
        ny = map_coordinates(self.front_ny_grid, [row, col], order=1, mode="nearest")
        nz = np.sqrt(np.maximum(0.006, 1.0 - nx * nx - ny * ny))
        n = np.stack([nx, ny, nz], axis=-1)
        n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-12)
        return n

    def contour_grad(self, px: np.ndarray, py: np.ndarray, eps: float = 0.8) -> np.ndarray:
        gx = self.sample_contour(px + eps, py) - self.sample_contour(px - eps, py)
        gy = self.sample_contour(px, py + eps) - self.sample_contour(px, py - eps)
        g = np.stack([gx, gy], axis=-1)
        g /= np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-12)
        return g


def extract_general_contour_loop(fields: BadgeFields, target_points: int = 244) -> np.ndarray:
    """Extract the largest closed 0-isosurface polygon of contour(px, py) = 0 via Marching Squares,
    preserve sharp geometric corners, resample uniformly by arc length, and refine onto contour = 0."""
    # Evaluate on a clean 260-wide grid for fast, sub-pixel Marching Squares
    gw = 260
    gh = max(120, int(round(gw * (fields.span_y / fields.span_x))))
    xs = np.linspace(-0.5 * fields.span_x, 0.5 * fields.span_x, gw)
    ys = np.linspace(-0.5 * fields.span_y, 0.5 * fields.span_y, gh)
    xx, yy = np.meshgrid(xs, ys)
    grid = fields.sample_contour(xx.ravel(), yy.ravel()).reshape(gh, gw)

    # Marching Squares lookup for segments connecting cell edges:
    # edges: 0=bottom(0-1), 1=right(1-2), 2=top(2-3), 3=left(3-0)
    ms_table = {
        1: [(3, 0)],
        2: [(0, 1)],
        3: [(3, 1)],
        4: [(1, 2)],
        5: [(3, 2), (0, 1)],
        6: [(0, 2)],
        7: [(3, 2)],
        8: [(2, 3)],
        9: [(2, 0)],
        10: [(0, 3), (1, 2)],
        11: [(2, 1)],
        12: [(1, 3)],
        13: [(1, 0)],
        14: [(0, 3)],
    }

    edge_verts: dict[tuple[str, int, int], tuple[float, float]] = {}

    def get_edge_pt(r: int, c: int, e: int) -> tuple[str, int, int]:
        if e == 0:
            key = ("h", r, c)
            if key not in edge_verts:
                v0, v1 = grid[r, c], grid[r, c + 1]
                t = v0 / (v0 - v1 + 1e-30)
                edge_verts[key] = (xs[c] + t * (xs[c + 1] - xs[c]), ys[r])
            return key
        if e == 2:
            key = ("h", r + 1, c)
            if key not in edge_verts:
                v0, v1 = grid[r + 1, c], grid[r + 1, c + 1]
                t = v0 / (v0 - v1 + 1e-30)
                edge_verts[key] = (xs[c] + t * (xs[c + 1] - xs[c]), ys[r + 1])
            return key
        if e == 3:
            key = ("v", r, c)
            if key not in edge_verts:
                v0, v1 = grid[r, c], grid[r + 1, c]
                t = v0 / (v0 - v1 + 1e-30)
                edge_verts[key] = (xs[c], ys[r] + t * (ys[r + 1] - ys[r]))
            return key
        key = ("v", r, c + 1)
        if key not in edge_verts:
            v0, v1 = grid[r, c + 1], grid[r + 1, c + 1]
            t = v0 / (v0 - v1 + 1e-30)
            edge_verts[key] = (xs[c + 1], ys[r] + t * (ys[r + 1] - ys[r]))
        return key

    adj: dict[tuple[str, int, int], list[tuple[str, int, int]]] = defaultdict(list)
    for r in range(gh - 1):
        for c in range(gw - 1):
            v0 = grid[r, c] < 0.0
            v1 = grid[r, c + 1] < 0.0
            v2 = grid[r + 1, c + 1] < 0.0
            v3 = grid[r + 1, c] < 0.0
            code = int(v0) | (int(v1) << 1) | (int(v2) << 2) | (int(v3) << 3)
            if code == 0 or code == 15:
                continue
            for e0, e1 in ms_table[code]:
                k0 = get_edge_pt(r, c, e0)
                k1 = get_edge_pt(r, c, e1)
                adj[k0].append(k1)
                adj[k1].append(k0)

    # Trace closed loops and select the longest outer perimeter loop
    visited = set()
    best_loop: list[tuple[float, float]] = []
    for start in adj:
        if start in visited:
            continue
        loop_keys = [start]
        visited.add(start)
        cur = start
        prev = None
        while True:
            nxt = None
            for nb in adj[cur]:
                if nb != prev and nb not in visited:
                    nxt = nb
                    break
            if nxt is None:
                break
            visited.add(nxt)
            loop_keys.append(nxt)
            prev, cur = cur, nxt
        if len(loop_keys) > len(best_loop):
            best_loop = [edge_verts[k] for k in loop_keys]

    if len(best_loop) < 16:
        raise RuntimeError("Failed to extract closed outer contour loop from contour SDF")

    raw = np.array(best_loop, dtype=np.float64)
    # Ensure CCW winding
    area2 = np.sum(raw[:, 0] * np.roll(raw[:, 1], -1) - np.roll(raw[:, 0], -1) * raw[:, 1])
    if area2 < 0:
        raw = raw[::-1].copy()

    # Detect sharp geometric corners (> 32 deg turn over a 6-unit window) to anchor them verbatim
    closed = np.vstack([raw, raw[0:1]])
    seg_len = np.hypot(np.diff(closed[:, 0]), np.diff(closed[:, 1]))
    s = np.concatenate([[0.0], np.cumsum(seg_len)])
    total_len = s[-1]

    # Sample dense arc-length curve (3x target) to detect sharp corners robustly
    dense_n = max(target_points * 4, 900)
    dense_s = np.linspace(0.0, total_len, dense_n, endpoint=False)
    dx = np.interp(dense_s, s, closed[:, 0])
    dy = np.interp(dense_s, s, closed[:, 1])
    dense = np.stack([dx, dy], axis=-1)

    win = 4
    v_prev = dense - np.roll(dense, win, axis=0)
    v_next = np.roll(dense, -win, axis=0) - dense
    v_prev /= np.maximum(np.linalg.norm(v_prev, axis=1, keepdims=True), 1e-12)
    v_next /= np.maximum(np.linalg.norm(v_next, axis=1, keepdims=True), 1e-12)
    turn_cos = np.einsum("ij,ij->i", v_prev, v_next)

    # Local minima of turn_cos below cos(32 deg) = 0.848 are sharp corners (e.g. apex, bottom corners)
    anchors = []
    min_sep = max(12, dense_n // 40)
    cand = np.where(turn_cos < 0.86)[0]
    if len(cand) > 0:
        # Cluster contiguous corner indices and pick sharpest index per cluster
        splits = np.where(np.diff(cand) > min_sep)[0] + 1
        clusters = np.split(cand, splits)
        if len(clusters) > 1 and (dense_n - clusters[-1][-1] + clusters[0][0]) <= min_sep:
            clusters[0] = np.concatenate([clusters[-1], clusters[0]])
            clusters.pop()
        for cl in clusters:
            best_idx = int(cl[np.argmin(turn_cos[cl])])
            anchors.append(best_idx)
        anchors.sort()

    # Resample uniformly between corner anchors (or uniformly around full loop if smooth like a circle)
    if len(anchors) >= 2:
        pts_out = []
        seg_arcs = []
        for k in range(len(anchors)):
            i0 = anchors[k]
            i1 = anchors[(k + 1) % len(anchors)]
            arc = ((i1 - i0) % dense_n) / dense_n * total_len
            seg_arcs.append((i0, i1, arc))
        for i0, i1, arc in seg_arcs:
            n_seg = max(6, int(round(target_points * (arc / total_len))))
            if i1 > i0:
                sub = dense[i0 : i1 + 1]
            else:
                sub = np.vstack([dense[i0:], dense[: i1 + 1]])
            sub_d = np.hypot(np.diff(sub[:, 0]), np.diff(sub[:, 1]))
            sub_s = np.concatenate([[0.0], np.cumsum(sub_d)])
            ts = np.linspace(0.0, sub_s[-1], n_seg, endpoint=False)
            pts_out.append(np.stack([np.interp(ts, sub_s, sub[:, 0]), np.interp(ts, sub_s, sub[:, 1])], axis=-1))
        loop = np.concatenate(pts_out, axis=0)
    else:
        ts = np.linspace(0.0, total_len, target_points, endpoint=False)
        loop = np.stack([np.interp(ts, s, closed[:, 0]), np.interp(ts, s, closed[:, 1])], axis=-1)

    # Project resampled vertices cleanly onto contour(px, py) == 0 via 3 Newton steps
    for _ in range(3):
        val = fields.sample_contour(loop[:, 0], loop[:, 1])
        grad = fields.contour_grad(loop[:, 0], loop[:, 1])
        loop = loop - np.clip(val, -2.0, 2.0)[:, None] * grad

    return loop


def detect_raised_boss_regions(fields: BadgeFields, z_shell_front: float):
    """Automatically detect connected components where front relief protrudes above z_shell_front."""
    inside = fields.contour_grid < -2.0
    protruding = inside & (fields.z_front_grid > z_shell_front + 0.08)
    labeled, n_comp = label(protruding)
    regions = []
    yy, xx = np.mgrid[0 : fields.h, 0 : fields.w]
    px_grid = ((xx + 0.5) / fields.w - 0.5) * fields.span_x
    py_grid = (0.5 - (yy + 0.5) / fields.h) * fields.span_y
    for cid in range(1, n_comp + 1):
        mask = labeled == cid
        if int(mask.sum()) < 25:
            continue
        xs = px_grid[mask]
        ys = py_grid[mask]
        cx = float(xs.mean())
        cy = float(ys.mean())
        rmax = float(np.hypot(xs - cx, ys - cy).max())
        regions.append((cx, cy, max(rmax, 4.0)))
    return regions


def offset_closed_loop_inward(loop: np.ndarray, offset: float) -> tuple[np.ndarray, np.ndarray]:
    """Compute miter-clamped inward offset of a CCW 2D polygon and per-vertex outward unit normals."""
    prev_p = np.roll(loop, 1, axis=0)
    next_p = np.roll(loop, -1, axis=0)

    e_prev = loop - prev_p
    e_prev /= np.maximum(np.linalg.norm(e_prev, axis=1, keepdims=True), 1e-12)
    e_next = next_p - loop
    e_next /= np.maximum(np.linalg.norm(e_next, axis=1, keepdims=True), 1e-12)

    n_prev = np.stack([e_prev[:, 1], -e_prev[:, 0]], axis=-1)
    n_next = np.stack([e_next[:, 1], -e_next[:, 0]], axis=-1)
    n_avg = n_prev + n_next
    outward = n_avg / np.maximum(np.linalg.norm(n_avg, axis=1, keepdims=True), 1e-12)

    cos_half = np.clip(np.einsum("ij,ij->i", outward, n_prev), 0.55, 1.0)
    miter = np.minimum(1.0 / cos_half, 1.65)
    inner = loop - outward * (offset * miter[:, None])
    return inner, outward


def point_in_polygon(pts: np.ndarray, poly: np.ndarray) -> np.ndarray:
    px = pts[:, 0]
    py = pts[:, 1]
    x1 = poly[:, 0]
    y1 = poly[:, 1]
    x2 = np.roll(x1, -1)
    y2 = np.roll(y1, -1)
    inside = np.zeros(len(pts), dtype=bool)
    for i in range(len(poly)):
        cond = ((y1[i] > py) != (y2[i] > py)) & (
            px < (x2[i] - x1[i]) * (py - y1[i]) / ((y2[i] - y1[i]) + 1e-30) + x1[i]
        )
        inside ^= cond
    return inside


def triangulate_polygon_with_interior(
    boundary: np.ndarray,
    interior_pts: np.ndarray,
) -> tuple[np.ndarray, np.ndarray]:
    nb = len(boundary)
    pts = np.concatenate([boundary, interior_pts], axis=0) if len(interior_pts) else boundary.copy()
    tri = Delaunay(pts)
    simplices = tri.simplices.copy()

    centroids = pts[simplices].mean(axis=1)
    simplices = simplices[point_in_polygon(centroids, boundary)]

    a = pts[simplices[:, 0]]
    b = pts[simplices[:, 1]]
    c = pts[simplices[:, 2]]
    cross = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
    flip = cross < 0
    simplices[flip, 1], simplices[flip, 2] = simplices[flip, 2].copy(), simplices[flip, 1].copy()

    edge_count: dict[tuple[int, int], int] = defaultdict(int)
    for t0, t1, t2 in simplices:
        for u, v in ((t0, t1), (t1, t2), (t2, t0)):
            edge_count[(int(u), int(v))] += 1

    missing = [i for i in range(nb) if edge_count.get((i, (i + 1) % nb), 0) != 1]
    if missing:
        raise RuntimeError(f"Delaunay interior cap missed {len(missing)} boundary edges (first: {missing[:5]})")
    return pts, simplices


# ---------------------------------------------------------------------------
# 3. Watertight Generic Badge Body + Auto-Detected Raised 3D Bosses
# ---------------------------------------------------------------------------
def build_badge_body_mesh(fields: BadgeFields, cfg: dict[str, Any]):
    bevel_r = float(cfg["bevelRadius"])
    z_rim_f = float(cfg["frontRimZ"])
    z_shell_f = float(cfg["frontShellZ"])
    z_rim_b = float(cfg["backRimZ"])
    target_pts = int(cfg.get("contourSegments", 244))

    outer_loop = extract_general_contour_loop(fields, target_points=target_pts)
    inner_loop, outward = offset_closed_loop_inward(outer_loop, bevel_r)
    nb = len(outer_loop)

    ring_specs = []
    for step in range(5):
        th = (0.5 * math.pi) * (step / 4.0)
        off = bevel_r * (1.0 - math.sin(th))
        z = (z_rim_f - bevel_r) + bevel_r * math.cos(th)
        ring_specs.append((off, z, math.sin(th), math.cos(th)))
    for frac in (0.333, 0.667):
        z = (z_rim_f - bevel_r) * (1.0 - frac) + (z_rim_b + bevel_r) * frac
        ring_specs.append((0.0, z, 1.0, 0.0))
    for step in range(5):
        th = 0.5 * math.pi + (0.5 * math.pi) * (step / 4.0)
        off = bevel_r * (1.0 - math.sin(th))
        z = (z_rim_b + bevel_r) + bevel_r * math.cos(th)
        ring_specs.append((off, z, math.sin(th), math.cos(th)))

    inner_unit_shift = (outer_loop - inner_loop) / max(bevel_r, 1e-6)

    verts_pos = []
    verts_nrm = []
    verts_kind = []
    verts_item = []
    tris = []

    ring_starts = []
    for off, z_val, nr, nz in ring_specs:
        ring_starts.append(len(verts_pos))
        xy = outer_loop - inner_unit_shift * off
        for i in range(nb):
            verts_pos.append([xy[i, 0], xy[i, 1], z_val])
            nx = outward[i, 0] * nr
            ny = outward[i, 1] * nr
            n_len = math.sqrt(nx * nx + ny * ny + nz * nz) or 1.0
            verts_nrm.append([nx / n_len, ny / n_len, nz / n_len])
            verts_kind.append(1)  # Outer beveled rim & vertical side wall
            verts_item.append(0)

    for r in range(len(ring_specs) - 1):
        a0 = ring_starts[r]
        b0 = ring_starts[r + 1]
        for i in range(nb):
            j = (i + 1) % nb
            tris.append([a0 + i, b0 + i, b0 + j])
            tris.append([a0 + i, b0 + j, a0 + j])

    # Auto-detect raised 3D protruding regions from front height map
    boss_regions = detect_raised_boss_regions(fields, z_shell_f)
    print(f"  Auto-detected {len(boss_regions)} raised 3D boss/embossing region(s)")

    collar_loop, _ = offset_closed_loop_inward(outer_loop, max(8.5, bevel_r * 4.2))
    interior_front = [collar_loop]

    # Interior Delaunay grid scaled to badge span
    step_xy = max(fields.span_x, fields.span_y) / 46.0
    gx = np.arange(-0.48 * fields.span_x, 0.48 * fields.span_x + 1.0, step_xy)
    gy = np.arange(-0.48 * fields.span_y, 0.48 * fields.span_y + 1.0, step_xy)
    gxx, gyy = np.meshgrid(gx, gy)
    grid_pts = np.stack([gxx.ravel(), gyy.ravel()], axis=-1)
    keep_grid = point_in_polygon(grid_pts, collar_loop) & (fields.sample_contour(grid_pts[:, 0], grid_pts[:, 1]) < -10.0)
    for cx, cy, rmax in boss_regions:
        keep_grid &= np.hypot(grid_pts[:, 0] - cx, grid_pts[:, 1] - cy) > (rmax + 3.5)
    if np.any(keep_grid):
        interior_front.append(grid_pts[keep_grid])

    # Dense concentric rings around each auto-detected raised 3D boss
    ring_fracs = [(0.10, 12), (0.24, 18), (0.40, 24), (0.56, 28), (0.72, 32), (0.86, 32), (0.98, 32), (1.12, 32)]
    for cx, cy, rmax in boss_regions:
        pts_b = [[cx, cy]]
        for frac, n_ang in ring_fracs:
            r_val = max(rmax, 6.0) * frac
            angs = np.linspace(0.0, 2.0 * math.pi, n_ang, endpoint=False)
            for ang in angs:
                pts_b.append([cx + r_val * math.cos(ang), cy + r_val * math.sin(ang)])
        arr_b = np.array(pts_b, dtype=np.float64)
        arr_b = arr_b[point_in_polygon(arr_b, collar_loop)]
        if len(arr_b):
            interior_front.append(arr_b)

    front_extra = np.concatenate(interior_front, axis=0)
    front_pts_2d, front_tris = triangulate_polygon_with_interior(inner_loop, front_extra)

    f_cd = fields.sample_contour(front_pts_2d[:, 0], front_pts_2d[:, 1])
    f_zf = fields.sample_z_front(front_pts_2d[:, 0], front_pts_2d[:, 1])
    f_nrm = fields.sample_front_normal(front_pts_2d[:, 0], front_pts_2d[:, 1])

    ramp_t = np.clip((-f_cd - 8.0) / 2.2, 0.0, 1.0)
    ramp_t = ramp_t * ramp_t * (3.0 - 2.0 * ramp_t)
    z_env = z_rim_f + (z_shell_f - z_rim_f) * ramp_t

    in_boss = np.zeros(len(front_pts_2d), dtype=bool)
    for cx, cy, rmax in boss_regions:
        in_boss |= np.hypot(front_pts_2d[:, 0] - cx, front_pts_2d[:, 1] - cy) < (rmax + 1.8)
    is_boss_dome = in_boss & (f_zf > z_shell_f + 0.02)

    front_vert_map = np.empty(len(front_pts_2d), dtype=np.int32)
    front_cap_start = len(verts_pos)
    for i in range(len(front_pts_2d)):
        px, py = float(front_pts_2d[i, 0]), float(front_pts_2d[i, 1])
        if i < nb:
            zv, nv, kv, iv = z_rim_f, [0.0, 0.0, 1.0], 0, 0
        elif is_boss_dome[i]:
            zv = float(f_zf[i])
            nv = [float(f_nrm[i, 0]), float(f_nrm[i, 1]), float(f_nrm[i, 2])]
            kv, iv = 4, 1
        else:
            zv, nv, kv, iv = float(z_env[i]), [0.0, 0.0, 1.0], 0, 0
        front_vert_map[i] = front_cap_start + i
        verts_pos.append([px, py, zv])
        verts_nrm.append(nv)
        verts_kind.append(kv)
        verts_item.append(iv)

    boss_z = np.array([verts_pos[front_cap_start + i][2] for i in range(len(front_pts_2d))], dtype=np.float64)
    p3_front = np.column_stack([front_pts_2d, boss_z])
    accum_n = np.zeros_like(p3_front)
    fn = np.cross(p3_front[front_tris[:, 1]] - p3_front[front_tris[:, 0]], p3_front[front_tris[:, 2]] - p3_front[front_tris[:, 0]])
    for k in range(3):
        np.add.at(accum_n, front_tris[:, k], fn)
    accum_n /= np.maximum(np.linalg.norm(accum_n, axis=1, keepdims=True), 1e-12)
    for i in range(nb, len(front_pts_2d)):
        if is_boss_dome[i]:
            verts_nrm[front_cap_start + i] = [float(accum_n[i, 0]), float(accum_n[i, 1]), float(accum_n[i, 2])]

    for t0, t1, t2 in front_tris:
        tris.append([int(front_vert_map[t0]), int(front_vert_map[t1]), int(front_vert_map[t2])])

    # Back interior cap at z = z_rim_b
    bstep = max(fields.span_x, fields.span_y) / 26.0
    bgx = np.arange(-0.46 * fields.span_x, 0.46 * fields.span_x + 1.0, bstep)
    bgy = np.arange(-0.46 * fields.span_y, 0.46 * fields.span_y + 1.0, bstep)
    bgxx, bgyy = np.meshgrid(bgx, bgy)
    bgrid = np.stack([bgxx.ravel(), bgyy.ravel()], axis=-1)
    bgrid = bgrid[point_in_polygon(bgrid, inner_loop) & (fields.sample_contour(bgrid[:, 0], bgrid[:, 1]) < -12.0)]
    back_pts_2d, back_tris = triangulate_polygon_with_interior(inner_loop, bgrid)

    back_cap_start = len(verts_pos)
    for i in range(len(back_pts_2d)):
        verts_pos.append([float(back_pts_2d[i, 0]), float(back_pts_2d[i, 1]), z_rim_b])
        verts_nrm.append([0.0, 0.0, -1.0])
        verts_kind.append(2)
        verts_item.append(0)

    for t0, t1, t2 in back_tris:
        tris.append([back_cap_start + int(t0), back_cap_start + int(t2), back_cap_start + int(t1)])

    return (
        np.array(verts_pos, dtype=np.float64),
        np.array(verts_nrm, dtype=np.float64),
        np.array(verts_kind, dtype=np.uint16),
        np.array(verts_item, dtype=np.uint16),
        np.array(tris, dtype=np.int32),
    )


# ---------------------------------------------------------------------------
# 4. Generic Watertight 3D Moulded Rubber Pin Clutches
# ---------------------------------------------------------------------------
def sd2_np(qx: np.ndarray, qy: np.ndarray) -> np.ndarray:
    return np.hypot(np.maximum(qx, 0.0), np.maximum(qy, 0.0)) + np.minimum(np.maximum(qx, qy), 0.0)


def sm_np(a: np.ndarray, b: np.ndarray, k: float) -> np.ndarray:
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0.0, 1.0)
    return b * (1.0 - h) + a * h - k * h * (1.0 - h)


def button_sdf_local(pts: np.ndarray) -> np.ndarray:
    x, y, z = pts[:, 0], pts[:, 1], pts[:, 2]
    l = np.hypot(x, y)
    flange = sd2_np(l - 39.0, np.abs(z - 6.9) - 1.9) - 5.1
    shoulder = sd2_np(l + 0.35 * (z - 10.0) - 33.8, np.abs(z - 12.6) - 1.65) - 6.0
    top = sm_np(flange, shoulder, 3.0)
    stem = sd2_np(
        np.hypot(np.maximum(np.abs(x) - 11.0, 0.0), y) - 6.9 - 0.018 * (z - 32.0),
        np.abs(z - 35.0) - 12.0,
    ) - 8.8
    return sm_np(top, stem, 9.3)


def button_grad_local(pts: np.ndarray, eps: float = 0.05) -> np.ndarray:
    gx = button_sdf_local(pts + np.array([eps, 0.0, 0.0])) - button_sdf_local(pts - np.array([eps, 0.0, 0.0]))
    gy = button_sdf_local(pts + np.array([0.0, eps, 0.0])) - button_sdf_local(pts - np.array([0.0, eps, 0.0]))
    gz = button_sdf_local(pts + np.array([0.0, 0.0, eps])) - button_sdf_local(pts - np.array([0.0, 0.0, eps]))
    g = np.stack([gx, gy, gz], axis=-1)
    g /= np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-12)
    return g


def build_icosphere(subdivisions: int) -> tuple[np.ndarray, np.ndarray]:
    phi = (1.0 + math.sqrt(5.0)) / 2.0
    verts = np.array([
        [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
        [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
        [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
    ], dtype=np.float64)
    verts /= np.linalg.norm(verts, axis=1, keepdims=True)
    faces = np.array([
        [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
        [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
        [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
        [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
    ], dtype=np.int32)

    for _ in range(subdivisions):
        edge_mid: dict[tuple[int, int], int] = {}
        new_verts = list(verts)
        new_faces = []

        def midpoint(u: int, v: int) -> int:
            key = (u, v) if u < v else (v, u)
            idx = edge_mid.get(key)
            if idx is None:
                m = new_verts[u] + new_verts[v]
                m = m / np.linalg.norm(m)
                idx = len(new_verts)
                new_verts.append(m)
                edge_mid[key] = idx
            return idx

        for a, b, c in faces:
            ab = midpoint(int(a), int(b))
            bc = midpoint(int(b), int(c))
            ca = midpoint(int(c), int(a))
            new_faces.extend([[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]])
        verts = np.array(new_verts, dtype=np.float64)
        faces = np.array(new_faces, dtype=np.int32)
    return verts, faces


def build_rubber_clutch_mesh(
    center_x: float,
    center_y: float,
    radius: float,
    angle: float,
    half_thick: float,
    item_id: int,
    subdivisions: int = 4,
):
    dirs, faces = build_icosphere(subdivisions)
    origin = np.array([0.0, 0.0, 16.0], dtype=np.float64)

    lo = np.zeros(len(dirs), dtype=np.float64)
    hi = np.full(len(dirs), 72.0, dtype=np.float64)
    for _ in range(36):
        mid = 0.5 * (lo + hi)
        inside = button_sdf_local(origin[None, :] + dirs * mid[:, None]) <= 0.0
        lo = np.where(inside, mid, lo)
        hi = np.where(inside, hi, mid)
    pts = origin[None, :] + dirs * (0.5 * (lo + hi))[:, None]

    adj = [[] for _ in range(len(pts))]
    for a, b, c in faces:
        adj[a].extend((b, c))
        adj[b].extend((c, a))
        adj[c].extend((a, b))
    adj = [list(set(nb)) for nb in adj]

    for _ in range(6):
        nrm = button_grad_local(pts)
        avg = np.array([pts[nb].mean(axis=0) for nb in adj], dtype=np.float64)
        delta = avg - pts
        tang = delta - np.einsum("ij,ij->i", delta, nrm)[:, None] * nrm
        pts = pts + 0.45 * tang
        for _ in range(4):
            fval = button_sdf_local(pts)
            g = button_grad_local(pts, eps=0.02)
            pts = pts - fval[:, None] * g

    local_nrm = button_grad_local(pts, eps=0.05)

    # Uniformly scale canonical 43-unit clutch to requested radius
    scale = radius / 43.0
    pts_scaled = pts * scale
    ca, sa = math.cos(-angle), math.sin(-angle)
    px = ca * pts_scaled[:, 0] - sa * pts_scaled[:, 1] + center_x
    py = sa * pts_scaled[:, 0] + ca * pts_scaled[:, 1] + center_y
    pz = -(pts_scaled[:, 2] + half_thick)
    world_pos = np.stack([px, py, pz], axis=-1)

    nx = ca * local_nrm[:, 0] - sa * local_nrm[:, 1]
    ny = sa * local_nrm[:, 0] + ca * local_nrm[:, 1]
    nz = -local_nrm[:, 2]
    world_nrm = np.stack([nx, ny, nz], axis=-1)
    world_nrm /= np.maximum(np.linalg.norm(world_nrm, axis=-1, keepdims=True), 1e-12)

    out_faces = faces[:, [0, 2, 1]].copy()
    fn = np.cross(world_pos[out_faces[:, 1]] - world_pos[out_faces[:, 0]], world_pos[out_faces[:, 2]] - world_pos[out_faces[:, 0]])
    vn = world_nrm[out_faces[:, 0]] + world_nrm[out_faces[:, 1]] + world_nrm[out_faces[:, 2]]
    if np.mean(np.einsum("ij,ij->i", fn, vn)) < 0.0:
        out_faces = out_faces[:, [0, 2, 1]]

    return (
        world_pos,
        world_nrm,
        np.full(len(world_pos), 3, dtype=np.uint16),
        np.full(len(world_pos), item_id, dtype=np.uint16),
        out_faces,
    )


# ---------------------------------------------------------------------------
# 5. Pack & Verify ENBP v1 Binary
# ---------------------------------------------------------------------------
def verify_watertight_and_winding(verts_i16: np.ndarray, indices: np.ndarray) -> None:
    qpos = verts_i16[:, :3].astype(np.float64)
    qnrm = verts_i16[:, 3:6].astype(np.float64)
    bpos = np.stack([qpos[:, 0], qpos[:, 2], qpos[:, 1]], axis=1)
    bnrm = np.stack([qnrm[:, 0], qnrm[:, 2], qnrm[:, 1]], axis=1)

    tris = indices.reshape(-1, 3)
    fn = np.cross(bpos[tris[:, 1]] - bpos[tris[:, 0]], bpos[tris[:, 2]] - bpos[tris[:, 0]])
    vn = bnrm[tris[:, 0]] + bnrm[tris[:, 1]] + bnrm[tris[:, 2]]
    dots = np.einsum("ij,ij->i", fn, vn)
    areas = np.linalg.norm(fn, axis=1)
    bad_wind = int(np.sum((areas > 1e-6) & (dots >= 0.0)))
    if bad_wind > 0:
        raise RuntimeError(f"Found {bad_wind} inverted Babylon triangles!")

    vmap: dict[tuple[int, int, int], int] = {}
    weld = np.empty(len(verts_i16), dtype=np.int32)
    for i in range(len(verts_i16)):
        k = (int(verts_i16[i, 0]), int(verts_i16[i, 1]), int(verts_i16[i, 2]))
        vid = vmap.get(k)
        if vid is None:
            vid = len(vmap)
            vmap[k] = vid
        weld[i] = vid

    edge_dirs: dict[tuple[int, int], list[bool]] = defaultdict(list)
    for a, b, c in tris:
        wa, wb, wc = int(weld[a]), int(weld[b]), int(weld[c])
        if wa == wb or wb == wc or wc == wa:
            continue
        for u, v in ((wa, wb), (wb, wc), (wc, wa)):
            lo, hi = (u, v) if u < v else (v, u)
            edge_dirs[(lo, hi)].append(u < v)

    open_edges = sum(1 for d in edge_dirs.values() if len(d) == 1)
    bad_seams = sum(1 for d in edge_dirs.values() if len(d) == 2 and d[0] == d[1])
    if open_edges != 0 or bad_seams != 0:
        raise RuntimeError(f"Mesh is not watertight manifold: open_edges={open_edges}, bad_seams={bad_seams}")


def pack_enbp_binary(
    batches: list[tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]],
    units_per_blender_unit: float,
    out_bin: Path,
) -> None:
    all_v = []
    all_i = []
    offset = 0
    for pos, nrm, kinds, items, tris in batches:
        bx = pos[:, 0] / units_per_blender_unit
        by = -pos[:, 2] / units_per_blender_unit
        bz = pos[:, 1] / units_per_blender_unit - BROOCH_CENTER_Z_OFFSET

        nu = nrm / np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-12)
        bnx, bny, bnz = nu[:, 0], -nu[:, 2], nu[:, 1]

        max_abs = float(max(np.abs(bx).max(), np.abs(by).max(), np.abs(bz).max()) * POS_SCALE)
        if max_abs >= 32760.0:
            raise RuntimeError(f"Quantized position {max_abs:.1f} exceeds int16 limit")

        v_i16 = np.zeros((len(pos), 8), dtype="<i2")
        v_i16[:, 0] = np.rint(bx * POS_SCALE).astype("<i2")
        v_i16[:, 1] = np.rint(by * POS_SCALE).astype("<i2")
        v_i16[:, 2] = np.rint(bz * POS_SCALE).astype("<i2")
        v_i16[:, 3] = np.clip(np.rint(bnx * 32767.0), -32767, 32767).astype("<i2")
        v_i16[:, 4] = np.clip(np.rint(bny * 32767.0), -32767, 32767).astype("<i2")
        v_i16[:, 5] = np.clip(np.rint(bnz * 32767.0), -32767, 32767).astype("<i2")
        v_i16[:, 6] = kinds.view("<i2")
        v_i16[:, 7] = items.view("<i2")

        all_v.append(v_i16)
        all_i.append(tris.ravel() + offset)
        offset += len(pos)

    v_cat = np.concatenate(all_v, axis=0)
    i_cat = np.concatenate(all_i, axis=0)

    used = v_cat[i_cat]
    keys = used.view("V16").ravel()
    _, first, inv = np.unique(keys, return_index=True, return_inverse=True)
    order = np.argsort(first)
    remap = np.empty(len(order), dtype=np.uint32)
    remap[order] = np.arange(len(order), dtype=np.uint32)
    final_v = used[first[order]]
    final_i = remap[inv.ravel()].astype("<u2")

    assert len(final_v) <= 65535, f"Vertex count {len(final_v)} exceeds uint16 limit"
    verify_watertight_and_winding(final_v, final_i)

    header = struct.pack("<4sIIf", b"ENBP", 1, 1, POS_SCALE)
    table = struct.pack("<IIII", 0, len(final_v), len(final_i), 0)
    payload = bytearray()
    payload.extend(final_v.tobytes())
    payload.extend(final_i.tobytes())
    if len(final_i) % 2 == 1:
        payload.extend(b"\x00\x00")

    out_bin.write_bytes(header + table + payload)
    print(
        f"Saved {out_bin.name}: {len(final_v)} verts, {len(final_i) // 3} tris "
        f"({out_bin.stat().st_size / 1024:.1f} KB, 100% watertight manifold & outward winding)"
    )


def main() -> None:
    t0 = time.perf_counter()
    parser = argparse.ArgumentParser(description="Generic Plique-à-jour ENBP & texture asset packer")
    parser.add_argument("html_pos", nargs="?", help="Optional standalone Plique-à-jour HTML path")
    parser.add_argument("--html", dest="html_opt", help="Standalone Plique-à-jour HTML path")
    parser.add_argument("--config", help="Optional JSON config file for arbitrary badge shapes & clutches")
    args = parser.parse_args()

    cfg = dict(DEFAULT_CONFIG)
    cfg_dir = ROOT
    if args.config:
        cfg_path = Path(args.config).resolve()
        cfg_dir = cfg_path.parent
        cfg.update(json.loads(cfg_path.read_text(encoding="utf-8")))

    out_dir = Path(cfg["outputDir"])
    if not out_dir.is_absolute():
        out_dir = ROOT / out_dir
    out_dir.mkdir(parents=True, exist_ok=True)
    prefix = str(cfg["outputPrefix"])

    if "textures" in cfg and cfg["textures"]:
        print(f"Loading standalone Plique-à-jour textures from config: {args.config}")
        assets = load_standalone_texture_assets(cfg["textures"], cfg_dir)
    else:
        src_html = Path(args.html_opt or args.html_pos or cfg.get("sourceHtml") or DEFAULT_SOURCE_HTML)
        if not src_html.is_file():
            raise FileNotFoundError(f"Source HTML not found: {src_html}")
        print(f"Reading Plique-à-jour reference build: {src_html}")
        assets = extract_embedded_html_assets(src_html)

    pack_textures(assets, out_dir, prefix)

    fields = BadgeFields(assets["contour"], assets["front"], cfg)
    body_batch = build_badge_body_mesh(fields, cfg)
    print(f"  Badge body: {len(body_batch[0])} verts, {len(body_batch[4])} tris")

    batches = [body_batch]
    half_thick = float(cfg["halfThickness"])
    for idx, cl in enumerate(cfg.get("clutches", [])[:4], start=1):
        cx = float(cl.get("x", 0.0))
        cy = float(cl.get("y", 0.0))
        cr = float(cl.get("radius", 43.0))
        ang = float(cl.get("angle", 0.0))
        clutch_batch = build_rubber_clutch_mesh(cx, cy, cr, ang, half_thick, idx, subdivisions=4)
        print(
            f"  Rubber clutch #{idx} (x={cx:+.0f}, y={cy:+.0f}, r={cr:.0f}, rot={ang:+.2f}): "
            f"{len(clutch_batch[0])} verts, {len(clutch_batch[4])} tris"
        )
        batches.append(clutch_batch)

    pack_enbp_binary(batches, float(cfg["unitsPerBlenderUnit"]), out_dir / f"{prefix}.bin")

    plique_config = {
        "unitsPerBlenderUnit": cfg["unitsPerBlenderUnit"],
        "uvSpan": cfg["uvSpan"],
        "halfThickness": cfg["halfThickness"],
        "heightDecode": cfg["heightDecode"],
        "windowPlanes": cfg["windowPlanes"],
        "reliefBounds": cfg["reliefBounds"],
        "clutches": [
            {"x": cl.get("x", 0.0), "y": cl.get("y", 0.0), "radius": cl.get("radius", 43.0)}
            for cl in cfg.get("clutches", [])[:4]
        ],
        "backlightPower": 1,
        "lampPosition": 0,
    }
    print("Suggested pliqueConfig:", json.dumps(plique_config, ensure_ascii=False))
    print(f"Done in {time.perf_counter() - t0:.2f}s")


if __name__ == "__main__":
    main()
