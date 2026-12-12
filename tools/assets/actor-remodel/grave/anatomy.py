"""Graveback. Shared anatomy in rig bind space (+X muzzle, +Z dorsal). MIT."""

import sys
from math import copysign, cos, exp, pi, sin

import bpy
from mathutils import Vector as V

family, rank = sys.argv[-3:-1]
# Local bind-coordinate length per sculpt unit.
unit = {
    "dretch": 0.24,
    "basilisk": 0.46,
    "marauder": 0.98,
    "dragoon": 2.37,
    "matron": 0.40,
    "brood-pod": 0.15,
}.get(family, 1)
elite = rank == "elite"

bpy.ops.wm.read_factory_settings(use_empty=True)
up = V((0, 0, 1))
front = V((1, 0, 0))
side = V((0, 1, 0))
verts, faces, paint, weights, regions = [], [], [], [], []


def ease(x):
    x = min(1, max(0, x))
    return x * x * (3 - 2 * x)


def mesh_object(points, triangles):
    mesh = bpy.data.meshes.new("Graveback")
    mesh.from_pydata(points, [], triangles)
    mesh.update()
    obj = bpy.data.objects.new(mesh.name, mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    return obj


def apply(obj, kind, **settings):
    mod = obj.modifiers.new(kind, kind)
    for k, v in settings.items():
        setattr(mod, k, v)
    bpy.ops.object.modifier_apply(modifier=mod.name)


def bridge(start, n, rows):
    for j in range(rows - 1):
        for i in range(n):
            a = start + j * n + i
            b = start + j * n + (i + 1) % n
            yield a, b, b + n, a + n
    yield tuple(reversed(range(start, start + n)))
    end = start + (rows - 1) * n
    yield tuple(range(end, end + n))


# Fuse bellies before reducing, so that oblique insertions produce real
# creases, and the same skin can stretch across the wrist and elbow.
def mass(parts, skin, region, budget, voxel=0.062):
    points, polys = [], []
    for a, b, w, h in parts:
        a, b = V(a), V(b)
        axis = (b - a).normalized()
        lateral = axis.cross(up if abs(axis.z) < 0.93 else front).normalized()
        depth = axis.cross(lateral)
        polys.extend(bridge(len(points), 20, 15))
        for j in range(15):
            q = pi * ((j + 0.1) / 14.2 - 0.5)
            mid = a.lerp(b, 0.5 + 0.5 * sin(q))
            for i in range(20):
                u = pi * i / 10
                points.append(mid + cos(q) * (lateral * (w * cos(u)) + depth * (h * sin(u))))
    obj = mesh_object(points, polys)
    obj.data.remesh_voxel_size = voxel
    bpy.ops.object.voxel_remesh()
    apply(obj, "SMOOTH", factor=0.76, iterations=6)
    apply(obj, "DECIMATE", ratio=budget / (len(obj.data.polygons) * 2))
    base = len(verts)
    for v in obj.data.vertices:
        p = v.co.copy()
        verts.append(p)
        weights.append(skin(p))
        paint.append(("hide", 0.5, 0))
    obj.data.calc_loop_triangles()
    for tri in obj.data.loop_triangles:
        faces.append(tuple(base + i for i in tri.vertices))
        regions.append(region)
    bpy.data.objects.remove(obj, do_unlink=True)


def signed(a, exponent):
    return copysign(abs(a) ** exponent, a)


def loft(bone, region, pigment, rows, n=10, dorsal=up, power=1, keel=0, axial=None):
    """Sweep a closed shell. Cross sections carry growth and rim coordinates."""
    points = [V(r[:3]) for r in rows]
    start = len(verts)
    for j, (p, row) in enumerate(zip(points, rows)):
        tangent = axial or (points[min(j + 1, len(rows) - 1)] - points[max(0, j - 1)]).normalized()
        lateral = dorsal.cross(tangent).normalized()
        normal = tangent.cross(lateral)
        t = j / (len(rows) - 1)
        for i in range(n):
            theta = 2 * pi * i / n
            x, z = signed(sin(theta), power), signed(-cos(theta), power)
            ridge = max(0, z) ** 3 * (1 - abs(x)) ** 5
            width, depth = row[3:]
            thick = depth * z + keel * ridge * sin(t * pi)
            point = p + x * width * lateral + thick * normal
            if pigment == "vault" and z > 0:
                # A sagittal suture set between two ridges. They fork at
                # the occiput and converge into the downturned beak.
                dx = abs(x) - (0.18 + 0.52 * (1 - t))
                point.z += z * ease((1 - t) * 2.65) * (0.215 * exp(-37 * dx * dx) - 0.064 * exp(-90 * x * x))
                point.x += z * sin(pi * t) ** 2 * (0.06 - 0.1 * abs(x))
                point.y *= 1 + 0.17 * (1 - t) * z
            if pigment in ("slate", "crest") and keel > 0.13 * unit:
                # Small asymmetric chips along exposed lateral ridges.
                chip = sin((21 * p.x + 6 * p.y) / unit + 15 * x) ** 6
                point -= lateral * (0.072 * unit * x**9 * chip * sin(pi * t))
            verts.append(point)
            weights.append({bone: 1})
            paint.append((pigment, t, abs(x) ** 6 + 0.36 * ridge))
    for f in bridge(start, n, len(rows)):
        for k in range(2, len(f)):
            faces.append((f[0], f[k - 1], f[k]))
            regions.append(region + 10 * {"furnace": 1, "vent": 2, "acid": 1}.get(pigment, 0))


def scale(bone, a, b, width, depth, normal=up, curl=0.25, kind="slate"):
    # Rounded root, flared cutting edge, upswept tip. Centre keel gives the
    # overlapping rows a continuous highlight in a foreshortened view.
    a, b = V(a), V(b)
    axis = (b - a).normalized()
    rows = []
    for t, w, h, lift in [
        (0, 0.38, 0.38, -0.65),
        (0.21, 0.82, 0.91, -0.16),
        (0.44, 1, 0.91, 0),
        (0.69, 0.80, 0.62, 0.29),
        (0.88, 0.385, 0.31, 0.72),
        (1, 0.042, 0.06, 1),
    ]:
        p = a.lerp(b, t) + normal * (curl * lift)
        rows.append((*p, width * w, depth * h))
    loft(bone, 6, kind, rows, 12, normal, 0.89, depth * 0.97, axis)


def hook(bone, region, a, b, c, r, kind="ivory", n=8):
    a, b, c = V(a), V(b), V(c)
    rows = []
    for t, w in [(0, 0.81), (0.17, 1), (0.39, 0.84), (0.62, 0.54), (0.84, 0.24), (1, 0.018)]:
        p = a * (1 - t) ** 2 + 2 * t * (1 - t) * b + c * t * t
        rows.append((*p, w * r, 0.79 * w * r))
    loft(bone, region, kind, rows, n, side if abs((a - c).normalized().y) < 0.7 else front)


def axis_for(axis):
    return up if abs(axis.z) < 0.87 else front


def segment(bone, a, b, r, kind="slate", region=5, tip=0.55, bow=None, n=10):
    """Tapered limb with a buried ball at each joint."""
    a, b = V(a), V(b)
    axis = (b - a).normalized()
    bow = V(bow) if bow else up * 0
    rows = []
    for t, w in [
        (-0.09, 0.39),
        (0.05, 0.87),
        (0.26, 1),
        (0.62, 0.67 + 0.24 * tip),
        (0.94, tip),
        (1.1, tip * 0.36),
    ]:
        rows.append((*a.lerp(b, t) + bow * sin(pi * t), w * r, w * r * 0.91))
    loft(bone, region, kind, rows, n, axis_for(axis), 0.93, r * 0.11, axis)


def bulb(bone, center, radii, kind="hide", region=1, n=14, axis=front):
    axis = V(axis).normalized()
    length, w, h = radii
    rows = []
    for j in range(9):
        q = (j / 8 - 0.5) * 3.056
        rows.append((*V(center) + axis * (length * sin(q)), w * cos(q), h * cos(q)))
    loft(bone, region, kind, rows, n, axis_for(axis), 0.96, 0, axis)


def seam(bone, path, r, kind="bone", region=6):
    """Curved, tapered rib or tendon."""
    points = list(map(V, path))
    guide = axis_for((points[-1] - points[0]).normalized())
    rows = []
    for i, p in enumerate(points):
        w = r * (0.37 + 0.63 * sin(pi * i / (len(points) - 1)) ** 0.45)
        rows.append((*p, w, w * 0.86))
    loft(bone, region, kind, rows, 8, guide)


def mouth(skull, jaw, center, size, teeth=5):
    """A recurved bite with roots sunk into separate moving gums."""
    x, y, z = center
    pt = lambda a, b, c: (x + size * a, y + size * b, z + size * c)
    bulb(skull, pt(-0.34, 0, 0), (0.48 * size, 0.82 * size, 0.71 * size), "throat", 2)
    for bone, s in ((skull, 1), (jaw, -1)):
        bulb(bone, pt(-0.05, 0, 0.49 * s), (0.37 * size, 0.79 * size, 0.195 * size), "gum", 2)
        for i in range(teeth):
            b = (i / (teeth - 1) - 0.5) * 1.24
            a = 0.21 - 0.34 * b * b
            h = 0.08 + 0.15 * ((i + int(s > 0)) % 2)
            hook(
                bone,
                2,
                pt(a, b, 0.52 * s),
                pt(a + 0.17, b, 0.26 * s),
                pt(a - 0.04, b * 0.88, h * s),
                size * 0.113,
                "ivory",
                7,
            )
