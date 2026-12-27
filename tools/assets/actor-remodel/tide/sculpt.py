"""blender -b -P sculpt.py -- species source rank directory"""

import json
import sys
from pathlib import Path
from importlib import import_module

here = Path(__file__).parent
sys.path[:0] = [str(here), str(here.parent / "grave"), str(here.parent)]

from anatomy import apply, faces, family, mesh_object, paint, rank, regions, unit, verts, weights
from bake import publish
from finish import glaze
from kit import hinges, species
from parts import paint_parts

out = Path(sys.argv[-1])
import_module(species)
paint_parts()
actor = mesh_object([p / unit for p in verts], faces)
budget = {
    "dretch": 11600,
    "basilisk": 14300,
    "marauder": 17400,
    "dragoon": 19100,
    "brute": 21400,
    "matron": 22400,
}
limit = budget[family] + {"base": 0, "elite": 1150, "boss": 5100}[rank]
publish(actor, paint, regions, weights, out, apply, glaze, lod=0.39, limit=limit)
(out / "anatomy.json").write_text(json.dumps({"hinges": hinges}))
