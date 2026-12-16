"""Look at parts without the game:

    blender -b -P tools/assets/maps/kit/preview.py -- <map> <part> [more parts] [options]

All named parts are built together; the pictures are framed on the first one and land in
artifacts/maps/preview/<first part>/.

    --at x,y,z --width metres   point near, three-quarter and faces at a detail
    --no-floor                  leave the floor out (for things hanging in a shaft)
    --only game,near            render just these pictures
"""

import argparse
import math
import sys
import time
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build import ROOT, build  # noqa: E402

GAME_TILT = 54  # degrees the game camera looks down
LENS = 28       # its vertical field of view


def check(mesh):
    """Counts open or doubled edges, and triangles that face into their own body."""
    n = len(mesh.polygons)
    tris = np.empty(n * 3, np.int32)
    mesh.loops.foreach_get("vertex_index", tris)
    tris = tris.reshape(-1, 3)
    verts = np.empty(len(mesh.vertices) * 3, np.float32)
    mesh.vertices.foreach_get("co", verts)
    verts = verts.reshape(-1, 3).astype(float)
    ways = np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]])
    forward = {}
    for a, b in ways.tolist():
        forward[(a, b)] = forward.get((a, b), 0) + 1
    # A closed, consistently wound mesh walks every edge exactly once in each direction.
    bad = [e for e, k in forward.items() if k != 1 or forward.get((e[1], e[0]), 0) != 1]
    parent = list(range(len(verts)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    for a, b in ways.tolist():
        a, b = find(a), find(b)
        if a != b:
            parent[b] = a
    bodies = {}
    for i, t in enumerate(tris.tolist()):
        bodies.setdefault(find(t[0]), []).append(i)
    inverted, where = 0, []
    for faces in bodies.values():
        used, local = np.unique(tris[faces], return_inverse=True)
        p = verts[used] - verts[used].mean(0)
        t = local.reshape(-1, 3)
        a, b, c = p[t[:, 0]], p[t[:, 1]], p[t[:, 2]]
        nrm = np.cross(b - a, c - a)
        tree = BVHTree.FromPolygons(p.tolist(), t.tolist())

        def hits(origin, direction):
            k, o = 0, Vector(origin)
            d = Vector(direction).normalized()
            while k < 60:
                at = tree.ray_cast(o, d)[0]
                if at is None:
                    return k
                o, k = at + d * 1e-5, k + 1
            return k
        for i, (q, m) in enumerate(zip((a + b + c) / 3, nrm)):
            size = np.linalg.norm(m)
            if size < 1e-8:
                continue
            m = m / size
            start = q + m * 2e-5
            # From just outside a face, a ray must cross the body an even number of times.
            # Ask three times with different aims: a ray may clip an edge.
            odd = [hits(start, m + np.array(j)) % 2 for j in ((.011, .023, .017), (-.13, .21, .07), (.19, -.11, .16))]
            if sum(odd) == 3:
                inverted += 1
                where.append(q + verts[used].mean(0))
    return len(bad), inverted, [np.round(verts[list(e)].mean(0), 2).tolist() for e in bad[:3]], [np.round(w, 2).tolist() for w in where[:3]]


def corner_count(mesh):
    """Vertices the game will store: a point splits where its normal, color or material changes."""
    n = len(mesh.loops)
    vi, nrm, col = np.empty(n, np.int32), np.empty(n * 3, np.float32), np.empty(n * 4, np.float32)
    mesh.loops.foreach_get("vertex_index", vi)
    mesh.corner_normals.foreach_get("vector", nrm)
    mesh.color_attributes["COLOR_0"].data.foreach_get("color", col)
    mat = np.empty(len(mesh.polygons), np.int32)
    mesh.polygons.foreach_get("material_index", mat)
    rows = np.column_stack([vi, np.repeat(mat, 3), np.round(nrm.reshape(-1, 3), 3), np.round(col.reshape(-1, 4)[:, :3], 4)])
    return len(np.unique(rows, axis=0))


def report(objects):
    seen = {}
    for o in objects:
        seen.setdefault(o.data.name, []).append(o)
    for name, users in seen.items():
        mesh = users[0].data
        bad, inverted, bad_at, inv_at = check(mesh)
        copies = f" x{len(users)} copies" if len(users) > 1 else ""
        print(f"{name}{copies}: {len(mesh.polygons)} triangles, {corner_count(mesh)} vertices, "
              f"{bad} non-manifold edges {bad_at or ''}, {inverted} inverted faces {inv_at or ''}")


def bounds(objects):
    pts = np.concatenate([np.array([o.matrix_world @ Vector(c) for c in o.bound_box]) for o in objects])
    return pts.min(0), pts.max(0)


def emission(name, color, wire=False):
    """A flat material; with `wire`, shaded grey with dark triangle edges."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    nodes.clear()
    out, e = nodes.new("ShaderNodeOutputMaterial"), nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = (*color, 1)
    links.new(e.outputs[0], out.inputs[0])
    if wire:
        w, mix, d = (nodes.new(t) for t in ("ShaderNodeWireframe", "ShaderNodeMixShader", "ShaderNodeBsdfDiffuse"))
        w.use_pixel_size = True
        w.inputs[0].default_value = 1.1
        d.inputs[0].default_value = (0.5, 0.5, 0.5, 1)
        links.new(w.outputs[0], mix.inputs[0])
        links.new(d.outputs[0], mix.inputs[1])
        links.new(e.outputs[0], mix.inputs[2])
        links.new(mix.outputs[0], out.inputs[0])
    return m


def studio(scene, low, high, floor):
    """Soft neutral light, one key from the upper left, a mid grey floor."""
    world = bpy.data.worlds.new("studio")
    world.use_nodes = True
    scene.world = world
    nodes, links = world.node_tree.nodes, world.node_tree.links
    back = nodes.get("Background") or nodes.new("ShaderNodeBackground")
    # A gradient sky, so bare metal has something to reflect.
    coord, split, ramp = (nodes.new(t) for t in ("ShaderNodeTexCoord", "ShaderNodeSeparateXYZ", "ShaderNodeValToRGB"))
    links.new(coord.outputs["Generated"], split.inputs[0])
    links.new(split.outputs["Z"], ramp.inputs[0])
    ramp.color_ramp.elements[0].color = (0.10, 0.11, 0.12, 1)
    ramp.color_ramp.elements[1].color = (0.75, 0.80, 0.86, 1)
    links.new(ramp.outputs[0], back.inputs[0])
    back.inputs[1].default_value = 0.75
    key = bpy.data.objects.new("key", bpy.data.lights.new("key", "SUN"))
    key.data.energy, key.data.angle, key.data.color = 3.6, math.radians(4), (1, 0.95, 0.88)
    key.rotation_euler = Vector((0.55, 0.45, -1)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(key)
    if not floor:
        return None
    s = 60
    cx, cy = (low[0] + high[0]) / 2, (low[1] + high[1]) / 2
    mesh = bpy.data.meshes.new("floor")
    mesh.from_pydata([(cx - s, cy - s, 0), (cx + s, cy - s, 0), (cx + s, cy + s, 0), (cx - s, cy + s, 0)], [], [(0, 1, 2, 3)])
    mat = bpy.data.materials.new("floor")
    mat.use_nodes = True
    b = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (0.14, 0.145, 0.15, 1)
    b.inputs["Roughness"].default_value = 0.8
    mesh.materials.append(mat)
    obj = bpy.data.objects.new("floor", mesh)
    scene.collection.objects.link(obj)
    return obj


def main():
    ap = argparse.ArgumentParser(prog="preview.py")
    ap.add_argument("map")
    ap.add_argument("parts", nargs="+")
    ap.add_argument("--at", type=lambda s: [float(v) for v in s.split(",")])
    ap.add_argument("--width", type=float)
    ap.add_argument("--no-floor", action="store_true")
    ap.add_argument("--only", default="game,near,three-quarter,silhouette,faces")
    # "--at -3,2,1" would look like another option to argparse, so glue the two together.
    argv = sys.argv[sys.argv.index("--") + 1:]
    argv = [a for i, a in enumerate(argv) if not (i and argv[i - 1] == "--at")]
    if "--at" in argv:
        raw = sys.argv[sys.argv.index("--at") + 1]
        argv[argv.index("--at")] = f"--at={raw}"
    a = ap.parse_args(argv)

    started = time.time()
    # What belongs to the first part: build it alone to learn its size. If it only makes sense
    # with the others (it places their prototypes), frame on everything instead.
    frame = None
    if len(a.parts) > 1:
        try:
            alone = build(a.map, a.parts[:1])
            frame = bounds(alone) if alone else None
        except KeyError:
            pass
    objects = build(a.map, a.parts)
    if not objects:
        sys.exit("These parts placed nothing. A prototype needs at least one kit.instance to be seen.")
    bpy.context.view_layer.update()
    low, high = frame or bounds(objects)
    print(f"built in {time.time() - started:.1f} s, size {np.round(high - low, 2).tolist()}, from {np.round(low, 2).tolist()}")
    report(objects)

    scene = bpy.context.scene
    floor = studio(scene, low, high, not a.no_floor)
    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = 24
    scene.eevee.use_raytracing = False
    scene.view_settings.view_transform = "Standard"
    scene.render.image_settings.file_format = "PNG"
    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    scene.collection.objects.link(camera)
    scene.camera = camera
    camera.data.sensor_fit = "VERTICAL"
    camera.data.angle = math.radians(LENS)
    camera.data.clip_end = 400
    centre = (np.array(low) + high) / 2
    framed = None if frame else objects
    out = ROOT / "artifacts/maps/preview" / a.parts[0]
    out.mkdir(parents=True, exist_ok=True)

    def fit(yaw, tilt):
        """Width of the frame, at the target, that holds the whole part from this direction."""
        ya, ti = math.radians(yaw), math.radians(tilt)
        right = np.array([math.cos(ya), math.sin(ya), 0])
        ahead = np.array([-math.sin(ya) * math.cos(ti), math.cos(ya) * math.cos(ti), -math.sin(ti)])
        upward = np.cross(right, ahead)
        pts = np.concatenate([np.array([o.matrix_world @ v.co for v in o.data.vertices][::7]) for o in framed] if framed else
                             [np.array([[x, y, z] for x in (low[0], high[0]) for y in (low[1], high[1]) for z in (low[2], high[2])])]) - centre
        half = math.tan(math.radians(LENS / 2))
        # Each point asks for a camera far enough back to see it; take the furthest.
        far = max((np.abs(pts @ right) / (half * 16 / 9) - pts @ ahead).max(), (np.abs(pts @ upward) / half - pts @ ahead).max(), 0.5)
        return 1.08 * far * 2 * half * 16 / 9

    def shoot(name, target, width, yaw=0, tilt=GAME_TILT, size=(1920, 1080)):
        ya, ti = math.radians(yaw), math.radians(tilt)
        look = Vector((-math.sin(ya) * math.cos(ti), math.cos(ya) * math.cos(ti), -math.sin(ti)))
        far = width / 2 / (math.tan(math.radians(LENS / 2)) * 16 / 9)
        camera.location = Vector(target) - look * far
        camera.rotation_euler = look.to_track_quat("-Z", "Y").to_euler()
        scene.render.resolution_x, scene.render.resolution_y = size
        scene.render.filepath = str(out / f"{name}.png")
        bpy.ops.render.render(write_still=True)
        print(scene.render.filepath)

    want = a.only.split(",")
    target = a.at or centre
    close = a.width or fit(0, GAME_TILT)
    if "game" in want:
        shoot("game", centre, 12.4)
    if "near" in want:
        shoot("near", target, close)
    if "three-quarter" in want:
        shoot("three-quarter", target, a.width or fit(38, 28), 38, 28)
    layer = bpy.context.view_layer
    if "faces" in want:
        layer.material_override = emission("wire", (0.02, 0.05, 0.12), True)
        shoot("faces", target, close)
    if "silhouette" in want:
        layer.material_override = emission("black", (0, 0, 0))
        if floor:
            floor.hide_render = True
        for n in [n for n in scene.world.node_tree.nodes if n.type != "BACKGROUND" and n.type != "OUTPUT_WORLD"]:
            scene.world.node_tree.nodes.remove(n)
        back = next(n for n in scene.world.node_tree.nodes if n.type == "BACKGROUND")
        back.inputs[0].default_value, back.inputs[1].default_value = (1, 1, 1, 1), 1
        shoot("silhouette", centre, 12.4, size=(480, 270))
    print(f"done in {time.time() - started:.1f} s")


try:
    main()
except SystemExit:
    raise
except Exception:
    import traceback
    traceback.print_exc()
    sys.exit(1)
