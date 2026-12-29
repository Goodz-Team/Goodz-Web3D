"""Build the Yuzu Tanuki copper base, colored lacquer pools, and meniscus normals from design 02."""
import struct
from pathlib import Path

import numpy as np
import shapely as geo
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter
from shapely import LineString, Point, Polygon, union_all
from shapely.affinity import rotate, scale

OUT = Path(__file__).resolve().parents[1] / "public/assets/demo/enamel-pin"
MESH = OUT / "yuzu-tanuki.bin"
SCALE = 12500
COPPER = 6


def path(start, *segments):
    points = [np.array(start)]
    t = np.linspace(0, 1, 21)[1:, None]
    u = 1 - t
    for s in segments:
        if len(s) == 2:
            points.append(np.array(s))
        else:
            points.extend(u**3 * points[-1] + 3*u*u*t * s[:2] + 3*u*t*t * s[2:4] + t**3 * s[4:])
    return Polygon(points)


def stroke(width, start, a, b, end):
    t = np.linspace(0, 1, 32)[:, None]
    u = 1 - t
    return LineString(u**3 * start + 3*u*u*t * a + 3*u*t*t * b + t**3 * end).buffer(width / 2)


def oval(x, y, rx, ry, tilt=0):
    return rotate(scale(Point(x, y).buffer(1), rx, ry), tilt)


def artwork():
    # Coordinates start at the top left. Cut later shapes out of earlier layers to leave copper dividers.
    layers = []
    cream, fur, cocoa, peach = 0xFFF1D8, 0xD88A54, 0x8C4025, 0xFF9B76
    wood, band, mint, yuzu, leaf = 0xF8AD46, 0xFFCCAA, 0x77CFAC, 0xFFCD10, 0x82AD27

    def paint(color, shape, level=0, pair=False, detail=False):
        layers.append((color, shape, level, detail))
        if pair:
            layers.append((color, scale(shape, -1, 1, origin=(625, 0)), level, detail))

    # The seams between the staves converge toward the bottom of the oval tub.
    tub = path((125, 694), (1110, 694), (1054, 1015),
               (1030, 1214, 219, 1241, 159, 1012))
    for x in [201, 318, 490, 706, 866, 1018]:
        tub -= LineString([(x, 690), (x + (625 - x) * 0.08, 1185)]).buffer(2.6)
    paint(wood, tub)
    paint(band, path((137, 841), (209, 1031, 990, 1056, 1080, 826),
                     (1072, 881), (959, 1097, 236, 1073, 142, 893)), 1)
    paint(band, oval(616, 697, 492, 185), 1)
    paint(wood, oval(616, 684, 473, 168))
    paint(mint, path((149, 702), (202, 563, 1026, 555, 1082, 712),
                     (1004, 912, 243, 906, 149, 702)))
    for curve in [
        ((203, 711), (199, 692), (225, 675), (259, 678)),
        ((226, 735), (217, 745), (221, 753), (231, 760)),
        ((357, 809), (407, 810), (452, 789), (433, 765)),
        ((497, 801), (522, 794), (560, 818), (601, 798)),
        ((560, 756), (592, 739), (634, 765), (669, 754)),
        ((724, 790), (707, 802), (723, 822), (763, 828)),
        ((773, 771), (748, 778), (769, 800), (787, 806)),
        ((988, 692), (1010, 690), (1034, 704), (1033, 719)),
        ((973, 748), (987, 752), (993, 760), (987, 768)),
    ]:
        paint(0xD6F9EB, stroke(12, *curve), 1, detail=True)

    # Both wisps of steam curl inward and meet the tub at their base.
    paint(cream, path((235, 645), (178, 623, 255, 545, 170, 519),
                      (56, 488, 76, 373, 160, 325), (220, 294, 264, 267, 236, 233),
                      (212, 201, 186, 231, 206, 229), (253, 213, 242, 291, 194, 270),
                      (115, 236, 204, 108, 295, 144), (392, 180, 388, 330, 261, 370),
                      (186, 393, 196, 443, 229, 473), (298, 542, 201, 604, 235, 645)), 2)
    paint(cream, path((987, 666), (1019, 623, 955, 581, 1013, 531),
                      (1057, 491, 1028, 456, 986, 435), (901, 387, 955, 251, 1059, 269),
                      (1154, 284, 1167, 407, 1090, 413), (1035, 409, 1072, 339, 1095, 361),
                      (1063, 342, 1036, 385, 1083, 427), (1142, 482, 1127, 544, 1053, 572),
                      (996, 593, 1047, 637, 987, 666)), 2)

    # Face, ears, cream muzzle, and curved eyelids.
    paint(cocoa, path((355, 450), (271, 399, 310, 197, 441, 222),
                      (503, 230, 556, 299, 562, 362)), 1, True)
    paint(peach, path((389, 409), (354, 300, 385, 250, 479, 329)), 2, True)
    paint(fur, path((350, 439), (449, 247, 803, 244, 906, 448),
                    (956, 464, 990, 509, 934, 502), (975, 534, 992, 572, 947, 557),
                    (984, 607, 964, 632, 939, 604), (956, 692, 790, 697, 621, 695),
                    (471, 693, 281, 692, 292, 604), (262, 631, 254, 589, 299, 538),
                    (253, 544, 278, 503, 315, 482), (248, 477, 302, 433, 350, 439)), 2)
    paint(cocoa, oval(478, 512, 121, 73, -37), 3, True)
    paint(cream, path((361, 606), (395, 578, 469, 596, 504, 569),
                      (551, 534, 556, 491, 626, 491), (689, 491, 700, 536, 742, 569),
                      (780, 601, 858, 581, 891, 611), (892, 682, 800, 692, 623, 696),
                      (474, 689, 372, 703, 361, 606)), 3)
    paint(peach, oval(400, 589, 63, 40, -17), 4, True)
    paint(cream, stroke(16, (458, 529), (479, 499), (523, 486), (545, 510)), 4, pair=True, detail=True)
    smile = stroke(11, (575, 549), (581, 578), (627, 572), (627, 540))
    nose = oval(627, 521, 26, 15) | LineString([(627, 520), (627, 544)]).buffer(5)
    paint(0x71351E, nose | smile | scale(smile, -1, 1, origin=(627, 0)), 4, detail=True)

    # Paws resting on the water and the lines between the toes.
    paw = path((401, 688), (406, 603, 545, 617, 555, 693),
               (562, 725, 535, 745, 514, 731), (505, 749, 478, 750, 463, 733),
               (439, 745, 394, 728, 401, 688))
    paint(cocoa, paw, 4, True)
    paint(0x612C18, stroke(9, (463, 696), (465, 705), (472, 728), (462, 735)), 5, pair=True, detail=True)
    paint(0x612C18, stroke(9, (510, 699), (517, 708), (516, 721), (514, 732)), 5, pair=True, detail=True)

    # Add a stem and leaf vein to the yuzu on the head. The other two yuzu are half submerged.
    paint(yuzu, path((508, 246), (508, 184, 557, 136, 615, 146),
                     (680, 136, 748, 183, 743, 249), (742, 307, 688, 331, 631, 319),
                     (567, 335, 503, 302, 508, 246)), 4)
    paint(leaf, path((616, 165), (605, 108, 622, 75, 653, 110),
                     (714, 22, 759, 96, 812, 67), (802, 164, 708, 195, 648, 147),
                     (637, 149, 641, 176, 616, 165)), 5)
    paint(0xFADD70, stroke(6, (677, 131), (695, 115), (720, 107), (739, 106)), 6, detail=True)
    paint(yuzu, path((240, 754), (247, 643, 401, 645, 414, 751),
                     (417, 791, 252, 796, 240, 754)), 2)
    paint(yuzu, path((795, 793), (803, 696, 951, 682, 969, 780),
                     (960, 817, 813, 831, 795, 793)), 2)
    paint(leaf, path((885, 726), (890, 696, 922, 688, 958, 694),
                     (952, 725, 921, 742, 885, 726)), 3)
    for x, y in [(667, 210), (637, 243), (691, 237), (674, 268), (325, 694),
                 (359, 725), (335, 750), (370, 750), (845, 778), (867, 753), (879, 784)]:
        paint(0xE99B07, oval(x, y, 9, 6, -8), 5 if y < 300 else 3, detail=True)
    return layers


def hardware():
    # Reuse ENBP items 1, 2, and 3 (pin, spring, and butterfly clutch) unchanged.
    data = MESH.read_bytes()
    magic, version, parts, scale, part, nv, ni, _ = struct.unpack_from("<4sIIf4I", data)
    if (magic, version, parts, scale, part) != (b"ENBP", 1, 1, SCALE, 0):
        raise ValueError("需要单部件 ENBP v1 徽章")
    vertices = np.frombuffer(data, "<i2", nv * 8, 32).reshape(-1, 8)
    faces = np.frombuffer(data, "<u2", ni, 32 + nv * 16).reshape(-1, 3)
    keep = vertices[:, 7] != 0
    if set(vertices[keep, 7]) != {1, 2, 3}:
        raise ValueError("背扣组件不完整")
    return vertices[keep], (keep.cumsum() - 1)[faces[keep[faces].all(axis=1)]]


class Badge:
    def __init__(self):
        vertices, faces = hardware()
        self.vertices = [vertices]
        self.faces = [faces]
        self.count = len(vertices)

    def add(self, xyz, normals, faces, kind):
        # Convert right-handed millimeter coordinates to ENBP's Blender space. Check winding after quantization.
        pos = xyz[:, [0, 2, 1]] / [7.5, -7.5, 7.5] - [0, 0, 0.305]
        nor = normals[:, [0, 2, 1]] * [1, -1, 1]
        v = np.zeros((len(pos), 8), dtype="<i2")
        v[:, :3] = np.rint(pos * SCALE)
        v[:, 3:6] = np.rint(nor * 32767)
        v.view("<u2")[:, 6] = kind
        a, b, c = v[faces, :3].astype(float).transpose(1, 0, 2)
        dot = (np.cross(b-a, c-a) * v[faces, 3:6].sum(axis=1)).sum(axis=1)
        faces[dot < 0] = faces[dot < 0, ::-1]
        self.faces.append(faces[dot != 0] + self.count)
        self.vertices.append(v)
        self.count += len(v)

    def cap(self, shape, z, kind, direction=1):
        tris = geo.constrained_delaunay_triangles(shape)
        xy = geo.get_coordinates(tris).reshape(-1, 4, 2)[:, :3, :].reshape(-1, 2)
        xyz = np.column_stack((xy, np.full(len(xy), z)))
        self.add(xyz, np.tile([0, 0, direction], (len(xy), 1)),
                 np.arange(len(xy)).reshape(-1, 3), kind)

    def loft(self, shape, profile, kind=0, cap=0, direction=1):
        # Each profile point gives inset and height in mm, then normal elevation in degrees.
        # Inner and outer rings wind in opposite directions.
        for poly in geo.get_parts(geo.orient_polygons(shape)):
            rings = []
            for boundary in [poly.exterior, *poly.interiors]:
                xy = np.array(boundary.coords[:-1])
                edge = np.roll(xy, -1, axis=0) - xy
                normal = edge[:, ::-1] * [1, -1] / np.linalg.norm(edge, axis=1)[:, None]
                bisector = normal + np.roll(normal, 1, axis=0)
                offset = bisector / (normal * bisector).sum(axis=1)[:, None]
                unit = bisector / np.linalg.norm(bisector, axis=1)[:, None]
                # Limit the inset at tight corners so adjacent bevels do not cross.
                shrink = (np.roll(offset, -1, axis=0) - offset) * profile[-1][0]
                limit = np.minimum(1, 0.82 * (edge*edge).sum(axis=1) / np.maximum((edge*shrink).sum(axis=1), 1e-10))
                offset *= np.minimum(limit, np.roll(limit, 1))[:, None]
                n = len(xy)
                xyz, normals = [], []
                for inset, z, angle in profile:
                    p = xy - inset * offset
                    xyz.append(np.column_stack((p, np.full(n, z))))
                    a = np.deg2rad(angle)
                    normals.append(np.column_stack((unit * np.cos(a), np.full(n, np.sin(a)))))
                i = np.arange(n * (len(profile) - 1))
                j = np.where(i % n == n-1, i+1-n, i+1)
                faces = np.column_stack((i, j, j+n, i, j+n, i+n)).reshape(-1, 3)
                self.add(np.vstack(xyz), np.vstack(normals), faces, kind)
                rings.append(p)
            top = Polygon(rings[0], rings[1:])
            assert top.is_valid, (kind, geo.is_valid_reason(top))
            self.cap(top, z, cap, direction)

    def write(self):
        vertices, ids = np.unique(np.vstack(self.vertices), axis=0, return_inverse=True)
        faces = ids.ravel()[np.vstack(self.faces)]
        if len(vertices) > 65535:
            raise ValueError("超出单部件 16 位顶点上限")
        header = struct.pack("<4sIIf4I", b"ENBP", 1, 1, SCALE, 0, len(vertices), faces.size, 0)
        payload = header + vertices.tobytes() + faces.astype("<u2").tobytes()
        tmp = MESH.with_suffix(".tmp")
        tmp.write_bytes(payload + bytes(-len(payload) % 4))
        tmp.replace(MESH)
        print(f"{MESH.name}: {len(vertices)} vertices, {len(faces)} triangles")


def bake_enamel(pools):
    # Measure distance to the pool edges in mm using the shader's orthographic projection.
    # Inner and outer walls share the same meniscus profile.
    size = 2048
    step = 32 / size
    axis = (np.arange(size) + 0.5) * step - 16
    x, y = axis[None, :], -axis[:, None]
    geo.prepare(pools)
    inside = geo.contains_xy(pools, x, y)
    dist = distance_transform_edt(inside).astype(np.float32) * step
    # Match the original concave lacquer profile, which rises at the metal walls and stays flat in the center.
    height = gaussian_filter(0.11 * np.exp(-dist / 0.234), 1.3)
    dy, dx = np.gradient(height, step)
    nz = 1 / np.sqrt(1 + dx*dx + dy*dy)
    normal = np.stack((-dx * nz, dy * nz), axis=-1)
    encoded = 0.5 + 0.5 * np.sign(normal) * np.sqrt(np.abs(normal) / 0.90)
    rgb = np.zeros((size, size, 3), dtype=np.uint8)
    rgb[:, :, :2] = np.rint(encoded.clip(0, 1) * 255)
    rgb[:, :, 2] = 255 * inside
    Image.fromarray(rgb).save(OUT / "yuzu-tanuki-normal.png", optimize=True)
    rgb[:, :, 0] = np.rint(255 * 0.54 * np.exp(-dist / 0.117))
    rgb[:, :, 1] = np.rint(255 * gaussian_filter((~inside).astype(np.float32), 0.032 / step))
    rgb[:, :, 2] = 0
    shade = Image.fromarray(rgb).resize((1024, 1024), Image.Resampling.LANCZOS)
    shade.save(OUT / "yuzu-tanuki-shade.png", optimize=True)


def build():
    def mm(shape):
        return geo.transform(shape, lambda p: (p - [619, 620]) * [0.0271, -0.0271])

    badge = Badge()
    layers = artwork()
    covered = Polygon()
    pools = []
    for color, shape, level, detail in reversed(layers):
        shape = shape.buffer(0)
        material = 0x8000 | (color >> 9 & 0x7c00) | (color >> 6 & 0x3e0) | (color >> 3 & 31)
        # Keep the water and tub above the metal base at z = 1.04 mm so both remain visible.
        z = 1.10 + 0.055 * level
        # Lay the eyes and ripples directly over the lacquer to keep copper rims from obscuring fine strokes.
        if detail:
            badge.loft(mm(shape.simplify(0.30)), [(0, 1.02, 5), (0, z + 0.035, 38),
                       (0.018, z + 0.065, 85)], COPPER, cap=material)
            continue
        visible = shape - covered
        covered |= shape
        filled = visible.buffer(-4.3).buffer(3).simplify(0.38)
        for poly in geo.get_parts(filled):
            if poly.area < 25:
                continue
            w = 0.048
            pool = mm(poly)
            # The lacquer sits 0.20 mm below the rim. Bake normals and occlusion relative to the inner wall.
            badge.loft(pool, [(0, 1.02, 5), (0, z + 0.17, 28), (w * 0.5, z + 0.20, 90),
                              (w, z + 0.17, 146), (w, z, 172)], COPPER, cap=material)
            pools.append(pool.buffer(-w))

    hull = mm(covered.buffer(18).buffer(-7).simplify(0.48))
    assert hull.geom_type == "Polygon" and len(hull.interiors) == 2
    # Preserve the mold parting line, frosted backplate, polished rear rim, and embossed clutch.
    badge.cap(hull, -0.85, 1, -1)
    badge.loft(hull, [(0, -0.85, -35), (-0.055, -0.73, 0),
                      (-0.055, -0.06, 0), (-0.075, -0.025, -31), (-0.075, 0.025, 31),
                      (-0.055, 0.06, 0), (0, 1.02, 5), (0.03, 1.12, 29),
                      (0.11, 1.21, 60), (0.17, 1.23, 93), (0.23, 1.19, 132),
                      (0.27, 1.04, 167)], COPPER, cap=COPPER)
    trim = (hull.buffer(-0.12) - hull.buffer(-0.39)).simplify(0.012)
    badge.loft(trim, [(0, -0.84, 0), (0.025, -0.92, -25),
                      (0.07, -0.95, -80)], COPPER, cap=COPPER, direction=-1)
    badge.write()
    bake_enamel(union_all(pools))


if __name__ == "__main__":
    build()
