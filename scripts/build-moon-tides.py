"""Run python scripts/build-moon-tides.py to generate the Moon Tides brooch and relief map. Requires NumPy, Pillow and SciPy."""
import math
import struct
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt

ROOT = Path(__file__).resolve().parent.parent
DEMO_OUT_DIR = ROOT / "public" / "assets" / "demo" / "enamel-pin"
DEMO_OUT_DIR.mkdir(parents=True, exist_ok=True)

POS_SCALE = 12500.0
RELIEF_CENTER_X = 0.0
RELIEF_CENTER_Z = -0.305
RELIEF_SPAN = 4.4  # covers x in [-2.2, +2.2], z in [-2.505, +1.895]
RELIEF_OUT_SIZE = 2048
RELIEF_SS = 2  # 4096x4096 supersampled EDT -> 2048x2048 anti-aliased PNG


def seq(a: float, b: float, n: int):
    return [a + i * (b - a) / n for i in range(n + 1)]


def cubic_path(data):
    out = [np.array(data[0], dtype=np.float64)]
    for seg in data[1:]:
        if len(seg) == 2:
            out.append(np.array(seg, dtype=np.float64))
        else:
            a = out[-1]
            b = np.array(seg[:2], dtype=np.float64)
            c = np.array(seg[2:4], dtype=np.float64)
            d = np.array(seg[4:6], dtype=np.float64)
            n = seg[6] if len(seg) > 6 else 16
            for i in range(1, n + 1):
                t = i / n
                w = 1.0 - t
                out.append(w**3 * a + 3 * w * w * t * b + 3 * w * t * t * c + t**3 * d)
    return out


# ---------------------------------------------------------------------------
# 1. Mesh builder with automatic outward winding & crease-aware smooth normals
# ---------------------------------------------------------------------------
class MeshCollector:
    """Collects manifold/piecewise-smooth triangle meshes in Blender coordinates
    (X right, Y back, Z up) with right-handed CCW outward winding."""

    def __init__(self):
        # Each entry: (verts_N3, normals_N3, mat_id, tris_M3)
        self.batches = []

    def add_mesh(
        self,
        verts,
        tris,
        mat_ids,
        crease_deg: float = 38.0,
        flip_if_inward: bool = True,
        closed_solid: bool = True,
    ):
        v = np.asarray(verts, dtype=np.float64)
        t = np.asarray(tris, dtype=np.int32)
        if isinstance(mat_ids, int):
            m = np.full(len(t), mat_ids, dtype=np.int32)
        else:
            m = np.asarray(mat_ids, dtype=np.int32)

        # Compute face normals (right-handed cross)
        e1 = v[t[:, 1]] - v[t[:, 0]]
        e2 = v[t[:, 2]] - v[t[:, 0]]
        fn = np.cross(e1, e2)
        areas = np.linalg.norm(fn, axis=1)
        valid = areas > 1e-12
        t = t[valid]
        m = m[valid]
        fn = fn[valid]
        areas = areas[valid]

        # Enforce consistent manifold winding across every shared edge (identical to
        # Blender's bmesh.ops.recalc_face_normals) before checking signed volume!
        if closed_solid and len(t) > 0:
            edge_faces = {}
            for fi, (a, b, c) in enumerate(t):
                for u, w in ((a, b), (b, c), (c, a)):
                    ek = (u, w) if u < w else (w, u)
                    edge_faces.setdefault(ek, []).append((fi, u < w))

            visited = np.zeros(len(t), dtype=np.bool_)
            flipped = np.zeros(len(t), dtype=np.bool_)
            for start in range(len(t)):
                if visited[start]:
                    continue
                visited[start] = True
                stack = [start]
                while stack:
                    cur = stack.pop()
                    cur_flip = bool(flipped[cur])
                    a, b, c = t[cur]
                    for u, w in ((a, b), (b, c), (c, a)):
                        ek = (u, w) if u < w else (w, u)
                        cur_dir = (u < w) ^ cur_flip
                        for nb, nb_orig_dir in edge_faces[ek]:
                            if nb == cur:
                                continue
                            # Across a manifold shared edge, neighboring faces must traverse
                            # the edge in OPPOSITE directions (cur_dir != nb_dir).
                            want_flip = (nb_orig_dir == cur_dir)
                            if not visited[nb]:
                                visited[nb] = True
                                flipped[nb] = want_flip
                                stack.append(nb)

            n_reoriented = int(np.sum(flipped))
            if n_reoriented > 0:
                t[flipped] = t[flipped][:, [0, 2, 1]]
                fn[flipped] = -fn[flipped]

            # Verify zero inconsistent shared edges remain
            bad_edges = 0
            for ek, entries in edge_faces.items():
                if len(entries) == 2:
                    (f0, d0), (f1, d1) = entries
                    if (d0 ^ bool(flipped[f0])) == (d1 ^ bool(flipped[f1])):
                        bad_edges += 1
            if bad_edges > 0:
                raise RuntimeError(f"Non-orientable manifold seam detected: {bad_edges} bad edges")

        # Enforce outward right-handed winding via signed volume for closed solids
        if flip_if_inward and closed_solid and len(t) > 0:
            signed_vol6 = np.sum(np.einsum("ij,ij->i", v[t[:, 0]], fn))
            if signed_vol6 < 0:
                t = t[:, [0, 2, 1]]
                fn = -fn

        unit_fn = fn / areas[:, None]
        cos_crease = math.cos(math.radians(crease_deg))

        # Split corners by (vertex_index, mat_id) and crease angle so flat faces &
        # material seams stay razor sharp while curved surfaces shade smoothly.
        nv = len(v)
        vert_tris = [[] for _ in range(nv)]
        for fi, (a, b, c) in enumerate(t):
            vert_tris[a].append(fi)
            vert_tris[b].append(fi)
            vert_tris[c].append(fi)

        out_pos = []
        out_nrm = []
        out_mat = []
        out_tris = np.empty_like(t)

        # Per-corner smoothed normal grouping
        corner_cache = {}
        for fi in range(len(t)):
            mid = int(m[fi])
            n0 = unit_fn[fi]
            for ci in range(3):
                vi = int(t[fi, ci])
                acc = np.zeros(3, dtype=np.float64)
                for adj in vert_tris[vi]:
                    if int(m[adj]) != mid:
                        continue
                    if np.dot(n0, unit_fn[adj]) >= cos_crease:
                        acc += fn[adj]  # area-weighted smooth normal
                nlen = np.linalg.norm(acc)
                cn = acc / nlen if nlen > 1e-12 else n0
                # Quantize normal key slightly so identical smooth corners merge cleanly
                key = (
                    vi,
                    mid,
                    int(round(cn[0] * 2048)),
                    int(round(cn[1] * 2048)),
                    int(round(cn[2] * 2048)),
                )
                idx = corner_cache.get(key)
                if idx is None:
                    idx = len(out_pos)
                    corner_cache[key] = idx
                    out_pos.append(v[vi])
                    out_nrm.append(cn)
                    out_mat.append(mid)
                out_tris[fi, ci] = idx

        self.batches.append(
            (
                np.asarray(out_pos, dtype=np.float64),
                np.asarray(out_nrm, dtype=np.float64),
                np.asarray(out_mat, dtype=np.int32),
                out_tris,
            )
        )

    def pack_enbp(self, out_path: Path):
        # Pack as single unified part (partId = 0) with uint16 indices
        all_pos = []
        all_nrm = []
        all_mat = []
        all_tris = []
        offset = 0
        for pos, nrm, mat, tris in self.batches:
            all_pos.append(pos)
            all_nrm.append(nrm)
            all_mat.append(mat)
            all_tris.append(tris + offset)
            offset += len(pos)

        pos = np.concatenate(all_pos, axis=0)
        nrm = np.concatenate(all_nrm, axis=0)
        mat = np.concatenate(all_mat, axis=0)
        tris = np.concatenate(all_tris, axis=0)

        # Deduplicate exact quantized vertices
        qpos = np.rint(pos * POS_SCALE).astype("<i2")
        qnrm = np.clip(np.rint(nrm * 32767.0), -32767, 32767).astype("<i2")
        interleaved = np.zeros((len(pos), 8), dtype="<i2")
        interleaved[:, :3] = qpos
        interleaved[:, 3:6] = qnrm
        interleaved[:, 6] = mat.astype("<u2").view("<i2")

        flat_idx = tris.ravel()
        tri_verts = interleaved[flat_idx]
        keys = tri_verts.view("V16").ravel()
        _, first, inv = np.unique(keys, return_index=True, return_inverse=True)
        order = np.argsort(first)
        remap = np.empty(len(order), dtype="<u4")
        remap[order] = np.arange(len(order), dtype="<u4")
        final_verts = tri_verts[first[order]]
        final_idx = remap[inv.ravel()]

        # Drop any triangle that became degenerate after int16 quantization
        p0 = final_verts[final_idx[0::3], :3].astype(np.int64)
        p1 = final_verts[final_idx[1::3], :3].astype(np.int64)
        p2 = final_verts[final_idx[2::3], :3].astype(np.int64)
        keep = np.any(np.cross(p1 - p0, p2 - p0) != 0, axis=1)
        final_idx = final_idx.reshape(-1, 3)[keep].ravel()

        nv = len(final_verts)
        ni = len(final_idx)
        assert nv <= 65535, f"Vertex count {nv} exceeded uint16 limit"
        idx_u16 = final_idx.astype("<u2")

        header = struct.pack("<4sIIf", b"ENBP", 1, 1, POS_SCALE)
        table = struct.pack("<IIII", 0, nv, ni, 0)
        pad = b"\x00\x00" if (ni % 2 == 1) else b""
        raw = header + table + final_verts.tobytes() + idx_u16.tobytes() + pad
        out_path.write_bytes(raw)
        print(
            f"wrote {out_path.name}: {nv} verts, {ni // 3} tris, {len(raw) / 1024:.1f} KB"
        )
        return nv, ni // 3


# ---------------------------------------------------------------------------
# 2. Analytical low-poly Medallion (hull + stepped circular ring)
# ---------------------------------------------------------------------------
def build_hull_edge():
    # The shoulders curve inward, then flare out into a lower arc parallel to the orbit.
    a = math.radians(127.0)
    b = math.radians(30.0)
    edge = [
        np.array([-1.88 * math.sin(t), 1.88 * math.cos(t)], dtype=np.float64)
        for t in seq(0.0, a, 36)
    ]
    edge += cubic_path(
        [
            edge[-1],
            (-1.415, -1.245, -1.625, -1.273, -1.625, -1.416, 12),
            (-1.625, -1.470, -1.580, -1.533, -1.79 * math.cos(b), -1.595, 6),
        ]
    )[1:]
    edge.extend(
        np.array([-1.79 * math.cos(t), -0.70 - 1.79 * math.sin(t)], dtype=np.float64)
        for t in seq(b, math.pi * 0.5, 18)[1:]
    )
    return edge + [np.array([-p[0], p[1]], dtype=np.float64) for p in edge[-2:0:-1]]


def compute_inset_norms(edge):
    n = len(edge)
    ns = []
    for i in range(n):
        e = edge[(i + 1) % n] - edge[i - 1]
        e = e / max(np.linalg.norm(e), 1e-12)
        ns.append(np.array([-e[1], e[0]], dtype=np.float64))
    return ns


def add_loft(
    mc: MeshCollector,
    edge,
    norms,
    profile,
    cap_center_xz=(0.0, -0.305),
    crease_deg=35.0,
    cap_rise=0.0,
):
    n = len(edge)
    verts = []
    tris = []
    mats = []

    for offset, dep, _ in profile:
        for v, u in zip(edge, norms):
            x, z = v + u * offset
            verts.append((float(x), float(-dep), float(z)))

    # Determine 2D signed area in (x, z) so cap & strip winding is guaranteed outward:
    # In right-handed (x, y, z): for a CCW loop in (x, z), (p_i - c) x (p_j - c) points along -Y (front)!
    area2_xz = sum(
        edge[i][0] * edge[(i + 1) % n][1] - edge[(i + 1) % n][0] * edge[i][1]
        for i in range(n)
    )
    ccw_xz = area2_xz > 0.0

    # Bottom cap (profile[0], back-facing +Y in Blender)
    c0_idx = len(verts)
    verts.append((cap_center_xz[0], float(-profile[0][1]), cap_center_xz[1]))
    m0 = profile[0][2]
    for i in range(n):
        j = (i + 1) % n
        tris.append((c0_idx, j, i) if ccw_xz else (c0_idx, i, j))
        mats.append(m0)

    # Side strips (outward radial normals as profile advances from +Y back toward -Y front)
    for k in range(1, len(profile)):
        mk = profile[k][2]
        r0 = (k - 1) * n
        r1 = k * n
        for i in range(n):
            j = (i + 1) % n
            if ccw_xz:
                tris.append((r0 + i, r0 + j, r1 + j))
                tris.append((r0 + i, r1 + j, r1 + i))
            else:
                tris.append((r0 + i, r1 + j, r0 + j))
                tris.append((r0 + i, r1 + i, r1 + j))
            mats.append(mk)
            mats.append(mk)

    # Top cap (profile[-1], front-facing -Y in Blender)
    last = (len(profile) - 1) * n
    c1_idx = len(verts)
    verts.append((cap_center_xz[0], float(-profile[-1][1] - cap_rise), cap_center_xz[1]))
    m1 = profile[-1][2]
    for i in range(n):
        j = (i + 1) % n
        tris.append((c1_idx, last + i, last + j) if ccw_xz else (c1_idx, last + j, last + i))
        mats.append(m1)

    mc.add_mesh(verts, tris, mats, crease_deg=crease_deg, flip_if_inward=False, closed_solid=True)


def add_star(mc, x, z, width, height, depth):
    # Four concave arcs outline the star. Its raised center lets each facet catch the light in turn.
    rays = np.array([(width, 0), (0, height), (-width, 0), (0, -height)])
    shape = [a * (1 - t) ** 2 + b * t ** 2
             for a, b in zip(rays, np.roll(rays, -1, axis=0))
             for t in seq(0.0, 1.0, 6)[:-1]]
    add_loft(mc, np.array(shape) + [x, z], shape, [
        (0, depth - 0.025, 0), (0, depth + 0.009, 0), (-0.12, depth + 0.016, 0)
    ], cap_center_xz=(x, z), crease_deg=19.0, cap_rise=0.028)


def build_medallion(mc: MeshCollector):
    # 1. Outer gold casting + granulated backplate (mat 1) + lower blue enamel field (mat 2)
    edge = build_hull_edge()
    ns = compute_inset_norms(edge)
    hull_profile = [
        (0.026, -0.085, 1),
        (0.015, -0.0835, 0),
        (0.005, -0.076, 0),
        (0.0, -0.0605, 0),
        (0.0, 0.065, 0),
        (0.004, 0.084, 0),
        (0.013, 0.095, 0),
        (0.027, 0.100, 0),
        (0.042, 0.098, 0),
        (0.051, 0.085, 0),
        (0.054, 0.084, 2),
        (0.063, 0.0945, 2),
        (0.085, 0.101, 2),
        (0.105, 0.1050, 2),
    ]
    add_loft(mc, edge, ns, hull_profile, cap_center_xz=(0.0, -1.14), crease_deg=34.0)

    # Polished gold rims frame the blue enamel ring around the satin gold disc.
    ring_n = 112
    ring = [
        np.array([math.cos(t), math.sin(t)], dtype=np.float64)
        for t in seq(0.0, math.tau, ring_n)[:-1]
    ]
    ring_profile = [
        (1.845, 0.072, 0),
        (1.875, 0.080, 0),
        (1.880, 0.110, 0),
        (1.875, 0.129, 0),
        (1.864, 0.1395, 0),
        (1.849, 0.1415, 0),
        (1.836, 0.1375, 0),
        (1.827, 0.126, 0),
        (1.825, 0.117, 0),
        (1.823, 0.116, 2),
        (1.815, 0.1245, 2),
        (1.792, 0.1295, 2),
        (1.720, 0.1322, 2),
        (1.580, 0.1330, 2),
        (1.465, 0.1318, 2),
        (1.430, 0.1290, 2),
        (1.411, 0.116, 2),
        (1.405, 0.141, 0),
        (1.392, 0.150, 0),
        (1.370, 0.151, 0),
        (1.355, 0.147, 0),
        (1.346, 0.131, 0),
        (1.335, 0.1375, 3),
        (1.320, 0.1418, 3),
        (1.280, 0.142, 3),
    ]
    add_loft(
        mc,
        ring,
        ring,
        [(r - 1.0, d, m) for r, d, m in ring_profile],
        cap_center_xz=(0.0, 0.0),
        crease_deg=36.0,
    )
    for x, z in [(0, 1.616), (0, -1.616), (-1.616, 0), (1.616, 0)]:
        add_star(mc, x, z, 0.154, 0.174, 0.133)
    add_star(mc, 0, -2.151, 0.192, 0.224, 0.105)
    add_star(mc, 0.36, 0.410, 0.134, 0.155, 0.153)


# ---------------------------------------------------------------------------
# 3. Analytical low-poly Bar-Pin Safety Fastener (closed/locked, clasp.py + hinge.py)
# ---------------------------------------------------------------------------
def arc2d(cx, cy, r, a_deg, b_deg, steps):
    return [
        (
            cx + r * math.cos(math.radians(a_deg + (b_deg - a_deg) * i / steps)),
            cy + r * math.sin(math.radians(a_deg + (b_deg - a_deg) * i / steps)),
        )
        for i in range(steps + 1)
    ]


def ear_clip_2d(poly):
    """Simple, deterministic ear-clipping triangulation for non-convex 2D polygons."""
    pts = [(float(x), float(y)) for x, y in poly]
    # Remove duplicate consecutive points
    cleaned = []
    for p in pts:
        if not cleaned or math.hypot(p[0] - cleaned[-1][0], p[1] - cleaned[-1][1]) > 1e-7:
            cleaned.append(p)
    if len(cleaned) > 2 and math.hypot(cleaned[0][0] - cleaned[-1][0], cleaned[0][1] - cleaned[-1][1]) < 1e-7:
        cleaned.pop()
    pts = cleaned
    n = len(pts)
    if n < 3:
        return pts, []

    # Ensure CCW orientation
    area2 = sum(
        pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1]
        for i in range(n)
    )
    if area2 < 0:
        pts = list(reversed(pts))

    def cross2(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    def point_in_tri(p, a, b, c):
        c1 = cross2(a, b, p)
        c2 = cross2(b, c, p)
        c3 = cross2(c, a, p)
        return c1 >= -1e-10 and c2 >= -1e-10 and c3 >= -1e-10

    idxs = list(range(len(pts)))
    tris = []
    guard = len(idxs) * len(idxs)
    while len(idxs) > 3 and guard > 0:
        guard -= 1
        clipped = False
        m = len(idxs)
        for k in range(m):
            i0 = idxs[(k - 1) % m]
            i1 = idxs[k]
            i2 = idxs[(k + 1) % m]
            a, b, c = pts[i0], pts[i1], pts[i2]
            if cross2(a, b, c) <= 1e-11:
                continue
            has_inside = False
            for j in idxs:
                if j in (i0, i1, i2):
                    continue
                if point_in_tri(pts[j], a, b, c):
                    has_inside = True
                    break
            if not has_inside:
                tris.append((i0, i1, i2))
                idxs.pop(k)
                clipped = True
                break
        if not clipped:
            # Degenerate collinear ear fallback
            tris.append((idxs[0], idxs[1], idxs[2]))
            idxs.pop(1)
    if len(idxs) == 3:
        tris.append((idxs[0], idxs[1], idxs[2]))
    return pts, tris


def add_punched_plate(
    mc: MeshCollector, axis: int, low: float, high: float, shape, bevel: float, mat_id: int
):
    """Punches a 2D silhouette along `axis` (0=X, 1=Y, 2=Z) with crisp 1-step
    chamfered edges (catching bright specular bevel glints at minimal triangle count)."""
    pts, cap_tris = ear_clip_2d(shape)
    n = len(pts)
    if n < 3 or not cap_tris:
        return

    # Compute inward miter normals for chamfered top/bottom rings
    in_norms = []
    for i in range(n):
        p_prev = pts[(i - 1) % n]
        p_curr = pts[i]
        p_next = pts[(i + 1) % n]
        e0 = np.array([p_curr[0] - p_prev[0], p_curr[1] - p_prev[1]], dtype=np.float64)
        e1 = np.array([p_next[0] - p_curr[0], p_next[1] - p_curr[1]], dtype=np.float64)
        l0 = max(np.linalg.norm(e0), 1e-12)
        l1 = max(np.linalg.norm(e1), 1e-12)
        n0 = np.array([-e0[1] / l0, e0[0] / l0])
        n1 = np.array([-e1[1] / l1, e1[0] / l1])
        ns = n0 + n1
        nl = np.linalg.norm(ns)
        if nl < 1e-6:
            in_norms.append(n0)
        else:
            # Clamp miter factor so acute tips never self-intersect
            scale = min(1.8, 1.0 / max(np.dot(ns / nl, n0), 0.35))
            in_norms.append((ns / nl) * scale)

    thick = high - low
    b = min(bevel, thick * 0.32)
    # Clamp bevel inset against shortest adjacent edge
    min_edge = min(
        math.hypot(pts[(i + 1) % n][0] - pts[i][0], pts[(i + 1) % n][1] - pts[i][1])
        for i in range(n)
    )
    b_in = min(b * 0.72, min_edge * 0.25)

    def embed(a, b_val, h):
        p = [float(a), float(b_val)]
        p.insert(axis, float(h))
        return tuple(p)

    # 4 rings: bottom-cap-inset (low), bottom-wall (low+b), top-wall (high-b), top-cap-inset (high)
    use_chamfer = b > 1e-5 and b_in > 1e-5
    if use_chamfer:
        ring_specs = [
            (low, b_in),
            (low + b, 0.0),
            (high - b, 0.0),
            (high, b_in),
        ]
    else:
        ring_specs = [(low, 0.0), (high, 0.0)]

    verts = []
    for h, inset in ring_specs:
        for (px, py), (nx, ny) in zip(pts, in_norms):
            verts.append(embed(px + nx * inset, py + ny * inset, h))

    tris = []
    # Bottom cap
    for a, b_idx, c in cap_tris:
        tris.append((a, c, b_idx))
    # Side / chamfer rings
    for r in range(len(ring_specs) - 1):
        r0 = r * n
        r1 = (r + 1) * n
        for i in range(n):
            j = (i + 1) % n
            tris.append((r0 + i, r0 + j, r1 + j))
            tris.append((r0 + i, r1 + j, r1 + i))
    # Top cap
    top_off = (len(ring_specs) - 1) * n
    for a, b_idx, c in cap_tris:
        tris.append((top_off + a, top_off + b_idx, top_off + c))

    mc.add_mesh(verts, tris, mat_id, crease_deg=36.0, closed_solid=True)


def add_turned(mc: MeshCollector, origin, axis_vec, profile, mat_id: int, n: int = 24):
    ax = np.asarray(axis_vec, dtype=np.float64)
    ax = ax / np.linalg.norm(ax)
    org = np.asarray(origin, dtype=np.float64)
    ref = np.array([1.0, 0.0, 0.0]) if abs(ax[0]) < 0.8 else np.array([0.0, 1.0, 0.0])
    s = np.cross(ax, ref)
    s /= np.linalg.norm(s)
    t = np.cross(ax, s)

    ring = [s * math.cos(math.tau * i / n) + t * math.sin(math.tau * i / n) for i in range(n)]
    verts = []
    for h, r in profile:
        base = org + ax * h
        for rv in ring:
            verts.append(tuple(base + rv * r))

    tris = []
    n_loops = len(profile)
    for k in range(n_loops - 1):
        r0 = k * n
        r1 = (k + 1) * n
        for j in range(n):
            jn = (j + 1) % n
            tris.append((r0 + j, r0 + jn, r1 + jn))
            tris.append((r0 + j, r1 + jn, r1 + j))

    # Start & end caps
    c0 = len(verts)
    verts.append(tuple(org + ax * profile[0][0]))
    for j in range(n):
        jn = (j + 1) % n
        tris.append((c0, jn, j))
    c1 = len(verts)
    verts.append(tuple(org + ax * profile[-1][0]))
    last = (n_loops - 1) * n
    for j in range(n):
        jn = (j + 1) % n
        tris.append((c1, last + j, last + jn))

    mc.add_mesh(verts, tris, mat_id, crease_deg=44.0, closed_solid=True)


def build_bar_pin_clasp(mc: MeshCollector):
    GOLD, DARKGOLD, SATIN = 6, 7, 8

    # 1. Tapered mounting strip + 2 flush round peened studs
    strip = [
        (-1.075, 0.227), (-1.058, 0.206), (-0.839, 0.206), (-0.630, 0.154),
        (1.237, 0.154), (1.267, 0.182), (1.267, 0.718), (1.237, 0.746),
        (-0.630, 0.746), (-0.839, 0.694), (-1.058, 0.694), (-1.075, 0.673),
    ]
    add_punched_plate(mc, 1, 0.085, 0.148, strip, 0.012, SATIN)
    for x in (0.547, -0.178):
        add_turned(
            mc,
            (x, 0.148, 0.45),
            (0, 1, 0),
            [(0.0, 0.135), (0.005, 0.142), (0.012, 0.137), (0.014, 0.125), (0.012, 0.111)],
            DARKGOLD,
            n=24,
        )
        add_turned(
            mc,
            (x, 0.160, 0.45),
            (0, 1, 0),
            [(0.0, 0.111), (0.009, 0.125), (0.025, 0.120), (0.038, 0.095), (0.044, 0.055), (0.0451, 0.004)],
            SATIN,
            n=24,
        )

    # 2. Fixed two-cheek fork + enclosed tip stop + spun dust cap
    cy, cz = 0.564, 0.545

    def fixed_ear(r, ap):
        a = math.degrees(math.asin(ap / 0.157))
        b = math.degrees(math.asin(ap / r))
        prof = [(0.148, 0.279), (0.175, 0.271), (0.212, 0.281), (0.286, 0.339), (0.398, 0.379)]
        prof += arc2d(cy, cz, 0.157, -90, -a, 7)
        prof += arc2d(cy, cz, r, -b, -360 + b, 24)
        prof += arc2d(cy, cz, 0.157, a, 90, 7)
        prof += [(0.296, 0.702), (0.201, 0.704), (0.168, 0.695), (0.148, 0.689)]
        return prof

    for x0, x1 in [(1.021, 1.096), (1.182, 1.257)]:
        add_punched_plate(mc, 0, x0, x1, fixed_ear(0.102, 0.053), 0.006, GOLD)

    cap_shape = arc2d(cy, cz, 0.142, 0, 345, 23)
    add_punched_plate(mc, 0, 1.257, 1.288, cap_shape, 0.009, GOLD)
    add_turned(
        mc,
        (1.288, cy, cz),
        (1, 0, 0),
        [(0.0, 0.126), (0.015, 0.120), (0.035, 0.096), (0.051, 0.064), (0.059, 0.022), (0.060, 0.006)],
        GOLD,
        n=24,
    )

    # 3. Closed coaxial C-barrel journals & locked rotary thumb latch
    def add_barrel(x0, x1, radius):
        a = math.degrees(math.asin(0.046 / radius))
        b = math.degrees(math.asin(0.046 / 0.055))
        shape = arc2d(cy, cz, radius, 90 + a, 450 - a, 24) + arc2d(cy, cz, 0.055, 450 - b, 90 + b, 20)
        add_punched_plate(mc, 0, x0, x1, shape, 0.0035, DARKGOLD)

    add_barrel(1.024, 1.100, 0.097)
    add_barrel(1.178, 1.251, 0.097)

    a = math.degrees(math.asin(0.046 / 0.174))
    b = math.degrees(math.asin(0.046 / 0.055))
    rim = arc2d(cy, cz, 0.174, 90 + a, 216, 14)
    rim += [
        (0.416, 0.372), (0.386, 0.315), (0.380, 0.285), (0.385, 0.260),
        (0.401, 0.246), (0.427, 0.246), (0.458, 0.259), (0.490, 0.297), (0.541, 0.343),
    ]
    rim += arc2d(cy, cz, 0.174, 270, 450 - a, 18) + arc2d(cy, cz, 0.055, 450 - b, 90 + b, 20)
    add_punched_plate(mc, 0, 1.100, 1.178, rim, 0.006, GOLD)

    # 4. Rolled U-yoke with pierced ears (hinge.py with lean WebGL tessellation)
    x0, y0 = -0.925, 0.430
    verts, tris = [], []

    def row(seq_pts):
        first = len(verts)
        verts.extend(seq_pts)
        return list(range(first, len(verts)))

    def join_rows(ra, rb, cyclic=True):
        m = len(ra)
        for i in range(m if cyclic else m - 1):
            j = (i + 1) % m
            tris.append((ra[i], ra[j], rb[j]))
            tris.append((ra[i], rb[j], rb[i]))

    half, root, hole = 0.133, 0.234, 0.092
    w = 8
    xx = [-half + 2 * half * i / w for i in range(w + 1)]
    outline = [(x, root - y0) for x in xx]
    outline += [(half, (root - y0) * (1 - i / 6)) for i in range(1, 6)]
    outline += [(half * math.cos(i * math.pi / 20), half * math.sin(i * math.pi / 20)) for i in range(21)]
    outline += [(-half, (root - y0) * i / 6) for i in range(1, 6)]
    for za, zb in ((0.246, 0.302), (0.662, 0.606)):
        outer, inner = [], []
        for z in (za, zb):
            outer.append(row((x0 + x, y0 + y, z) for x, y in outline))
            inner.append(
                row(
                    (x0 + x * hole / math.hypot(x, y), y0 + y * hole / math.hypot(x, y), z)
                    for x, y in outline
                )
            )
            join_rows(outer[-1], inner[-1])
        join_rows(*inner)
        join_rows(*(a[w:] + a[:1] for a in outer), cyclic=False)
    skins = []
    for r in (0.086, 0.030):
        bent = []
        for k in range(7):
            ang = math.pi * k / 12
            bent.append((root - r * math.sin(ang), 0.332 - r * math.cos(ang)))
        for k in range(7):
            ang = math.pi * k / 12
            bent.append((root - r * math.cos(ang), 0.576 + r * math.sin(ang)))
        rows = [row((x0 + x, y, z) for x in xx) for y, z in bent]
        for ra, rb in zip(rows, rows[1:]):
            join_rows(ra, rb, False)
        skins.append(rows)
    for end in (0, -1):
        join_rows(*([r[end] for r in surf] for surf in skins), cyclic=False)
    # Deduplicate welded U-yoke seam vertices before computing smooth normals
    u_v = np.asarray(verts, dtype=np.float64)
    u_keys = np.rint(u_v * 1e5).astype(np.int64)
    _, first, inv = np.unique(
        u_keys.view([("x", np.int64), ("y", np.int64), ("z", np.int64)]).ravel(),
        return_index=True,
        return_inverse=True,
    )
    u_tris = inv[np.asarray(tris, dtype=np.int32)]
    mc.add_mesh(u_v[first], u_tris, GOLD, crease_deg=38.0, closed_solid=True)

    # 5. Captive axle & peened rivet heads
    cap = [
        (0.208, 0.085), (0.208, 0.106), (0.212, 0.114), (0.220, 0.115),
        (0.233, 0.104), (0.245, 0.072), (0.251, 0.032), (0.2525, 0.005),
    ]
    axle_prof = [(-q, r) for q, r in reversed(cap)] + cap
    add_turned(mc, (x0, y0, 0.454), (0, 0, 1), axle_prof, GOLD, n=24)

    # 6. Seated needle + integral 1.5-turn torsion spring + S-bend reaction tail
    path_pts = [
        (1.249, 0.564, 0.545, 0.0006),
        (1.242, 0.564, 0.545, 0.0024),
        (1.200, 0.564, 0.545, 0.011),
        (1.065, 0.564, 0.545, 0.035),
        (1.033, 0.564, 0.545, 0.0373),
        (1.009, 0.564, 0.545, 0.038),
        (-0.850, 0.564, 0.545, 0.038),
        (x0, 0.564, 0.545, 0.038),
    ]
    coil_steps = 64
    ramp = 0.0625
    for i in range(1, coil_steps + 1):
        t = i / coil_steps
        u = min(t, 1.0 - t)
        p = (u * u / (2 * ramp) if u < ramp else u - ramp / 2) / (1.0 - ramp)
        p = p if t < 0.5 else 1.0 - p
        ang = 3.0 * math.pi * t
        path_pts.append((x0 - 0.134 * math.sin(ang), y0 + 0.134 * math.cos(ang), 0.545 - 0.182 * p, 0.038))
    start = -0.825
    path_pts.append((start, 0.296, 0.363, 0.038))
    s_rad = 0.180
    phi = math.acos(1.0 - 0.055 / s_rad)
    stop = start + 2.0 * s_rad * math.sin(phi)
    for i in range(1, 11):
        t = i * phi / 10
        path_pts.append((start + s_rad * math.sin(t), 0.296 - s_rad * (1.0 - math.cos(t)), 0.363, 0.038))
    for i in range(9, -1, -1):
        t = i * phi / 10
        path_pts.append((stop - s_rad * math.sin(t), 0.186 + s_rad * (1.0 - math.cos(t)), 0.363, 0.038))
    path_pts.extend(
        [
            (-0.424, 0.186, 0.363, 0.038),
            (-0.418, 0.186, 0.363, 0.036),
            (-0.414, 0.186, 0.363, 0.032),
            (-0.413, 0.186, 0.363, 0.026),
        ]
    )

    m_seg = 14
    centers = [np.array(p[:3], dtype=np.float64) for p in path_pts]
    n_verts = []
    n_tris = []
    for i, pt in enumerate(centers):
        d = centers[min(i + 1, len(centers) - 1)] - centers[max(i - 1, 0)]
        d /= max(np.linalg.norm(d), 1e-12)
        v_dir = np.array([-d[1], d[0], 0.0])
        v_dir /= max(np.linalg.norm(v_dir), 1e-12)
        w_dir = np.cross(d, v_dir)
        w_dir /= max(np.linalg.norm(w_dir), 1e-12)
        rad = path_pts[i][3]
        for j in range(m_seg):
            ang = math.tau * j / m_seg
            n_verts.append(tuple(pt + rad * (v_dir * math.cos(ang) + w_dir * math.sin(ang))))
    for i in range(len(centers) - 1):
        r0 = i * m_seg
        r1 = (i + 1) * m_seg
        for j in range(m_seg):
            jn = (j + 1) % m_seg
            n_tris.append((r0 + j, r0 + jn, r1 + jn))
            n_tris.append((r0 + j, r1 + jn, r1 + j))
    # End caps
    c_start = len(n_verts)
    n_verts.append(tuple(centers[0]))
    for j in range(m_seg):
        n_tris.append((c_start, (j + 1) % m_seg, j))
    c_end = len(n_verts)
    n_verts.append(tuple(centers[-1]))
    last_r = (len(centers) - 1) * m_seg
    for j in range(m_seg):
        n_tris.append((c_end, last_r + j, last_r + (j + 1) % m_seg))
    mc.add_mesh(n_verts, n_tris, GOLD, crease_deg=60.0, closed_solid=True)

    # 7. Spring tail strap
    def arch_pts(r):
        return (
            [(0.148, 0.363 - r)]
            + [(0.186 + r * math.sin(math.pi * i / 14), 0.363 - r * math.cos(math.pi * i / 14)) for i in range(15)]
            + [(0.148, 0.363 + r)]
        )

    strap_form = arch_pts(0.068) + arch_pts(0.043)[::-1]
    add_punched_plate(mc, 0, -0.525, -0.454, strap_form, 0.0035, DARKGOLD)


# ---------------------------------------------------------------------------
# 4. Moon Tides relief map (R = gold on blue enamel, G = polished trim on the gold disc, B = black enamel)
# ---------------------------------------------------------------------------
def chapter_ring():
    # Place two long ticks and five beads per quadrant, reserving the cardinal points for raised stars.
    marks = []
    for i in range(32):
        if i % 8 == 0:
            continue
        a = math.tau * i / 32
        c, s = math.cos(a), math.sin(a)
        if i % 8 in (3, 5):
            marks.append([((1.61 + r) * c - w * s, (1.61 + r) * s + w * c)
                          for r, w in [(-0.12, -0.018), (0.12, -0.018), (0.12, 0.018), (-0.12, 0.018)]])
        else:
            marks.append(arc2d(1.61 * c, 1.61 * s, 0.029, 0, 360, 32))

    # Keep the comet tails on the lower arc clear of the raised star in the middle.
    for sign in (-1, 1):
        for path in [
            [(0.27, -2.09), (0.66, -2.04, 1.02, -1.88, 1.34, -1.60),
             (1.10, -1.90, 0.62, -2.14, 0.27, -2.09)],
            [(0.27, -2.17), (0.54, -2.11, 0.84, -2.06, 1.08, -1.90),
             (0.88, -2.09, 0.50, -2.18, 0.27, -2.17)],
        ]:
            marks.append([(x * sign, z) for x, z in cubic_path(path)])
    return marks


def moon_and_stars():
    # Draw in the front artwork's coordinate system, then map all paths to the gold disc.
    moon = [
        (616, 221), (429, 211, 282, 364, 282, 545, 72),
        (282, 725, 428, 867, 606, 867, 72),
        (746, 867, 868, 777, 919, 656, 64),
        (871, 734, 784, 782, 687, 782, 60),
        (525, 782, 393, 650, 393, 488, 72),
        (393, 360, 486, 250, 616, 221, 72),
    ]
    polar_star = [
        (724, 232), (746, 385), (811, 332), (757, 400),
        (893, 427), (758, 444), (815, 516), (744, 458),
        (724, 615), (703, 458), (627, 524), (688, 444),
        (541, 427), (688, 403), (628, 332), (702, 385),
    ]
    spark = [(0, -24), (4, -10, 9, -4, 21, 0), (9, 4, 4, 10, 0, 24),
             (-4, 10, -9, 4, -21, 0), (-9, -4, -4, -10, 0, -24)]
    paths = [cubic_path(moon), polar_star, arc2d(928, 500, 10, 0, 360, 32)]
    for x, y in [(549, 341), (817, 670)]:
        paths.append([(x + u, y + v) for u, v in cubic_path(spark)])
    # Taper both ends of the tilted ellipse and leave a gap on either side of the satellite.
    angle = np.linspace(196, -47, 244)
    t = np.radians(angle)
    center = np.array([628 + 321 * np.cos(t) + 16 * np.sin(t),
                       618 - 108 * np.cos(t) + 50 * np.sin(t)]).T
    width = np.minimum(4.4, np.minimum((196 - angle) * 0.2, (angle + 47) * 0.35))
    edge = np.column_stack((np.cos(t), np.sin(t))) * width[:, None]
    orbit = [np.concatenate([(center + edge)[s], (center - edge)[s][::-1]])
             for s in (angle >= -5, angle <= -24)]

    def to_gold_disc(lines):
        return [(np.array(path) - [620, 540]) * [0.00348, -0.00348] for path in lines]

    return to_gold_disc(paths), to_gold_disc(orbit)


def rasterize(paths):
    size = RELIEF_OUT_SIZE * RELIEF_SS
    scale = size / RELIEF_SPAN
    center = (RELIEF_CENTER_X, RELIEF_CENTER_Z)
    layer = Image.new("1", (size, size))
    draw = ImageDraw.Draw(layer)
    for path in paths:
        points = (np.array(path) - center) * [scale, -scale] + size / 2
        draw.polygon([tuple(p) for p in points], fill=1)
    return np.asarray(layer)


def relief_channel(mask, outset, bevel):
    # Supersample the rounded bevels to reduce aliasing on fine ticks at oblique angles.
    distance = (distance_transform_edt(mask) - distance_transform_edt(~mask)) * (RELIEF_SPAN / len(mask))
    t = np.clip((distance + outset) / bevel, 0.0, 1.0)
    height = np.sqrt(1 - (1 - t) ** 2)
    shape = (RELIEF_OUT_SIZE, RELIEF_SS, RELIEF_OUT_SIZE, RELIEF_SS)
    return np.rint(height.reshape(shape).mean(axis=(1, 3)) * 255).astype(np.uint8)


def build_relief_map():
    marks = relief_channel(rasterize(chapter_ring()), 0.003, 0.021)
    bodies, orbit = moon_and_stars()
    inlay = rasterize(bodies)
    rim = relief_channel(inlay, 0.028, 0.017)
    # Expose gold where the orbit crosses the crescent and inlay black enamel where it crosses the disc.
    onyx = relief_channel(inlay ^ rasterize(orbit), 0.002, 0.016)
    assert marks.any() and onyx.any() and np.any(rim > onyx) and np.any(onyx > rim)
    out_path = DEMO_OUT_DIR / "moon-tides-relief.png"
    Image.fromarray(np.stack([marks, rim, onyx], axis=-1)).save(out_path, optimize=True)
    print(
        f"wrote {out_path.name}: {RELIEF_OUT_SIZE}x{RELIEF_OUT_SIZE} RGB, "
        f"{out_path.stat().st_size / 1024:.1f} KB"
    )


def main():
    mc = MeshCollector()
    build_medallion(mc)
    med_tris = sum(len(b[3]) for b in mc.batches)
    build_bar_pin_clasp(mc)
    total_raw_tris = sum(len(b[3]) for b in mc.batches)
    print(f"Medallion tris: {med_tris}, Bar-pin clasp tris: {total_raw_tris - med_tris}")
    mc.pack_enbp(DEMO_OUT_DIR / "moon-tides.bin")
    build_relief_map()


if __name__ == "__main__":
    main()
