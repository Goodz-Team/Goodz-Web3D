"""Optimized & unified-pipeline asset packer for the Ice-Blue Spirit Rabbit
(冰蓝灵兔 · 空窗珐琅钥匙链) from the offline reference build (`Ice-Rabbit-360.html`).

Produces lightweight, production-ready Goodz-Web3D `enamel-pin` (`enamel-charm` generic
pipeline) assets sharing the category's unified `ReflectionProbe_BroochStudio.exr`:

1. `public/assets/demo/enamel-pin/ice-rabbit.bin`
   Quantized `ENBP` v1 mesh (~102k tris, ~54k verts, 5 material-family parts) built via
   boundary-locked, normal-preserving, AO-interpolating Garland-Heckbert QEM decimation
   across all 13 material regions (`kind` 0..12).
   Each vertex packs generic attributes:
     - `uv2.x`: material kind (0..12)
     - `uv2.y`: baked per-vertex ambient occlusion byte (0..255)

2. `public/assets/demo/enamel-pin/ice-rabbit-optical.webp`
   2048x2048 POT lossless RGBA WebP (`exact=True`, <= 2048px):
     - RG: enamel meniscus normal XY
     - B: signed cell-wall distance (SDF)
     - A: spatial enamel pigment density (0..1)

3. `public/assets/demo/enamel-pin/ice-rabbit-wing.webp`
   2048x2048 POT lossless RGBA WebP (`exact=True`, <= 2048px):
     - RG: secondary charm enamel meniscus normal XY
     - B: signed cell-wall distance (SDF)
     - A: spatial enamel pigment density (0..1)

Run: `python scripts/pack-ice-rabbit-assets.py [sourceHtmlPath]`
"""

from __future__ import annotations

import base64
import heapq
import io
import math
import re
import struct
import sys
import time
from collections import defaultdict
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SOURCE_HTML = Path(r"D:\workspace\codex\p\2026-12-29\360-4\outputs\Ice-Rabbit-360.html")
DEMO_OUT_DIR = ROOT / "public" / "assets" / "demo" / "enamel-pin"
DEMO_OUT_DIR.mkdir(parents=True, exist_ok=True)

BROOCH_CENTER_Z_OFFSET = 0.305
POS_SCALE = 12500.0
UNITS_PER_BLENDER_UNIT = 270.0
MODEL_CENTER = np.array([-91.0, 344.0, 0.0], dtype=np.float64)

# Clasp vertex ID range in original Ice-Rabbit-360.html that remains rigidly clamped to the braid
CLASP_VID_MIN = 158904
CLASP_VID_MAX = 163927

# Target triangle budgets per (kind, clamped) batch:
# Preserves crisp rolled gold cloisonne bevels, mirror silver bell curvature & sound slot,
# braided cord helical relief, pearl flower petals, and locked enamel boundaries while
# reducing total payload ~5x (~491k -> ~102k tris) to fit inside 1 single uint16 ENBP part.
TARGET_TRIS_BY_KIND: dict[int, int] = {
    0: 27000,   # Rabbit 18K gold cloisonne frame
    1: 8000,    # Rabbit translucent enamel glass plates (optical normals from 2048px texture)
    2: 2600,    # 5-petal white pearl flower
    3: 520,     # Flower gold center bead
    4: 1800,    # Wing translucent enamel glass plates (optical normals from 2048px texture)
    5: 2600,    # Upper crystal glass bead (analytic sphere normals in shader)
    6: 2600,    # Lower crystal glass bead (analytic sphere normals in shader)
    7: 2200,    # Silver bell eyelet loop
    8: 500,     # Dark interior bell clapper
    9: 25000,   # Braided ice-blue textile lanyard cord
    10: 10500,  # Gold clasp, split ring, jump rings & bead pins
    11: 8200,   # Wing 18K gold cloisonne frame
    12: 9800,   # Mirror silver bell shell
}


def eval_quadric(q: tuple[float, ...], x: float, y: float, z: float) -> float:
    return (
        q[0] * x * x
        + 2.0 * q[1] * x * y
        + 2.0 * q[2] * x * z
        + 2.0 * q[3] * x
        + q[4] * y * y
        + 2.0 * q[5] * y * z
        + 2.0 * q[6] * y
        + q[7] * z * z
        + 2.0 * q[8] * z
        + q[9]
    )


def qem_decimate_with_ao(
    pos: np.ndarray,
    nrm: np.ndarray,
    ao: np.ndarray,
    tris: np.ndarray,
    target_tris: int,
    preserve_normals: bool = True,
    boundary_weight: float = 100.0,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Boundary-locked, normal-preserving, AO-interpolating Garland-Heckbert QEM decimator.

    Operates on welded 3D positions so watertight solid meshes remain strictly watertight
    manifold with consistent outward winding and smoothly interpolated normals & AO.
    """
    nt = len(tris)
    if target_tris >= nt or nt <= 4:
        return pos, nrm, ao, tris

    # Weld vertices by exact quantized position (1e-4 units) + close normal so smooth parts stay unified
    qpos = np.rint(pos * 1000.0).astype(np.int64)
    # Also separate vertices whose normals point in opposing directions (e.g. front/back enamel sheets)
    qnrm_sign = np.rint(nrm * 2.0).astype(np.int64)
    weld_keys = np.ascontiguousarray(np.hstack([qpos, qnrm_sign]))
    key_view = weld_keys.view(np.dtype((np.void, weld_keys.dtype.itemsize * 6))).ravel()
    _, first_idx, inv_idx = np.unique(key_view, return_index=True, return_inverse=True)

    nv = len(first_idx)
    V_arr = pos[first_idx].copy()
    VN_arr = np.zeros((nv, 3), dtype=np.float64)
    AO_arr = np.zeros(nv, dtype=np.float64)
    cnt_arr = np.zeros(nv, dtype=np.float64)
    np.add.at(VN_arr, inv_idx, nrm)
    np.add.at(AO_arr, inv_idx, ao)
    np.add.at(cnt_arr, inv_idx, 1.0)
    AO_arr /= np.maximum(cnt_arr, 1.0)
    vn_len = np.linalg.norm(VN_arr, axis=1, keepdims=True)
    VN_arr = np.where(vn_len > 1e-12, VN_arr / np.maximum(vn_len, 1e-12), nrm[first_idx])

    wtris = inv_idx[tris]
    valid_t = (wtris[:, 0] != wtris[:, 1]) & (wtris[:, 1] != wtris[:, 2]) & (wtris[:, 2] != wtris[:, 0])
    wtris = wtris[valid_t]
    nt = len(wtris)
    if target_tris >= nt:
        return V_arr, VN_arr, AO_arr, wtris

    V_list = V_arr.tolist()
    VN_list = VN_arr.tolist()
    AO_list = AO_arr.tolist()
    tri_list = wtris.tolist()
    alive_v = [True] * nv
    alive_t = [True] * nt
    v_ver = [0] * nv
    v_tris: list[set[int]] = [set() for _ in range(nv)]
    edge_tris: dict[tuple[int, int], list[int]] = defaultdict(list)

    Q_list = [[0.0] * 10 for _ in range(nv)]
    fn_list = [[0.0, 0.0, 1.0] for _ in range(nt)]

    for fi, (a, b, c) in enumerate(tri_list):
        v_tris[a].add(fi)
        v_tris[b].add(fi)
        v_tris[c].add(fi)
        pa, pb, pc = V_list[a], V_list[b], V_list[c]
        e1x = pb[0] - pa[0]; e1y = pb[1] - pa[1]; e1z = pb[2] - pa[2]
        e2x = pc[0] - pa[0]; e2y = pc[1] - pa[1]; e2z = pc[2] - pa[2]
        cx = e1y * e2z - e1z * e2y
        cy = e1z * e2x - e1x * e2z
        cz = e1x * e2y - e1y * e2x
        area2 = math.sqrt(cx * cx + cy * cy + cz * cz)
        if area2 > 1e-12:
            inv_a = 1.0 / area2
            nx = cx * inv_a; ny = cy * inv_a; nz = cz * inv_a
            fn_list[fi] = [nx, ny, nz]
            d = -(nx * pa[0] + ny * pa[1] + nz * pa[2])
            w = area2 * 0.5
            q0 = nx * nx * w; q1 = nx * ny * w; q2 = nx * nz * w; q3 = nx * d * w
            q4 = ny * ny * w; q5 = ny * nz * w; q6 = ny * d * w
            q7 = nz * nz * w; q8 = nz * d * w; q9 = d * d * w
            for vi in (a, b, c):
                q = Q_list[vi]
                q[0] += q0; q[1] += q1; q[2] += q2; q[3] += q3
                q[4] += q4; q[5] += q5; q[6] += q6
                q[7] += q7; q[8] += q8; q[9] += q9

        for u, w in ((a, b), (b, c), (c, a)):
            ek = (u, w) if u < w else (w, u)
            edge_tris[ek].append(fi)

    # Identify boundary & sharp-crease vertices and add perpendicular boundary quadrics
    is_boundary_v = [False] * nv
    is_crease_v = [False] * nv
    for (u, w), flist in edge_tris.items():
        if len(flist) == 1:
            is_boundary_v[u] = True
            is_boundary_v[w] = True
            fi = flist[0]
            fn = fn_list[fi]
            pu, pw = V_list[u], V_list[w]
            ex = pw[0] - pu[0]; ey = pw[1] - pu[1]; ez = pw[2] - pu[2]
            px = ey * fn[2] - ez * fn[1]
            py = ez * fn[0] - ex * fn[2]
            pz = ex * fn[1] - ey * fn[0]
            pl = math.sqrt(px * px + py * py + pz * pz)
            if pl > 1e-12:
                nx = px / pl; ny = py / pl; nz = pz / pl
                d = -(nx * pu[0] + ny * pu[1] + nz * pu[2])
                bw = boundary_weight * pl
                for vi in (u, w):
                    q = Q_list[vi]
                    q[0] += nx * nx * bw; q[1] += nx * ny * bw; q[2] += nx * nz * bw; q[3] += nx * d * bw
                    q[4] += ny * ny * bw; q[5] += ny * nz * bw; q[6] += ny * d * bw
                    q[7] += nz * nz * bw; q[8] += nz * d * bw; q[9] += d * d * bw
        elif len(flist) == 2:
            f0, f1 = fn_list[flist[0]], fn_list[flist[1]]
            dot_n = f0[0] * f1[0] + f0[1] * f1[1] + f0[2] * f1[2]
            if dot_n < 0.72:
                is_crease_v[u] = True
                is_crease_v[w] = True

    qmult = POS_SCALE / UNITS_PER_BLENDER_UNIT
    qz_off = BROOCH_CENTER_Z_OFFSET * POS_SCALE

    def to_q(p_xyz):
        return (
            int(round((p_xyz[0] - MODEL_CENTER[0]) * qmult)),
            int(round((p_xyz[1] - MODEL_CENTER[1]) * qmult - qz_off)),
            int(round((p_xyz[2] - MODEL_CENTER[2]) * qmult)),
        )

    def edge_cost(u: int, w: int):
        qu = Q_list[u]
        qw = Q_list[w]
        q0 = qu[0] + qw[0]; q1 = qu[1] + qw[1]; q2 = qu[2] + qw[2]; q3 = qu[3] + qw[3]
        q4 = qu[4] + qw[4]; q5 = qu[5] + qw[5]; q6 = qu[6] + qw[6]
        q7 = qu[7] + qw[7]; q8 = qu[8] + qw[8]; q9 = qu[9] + qw[9]
        q = (q0, q1, q2, q3, q4, q5, q6, q7, q8, q9)

        bu = is_boundary_v[u]; bw = is_boundary_v[w]
        pu = V_list[u]; pw = V_list[w]
        dx = pw[0] - pu[0]; dy = pw[1] - pu[1]; dz = pw[2] - pu[2]
        el2 = dx * dx + dy * dy + dz * dz

        if bu and not bw:
            px, py, pz, t_mix = pu[0], pu[1], pu[2], 0.0
            cost = max(0.0, eval_quadric(q, px, py, pz))
        elif bw and not bu:
            px, py, pz, t_mix = pw[0], pw[1], pw[2], 1.0
            cost = max(0.0, eval_quadric(q, px, py, pz))
        else:
            det = (
                q0 * (q4 * q7 - q5 * q5)
                - q1 * (q1 * q7 - q5 * q2)
                + q2 * (q1 * q5 - q4 * q2)
            )
            solved = False
            if abs(det) > 1e-12:
                inv = 1.0 / det
                c00 = (q4 * q7 - q5 * q5) * inv
                c01 = (q2 * q5 - q1 * q7) * inv
                c02 = (q1 * q5 - q2 * q4) * inv
                c11 = (q0 * q7 - q2 * q2) * inv
                c12 = (q1 * q2 - q0 * q5) * inv
                c22 = (q0 * q4 - q1 * q1) * inv
                px = -(c00 * q3 + c01 * q6 + c02 * q8)
                py = -(c01 * q3 + c11 * q6 + c12 * q8)
                pz = -(c02 * q3 + c12 * q6 + c22 * q8)
                mx = 0.5 * (pu[0] + pw[0]); my = 0.5 * (pu[1] + pw[1]); mz = 0.5 * (pu[2] + pw[2])
                if (px - mx) ** 2 + (py - my) ** 2 + (pz - mz) ** 2 <= max(el2 * 1.05, 1e-6):
                    t_mix = ((px - pu[0]) * dx + (py - pu[1]) * dy + (pz - pu[2]) * dz) / max(el2, 1e-12)
                    t_mix = min(max(t_mix, 0.0), 1.0)
                    cost = max(0.0, eval_quadric(q, px, py, pz))
                    solved = True
            if not solved:
                mx = 0.5 * (pu[0] + pw[0]); my = 0.5 * (pu[1] + pw[1]); mz = 0.5 * (pu[2] + pw[2])
                c_u = max(0.0, eval_quadric(q, pu[0], pu[1], pu[2]))
                c_w = max(0.0, eval_quadric(q, pw[0], pw[1], pw[2]))
                c_m = max(0.0, eval_quadric(q, mx, my, mz))
                if c_m <= c_u and c_m <= c_w:
                    px, py, pz, t_mix, cost = mx, my, mz, 0.5, c_m
                elif c_u <= c_w:
                    px, py, pz, t_mix, cost = pu[0], pu[1], pu[2], 0.0, c_u
                else:
                    px, py, pz, t_mix, cost = pw[0], pw[1], pw[2], 1.0, c_w

        # Penalty for curved reflections and AO transitions so highlights & shadows stay crisp
        if preserve_normals:
            nu = VN_list[u]; nw = VN_list[w]
            ndot = nu[0] * nw[0] + nu[1] * nw[1] + nu[2] * nw[2]
            if ndot < 0.999:
                cost += (1.0 - max(ndot, -1.0)) * el2 * 0.55
        if bu and bw:
            cost += el2 * 0.25
        dao = AO_list[u] - AO_list[w]
        cost += dao * dao * el2 * 0.12
        qpu, qpw = to_q(pu), to_q(pw)
        d2q = (qpu[0] - qpw[0]) ** 2 + (qpu[1] - qpw[1]) ** 2 + (qpu[2] - qpw[2]) ** 2
        if d2q <= 4 and not (bu and bw):
            return -1000.0 + float(d2q), (px, py, pz), t_mix
        return cost, (px, py, pz), t_mix

    heap = []
    for u, w in edge_tris.keys():
        cost, pt, t_mix = edge_cost(u, w)
        heapq.heappush(heap, (cost, u, w, 0, 0, pt, t_mix))

    cur_tris = nt
    while cur_tris > target_tris and heap:
        cost, u, w, vu, vw, pt, t_mix = heapq.heappop(heap)
        if not alive_v[u] or not alive_v[w] or u == w:
            continue
        if v_ver[u] != vu or v_ver[w] != vw:
            continue

        tu = v_tris[u]
        tw = v_tris[w]
        shared = tu & tw
        if not shared:
            continue

        # Enforce topological link condition: common neighbors of u and w must equal
        # exactly the third vertices of the shared triangles, guaranteeing manifoldness!
        nu_nbrs = set()
        for fi in tu:
            if alive_t[fi]:
                a, b, c = tri_list[fi]
                if a != u: nu_nbrs.add(a)
                if b != u: nu_nbrs.add(b)
                if c != u: nu_nbrs.add(c)
        nw_nbrs = set()
        for fi in tw:
            if alive_t[fi]:
                a, b, c = tri_list[fi]
                if a != w: nw_nbrs.add(a)
                if b != w: nw_nbrs.add(b)
                if c != w: nw_nbrs.add(c)
        common_nbrs = nu_nbrs & nw_nbrs
        shared_third = set()
        for fi in shared:
            if alive_t[fi]:
                for vi in tri_list[fi]:
                    if vi != u and vi != w:
                        shared_third.add(vi)
        if common_nbrs != shared_third:
            continue
        # Prevent collapsing two separate boundary curves into a pinch
        if is_boundary_v[u] and is_boundary_v[w] and len(shared) != 1:
            continue

        # Check normal flip & degeneracy (in exact post-quantization int16 space!) on all surviving triangles
        flip_bad = False
        qpt = to_q(pt)
        for fi in (tu | tw):
            if fi in shared or not alive_t[fi]:
                continue
            ta, tb, tc = tri_list[fi]
            pa = pt if (ta == u or ta == w) else V_list[ta]
            pb = pt if (tb == u or tb == w) else V_list[tb]
            pc = pt if (tc == u or tc == w) else V_list[tc]
            e1x = pb[0] - pa[0]; e1y = pb[1] - pa[1]; e1z = pb[2] - pa[2]
            e2x = pc[0] - pa[0]; e2y = pc[1] - pa[1]; e2z = pc[2] - pa[2]
            cx = e1y * e2z - e1z * e2y
            cy = e1z * e2x - e1x * e2z
            cz = e1x * e2y - e1y * e2x
            clen = math.sqrt(cx * cx + cy * cy + cz * cz)
            if clen < 1e-6:
                flip_bad = True
                break
            ofn = fn_list[fi]
            if (cx * ofn[0] + cy * ofn[1] + cz * ofn[2]) < 0.72 * clen:
                flip_bad = True
                break
            # Verify exact int16 quantized triangle matches outward winding and avoids new degeneracy
            qa = qpt if (ta == u or ta == w) else to_q(pa)
            qb = qpt if (tb == u or tb == w) else to_q(pb)
            qc = qpt if (tc == u or tc == w) else to_q(pc)
            qe1x = qb[0] - qa[0]; qe1y = qb[1] - qa[1]; qe1z = qb[2] - qa[2]
            qe2x = qc[0] - qa[0]; qe2y = qc[1] - qa[1]; qe2z = qc[2] - qa[2]
            qcx = qe1y * qe2z - qe1z * qe2y
            qcy = qe1z * qe2x - qe1x * qe2z
            qcz = qe1x * qe2y - qe1y * qe2x
            qcl = math.sqrt(qcx * qcx + qcy * qcy + qcz * qcz)
            # Only reject zero-area if the face wasn't already sub-LSB before collapse
            if qcl < 1.0:
                oa = to_q(V_list[ta]); ob = to_q(V_list[tb]); oc = to_q(V_list[tc])
                ocx = (ob[1]-oa[1])*(oc[2]-oa[2]) - (ob[2]-oa[2])*(oc[1]-oa[1])
                ocy = (ob[2]-oa[2])*(oc[0]-oa[0]) - (ob[0]-oa[0])*(oc[2]-oa[2])
                ocz = (ob[0]-oa[0])*(oc[1]-oa[1]) - (ob[1]-oa[1])*(oc[0]-oa[0])
                if ocx*ocx + ocy*ocy + ocz*ocz >= 1.0:
                    flip_bad = True
                    break
            else:
                na = VN_list[ta]; nb = VN_list[tb]; nc = VN_list[tc]
                if (qcx * (na[0] + nb[0] + nc[0]) + qcy * (na[1] + nb[1] + nc[1]) + qcz * (na[2] + nb[2] + nc[2])) <= 0.12 * qcl:
                    flip_bad = True
                    break
        if flip_bad:
            continue

        # Commit collapse: merge w into u
        V_list[u] = [pt[0], pt[1], pt[2]]
        qu = Q_list[u]; qw = Q_list[w]
        Q_list[u] = [qu[k] + qw[k] for k in range(10)]
        is_boundary_v[u] = is_boundary_v[u] or is_boundary_v[w]
        is_crease_v[u] = is_crease_v[u] or is_crease_v[w]
        AO_list[u] = AO_list[u] * (1.0 - t_mix) + AO_list[w] * t_mix

        nu = VN_list[u]; nw = VN_list[w]
        nx = nu[0] * (1.0 - t_mix) + nw[0] * t_mix
        ny = nu[1] * (1.0 - t_mix) + nw[1] * t_mix
        nz = nu[2] * (1.0 - t_mix) + nw[2] * t_mix
        nl = math.sqrt(nx * nx + ny * ny + nz * nz)
        if nl > 1e-12:
            VN_list[u] = [nx / nl, ny / nl, nz / nl]

        for fi in shared:
            if alive_t[fi]:
                alive_t[fi] = False
                cur_tris -= 1
                ta, tb, tc = tri_list[fi]
                v_tris[ta].discard(fi)
                v_tris[tb].discard(fi)
                v_tris[tc].discard(fi)

        for fi in list(tw):
            if not alive_t[fi]:
                continue
            tri = tri_list[fi]
            for ci in range(3):
                if tri[ci] == w:
                    tri[ci] = u
            pa, pb, pc = V_list[tri[0]], V_list[tri[1]], V_list[tri[2]]
            e1x = pb[0] - pa[0]; e1y = pb[1] - pa[1]; e1z = pb[2] - pa[2]
            e2x = pc[0] - pa[0]; e2y = pc[1] - pa[1]; e2z = pc[2] - pa[2]
            cx = e1y * e2z - e1z * e2y; cy = e1z * e2x - e1x * e2z; cz = e1x * e2y - e1y * e2x
            cl = math.sqrt(cx * cx + cy * cy + cz * cz)
            if cl > 1e-12:
                fn_list[fi] = [cx / cl, cy / cl, cz / cl]
            v_tris[u].add(fi)

        for fi in tu:
            if not alive_t[fi]:
                continue
            tri = tri_list[fi]
            pa, pb, pc = V_list[tri[0]], V_list[tri[1]], V_list[tri[2]]
            e1x = pb[0] - pa[0]; e1y = pb[1] - pa[1]; e1z = pb[2] - pa[2]
            e2x = pc[0] - pa[0]; e2y = pc[1] - pa[1]; e2z = pc[2] - pa[2]
            cx = e1y * e2z - e1z * e2y; cy = e1z * e2x - e1x * e2z; cz = e1x * e2y - e1y * e2x
            cl = math.sqrt(cx * cx + cy * cy + cz * cz)
            if cl > 1e-12:
                fn_list[fi] = [cx / cl, cy / cl, cz / cl]

        alive_v[w] = False
        v_tris[w].clear()
        v_ver[u] += 1

        nbrs = set()
        for fi in v_tris[u]:
            if alive_t[fi]:
                for vi in tri_list[fi]:
                    if vi != u and alive_v[vi]:
                        nbrs.add(vi)
        vu_new = v_ver[u]
        for nb in nbrs:
            c2, pt2, t2 = edge_cost(u, nb)
            heapq.heappush(heap, (c2, u, nb, vu_new, v_ver[nb], pt2, t2))

    # Compact surviving vertices and triangles
    kept_tris = [tri_list[fi] for fi in range(nt) if alive_t[fi]]
    if not kept_tris:
        return V_arr, VN_arr, AO_arr, wtris
    out_t = np.asarray(kept_tris, dtype=np.uint32)
    used_v = np.unique(out_t)
    remap = np.full(nv, -1, dtype=np.int32)
    remap[used_v] = np.arange(len(used_v), dtype=np.int32)
    out_v = np.asarray([V_list[i] for i in used_v], dtype=np.float64)
    out_n = np.asarray([VN_list[i] for i in used_v], dtype=np.float64)
    out_ao = np.asarray([AO_list[i] for i in used_v], dtype=np.float64)
    out_t = remap[out_t].astype(np.uint32)
    return out_v, out_n, out_ao, out_t


def save_lossless_webp(im: Image.Image, path: Path) -> None:
    im.save(path, format="WEBP", lossless=True, exact=True, method=4)
    print(f"Saved {path.name}: {im.size[0]}x{im.size[1]} {im.mode} ({path.stat().st_size / 1024:.1f} KB)")


def extract_html_payloads(html_path: Path):
    html = html_path.read_text(encoding="utf-8")
    m_raw = re.search(r"const raw=atob\('([^']+)'\)", html)
    if not m_raw:
        raise RuntimeError(f"Could not find packed mesh payload in {html_path}")
    raw = base64.b64decode(m_raw.group(1))
    vcount, icount = struct.unpack_from("<II", raw, 0)
    verts = np.frombuffer(raw, dtype="<f4", count=vcount * 7, offset=8).reshape(vcount, 7).copy()
    indices = np.frombuffer(raw, dtype="<u4", count=icount, offset=8 + vcount * 28).copy()

    uploads = re.findall(r"await upload\('([^']+)',(\d+)\)", html)
    tex_map: dict[int, Image.Image] = {}
    for b64, idx_str in uploads:
        tex_map[int(idx_str)] = Image.open(io.BytesIO(base64.b64decode(b64))).convert("RGB")
    if 0 not in tex_map or 1 not in tex_map or 2 not in tex_map:
        raise RuntimeError(f"Expected 3 embedded textures (tex0..tex2), found {sorted(tex_map.keys())}")

    m_fb = re.search(r'const FALLBACK=\["([^"]+)"', html)
    fb_img = None
    if m_fb:
        fb_img = Image.open(io.BytesIO(base64.b64decode(m_fb.group(1).split(",", 1)[1]))).convert("RGB")

    return verts, indices, tex_map, fb_img


def _smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def pack_textures(tex_map: dict[int, Image.Image], out_dir: Path) -> None:
    # tex0 & tex1: 2240x2240 -> 2048x2048 POT lossless RGBA WebP:
    #   R,G = meniscus normal XY, B = signed cell-wall distance, A = spatial pigment density (0..1)
    size = 2048
    grid = (np.arange(size, dtype=np.float64) + 0.5) / size
    uu, vv = np.meshgrid(grid, grid)

    for idx, fname, cx, cy in (
        (0, "ice-rabbit-optical.webp", 0.0, 0.0),
        (1, "ice-rabbit-wing.webp", 72.0, 418.0),
    ):
        arr = np.array(tex_map[idx], dtype=np.uint8)
        chans = [
            np.array(Image.fromarray(arr[:, :, c], mode="L").resize((size, size), Image.Resampling.BILINEAR), dtype=np.uint8)
            for c in range(3)
        ]
        px = (uu - 0.5) * 560.0 + cx
        py = (0.5 - vv) * 560.0 + cy
        if idx == 0:
            edge = np.maximum(0.0, chans[2].astype(np.float64) / 255.0 * 42.0 - 14.0)
            ear = _smoothstep(71.0, 196.0, py) * (1.0 - _smoothstep(-77.0, -29.0, px))
            foot = _smoothstep(40.0, 171.0, -py)
            tail = _smoothstep(-72.0, 53.0, px) * _smoothstep(-97.0, 131.0, py)
            tips = _smoothstep(111.0, 228.0, px)
            blue = np.maximum(np.maximum(ear, 0.73 * foot), np.maximum(tail, tips))
            tint = 0.035 * np.sin(0.029 * px + 0.046 * py) + 0.043 * np.cos(px * 0.05 - 0.023 * py)
            dye = np.clip(0.115 + blue + 0.22 * np.exp(-edge / 7.0) + tint, 0.0, 1.0)
        else:
            dye = np.clip(0.36 + 0.18 * np.cos(px * 0.021 - py * 0.046), 0.0, 1.0)
        alpha = np.clip(np.rint(dye * 255.0), 0, 255).astype(np.uint8)
        out_im = Image.fromarray(np.stack([*chans, alpha], axis=-1), mode="RGBA")
        save_lossless_webp(out_im, out_dir / fname)

    stale_room = out_dir / "ice-rabbit-room.webp"
    if stale_room.exists():
        stale_room.unlink()
        print(f"Removed legacy {stale_room.name} (using shared enamel-pin ReflectionProbe_BroochStudio.exr)")


def build_thumbnail(fb_img: Image.Image | None, src_html: Path, out_thumb: Path) -> None:
    """Create a crisp 384x384 catalog thumbnail matching the dark Goodz-Web3D gallery."""
    # Prefer the high-res Ice-Rabbit-Backlit.jpg / Ice-Rabbit.jpg sibling if present, else FALLBACK[0]
    backlit_jpg = src_html.parent / "Ice-Rabbit-Backlit.jpg"
    hero_jpg = src_html.parent / "Ice-Rabbit.jpg"
    if backlit_jpg.exists():
        im = Image.open(backlit_jpg).convert("RGB")
    elif hero_jpg.exists():
        im = Image.open(hero_jpg).convert("RGB")
    elif fb_img is not None:
        im = fb_img
    else:
        raise RuntimeError("No source thumbnail image available")

    # Center-crop tightly around the keychain and seamlessly extend side gradients to a square
    w, h = im.size
    side = int(round(h * 0.94))
    top = int(round((h - side) * 0.50))
    crop_h = min(side, h - top)
    strip = im.crop((0, top, w, top + crop_h))
    arr = np.array(strip, dtype=np.float32)

    # Extend left/right edge columns smoothly and feather horizontally to avoid any vertical seam
    pad_l = (side - w) // 2
    pad_r = side - w - pad_l
    left_col = np.mean(arr[:, :16, :], axis=1, keepdims=True)
    right_col = np.mean(arr[:, -16:, :], axis=1, keepdims=True)
    out_arr = np.empty((crop_h, side, 3), dtype=np.float32)
    out_arr[:, :pad_l, :] = left_col
    out_arr[:, pad_l : pad_l + w, :] = arr
    out_arr[:, pad_l + w :, :] = right_col
    # Smoothly blur ONLY the padded side margins so background light gradients continue naturally
    blurred = np.array(Image.fromarray(np.clip(out_arr, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius=28)), dtype=np.float32)
    xx_full = np.arange(side, dtype=np.float32)
    blend_l = np.clip((xx_full - (pad_l - 8)) / 48.0, 0.0, 1.0)
    blend_r = np.clip(((pad_l + w + 8) - xx_full) / 48.0, 0.0, 1.0)
    inner_mask = np.minimum(blend_l, blend_r)[None, :, None]
    out_arr = blurred * (1.0 - inner_mask) + out_arr * inner_mask

    sq = Image.new("RGB", (side, side))
    sq.paste(Image.fromarray(np.clip(out_arr, 0, 255).astype(np.uint8)), (0, (side - crop_h) // 2))

    # Add subtle dark radial vignette at the corners to integrate cleanly into Goodz-Web3D cards
    sq = sq.resize((384, 384), Image.Resampling.LANCZOS)
    sq_arr = np.array(sq, dtype=np.float32)
    yy, xx = np.mgrid[0:384, 0:384]
    rr = np.sqrt(((xx - 191.5) / 192.0) ** 2 + ((yy - 191.5) / 192.0) ** 2)
    vig = np.clip(1.0 - 0.30 * np.maximum(0.0, rr - 0.58) ** 1.6, 0.65, 1.0)
    sq_arr = np.clip(sq_arr * vig[:, :, None], 0.0, 255.0).astype(np.uint8)
    Image.fromarray(sq_arr, mode="RGB").save(out_thumb, format="PNG", optimize=True)
    print(f"Saved {out_thumb.name}: 384x384 ({out_thumb.stat().st_size / 1024:.1f} KB)")


def pack_enbp_mesh(
    verts: np.ndarray,
    indices: np.ndarray,
    tex2: Image.Image,
    out_bin: Path,
) -> None:
    t0 = time.perf_counter()
    vcount = len(verts)
    tex2_arr = np.array(tex2, dtype=np.uint8)

    # Extract exact per-vertex AO from tex2 rows 544..792 matching Ice-Rabbit-360.html vertex shader
    vids = np.arange(vcount, dtype=np.int64)
    ao_all = tex2_arr[544 + vids // 1024, vids % 1024, 0].astype(np.float64) / 255.0

    tris = indices.reshape(-1, 3)
    tri_kinds = np.rint(verts[tris[:, 0], 6]).astype(np.int32)

    batches = []
    for k in sorted(np.unique(tri_kinds)):
        mask = tri_kinds == k
        if not np.any(mask):
            continue
        batches.append((int(k), tris[mask]))

    prim_batches = []
    orig_total_tris = len(tris)
    opt_total_tris = 0

    for k, sub_t in batches:
        orig_t = len(sub_t)
        tgt_t = max(120, TARGET_TRIS_BY_KIND.get(k, orig_t))

        uv = np.unique(sub_t)
        remap = np.full(vcount, -1, dtype=np.int32)
        remap[uv] = np.arange(len(uv), dtype=np.int32)
        local_pos = verts[uv, :3].astype(np.float64)
        local_nrm = verts[uv, 3:6].astype(np.float64)
        local_ao = ao_all[uv]
        local_t = remap[sub_t].astype(np.uint32)

        is_enamel_sheet = k in (1, 4)
        d_pos, d_nrm, d_ao, d_t = qem_decimate_with_ao(
            local_pos,
            local_nrm,
            local_ao,
            local_t,
            target_tris=tgt_t,
            preserve_normals=not is_enamel_sheet,
            boundary_weight=160.0 if is_enamel_sheet else 110.0,
        )

        # Convert Ice-Rabbit RH (+X right, +Y up, +Z front) -> ENBP Blender (+X right, +Y back, +Z up)
        rel = d_pos - MODEL_CENTER
        bx = rel[:, 0] / UNITS_PER_BLENDER_UNIT
        by = -rel[:, 2] / UNITS_PER_BLENDER_UNIT
        bz = rel[:, 1] / UNITS_PER_BLENDER_UNIT - BROOCH_CENTER_Z_OFFSET

        max_q = np.max(np.abs(np.stack([bx, by, bz], axis=1))) * POS_SCALE
        assert max_q < 32760.0, f"Quantized coord overflow ({max_q}) on kind={k}"

        nlen = np.maximum(np.linalg.norm(d_nrm, axis=1, keepdims=True), 1e-12)
        nu = d_nrm / nlen
        bnx = nu[:, 0]
        bny = -nu[:, 2]
        bnz = nu[:, 1]

        nv = len(d_pos)
        verts_i16 = np.zeros((nv, 8), dtype="<i2")
        verts_i16[:, 0] = np.rint(bx * POS_SCALE).astype("<i2")
        verts_i16[:, 1] = np.rint(by * POS_SCALE).astype("<i2")
        verts_i16[:, 2] = np.rint(bz * POS_SCALE).astype("<i2")
        verts_i16[:, 3] = np.clip(np.rint(bnx * 32767.0), -32767, 32767).astype("<i2")
        verts_i16[:, 4] = np.clip(np.rint(bny * 32767.0), -32767, 32767).astype("<i2")
        verts_i16[:, 5] = np.clip(np.rint(bnz * 32767.0), -32767, 32767).astype("<i2")
        verts_i16[:, 6] = np.uint16(k).view("<i2")
        ao_byte = np.clip(np.rint(d_ao * 255.0), 0, 255).astype(np.uint16)
        verts_i16[:, 7] = ao_byte.view("<i2")

        # Validate post-quantization Babylon LH outward winding: dot(crossRH(B-A, C-A), outwardN) < 0
        # For closed solid meshes, keep every non-degenerate triangle and align corner normal sign
        # only if int16 rounding nudged a nearly-coplanar bevel sliver.
        qpos = verts_i16[:, :3].astype(np.float64)
        qnrm = verts_i16[:, 3:6].astype(np.float64)
        bpos = np.stack([qpos[:, 0], qpos[:, 2], qpos[:, 1]], axis=1)
        bnrm = np.stack([qnrm[:, 0], qnrm[:, 2], qnrm[:, 1]], axis=1)
        qfn = np.cross(bpos[d_t[:, 1]] - bpos[d_t[:, 0]], bpos[d_t[:, 2]] - bpos[d_t[:, 0]])
        qarea = np.linalg.norm(qfn, axis=1)
        qvn = bnrm[d_t[:, 0]] + bnrm[d_t[:, 1]] + bnrm[d_t[:, 2]]
        qdot = np.einsum("ij,ij->i", qfn, qvn)
        bad_flip = (qarea > 1e-6) & (qdot >= 0.0)
        if np.any(bad_flip):
            for _ in range(10):
                bad_flip = (qarea > 1e-6) & (qdot >= 0.0)
                if not np.any(bad_flip):
                    break
                for ti in np.nonzero(bad_flip)[0]:
                    a, b, c = d_t[ti]
                    fn_b = -qfn[ti] / max(qarea[ti], 1e-12)
                    n_enbp = np.array([fn_b[0], fn_b[2], fn_b[1]], dtype=np.float64)
                    for vi in (a, b, c):
                        cur = verts_i16[vi, 3:6].astype(np.float64) / 32767.0
                        blended = cur * 0.20 + n_enbp * 0.80
                        bl = np.linalg.norm(blended)
                        if bl > 1e-6:
                            verts_i16[vi, 3:6] = np.clip(np.rint(blended / bl * 32767.0), -32767, 32767).astype("<i2")
                qnrm = verts_i16[:, 3:6].astype(np.float64)
                bnrm = np.stack([qnrm[:, 0], qnrm[:, 2], qnrm[:, 1]], axis=1)
                qvn = bnrm[d_t[:, 0]] + bnrm[d_t[:, 1]] + bnrm[d_t[:, 2]]
                qdot = np.einsum("ij,ij->i", qfn, qvn)
        # Preserve closed manifold topology (never drop collinear int16 slivers that have 3 distinct vertices)
        distinct = (
            np.any(verts_i16[d_t[:, 0], :3] != verts_i16[d_t[:, 1], :3], axis=1)
            & np.any(verts_i16[d_t[:, 1], :3] != verts_i16[d_t[:, 2], :3], axis=1)
            & np.any(verts_i16[d_t[:, 2], :3] != verts_i16[d_t[:, 0], :3], axis=1)
        )
        keep = distinct & ((qarea <= 1e-6) | (qdot < 0.0))
        qt = d_t[keep]
        opt_t = len(qt)
        opt_total_tris += opt_t
        prim_batches.append((verts_i16, qt.ravel()))
        print(f"  kind={k:2d}: {orig_t:6d} -> {opt_t:6d} tris ({nv:5d} verts)")

    # Group batches into 5 material-family ENBP parts so Babylon renders each family with its own
    # dedicated lightweight ShaderMaterial (eliminating the monolithic uber-shader FXC compile hang!):
    #   part 0: Gold frames, clasp, jump rings, pearl flower, dark clapper (kind 0, 2, 3, 8, 10, 11)
    #   part 1: Translucent plique-a-jour rabbit & cloud wing enamel (kind 1, 4)
    #   part 2: Drilled crystal glass beads (kind 5, 6)
    #   part 3: Mirror drawn silver bell & eyelet loop (kind 7, 12)
    #   part 4: Braided ice-blue textile lanyard cord (kind 9)
    PART_GROUP_BY_KIND = {
        0: 0, 2: 0, 3: 0, 8: 0, 10: 0, 11: 0,
        1: 1, 4: 1,
        5: 2, 6: 2,
        7: 3, 12: 3,
        9: 4,
    }
    grouped_batches: dict[int, list[tuple[np.ndarray, np.ndarray]]] = defaultdict(list)
    for (k, _), batch in zip(batches, prim_batches):
        grouped_batches[PART_GROUP_BY_KIND[k]].append(batch)

    parts: list[tuple[int, np.ndarray, np.ndarray]] = []
    for part_id in sorted(grouped_batches.keys()):
        cur_v: list[np.ndarray] = []
        cur_i: list[np.ndarray] = []
        cur_nv = 0
        for v_arr, i_arr in grouped_batches[part_id]:
            cur_v.append(v_arr)
            cur_i.append(i_arr + cur_nv)
            cur_nv += len(v_arr)
        v_cat = np.concatenate(cur_v, axis=0)
        i_cat = np.concatenate(cur_i, axis=0)
        used_verts = v_cat[i_cat]
        keys = used_verts.view("V16").ravel()
        _, first, inv = np.unique(keys, return_index=True, return_inverse=True)
        order = np.argsort(first)
        remap_u = np.empty(len(order), dtype=np.uint32)
        remap_u[order] = np.arange(len(order), dtype=np.uint32)
        final_v = used_verts[first[order]]
        final_i = remap_u[inv.ravel()].astype("<u2")
        assert len(final_v) <= 65535, f"Part {part_id} vertex count {len(final_v)} exceeded uint16 limit"
        parts.append((part_id, final_v, final_i))

    header = struct.pack("<4sIIf", b"ENBP", 1, len(parts), POS_SCALE)
    table = bytearray()
    body = bytearray()
    tot_v = 0
    tot_t = 0
    for pid, v_arr, i_arr in parts:
        nv = len(v_arr)
        ni = len(i_arr)
        tot_v += nv
        tot_t += ni // 3
        table += struct.pack("<IIII", pid, nv, ni, 0)
        body += v_arr.tobytes()
        body += i_arr.tobytes()
        if ni % 2 == 1:
            body += b"\x00\x00"

    out_bin.write_bytes(header + bytes(table) + bytes(body))
    elapsed = time.perf_counter() - t0
    print(
        f"Packed {out_bin.name} in {elapsed:.1f}s: {len(parts)} part(s), {tot_v} verts, "
        f"{orig_total_tris} -> {tot_t} tris ({tot_t / orig_total_tris * 100:.1f}%), "
        f"{out_bin.stat().st_size / 1024:.1f} KB"
    )


def main() -> None:
    src_html = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SOURCE_HTML
    if not src_html.exists():
        raise FileNotFoundError(f"Source HTML not found: {src_html}")

    print(f"Extracting Ice Rabbit assets from {src_html}...")
    verts, indices, tex_map, fb_img = extract_html_payloads(src_html)
    pack_textures(tex_map, DEMO_OUT_DIR)
    thumb_path = DEMO_OUT_DIR / "ice-rabbit-thumb.png"
    if not thumb_path.exists():
        build_thumbnail(fb_img, src_html, thumb_path)
    pack_enbp_mesh(verts, indices, tex_map[2], DEMO_OUT_DIR / "ice-rabbit.bin")


if __name__ == "__main__":
    main()
