"""Bake the individual rank tiles offline. No camera or game light baked in."""

import json
from math import cos, sin, sqrt

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree


def occlusion(mesh):
    tree = BVHTree.FromPolygons(
        [v.co for v in mesh.vertices], [f.vertices[:] for f in mesh.polygons], all_triangles=True
    )
    rays = []
    for i in range(24):
        r = sqrt((i + 0.5) / 24)
        rays.append((cos(i * 2.39996) * r, sin(i * 2.39996) * r, sqrt(1 - r * r)))
    result = []
    for v in mesh.vertices:
        n = v.normal
        a = n.orthogonal().normalized()
        b = n.cross(a)
        o = v.co + n * 0.017
        shade = 0
        for x, y, z in rays:
            d = tree.ray_cast(o, a * x + b * y + n * z, 1.65)[3]
            if d is not None:
                shade += (1 - d / 1.65) ** 1.35
        result.append(1 - shade / len(rays))
    return np.array(result)


# Dark roots, exposed edges and microsurface roughness per tissue.
palette = {
    "furnace": ((87, 12, 5), (255, 106, 32), 67),
    "vent": ((54, 6, 36), (245, 83, 103), 71),
    "acid": ((33, 50, 12), (181, 229, 48), 58),
    "sac": ((52, 12, 48), (202, 66, 119), 65),
    "yolk": ((92, 21, 13), (255, 157, 48), 61),
    "web": ((65, 19, 17), (214, 87, 26), 110),
    "shell": ((39, 27, 24), (230, 211, 167), 98),
    "bronze": ((43, 19, 21), (188, 107, 51), 85),
    "jade": ((7, 26, 30), (72, 154, 144), 76),
    "ink": ((13, 10, 23), (79, 74, 108), 82),
    "sinew": ((31, 10, 23), (161, 67, 63), 95),
    "knuckle": ((91, 48, 37), (255, 232, 188), 103),
    "maul": ((14, 20, 33), (86, 108, 126), 87),
    "hide": ((19, 13, 22), (102, 47, 45), 107),
    "vault": ((43, 19, 25), (233, 217, 174), 87),
    "slate": ((15, 18, 29), (68, 91, 100), 75),
    "crest": ((22, 28, 40), (105, 134, 135), 82),
    "bone": ((64, 44, 40), (226, 210, 166), 104),
    "ivory": ((108, 40, 25), (255, 234, 184), 76),
    "claw": ((42, 23, 29), (149, 121, 88), 82),
    "throat": ((9, 4, 11), (46, 9, 20), 125),
    "gum": ((42, 6, 16), (173, 40, 44), 65),
}


def raster(mesh, paint, dim):
    # Interpolate the bind position and growth direction in every UV island.
    ao = occlusion(mesh)
    attrs = np.array(
        [
            [*v.co, ao[i], t, rim, list(palette).index(tag)]
            for i, (v, (tag, t, rim)) in enumerate(zip(mesh.vertices, paint))
        ]
    )
    data = np.zeros((dim, dim, 7))
    data[:, :, 6] = -1
    uv = np.array([v.uv[:] for v in mesh.uv_layers.active.data]) * dim - 0.5
    for p in mesh.polygons:
        (ax, ay), (bx, by), (cx, cy) = uv[p.loop_start : p.loop_start + 3]
        det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
        if abs(det) < 0.001:
            continue
        x = np.arange(int(min(ax, bx, cx)), int(max(ax, bx, cx)) + 1)
        y = np.arange(int(min(ay, by, cy)), int(max(ay, by, cy)) + 1)
        u = ((x - ax) * (cy - ay) - (y[:, None] - ay) * (cx - ax)) / det
        v = ((y[:, None] - ay) * (bx - ax) - (x - ax) * (by - ay)) / det
        j, i = np.nonzero((u >= 0) & (v >= 0) & (u + v <= 1.00001))
        a, b, c = attrs[list(p.vertices)]
        data[y[j], x[i]] = a + (b - a) * u[j, i, None] + (c - a) * v[j, i, None]
    return data


def noise(x, y, z):
    # Continuous value noise keeps the grain aligned across UV seams.
    u, v, w = np.floor(x), np.floor(y), np.floor(z)
    i = u + 371 * v + 1973 * w

    def blend(t, a, b):
        return a + (b - a) * t * t * (3 - 2 * t)

    def h(k):
        return (np.sin(k * 17.439) * 18749.33) % 1 - 0.5

    def xy(k):
        return blend(y - v, blend(x - u, h(k), h(k + 1)), blend(x - u, h(k + 371), h(k + 372)))

    return blend(z - w, xy(i), xy(i + 1973))


def surface(data, out, finish=None):
    valid = data[:, :, 6] >= 0
    x, y, z, ao, t, rim, index = data[valid].T
    index = index.round().astype(int)
    coarse = noise(2 * x, 2 * y, 2 * z)
    pock = noise(8 * x, 8 * y, 8 * z)
    grit = noise(23 * x, 23 * y, 23 * z)
    speck = noise(52 * x, 52 * y, 52 * z)
    vein = np.exp(-600 * (pock + 0.16 * grit) ** 2)
    bands = np.sin(63 * t + 2 * coarse + 1.6 * pock)
    fibre = np.sin(81 * (0.46 * x + 0.56 * y + 0.7 * z) + 13 * coarse + 2 * grit)
    age = 0.22 * coarse + 0.21 * pock + 0.17 * grit + 0.13 * speck

    def clamp(v):
        return np.clip(v, 0, 1)

    def tissue(*keys):
        return np.isin(index, [list(palette).index(k) for k in keys])

    shell = tissue("slate", "crest", "bronze", "jade", "ink")
    skin = tissue("gum", "hide", "throat", "sinew")
    bone = tissue("bone")
    vault = tissue("vault")
    # Wind-scoured bone with a branching dark seam and oblique old gouges.
    cleft = np.abs(y + 0.037 * pock + 0.02 * grit)
    seam = np.exp(-48 * cleft) + 0.25 * np.exp(-7 * cleft)
    scars = np.abs(x - 0.54 * y - 3.21 + 0.051 * coarse + 0.022 * grit)
    gouge = np.exp(-1700 * scars**2) + 0.65 * np.exp(-2100 * (scars - 0.118) ** 2)
    gouge *= clamp((-y + 0.32) * 2.1) * clamp((z - 4.34) * 6)
    crown = (
        0.22
        + 0.63 * clamp((x - 1.42) * 0.74)
        + 0.18 * ao
        - 0.23 * rim
        - 0.5 * seam
        - 0.64 * gouge
        + 0.038 * np.cos(76 * cleft + 6 * x + 4 * coarse)
        - 0.16 * vein
    )
    # Abraded edge and darker preceding growth lines on each individual scute.
    edge_dist = t + 0.34 * rim + 0.07 * pock + 0.085 * grit
    edge = clamp((edge_dist - 0.808) * 13)
    grooves = np.exp(-1550 * (edge_dist - 0.73) ** 2) + 0.54 * np.exp(-2900 * (edge_dist - 0.65) ** 2)
    tone = np.where(
        shell,
        0.08 + 0.67 * t + 0.33 * rim + 0.022 * bands - 0.23 * grooves,
        np.where(
            skin,
            0.025 + 0.69 * ao + 0.062 * fibre - 0.15 * vein,
            np.where(bone, 0.1 + 0.44 * ao - 0.24 * rim - 0.09 * vein, 0.22 + 1.1 * t),
        ),
    )
    tone = np.where(vault, crown, tone)
    organ = tissue("sac", "vent", "acid", "yolk", "furnace", "web")
    tone = np.where(organ, 0.28 + 0.69 * ao - 0.31 * vein + 0.08 * fibre + 0.08 * bands, tone)
    tone = np.where(
        tissue("shell"), 0.21 + 0.53 * ao + 0.26 * t - 0.23 * rim - 0.16 * vein + 0.043 * bands, tone
    )
    pal = list(palette.values())
    low = np.array([c[0] for c in pal])[index]
    high = np.array([c[1] for c in pal])[index]
    color = low + (high - low) * clamp(tone + age)[:, None]
    # Long fascia lines turn around the exposed deltoids. Use bind
    # coordinates so they run continuously across the UV cuts.
    grain = np.sin(28 * (x + 0.64 * z + 0.38 * np.abs(y)) + 4 * coarse + 0.9 * pock)
    color += (tissue("sinew") * (grain + 0.6 * fibre))[:, None] * [15, 8, 6]
    # The striking face wears through to pale dentine at an irregular bevel.
    bevel = tissue("maul") * clamp((t + 0.085 * pock + 0.042 * grit + 0.065 * rim - 0.70) * 13)
    color += bevel[:, None] * [156, 107, 57]
    fracture = clamp((vein - 0.33) * 1.5) * (tissue("knuckle") | tissue("maul"))
    color *= 1 - 0.24 * fracture[:, None]
    color += (shell * edge)[:, None] * [105, 64, 31]
    color += ((shell | skin) * clamp(0.65 - z * 0.12) * clamp(0.58 - ao))[:, None] * [47, 4, 0]
    color *= (0.33 + 0.67 * ao[:, None]) * (1 + 0.17 * grit[:, None])
    rough = np.array([c[2] for c in pal])[index] + 21 * grit + 21 * pock + 31 * (1 - ao)
    height = (
        0.15 * speck
        + 0.25 * grit
        + 0.39 * pock
        + 0.38 * coarse
        + np.where(
            shell,
            0.076 * bands + 0.27 * edge - 0.41 * grooves,
            np.where(skin, 0.104 * fibre - 0.26 * vein, -0.115 * vein) - vault * (gouge + seam),
        )
    )
    emission = np.zeros((len(index), 3))
    for label, glow in (
        ("acid", (64, 94, 5)),
        ("yolk", (85, 34, 8)),
        ("furnace", (255, 76, 15)),
        ("vent", (238, 56, 81)),
        ("sac", (54, 6, 24)),
    ):
        emission += (tissue(label) * clamp(tone - 0.08))[:, None] * glow
    if finish:
        finish(color, rough, height, emission, tissue, x, y, z, t, rim, ao, coarse, pock, grit, vein)
    maps = np.zeros((*valid.shape, 10))
    maps[valid] = np.column_stack((color, 255 * ao, rough, 5 + shell * 9, height, emission))
    # Pad the islands before differentiating relief to avoid raised UV seams.
    for _ in range(5):
        old = valid.copy()
        for axis in (0, 1):
            for d in (-1, 1):
                take = np.roll(old, d, axis) & ~valid
                j, i = np.where(take)
                maps[take] = maps[(j - (axis == 0) * d) % len(maps), (i - (axis == 1) * d) % len(maps)]
                valid[take] = True
    maps[:, :, 3:5] = 4 * np.round(maps[:, :, 3:5] / 4)
    dy, dx = np.gradient(maps[:, :, 6])
    normal = np.stack((-dx, -dy, np.ones_like(dx)), axis=-1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    for name, pixels in [
        ("color", maps[:, :, :3]),
        ("normal", 127.5 + 127.5 * normal),
        ("orm", maps[:, :, 3:6]),
        ("emission", maps[:, :, 7:10]),
    ]:
        pixels.clip(0, 255).astype("uint8").tofile(out / (name + ".rgb"))


def export(obj, path):
    mesh = obj.data
    uvs = mesh.uv_layers.active.data
    rows, faces, seen = [], [], {}
    for p in mesh.polygons:
        region = mesh.attributes["region"].data[p.index].value
        for k in p.loop_indices:
            i = mesh.loops[k].vertex_index
            uv = uvs[k].uv[:]
            key = i, uv, region
            if key not in seen:
                v = mesh.vertices[i]
                weights = sorted(
                    [(obj.vertex_groups[g.group].name, g.weight) for g in v.groups if g.weight > 0.001],
                    key=lambda w: -w[1],
                )[:4]
                seen[key] = len(rows)
                rows.append([*v.co, *v.normal, *uv, region, weights])
            faces.append(seen[key])
    path.write_text(json.dumps([rows, faces], separators=(",", ":")))
    print(path, len(rows), len(faces) // 3, flush=True)


def publish(obj, paint, regions, weights, out, apply, finish=None, lod=0.46, limit=None):
    mesh = obj.data
    attr = mesh.attributes.new("region", "INT", "FACE")
    attr.data.foreach_set("value", regions)
    for i, skin in enumerate(weights):
        for name, value in skin.items():
            if value > 0.0001:
                group = obj.vertex_groups.get(name) or obj.vertex_groups.new(name=name)
                group.add([i], value, "REPLACE")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(
        angle_limit=1.19, island_margin=0.0024, margin_method="FRACTION", rotate_method="AXIS_ALIGNED"
    )
    bpy.ops.object.mode_set(mode="OBJECT")
    print("Baking", len(mesh.polygons), "triangles", flush=True)
    surface(raster(mesh, paint, 1024), out, finish)
    # Retain the fully detailed bake for both game meshes. Reduce only
    # after UV layout so simplifying a rib cannot change its painted edge.
    if limit and len(mesh.polygons) > limit:
        apply(obj, "DECIMATE", ratio=limit / len(mesh.polygons))
        apply(obj, "TRIANGULATE")
    export(obj, out / "high.json")
    apply(obj, "DECIMATE", ratio=lod)
    apply(obj, "TRIANGULATE")
    export(obj, out / "low.json")
