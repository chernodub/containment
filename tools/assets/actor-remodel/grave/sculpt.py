"""Start with an empty scene. Author the chosen rank using its bind coordinates."""

import sys
from importlib import import_module
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from anatomy import (
    apply,
    faces,
    family,
    mesh_object,
    paint,
    regions,
    unit,
    verts,
    weights,
)
from bake import publish

modules = {
    "brute": "brute",
    "dretch": "crawler",
    "basilisk": "stalker",
    "marauder": "spitter",
    "dragoon": "carrier",
    "matron": "matron",
    "brood-pod": "pod",
    "tyrant": "queen",
}
sculpt = import_module(modules[family])
if family == "brute":
    sculpt.build()
actor = mesh_object([p / unit for p in verts], faces)
publish(actor, paint, regions, weights, Path(sys.argv[-1]), apply)
