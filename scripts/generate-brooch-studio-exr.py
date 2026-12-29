"""
Generate a coherent, physically ray-traced 3D luxury jewelry studio ReflectionProbe
in standard Unity 6-face horizontal OpenEXR format (+X, -X, +Y, -Y, +Z, -Z).

Architecture & compatibility:
- Resolution: 1536 x 256 (six 256 x 256 faces)
- Pixel format: OpenEXR 2.0 RGB half-float (FLOAT16), linear HDR radiance
- Compression: OpenEXR RLE (compression = 1) — natively decoded by Babylon.js
  ReadExrDataAsync without fetching external fflate scripts.
- Orientation: Standard top-down OpenEXR scanlines (INCREASING_Y, y=0 is top/sky)
  matching ReflectionProbe_001/002.exr so ReadExrDataAsync + cubeFaceInvertY=true
  maps each face 1:1 to WebGL cubemap conventions AND displays right-side-up in
  any standard EXR viewer (Blender, Photoshop, Tev, Nuke).

Usage:
  python scripts/generate-brooch-studio-exr.py [--preview-dir <dir>]
"""

from __future__ import annotations

import argparse
import os
import struct
import sys
from pathlib import Path

import numpy as np

FACE_SIZE = 256
OUT_EXR = Path("public/assets/enamel-pin/shared/textures/ReflectionProbe_BroochStudio.exr")


def smoothstep(edge0: np.ndarray | float, edge1: np.ndarray | float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def rect_mask(
    u: np.ndarray,
    v: np.ndarray,
    u0: float,
    u1: float,
    v0: float,
    v1: float,
    feather: float = 0.08,
) -> np.ndarray:
    """Soft-edged axis-aligned rectangle mask in room coordinates (meters)."""
    mu = smoothstep(u0 - feather, u0 + feather, u) * (1.0 - smoothstep(u1 - feather, u1 + feather, u))
    mv = smoothstep(v0 - feather, v0 + feather, v) * (1.0 - smoothstep(v1 - feather, v1 + feather, v))
    return mu * mv


def rect_vignette(
    u: np.ndarray,
    v: np.ndarray,
    u0: float,
    u1: float,
    v0: float,
    v1: float,
) -> np.ndarray:
    """Natural silk-diffuser softbox falloff (brighter in center, soft drop near bezel)."""
    uc = 0.5 * (u0 + u1)
    vc = 0.5 * (v0 + v1)
    uh = max(0.5 * (u1 - u0), 1e-4)
    vh = max(0.5 * (v1 - v0), 1e-4)
    du = np.clip(np.abs(u - uc) / uh, 0.0, 1.0)
    dv = np.clip(np.abs(v - vc) / vh, 0.0, 1.0)
    r2 = np.clip(du * du * 0.45 + dv * dv * 0.45, 0.0, 1.0)
    return 1.0 - 0.34 * (r2 ** 1.35)


def eval_jewelry_studio_room(dx: np.ndarray, dy: np.ndarray, dz: np.ndarray) -> np.ndarray:
    """
    Ray-trace a single coherent 3D jewelry photography studio room from origin (0, 0, 0).

    Coordinate system (Babylon.js world space, object centered at origin):
      +X: right wall
      -X: left wall
      +Y: ceiling
      -Y: studio tabletop / cyclorama floor
      -Z: camera-side wall (in front of the object)
      +Z: rear studio backdrop wall (behind the object)

    Returns linear HDR RGB radiance array of shape (*dx.shape, 3).
    """
    # Room box extents in meters: 7.0m (W) x 4.6m (H) x 7.0m (D)
    X_MIN, X_MAX = -3.5, 3.5
    Y_MIN, Y_MAX = -1.65, 2.95
    Z_MIN, Z_MAX = -3.5, 3.5

    eps = 1e-8
    tx = np.where(dx > eps, X_MAX / np.where(dx > eps, dx, 1.0),
                  np.where(dx < -eps, X_MIN / np.where(dx < -eps, dx, -1.0), 1e9))
    ty = np.where(dy > eps, Y_MAX / np.where(dy > eps, dy, 1.0),
                  np.where(dy < -eps, Y_MIN / np.where(dy < -eps, dy, -1.0), 1e9))
    tz = np.where(dz > eps, Z_MAX / np.where(dz > eps, dz, 1.0),
                  np.where(dz < -eps, Z_MIN / np.where(dz < -eps, dz, -1.0), 1e9))

    t = np.minimum(np.minimum(tx, ty), tz)
    px = dx * t
    py = dy * t
    pz = dz * t

    # Determine which wall was hit
    hit_x = (tx <= ty) & (tx <= tz)
    hit_y = (~hit_x) & (ty <= tz)
    hit_z = (~hit_x) & (~hit_y)

    hit_pos_x = hit_x & (dx > 0.0)
    hit_neg_x = hit_x & (dx <= 0.0)
    hit_pos_y = hit_y & (dy > 0.0)
    hit_neg_y = hit_y & (dy <= 0.0)
    hit_pos_z = hit_z & (dz > 0.0)
    hit_neg_z = hit_z & (dz <= 0.0)

    rgb = np.zeros(dx.shape + (3,), dtype=np.float32)

    # Color temperatures (normalized linear)
    WARM_DAYLIGHT = np.array([1.06, 0.99, 0.90], dtype=np.float32)   # ~5200K warm studio key
    NEUTRAL_SKY = np.array([1.01, 1.00, 0.97], dtype=np.float32)     # ~5800K overhead diffuser
    COOL_RIM = np.array([0.90, 0.96, 1.08], dtype=np.float32)        # ~7000K cool rim strip
    WALL_WARM = np.array([0.97, 0.95, 0.93], dtype=np.float32)
    WALL_SLATE = np.array([0.84, 0.89, 0.98], dtype=np.float32)
    TABLE_BOUNCE = np.array([1.01, 0.99, 0.96], dtype=np.float32)

    # Subtle ambient corner occlusion where walls meet (real room depth cue)
    edge_x = 1.0 - smoothstep(2.65, 3.5, np.abs(px))
    edge_y_top = 1.0 - smoothstep(2.15, 2.95, py)
    edge_y_bot = 1.0 - smoothstep(-0.95, -1.65, py)
    edge_z = 1.0 - smoothstep(2.65, 3.5, np.abs(pz))
    corner_ao = (0.76 + 0.24 * (0.5 * (edge_x + edge_z))) * (0.86 + 0.14 * edge_y_top * edge_y_bot)

    # Subtle architectural ceiling cove wash & baseboard gradient on vertical walls
    wall_grad = 0.62 + 0.58 * smoothstep(-1.4, 2.35, py)
    # Soft cove light grazing top of walls from ceiling skylight
    cove_wash = 0.32 * smoothstep(2.1, 2.92, py)
    # Subtle studio wainscoting / molding groove near horizon for instant spatial scale
    molding = 1.0 - 0.16 * np.exp(-((py + 0.58) / 0.055) ** 2)

    # -------------------------------------------------------------------------
    # 1. CEILING (+Y, y = +2.95): Dark matte studio ceiling + large recessed
    #    2x2 overhead skylight softbox canopy
    # -------------------------------------------------------------------------
    if np.any(hit_pos_y):
        m = hit_pos_y
        u, v = px[m], pz[m]
        dist2 = (u * u + v * v) / (3.5 * 3.5)
        base = (0.18 - 0.06 * np.clip(dist2, 0.0, 1.0))[..., None] * WALL_SLATE

        frame_outer = rect_mask(u, v, -2.25, 2.25, -2.42, 1.72, feather=0.04)
        pane = rect_mask(u, v, -2.10, 2.10, -2.26, 1.56, feather=0.06)
        vig = rect_vignette(u, v, -2.10, 2.10, -2.26, 1.56)

        # 3-bay skylight mullions aligned architecturally with the front & rear 3-bay windows
        mullion_x = np.exp(-((u + 0.96) / 0.045) ** 2) + np.exp(-((u - 0.96) / 0.045) ** 2)
        mullion_z = np.exp(-((v + 0.35) / 0.045) ** 2)
        mullion = np.clip(mullion_x + mullion_z, 0.0, 1.0)

        col = base * (1.0 - 0.55 * frame_outer[..., None])
        skylight = pane * (1.0 - 0.84 * mullion) * (6.0 * vig)
        col = col + skylight[..., None] * NEUTRAL_SKY

        rear_bar = rect_mask(u, v, -2.45, 2.45, 2.12, 2.70, feather=0.06)
        col = col + (rear_bar * 3.8)[..., None] * WARM_DAYLIGHT

        rgb[m] = col

    # -------------------------------------------------------------------------
    # 2. FLOOR / STUDIO TABLETOP (-Y, y = -1.65): High-contrast studio light
    #    sweep (bright camera-side reflector table tapering to dark studio floor)
    # -------------------------------------------------------------------------
    if np.any(hit_neg_y):
        m = hit_neg_y
        u, v = px[m], pz[m]
        r = np.sqrt((u / 3.4) ** 2 + ((v + 0.8) / 3.4) ** 2)
        pool = 1.55 * np.exp(-r * r * 1.15) + 0.34
        front_sweep = 1.45 * smoothstep(-0.3, -3.40, v) * (1.0 - 0.25 * smoothstep(2.0, 3.5, np.abs(u)))
        col = (pool + front_sweep)[..., None] * TABLE_BOUNCE
        rgb[m] = col

    # -------------------------------------------------------------------------
    # 3. CAMERA-SIDE WALL (-Z, z = -3.5): Classic luxury jewelry photo studio:
    #    - Dark matte camera-level baffle band across Y in [-0.45, +0.42] (~0.07)
    #      giving razor-sharp dark chrome lines on horizontal tubes & crisp black enamel
    #    - Wide continuous 3-bay paned daylight studio window across Y in [0.62, 2.55]
    #      (including X=0 center bay!) giving blazing liquid-gold ridges on the
    #      bar-pin needle, spring coils, rotary catch, and curved blue enamel
    #    - Crisp lower white sweep bounce card across Y in [-1.58, -0.70] (~3.4)
    # -------------------------------------------------------------------------
    if np.any(hit_neg_z):
        m = hit_neg_z
        u, v = px[m], py[m]
        wg = wall_grad[m]
        cw = cove_wash[m]
        cao = corner_ao[m]

        # Dark charcoal camera-side wall (keeps dark chrome reflection bands deep & rich)
        wall_lum = (0.28 * wg + cw * 0.70) * cao
        # Dark camera baffle band around horizon Y in [-0.45, +0.42]
        baffle = smoothstep(-0.62, -0.32, v) * (1.0 - smoothstep(0.32, 0.62, v))
        center_bay = np.exp(-((u / 2.2) ** 2))
        wall_lum = wall_lum * (1.0 - 0.68 * baffle * (0.45 + 0.55 * center_bay))
        col = wall_lum[..., None] * WALL_SLATE

        # Continuous 3-Bay Luxury Studio Gallery Window (X in [-3.08, +3.08], Y in [0.64, 2.54])
        win_frame = rect_mask(u, v, -3.18, 3.18, 0.54, 2.64, feather=0.04)
        win_pane = rect_mask(u, v, -3.06, 3.06, 0.66, 2.52, feather=0.065)
        win_vig = rect_vignette(u, v, -3.06, 3.06, 0.66, 2.52)

        # Architectural 3-bay vertical mullions (at X = -0.95, +0.95) & horizontal transom (Y = 1.62)
        wm_v = np.exp(-((u + 0.96) / 0.048) ** 2) + np.exp(-((u - 0.96) / 0.048) ** 2)
        wm_h = np.exp(-((v - 1.62) / 0.042) ** 2)
        wm = np.clip(wm_v + wm_h, 0.0, 1.0)

        # Warm daylight key on left-center transitioning smoothly to cool-white accent on right
        warm_to_cool = smoothstep(-1.4, 1.8, u)[..., None]
        win_tint = WARM_DAYLIGHT * (1.0 - warm_to_cool) + COOL_RIM * warm_to_cool
        # Left hero bay slightly hotter (6.8) -> center (5.8) -> right accent (5.4)
        win_power = 6.8 - 1.4 * smoothstep(-1.8, 2.2, u)
        col = col * (1.0 - 0.65 * win_frame[..., None])
        col = col + (win_pane * (1.0 - 0.84 * wm) * (win_power * win_vig))[..., None] * win_tint

        # Crisp Lower White Foam-Core Bounce Card (Y in [-1.58, -0.72], clean gap below dark baffle)
        bounce = rect_mask(u, v, -2.95, 2.95, -1.58, -0.70, feather=0.12)
        bounce_vig = rect_vignette(u, v, -2.95, 2.95, -1.58, -0.70)
        col = col + (bounce * (3.45 * bounce_vig))[..., None] * TABLE_BOUNCE

        rgb[m] = col

    # -------------------------------------------------------------------------
    # 4. LEFT WALL (-X, x = -3.5): High-contrast upper warm key window (Y > 0.56)
    #    + bright lower table cove (Y < -0.72) flanking a smooth mid-dark horizon
    #    band (gives razor metallic vertical contrast with ZERO horizontal strobe!)
    # -------------------------------------------------------------------------
    if np.any(hit_neg_x):
        m = hit_neg_x
        u, v = pz[m], py[m]  # u = z in [-3.5, 3.5], v = y in [-1.65, 2.95]
        wg = wall_grad[m]
        cw = cove_wash[m]
        cao = corner_ao[m]

        # Smooth, continuous charcoal horizon band (gentle broad modulation 0.25..0.90 — zero strobe!)
        horiz_mod = 0.72 + 0.45 * np.cos((u + 2.0) * 0.52)
        col = ((0.38 * wg * horiz_mod + cw * 0.78) * cao)[..., None] * WALL_WARM

        # Upper warm daylight window spanning the upper half (Y in [0.58, 2.52])
        l_win = rect_mask(u, v, -3.08, -0.65, 0.58, 2.52, feather=0.16)
        l_vig = rect_vignette(u, v, -3.08, -0.65, 0.58, 2.52)
        l_mull = np.exp(-((u + 1.86) / 0.048) ** 2)
        col = col + (l_win * (1.0 - 0.78 * l_mull) * (5.8 * l_vig))[..., None] * WARM_DAYLIGHT

        # Rear upper accent window (Y in [0.72, 2.48])
        l_rear = rect_mask(u, v, 1.05, 2.98, 0.72, 2.48, feather=0.18)
        l_rear_vig = rect_vignette(u, v, 1.05, 2.98, 0.72, 2.48)
        col = col + (l_rear * (3.8 * l_rear_vig))[..., None] * NEUTRAL_SKY

        # Crisp lower tabletop cove bounce (Y in [-1.60, -0.76])
        col = col + (rect_mask(u, v, -3.25, 3.25, -1.60, -0.76, feather=0.18) * 1.95)[..., None] * TABLE_BOUNCE

        rgb[m] = col

    # -------------------------------------------------------------------------
    # 5. RIGHT WALL (+X, x = +3.5): High-contrast upper cool-white rim window
    #    (Y > 0.58) + bright lower cove (Y < -0.76) flanking a smooth horizon band
    # -------------------------------------------------------------------------
    if np.any(hit_pos_x):
        m = hit_pos_x
        u, v = pz[m], py[m]
        wg = wall_grad[m]
        cw = cove_wash[m]
        cao = corner_ao[m]

        horiz_mod = 0.72 + 0.45 * np.cos((u + 2.0) * 0.52)
        col = ((0.36 * wg * horiz_mod + cw * 0.78) * cao)[..., None] * WALL_SLATE

        # Upper cool-white rim window (Y in [0.58, 2.52])
        r_win = rect_mask(u, v, -3.08, -0.65, 0.58, 2.52, feather=0.16)
        r_vig = rect_vignette(u, v, -3.08, -0.65, 0.58, 2.52)
        r_mull = np.exp(-((u + 1.86) / 0.048) ** 2)
        col = col + (r_win * (1.0 - 0.78 * r_mull) * (6.0 * r_vig))[..., None] * COOL_RIM

        # Rear upper warm gallery window (Y in [0.72, 2.48])
        r_rear = rect_mask(u, v, 1.05, 2.98, 0.72, 2.48, feather=0.18)
        r_rear_vig = rect_vignette(u, v, 1.05, 2.98, 0.72, 2.48)
        col = col + (r_rear * (4.0 * r_rear_vig))[..., None] * WARM_DAYLIGHT

        # Crisp lower tabletop cove bounce (Y in [-1.60, -0.76])
        col = col + (rect_mask(u, v, -3.25, 3.25, -1.60, -0.76, feather=0.18) * 1.95)[..., None] * TABLE_BOUNCE

        rgb[m] = col

    # -------------------------------------------------------------------------
    # 6. REAR BACKDROP WALL (+Z, z = +3.5): Deep slate studio backdrop matching
    #    side-wall horizon continuity + bright high clerestory & lower bounce
    # -------------------------------------------------------------------------
    if np.any(hit_pos_z):
        m = hit_pos_z
        u, v = px[m], py[m]
        wg = wall_grad[m]
        cw = cove_wash[m]
        cao = corner_ao[m]

        # Matches side-wall corner horizon brightness smoothly (~0.30 at Y=0 -> zero corner jump!)
        col = ((0.30 * wg + cw * 0.72) * cao)[..., None] * WALL_SLATE

        # High clerestory studio window band along top of backdrop wall
        clere_frame = rect_mask(u, v, -2.95, 2.95, 1.15, 2.62, feather=0.05)
        clere = rect_mask(u, v, -2.82, 2.82, 1.28, 2.50, feather=0.08)
        clere_vig = rect_vignette(u, v, -2.82, 2.82, 1.28, 2.50)
        clere_mullion = np.clip(
            np.exp(-((u + 0.94) / 0.045) ** 2) + np.exp(-((u - 0.94) / 0.045) ** 2),
            0.0,
            1.0,
        )
        col = col * (1.0 - 0.55 * clere_frame[..., None])
        col = col + (clere * (1.0 - 0.82 * clere_mullion) * (5.2 * clere_vig))[..., None] * NEUTRAL_SKY

        # Matching lower tabletop cove bounce (Y in [-1.60, -0.76])
        col = col + (rect_mask(u, v, -3.25, 3.25, -1.60, -0.76, feather=0.18) * 1.85)[..., None] * TABLE_BOUNCE

        rgb[m] = col

    return np.maximum(rgb, 0.0)


def face_directions(face_idx: int, u: np.ndarray, v: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """
    Standard WebGL / OpenGL cubemap face directions for face_idx 0..5:
      0: +X, 1: -X, 2: +Y, 3: -Y, 4: +Z, 5: -Z
    with u in [-1, 1] (left -> right) and v in [-1, 1] (top y=0 -> bottom y=H-1).
    """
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
    """Render 6-face horizontal HDR atlas of shape (face_size, face_size * 6, 3) float32."""
    atlas = np.zeros((face_size, face_size * 6, 3), dtype=np.float32)

    # Subpixel offsets in [-0.5, 0.5]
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
                accum += eval_jewelry_studio_room(dx, dy, dz)
        atlas[:, face_idx * face_size:(face_idx + 1) * face_size, :] = accum / (ssaa * ssaa)

    return atlas


def rle_compress_openexr(raw_bytes: bytes) -> bytes:
    """
    OpenEXR scanline RLE compression:
      1. De-interleave bytes into even-indexed half then odd-indexed half
      2. Forward delta predictor (mod 256, +128 bias)
      3. Signed-byte PackBits-style RLE matching Babylon.js DecodeRunLength
    """
    arr = np.frombuffer(raw_bytes, dtype=np.uint8)
    # 1. Inverse of InterleaveScalar: even bytes first, odd bytes second
    deinterleaved = np.concatenate([arr[0::2], arr[1::2]])

    # 2. Inverse of Predictor: pred[t] = (d[t] - d[t-1] + 128) & 0xFF
    pred = np.empty_like(deinterleaved)
    pred[0] = deinterleaved[0]
    pred[1:] = (deinterleaved[1:].astype(np.int16) - deinterleaved[:-1].astype(np.int16) + 128) & 0xFF
    data = pred.tobytes()

    # 3. OpenEXR RLE encoding:
    #    - run of length r in [3..128]: header byte = (r - 1) in [2..127], followed by 1 value byte
    #    - literal of length l in [1..128]: header byte = (-l) as signed int8 (256 - l), followed by l bytes
    n = len(data)
    out = bytearray()
    i = 0
    while i < n:
        # Check run length starting at i
        run_end = i + 1
        max_run = min(n, i + 128)
        b0 = data[i]
        while run_end < max_run and data[run_end] == b0:
            run_end += 1
        run_len = run_end - i
        if run_len >= 3:
            out.append(run_len - 1)  # int8 >= 0 -> emits (l + 1) copies
            out.append(b0)
            i = run_end
        else:
            lit_start = i
            i += run_len
            max_lit = min(n, lit_start + 128)
            while i < max_lit:
                # Stop literal before a run of >= 3 identical bytes
                if i + 2 < n and data[i] == data[i + 1] == data[i + 2]:
                    break
                i += 1
            lit_len = i - lit_start
            out.append((256 - lit_len) & 0xFF)  # signed int8 = -lit_len
            out.extend(data[lit_start:i])

    return bytes(out)


def write_openexr_rgb_half_rle(path: Path, img_rgb: np.ndarray) -> None:
    """Write an OpenEXR 2.0 RGB float16 scanline image with RLE compression."""
    height, width, channels = img_rgb.shape
    assert channels == 3, f"Expected RGB image, got shape {img_rgb.shape}"

    # Clamp to valid IEEE 754 float16 range
    half_rgb = np.clip(img_rgb, 0.0, 65000.0).astype("<f2")  # little-endian float16

    def attr(name: str, type_name: str, payload: bytes) -> bytes:
        return (
            name.encode("ascii") + b"\x00"
            + type_name.encode("ascii") + b"\x00"
            + struct.pack("<I", len(payload))
            + payload
        )

    # OpenEXR spec requires channel list in alphabetical order: B, G, R
    chlist = bytearray()
    for ch_name in ("B", "G", "R"):
        chlist.extend(ch_name.encode("ascii") + b"\x00")
        chlist.extend(struct.pack("<iB3xii", 1, 0, 1, 1))  # pixelType=1 (HALF), pLinear=0, x/ySampling=1
    chlist.append(0)  # null terminator

    box2i = struct.pack("<iiii", 0, 0, width - 1, height - 1)

    header = bytearray()
    header.extend(struct.pack("<II", 20000630, 2))  # magic + version 2 (single-part scanline)
    header.extend(attr("channels", "chlist", bytes(chlist)))
    header.extend(attr("compression", "compression", struct.pack("<B", 1)))  # 1 = RLE_COMPRESSION
    header.extend(attr("dataWindow", "box2i", box2i))
    header.extend(attr("displayWindow", "box2i", box2i))
    header.extend(attr("lineOrder", "lineOrder", struct.pack("<B", 0)))  # 0 = INCREASING_Y
    header.extend(attr("pixelAspectRatio", "float", struct.pack("<f", 1.0)))
    header.extend(attr("screenWindowCenter", "v2f", struct.pack("<ff", 0.0, 0.0)))
    header.extend(attr("screenWindowWidth", "float", struct.pack("<f", 1.0)))
    header.append(0)  # end of header

    # Prepare compressed scanline chunks (1 scanline per block for RLE)
    chunks: list[bytes] = []
    raw_line_bytes = width * 3 * 2
    for y in range(height):
        # Channel-planar order matching chlist: B, then G, then R
        raw_line = (
            half_rgb[y, :, 2].tobytes()
            + half_rgb[y, :, 1].tobytes()
            + half_rgb[y, :, 0].tobytes()
        )
        comp = rle_compress_openexr(raw_line)
        payload = comp if len(comp) < raw_line_bytes else raw_line
        chunks.append(struct.pack("<iI", y, len(payload)) + payload)

    # Compute 64-bit scanline offset table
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
    """Write human-readable tone-mapped previews (6-face strip + equirectangular) for inspection."""
    from PIL import Image

    def aces_srgb(hdr: np.ndarray) -> np.ndarray:
        x = np.maximum(hdr * 0.48, 0.0)
        tm = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)
        tm = np.clip(tm, 0.0, 1.0)
        srgb = np.where(tm <= 0.0031308, 12.92 * tm, 1.055 * (tm ** (1.0 / 2.4)) - 0.055)
        return np.clip(np.round(srgb * 255.0), 0, 255).astype(np.uint8)

    preview_dir.mkdir(parents=True, exist_ok=True)
    strip_path = preview_dir / "brooch-studio-exr-strip.png"
    Image.fromarray(aces_srgb(atlas), mode="RGB").save(strip_path)

    # Also render a 1024x512 equirectangular panorama centered on -Z (camera-side wall)
    ew, eh = 1024, 512
    u = (np.arange(ew, dtype=np.float32) + 0.5) / ew
    v = (np.arange(eh, dtype=np.float32) + 0.5) / eh
    uu, vv = np.meshgrid(u, v)
    # phi=0 at center looks toward -Z (camera wall), left = -X, right = +X, edges = +Z
    phi = (uu - 0.5) * 2.0 * np.pi
    theta = (0.5 - vv) * np.pi
    dx = np.cos(theta) * np.sin(phi)
    dy = np.sin(theta)
    dz = -np.cos(theta) * np.cos(phi)
    pano = eval_jewelry_studio_room(dx, dy, dz)
    pano_path = preview_dir / "brooch-studio-exr-pano.png"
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
