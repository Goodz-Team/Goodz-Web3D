"""
Generate a dreamy, high-key Japanese Washi Paper, Pale Ice-Blue Feather & Gold-Leaf
Studio ReflectionProbe in standard Unity 6-face horizontal OpenEXR format (+X, -X, +Y, -Y, +Z, -Z).

Visual mood ("意境"):
- Luminous sunlit ivory-cream handmade washi paper light tent (no harsh dark charcoal walls
  or industrial black window mullions)
- Soft ethereal pale ice-blue & snowy-white feather plumes sweeping across the upper-right
  and lower-left studio canopy, lending crisp glacial-azure & pearlescent highlights
- Delicate scattered 24K gold-leaf foil bokeh glints across the warm cream tabletop & horizon
- Clean broad silk-diffuser overhead skylight + gentle studio-horizon depth so mirror silver
  bells stay bright, crystal-clear ("透亮"), and dimensional while 18K gold gleams warm champagne

Architecture & compatibility:
- Resolution: 1536 x 256 (six 256 x 256 faces)
- Pixel format: OpenEXR 2.0 RGB half-float (FLOAT16), linear HDR radiance
- Compression: OpenEXR RLE (compression = 1) — natively decoded by Babylon.js ReadExrDataAsync
- Orientation: Standard top-down OpenEXR scanlines (INCREASING_Y) matching ReflectionProbe_BroochStudio.exr

Usage:
  python scripts/generate-feather-washi-exr.py [--preview-dir <dir>]
"""

from __future__ import annotations

import argparse
import os
import struct
import sys
from pathlib import Path

import numpy as np

FACE_SIZE = 256
OUT_EXR = Path("public/assets/enamel-pin/shared/textures/ReflectionProbe_FeatherWashiStudio.exr")


def smoothstep(edge0: np.ndarray | float, edge1: np.ndarray | float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def hash21(px: np.ndarray, py: np.ndarray) -> np.ndarray:
    h = np.sin(px * 127.1 + py * 311.7) * 43758.5453123
    return h - np.floor(h)


def value_noise(px: np.ndarray, py: np.ndarray) -> np.ndarray:
    ix = np.floor(px)
    iy = np.floor(py)
    fx = px - ix
    fy = py - iy
    ux = fx * fx * (3.0 - 2.0 * fx)
    uy = fy * fy * (3.0 - 2.0 * fy)
    a = hash21(ix, iy)
    b = hash21(ix + 1.0, iy)
    c = hash21(ix, iy + 1.0)
    d = hash21(ix + 1.0, iy + 1.0)
    return (a * (1.0 - ux) + b * ux) * (1.0 - uy) + (c * (1.0 - ux) + d * ux) * uy


def feather_plume(
    u: np.ndarray,
    v: np.ndarray,
    cx: float,
    cy: float,
    angle_rad: float,
    length: float,
    width: float,
) -> tuple[np.ndarray, np.ndarray]:
    """
    Analytical wispy feather plume in 2D surface coordinates.
    Returns (outer_white_plume, inner_ice_blue_barb_tint) in [0, 1].
    """
    du = u - cx
    dv = v - cy
    ca, sa = np.cos(angle_rad), np.sin(angle_rad)
    # Local feather coords: s along rachis/spine, t across barbs
    s = du * ca + dv * sa
    t = -du * sa + dv * ca

    # Gentle organic curve along the feather shaft
    sn = s / max(length, 1e-4)
    t_curved = t - 0.14 * width * (sn * sn)
    tn = np.abs(t_curved) / max(width, 1e-4)

    # Tapered feather silhouette with delicate wispy barb-edge notches (reads as real airy down-feather)
    env_s = np.clip(1.0 - (sn * sn), 0.0, 1.0)
    taper = np.sqrt(np.maximum(env_s, 0.0)) * (0.82 + 0.28 * np.clip(1.0 - sn, 0.0, 1.5))
    notch = 0.08 * np.sin((s * 14.0 - np.abs(t_curved) * 10.0) / max(width, 1e-4) * np.pi)
    body = smoothstep(taper + 0.22 + notch, np.maximum(taper - 0.18 + notch, 0.0), tn) * smoothstep(1.10, 0.70, np.abs(sn))

    # Delicate diagonal barb striations + slender bright central rachis (quill)
    barb_coord = (s * 11.0 - np.abs(t_curved) * 13.0) / max(width, 1e-4)
    barbs = 0.72 + 0.28 * np.sin(barb_coord * np.pi)
    rachis = np.exp(-((t_curved / max(width * 0.09, 1e-4)) ** 2)) * smoothstep(1.05, 0.65, np.abs(sn))
    micro_wisp = 0.84 + 0.16 * value_noise(s * 8.0, t_curved * 18.0)
    plume = np.clip(body * (0.76 + 0.24 * barbs) * micro_wisp + rachis * 0.45, 0.0, 1.0)

    # Soft icy-blue tint concentrated along the inner barbs & downy base, fading to snowy white tips
    blue_core = smoothstep(0.90, 0.16, tn / np.maximum(taper, 0.15)) * smoothstep(0.82, -0.55, sn)
    ice_tint = np.clip(plume * (0.40 + 0.60 * blue_core) * (1.0 - 0.85 * rachis), 0.0, 1.0)
    return plume, ice_tint


def gold_leaf_flakes(u: np.ndarray, v: np.ndarray, seed_offset: float = 0.0) -> np.ndarray:
    """
    Delicate scattered square/diamond 24K gold-leaf foil flakes on handmade washi paper.
    Returns soft antialiased HDR sparkle mask in [0, 1].
    """
    # Deterministic sparse grid of small gold-leaf squares with varied sizes & tilts
    scale = 2.15
    gu = u * scale + seed_offset * 13.7
    gv = v * scale + seed_offset * 7.3
    iu = np.floor(gu)
    iv = np.floor(gv)
    fu = gu - iu - 0.5
    fv = gv - iv - 0.5

    h0 = hash21(iu + 11.3, iv + 29.1)
    h1 = hash21(iu + 53.7, iv + 17.9)
    h2 = hash21(iu + 91.1, iv + 41.3)
    h3 = hash21(iu + 7.9, iv + 83.5)

    # Only ~24% of cells contain a gold flake so the paper stays airy and uncluttered
    present = (h0 > 0.76).astype(np.float32)
    ox = (h1 - 0.5) * 0.58
    oy = (h2 - 0.5) * 0.58
    dx = fu - ox
    dy = fv - oy
    ang = h3 * np.pi * 0.5
    ca, sa = np.cos(ang), np.sin(ang)
    rx = np.abs(dx * ca + dy * sa)
    ry = np.abs(-dx * sa + dy * ca)
    size = 0.042 + 0.055 * (h0 - 0.76) / 0.24
    # Softly antialiased square gold flake + tiny golden bokeh aura
    dist_box = np.maximum(rx, ry)
    core = 1.0 - smoothstep(size * 0.55, size * 1.45, dist_box)
    halo = np.exp(-((dx * dx + dy * dy) / (size * size * 4.5))) * 0.35
    # Shimmering foil grain modulation
    glint = 0.65 + 0.70 * h2
    return present * (core + halo) * glint


def bar(x: np.ndarray, center0: float, radius: float, blur: float) -> np.ndarray:
    return 1.0 - smoothstep(radius - blur, radius + blur, np.abs(x - center0))


def eval_feather_washi_studio(dx: np.ndarray, dy: np.ndarray, dz: np.ndarray) -> np.ndarray:
    """
    Evaluate a continuous, physically coherent 3D HDR light-tent environment combining:
      1) Exact 1:1 studio softbox & negative-fill lighting geometry from Ice-Rabbit-360
         across the camera-side studio dome (-Z) so 18K gold clasps/rings/wires, stained-glass
         enamel, and crystal beads match the reference's mirror metallic luster & wet-glass sheen
         (with ZERO camera body, black lens, or tripod silhouette!).
      2) Delicate, compact pale ice-blue & snowy-white feather accents + subtle 24K gold-leaf
         bokeh inspired by the washi-feather scene.
      3) Warm sunlit champagne-washi paper cyclorama on the rear hemisphere (+Z) so the mirror
         silver bell retains its crisp 3D circular outer edge against light cream backgrounds.
    """
    inv_l = 1.0 / np.sqrt(np.maximum(dx * dx + dy * dy + dz * dz, 1e-12))
    x = dx * inv_l
    y = dy * inv_l
    z = dz * inv_l

    az = np.arctan2(x, -z)
    el = np.arcsin(np.clip(y, -1.0, 1.0))

    # Equisolid coordinates centered on the camera direction (-Z):
    # q = (0, 0) looks straight at camera (-Z); |q| = 0.707 is the equator (z = 0); |q| -> 1 is rear (+Z)
    eq_den = np.sqrt(np.maximum(2.0 * (1.0 - z), 1e-6))
    qx = x / eq_den
    qy = y / eq_den
    roof = np.sqrt(((qx + 0.030) * 1.02) ** 2 + ((qy - 0.048) * 1.02) ** 2)

    # Palette
    WASHI_PAPER = np.array([1.14, 0.90, 0.70], dtype=np.float32)       # Warm champagne-cream washi rim
    ICE_FEATHER = np.array([0.46, 0.85, 1.18], dtype=np.float32)       # Dreamy pale glacial-blue feather
    SNOW_FEATHER = np.array([1.00, 1.04, 1.10], dtype=np.float32)      # Pure snowy-white feather barbs
    GOLD_LEAF = np.array([1.52, 0.94, 0.18], dtype=np.float32)         # Shimmering 24K gold-leaf foil

    # -------------------------------------------------------------------------
    # 1. REAR PAPER CYCLORAMA (+Z hemisphere, roof > 0.70 -> bell outer silhouette!)
    #    Warm champagne-washi tone (~0.70..1.16 HDR) so the bell has a crisp 3D circular edge.
    # -------------------------------------------------------------------------
    washi_grain = 0.94 + 0.12 * value_noise(x * 8.0 + z * 3.5, y * 8.0 - z * 4.5)
    paper_grad = 0.90 + 0.14 * qy - 0.09 * qx - 0.14 * smoothstep(0.76, 0.99, roof)
    paper = WASHI_PAPER * (0.98 * paper_grad * washi_grain)[..., None]
    paper = paper + np.array([0.14, 0.11, 0.07], dtype=np.float32) * np.exp(-((qy - 0.58) / 0.28) ** 2)[..., None]
    paper = paper * (1.0 - 0.20 * smoothstep(0.84, 1.0, roof))[..., None]

    # Delicate scattered 24K gold-leaf flakes across the washi tabletop & lower paper cyclorama
    lower_mask = smoothstep(0.25, -0.15, y)
    denom_y = 1.0 + np.maximum(-y, 0.0) + 0.42
    flakes = gold_leaf_flakes((x / denom_y) * 1.9, (z / denom_y) * 1.9, seed_offset=1.0) * lower_mask
    paper = paper + (flakes * 2.2)[..., None] * GOLD_LEAF

    # -------------------------------------------------------------------------
    # 2. EXACT 1:1 STUDIO LIGHT RIG IN RIGHT-HANDED COORDINATES (NO CAMERA/LENS!)
    #    In sampleReflectionProbeRh(), dir_exr = (rx, ry, -rz), so RH ray is (x, y, -z).
    # -------------------------------------------------------------------------
    c_rot, s_rot = np.cos(-0.19), np.sin(-0.19)
    rx = c_rot * x - s_rot * (-z)
    rz = s_rot * x + c_rot * (-z)
    ry = np.clip(y, -1.0, 1.0)
    a = np.arctan2(rx, rz)
    v = ry + 0.095 * rx - 0.09 * rz
    u = a - 0.12 * ry
    b = 0.022  # razor-crisp mirror-jewelry studio edges for high-contrast 18K liquid gold!

    # Airy feather-washi studio room base: smooth warm-to-cool luminance floor (no harsh 0.02
    # pinholes in the front -Z dome that cause sub-pixel barcode moire on thin vertical wires!)
    high_sky = smoothstep(-0.16, 0.32, qy - 0.32 * qx)
    room_base = (
        np.array([0.13, 0.11, 0.10], dtype=np.float32) * (1.0 - high_sky)[..., None]
        + np.array([0.30, 0.42, 0.56], dtype=np.float32) * high_sky[..., None]
    )
    room_base = room_base + np.array([0.047, 0.040, 0.033], dtype=np.float32)
    room_base = room_base + np.array([0.35, 0.32, 0.28], dtype=np.float32) * smoothstep(0.30, 0.76, v)[..., None]
    room_base = room_base + np.array([0.44, 0.42, 0.39], dtype=np.float32) * bar(v, -0.50, 0.28, 0.17 + b)[..., None]

    # Delicate, compact wispy pale ice-blue & snowy-white feather accents tucked into the flanks
    u_dom = x / (1.0 + np.maximum(-z, 0.0) + 0.32)
    v_dom = y / (1.0 + np.maximum(-z, 0.0) + 0.32)
    p1, b1 = feather_plume(u_dom, v_dom, cx=0.52, cy=0.28, angle_rad=-0.68, length=0.20, width=0.050)
    p2, b2 = feather_plume(u_dom, v_dom, cx=-0.52, cy=-0.30, angle_rad=-0.78, length=0.18, width=0.046)
    plume_w = np.clip(p1 + p2, 0.0, 1.0)
    ice_w = np.clip(b1 + b2, 0.0, 1.0)
    feather_col = (
        SNOW_FEATHER * (1.0 - 0.62 * ice_w)[..., None] * 1.10
        + ICE_FEATHER * (0.62 * ice_w)[..., None] * 1.30
    )
    room_base = room_base + (plume_w * 0.42)[..., None] * feather_col

    # Broad, clean jewelry-studio negative-fill cards (NO narrow central vertical dark seam!
    # Gives cylindrical gold clasps, jump rings & oblique side walls deep espresso-bronze
    # beside blazing white-gold without causing Nyquist moire on thin vertical cloisonne wires!)
    neg_flag = bar(v, -0.276, 0.066, 0.048 + b) * bar(u, 0.22, 1.79, 0.24)
    flank_neg = (
        np.exp(-((qx + 0.58) / 0.22) ** 2) + np.exp(-((qx - 0.58) / 0.22) ** 2)
    ) * smoothstep(-0.56, -0.06, qy) * smoothstep(0.50, 0.10, qy)
    room = room_base * (1.0 - np.clip(0.84 * neg_flag + 0.72 * flank_neg, 0.0, 0.86))[..., None]

    # Exact Ice-Rabbit-360 studio light boxes (crest softbox, tall strip, slim reflectors, pick, low bounce card)
    key = bar(u, -0.65, 0.39, b + 0.032) * bar(v, 0.48, 0.295, 0.056 + b)
    strip = bar(u, 1.14, 0.19, b + 0.042) * bar(v, 0.14, 0.61, 0.092 + b)
    bounce = bar(u, -1.99, 0.56, b + 0.153) * bar(v, 0.23, 0.49, 0.16 + b)
    left = bar(u, -0.295, 0.039, b) * bar(v, 0.31, 0.41, 0.117 + b)
    card = bar(u, 0.53, 0.156, b + 0.153) * bar(v, 0.04, 0.43, 0.31 + b)
    high = bar(v, 0.831, 0.131, b + 0.036) * (0.61 + 0.39 * rz)
    rear_fill = bar(u, 2.52, 0.34, 0.117 + b) * bar(v, -0.02, 0.763, 0.17 + b)
    pick = bar(u, 0.08, 0.119, b + 0.029) * bar(v, 0.51, 0.369, 0.087 + b)
    reflector = bar(u, -0.18, 0.158, b + 0.012) * bar(v, -0.37, 0.019, 0.024 + b * 0.4)

    room = room + np.array([1.0, 0.975, 0.92], dtype=np.float32) * (key * 4.4 + left * 1.53 + high * 3.18 + card * 0.54)[..., None]
    room = room + np.array([0.964, 0.98, 1.0], dtype=np.float32) * (strip * 2.67 + bounce * 1.15)[..., None]
    room = room + np.array([0.99, 0.913, 0.826], dtype=np.float32) * (rear_fill * 2.48)[..., None]
    room = room + np.array([2.43, 2.36, 2.19], dtype=np.float32) * pick[..., None]
    room = room + np.array([3.89, 3.58, 3.12], dtype=np.float32) * reflector[..., None]

    # Subtle scattered 24K gold-leaf bokeh highlights along the mid-band
    mid_flakes = gold_leaf_flakes(az * 0.85, el * 1.15, seed_offset=3.7) * smoothstep(-0.22, 0.18, y) * smoothstep(0.45, 0.16, y)
    room = room + (mid_flakes * 1.60)[..., None] * GOLD_LEAF

    # -------------------------------------------------------------------------
    # 3. CRISP PHYSICAL TRANSITION BETWEEN STUDIO DOME (-Z/SIDES) AND PAPER CYCLORAMA (+Z)
    #    Keep studio negative-fill & softbox contrast active all the way across the +/-110 deg
    #    equatorial flanks (roof < 0.80) so oblique gold side walls & cylindrical clasps gleam
    #    with razor-sharp espresso-bronze-to-white-gold mirror contrast, while roof > 0.80 (+Z)
    #    stays warm champagne-washi paper so the silver bell keeps its crisp 3D outer rim!
    # -------------------------------------------------------------------------
    envelope = 1.0 - smoothstep(0.755, 0.835, roof + 0.020 * qx)
    rear_col = paper * 0.90 + np.clip(room, 0.0, 2.2) * 0.14
    col = rear_col * (1.0 - envelope)[..., None] + room * envelope[..., None]

    # Gentle studio-tent seam arch ONLY high overhead (never crosses equatorial qy~0 where
    # narrow vertical gold wires reflect, preventing diagonal aliasing stripes!)
    top_arch = (1.0 - smoothstep(0.028, 0.085, np.abs(roof - 0.795))) * smoothstep(0.38, 0.68, qy)
    col = col * (1.0 - 0.42 * top_arch)[..., None]

    return np.clip(col, 0.015, 9.2).astype(np.float32)


def face_directions(face_idx: int, u: np.ndarray, v: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    ones = np.ones_like(u)
    if face_idx == 0:    # +X
        dx, dy, dz = ones, -v, -u
    elif face_idx == 1:  # -X
        dx, dy, dz = -ones, -v, u
    elif face_idx == 2:  # +Y
        dx, dy, dz = u, ones, v
    elif face_idx == 3:  # -Y
        dx, dy, dz = u, -ones, -v
    elif face_idx == 4:  # +Z
        dx, dy, dz = u, -v, ones
    elif face_idx == 5:  # -Z
        dx, dy, dz = -u, -v, -ones
    else:
        raise ValueError(f"Invalid face_idx: {face_idx}")

    inv_len = 1.0 / np.sqrt(dx * dx + dy * dy + dz * dz)
    return dx * inv_len, dy * inv_len, dz * inv_len


def render_cubemap_atlas(face_size: int = FACE_SIZE, ssaa: int = 4) -> np.ndarray:
    atlas = np.zeros((face_size, face_size * 6, 3), dtype=np.float32)
    sub = (np.arange(ssaa, dtype=np.float32) + 0.5) / ssaa - 0.5
    base_coords = np.arange(face_size, dtype=np.float32) + 0.5

    for face_idx in range(6):
        accum = np.zeros((face_size, face_size, 3), dtype=np.float32)
        for sy in sub:
            v_1d = ((base_coords + sy) / face_size) * 2.0 - 1.0
            for sx in sub:
                u_1d = ((base_coords + sx) / face_size) * 2.0 - 1.0
                uu, vv = np.meshgrid(u_1d, v_1d)
                dx, dy, dz = face_directions(face_idx, uu, vv)
                accum += eval_feather_washi_studio(dx, dy, dz)
        atlas[:, face_idx * face_size:(face_idx + 1) * face_size, :] = accum / (ssaa * ssaa)

    return atlas


def rle_compress_openexr(raw_bytes: bytes) -> bytes:
    arr = np.frombuffer(raw_bytes, dtype=np.uint8)
    deinterleaved = np.concatenate([arr[0::2], arr[1::2]])
    pred = np.empty_like(deinterleaved)
    pred[0] = deinterleaved[0]
    pred[1:] = (deinterleaved[1:].astype(np.int16) - deinterleaved[:-1].astype(np.int16) + 128) & 0xFF
    data = pred.tobytes()

    n = len(data)
    out = bytearray()
    i = 0
    while i < n:
        run_end = i + 1
        max_run = min(n, i + 128)
        b0 = data[i]
        while run_end < max_run and data[run_end] == b0:
            run_end += 1
        run_len = run_end - i
        if run_len >= 3:
            out.append(run_len - 1)
            out.append(b0)
            i = run_end
        else:
            lit_start = i
            i += run_len
            max_lit = min(n, lit_start + 128)
            while i < max_lit:
                if i + 2 < n and data[i] == data[i + 1] == data[i + 2]:
                    break
                i += 1
            lit_len = i - lit_start
            out.append((256 - lit_len) & 0xFF)
            out.extend(data[lit_start:i])

    return bytes(out)


def write_openexr_rgb_half_rle(path: Path, img_rgb: np.ndarray) -> None:
    height, width, channels = img_rgb.shape
    assert channels == 3, f"Expected RGB image, got shape {img_rgb.shape}"
    half_rgb = np.clip(img_rgb, 0.0, 65000.0).astype("<f2")

    def attr(name: str, type_name: str, payload: bytes) -> bytes:
        return (
            name.encode("ascii") + b"\x00"
            + type_name.encode("ascii") + b"\x00"
            + struct.pack("<I", len(payload))
            + payload
        )

    chlist = bytearray()
    for ch_name in ("B", "G", "R"):
        chlist.extend(ch_name.encode("ascii") + b"\x00")
        chlist.extend(struct.pack("<iB3xii", 1, 0, 1, 1))
    chlist.append(0)

    box2i = struct.pack("<iiii", 0, 0, width - 1, height - 1)

    header = bytearray()
    header.extend(struct.pack("<II", 20000630, 2))
    header.extend(attr("channels", "chlist", bytes(chlist)))
    header.extend(attr("compression", "compression", struct.pack("<B", 1)))
    header.extend(attr("dataWindow", "box2i", box2i))
    header.extend(attr("displayWindow", "box2i", box2i))
    header.extend(attr("lineOrder", "lineOrder", struct.pack("<B", 0)))
    header.extend(attr("pixelAspectRatio", "float", struct.pack("<f", 1.0)))
    header.extend(attr("screenWindowCenter", "v2f", struct.pack("<ff", 0.0, 0.0)))
    header.extend(attr("screenWindowWidth", "float", struct.pack("<f", 1.0)))
    header.append(0)

    chunks: list[bytes] = []
    raw_line_bytes = width * 3 * 2
    for y in range(height):
        raw_line = (
            half_rgb[y, :, 2].tobytes()
            + half_rgb[y, :, 1].tobytes()
            + half_rgb[y, :, 0].tobytes()
        )
        comp = rle_compress_openexr(raw_line)
        payload = comp if len(comp) < raw_line_bytes else raw_line
        chunks.append(struct.pack("<iI", y, len(payload)) + payload)

    table_offset = len(header)
    data_offset = table_offset + height * 8
    offsets = bytearray()
    cursor = data_offset
    for chunk in chunks:
        offsets.extend(struct.pack("<Q", cursor))
        cursor += len(chunk)

    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "wb") as f:
        f.write(header)
        f.write(offsets)
        for chunk in chunks:
            f.write(chunk)


def save_tonemapped_previews(atlas: np.ndarray, preview_dir: Path) -> None:
    from PIL import Image

    def aces_srgb(hdr: np.ndarray) -> np.ndarray:
        x = np.maximum(hdr * 0.48, 0.0)
        tm = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)
        tm = np.clip(tm, 0.0, 1.0)
        srgb = np.where(tm <= 0.0031308, 12.92 * tm, 1.055 * (tm ** (1.0 / 2.4)) - 0.055)
        return np.clip(np.round(srgb * 255.0), 0, 255).astype(np.uint8)

    preview_dir.mkdir(parents=True, exist_ok=True)
    strip_path = preview_dir / "feather-washi-exr-strip.png"
    Image.fromarray(aces_srgb(atlas), mode="RGB").save(strip_path)

    ew, eh = 1024, 512
    u = (np.arange(ew, dtype=np.float32) + 0.5) / ew
    v = (np.arange(eh, dtype=np.float32) + 0.5) / eh
    uu, vv = np.meshgrid(u, v)
    phi = (uu - 0.5) * 2.0 * np.pi
    theta = (0.5 - vv) * np.pi
    dx = np.cos(theta) * np.sin(phi)
    dy = np.sin(theta)
    dz = -np.cos(theta) * np.cos(phi)
    pano = eval_feather_washi_studio(dx, dy, dz)
    pano_path = preview_dir / "feather-washi-exr-pano.png"
    Image.fromarray(aces_srgb(pano), mode="RGB").save(pano_path)
    print(f"Wrote previews: {strip_path} and {pano_path}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=OUT_EXR, help="Output OpenEXR path")
    parser.add_argument("--face-size", type=int, default=FACE_SIZE, help="Cube face resolution")
    parser.add_argument("--ssaa", type=int, default=4, help="Supersampling factor per axis")
    parser.add_argument("--preview-dir", type=Path, default=None, help="Optional PNG preview output dir")
    args = parser.parse_args()

    atlas = render_cubemap_atlas(face_size=args.face_size, ssaa=args.ssaa)
    write_openexr_rgb_half_rle(args.out, atlas)

    lum = 0.2126729 * atlas[:, :, 0] + 0.7151522 * atlas[:, :, 1] + 0.072175 * atlas[:, :, 2]
    size_kb = os.path.getsize(args.out) / 1024.0
    print(
        f"Generated {args.out} ({args.face_size * 6}x{args.face_size}, {size_kb:.1f} KB) | "
        f"lum min={lum.min():.3f} p10={np.percentile(lum, 10):.3f} p50={np.percentile(lum, 50):.3f} "
        f"p90={np.percentile(lum, 90):.3f} max={lum.max():.3f} mean={lum.mean():.3f}"
    )

    if args.preview_dir is not None:
        save_tonemapped_previews(atlas, args.preview_dir)

    return 0


if __name__ == "__main__":
    sys.exit(main())
