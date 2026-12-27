"""Build a map's model: blender -b -P tools/assets/maps/kit/build.py -- <map>

Runs every part named in <map>/map.py and writes public/assets/maps/<map>.glb.
"""

import importlib.util
import json
import struct
import sys
import time
from pathlib import Path

import bpy

KIT = Path(__file__).resolve().parent
MAPS = KIT.parent
ROOT = MAPS.parents[2]
sys.dont_write_bytecode = True
sys.path.insert(0, str(MAPS))  # so parts can write `from kit.shapes import *`

from kit.kit import Kit  # noqa: E402
from kit.occlusion import deck_occlusion  # noqa: E402

STARTER = '''"""What this map is made of."""

# name: (material, base color, worn edge color)
FINISHES = {
    "paint": ("paint", "#6f7a80", "#a9adab"),
    "steel": ("metal", "#85898a", "#c4c6c4"),
    "rubber": ("soft", "#1d1f21", "#34373a"),
}

# Files in parts/, in build order.
PARTS = []
'''


def load(path):
    spec = importlib.util.spec_from_file_location(path.stem.replace("-", "_"), path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def build(map_id, parts=None, *, bake=False):
    """Empty the scene and build the named parts, or all of them. Returns the objects."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    info = MAPS / map_id / "map.py"
    if not info.exists():
        info.parent.mkdir(parents=True, exist_ok=True)
        info.write_text(STARTER)
        print(f"Wrote a starter {info}")
    info = load(info)
    kit = Kit(map_id, info.FINISHES)
    for name in parts or info.PARTS:
        started = time.time()
        load(MAPS / map_id / "parts" / f"{name}.py").build(kit)
        print(f"  {name}: {time.time() - started:.1f} s")
    objects = kit.finish()
    if bake:
        bpy.context.view_layer.update()
        mask = deck_occlusion(objects, getattr(info, "AREA_LIGHTS", ()))
        if mask:
            bpy.context.scene["deckOcclusion"] = mask
    return objects


def export(objects, path, *, vertex_color="MATERIAL"):
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format="GLB", export_yup=True, export_apply=False,
        export_normals=True, export_tangents=False, export_texcoords=False, export_animations=False,
        export_skins=False, export_morph=False, export_attributes=False, export_extras=True,
        export_vertex_color=vertex_color, export_cameras=False, export_lights=False)
    data = path.read_bytes()
    j = json.loads(data[20:20 + struct.unpack("<I", data[12:16])[0]])
    corners = sum(j["accessors"][p["attributes"]["POSITION"]]["count"] for m in j["meshes"] for p in m["primitives"])
    tris = [sum(j["accessors"][p["indices"]]["count"] for p in m["primitives"]) // 3 for m in j["meshes"]]
    print(f"{path}: {len(data) / 1e6:.2f} MB, {len(j['nodes'])} nodes, {len(j['meshes'])} meshes, "
          f"{sum(tris)} triangles stored, {sum(tris[n['mesh']] for n in j['nodes'] if 'mesh' in n)} drawn, {corners} vertices")
    print("  attributes:", sorted({a for m in j["meshes"] for p in m["primitives"] for a in p["attributes"]}),
          "materials:", [m["name"] for m in j.get("materials", [])])


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if not args:
        sys.exit("Usage: blender -b -P build.py -- <map>")
    try:
        objects = build(args[0], bake=True)
        if not objects:
            sys.exit(f"{args[0]}/map.py lists no PARTS yet")
        export(objects, ROOT / "public/assets/maps" / f"{args[0]}.glb")
    except Exception:
        import traceback
        traceback.print_exc()
        sys.exit(1)  # Blender would otherwise report success
