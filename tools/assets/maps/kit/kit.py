"""Collects the shapes of one map and turns them into a few Blender objects.

    def build(kit):
        leg = kit.add(box_tube_shape, finish="paint_yellow", at=(0, 0, 1), turn=90)
        with kit.placed(at=(4, 2, 0), turn=15):
            kit.plate(rect(1, 2), 0.03, finish="steel")      # any shapes.* function works directly

`finishes` maps a name to (material, base color, worn edge color), colors as "#rrggbb" or 0xRRGGBB. The material is one of paint,
metal, soft, glow, glass. The worn edge color may be left out.
"""

import inspect
import random
from contextlib import contextmanager

import bpy
import numpy as np
from mathutils import Matrix

try:
    from . import shapes, surface
except ImportError:
    import shapes
    import surface

# name: (roughness, metalness). The same five everywhere, so the game draws few batches.
MATERIALS = {"paint": (0.62, 0.10), "metal": (0.38, 0.80), "soft": (0.88, 0.0), "glow": (0.40, 0.0), "glass": (0.12, 0.0)}
ORDER = list(MATERIALS)
_ADD = ("finish", "detail", "group", "at", "turn", "wear", "cut")


class Piece:
    """One shape placed in the map. Hand it to the functions in `surface`."""

    def __init__(self, kit, shape, matrix, finish, detail, seed):
        self.kit, self.shape, self.matrix = kit, shape, np.array(matrix)
        self.finish, self.detail, self.seed = finish, detail, seed
        self.flip = np.linalg.det(self.matrix[:3, :3]) < 0  # mirrored: faces must be turned back
        self.cuts, self.extra, self.effects = {}, {}, []
        self.wear, self.glow, self._world = (0.6, None, 0.5, 2.6), None, None

    def world_verts(self):
        if self._world is None:
            self._world = self.shape.verts @ self.matrix[:3, :3].T + self.matrix[:3, 3]
        return self._world

    def add_points(self, face, world):
        """Extra points inside one face, so color can change there. Points too close together are dropped."""
        inv = np.linalg.inv(self.matrix)
        have = self.extra.setdefault(face, [])
        for p in np.asarray(world) @ inv[:3, :3].T + inv[:3, 3]:
            if all(np.linalg.norm(p - q) > 0.01 for q in have):
                have.append(p)


class _Corners:
    """What the surface effects read and write: one row per triangle corner."""


class Kit:
    def __init__(self, map_id, finishes):
        self.map_id, self.finishes = map_id, finishes
        self.groups, self.pivots, self.prototypes, self.instances = {}, {}, {}, []
        self._stack, self._open, self._into = [Matrix.Identity(4)], [], None
        self._count = 0

    # ---------------------------------------------------------------- placing things

    @property
    def matrix(self):
        """Where `placed` and `mirrored` currently put things."""
        return self._stack[-1]

    def random(self, name):
        """Random numbers that are the same on every build."""
        return random.Random(f"{self.map_id}:{name}")

    @contextmanager
    def placed(self, matrix=None, at=(0, 0, 0), turn=0):
        """Everything added inside moves together. Blocks nest."""
        self._stack.append(self.matrix @ (Matrix(matrix) if matrix is not None else shapes.placement(at, turn)))
        try:
            yield
        finally:
            self._stack.pop()

    def mirrored(self, axis="x"):
        """Everything added inside is mirrored across the plane through the current origin."""
        return self.placed(Matrix.Diagonal([-1 if a == axis else 1 for a in "xyz"] + [1]))

    @contextmanager
    def collect(self):
        """`with kit.collect() as pieces:` lists the pieces added inside, ready for `surface`."""
        pieces = []
        self._open.append(pieces)
        try:
            yield pieces
        finally:
            self._open.remove(pieces)

    def pivot(self, group, at):
        """Set the origin of a moving group: the point a door turns round or slides from."""
        self.pivots[group] = self.matrix @ Matrix.Translation(at)

    @contextmanager
    def prototype(self, name):
        """Build something once, at its own origin, to be repeated with `instance`."""
        if name in self.prototypes:
            raise ValueError(f"Prototype {name!r} is built twice")
        if self._into is not None:
            raise ValueError("A prototype cannot hold another prototype")
        self.prototypes[name] = []
        keep, self._stack, self._into = self._stack, [Matrix.Identity(4)], self.prototypes[name]
        try:
            yield
        finally:
            self._stack, self._into = keep, None

    def instance(self, name, matrix=None, at=(0, 0, 0), turn=0):
        """Place a copy of a prototype. Copies share one mesh, so hundreds are cheap.

        The prototype may be defined later or in another part. Do not mirror copies.
        """
        m = self.matrix @ (Matrix(matrix) if matrix is not None else shapes.placement(at, turn))
        if self._into is not None:
            raise ValueError("Instances cannot be placed inside a prototype")
        if m.determinant() < 0:
            raise ValueError(f"{name!r}: a mirrored copy would be inside out; build a mirrored prototype")
        self.instances.append((name, m))

    # ---------------------------------------------------------------- adding shapes

    def add(self, shape, finish, detail=None, group="static", at=(0, 0, 0), turn=0, wear=None, cut=None):
        """Add a shape and get its `Piece` back.

        `detail` is the finish for bolts and couplings inside the shape. `turn` is degrees about
        Z, (x, y, z) degrees, or a Matrix. `wear` is 0..1 edge wear, `cut` a size to subdivide by.
        """
        for name in (finish, detail):
            if name is not None and name not in self.finishes:
                raise KeyError(f"No finish {name!r}. This map has: {', '.join(self.finishes)}")
        self._count += 1
        piece = Piece(self, shape, self.matrix @ shapes.placement(at, turn), finish, detail or finish, self._count)
        (self.groups.setdefault(group, []) if self._into is None else self._into).append(piece)
        for pieces in self._open:
            pieces.append(piece)
        if wear is not None:
            surface.edge_wear(piece, wear)
        if cut:
            surface.subdivide(piece, cut)
        return piece

    def __getattr__(self, name):
        """`kit.pipe(points, 0.05, finish="steel")` is `kit.add(shapes.pipe(points, 0.05), finish="steel")`."""
        make = getattr(shapes, name, None)
        if name.startswith("_") or not inspect.isfunction(make):
            raise AttributeError(name)

        def build(*args, **options):
            placing = {k: options.pop(k) for k in _ADD if k in options}
            return self.add(make(*args, **options), **placing)
        return build

    # ---------------------------------------------------------------- making the objects

    def finish(self):
        """Join each group into one object and place the copies. Returns the objects."""
        mats = [self._material(n) for n in ORDER]
        objects = []
        for group in sorted(self.groups):
            pivot = self.pivots.get(group, Matrix.Identity(4))
            obj = self._object(group, self._mesh(group, self.groups[group], mats, pivot.inverted()), pivot)
            objects.append(obj)
            if group in self.pivots:
                # Packing moves and scales the mesh itself, so the game turns an empty parent instead.
                parent = self._object(group, None, pivot)
                obj.name, parent.name = group + "-mesh", group
                obj.matrix_world = Matrix.Identity(4)
                obj.parent = parent
        meshes = {}
        for i, (name, m) in enumerate(self.instances):
            if name not in self.prototypes:
                raise KeyError(f"Prototype {name!r} is placed but no part in this build defines it")
            if name not in meshes:
                meshes[name] = self._mesh(name, self.prototypes[name], mats, Matrix.Identity(4))
            objects.append(self._object(f"{name}.{i:03d}", meshes[name], m))
        for name in self.prototypes:
            if name not in meshes:
                print(f"note: prototype {name!r} is defined but never placed")
        return objects

    def _object(self, name, mesh, matrix):
        obj = bpy.data.objects.new(name, mesh)
        obj.matrix_world = matrix
        bpy.context.scene.collection.objects.link(obj)
        return obj

    def _paint(self, piece):
        """Triangles of one piece in world space with their colors and materials."""
        t = piece.shape.triangles(piece.cuts, {k: (v, ()) for k, v in piece.extra.items() if v})
        m = piece.matrix
        inv = np.linalg.inv(m[:3, :3])
        verts, tris = t["verts"] @ m[:3, :3].T + m[:3, 3], t["tris"]
        c = _Corners()
        c.p = verts[tris.ravel()]
        c.n = t["corner_n"] @ inv
        c.n /= np.maximum(np.linalg.norm(c.n, axis=1), 1e-9)[:, None]
        c.face_n = np.repeat(t["face_n"] @ inv, 3, 0)
        c.face_n /= np.maximum(np.linalg.norm(c.face_n, axis=1), 1e-9)[:, None]
        c.kind, c.tip = np.repeat(t["kind"], 3), t["tip"][tris.ravel()]
        # Wear shows on chamfers, and on the crest of larger rounded edges.
        c.rubbed = np.where(c.kind == shapes.EDGE, 1.0, 0.8 * ((c.kind == shapes.ROUND) & t["crest"][tris.ravel()]))
        label = np.repeat(t["label"], 3)
        looks = [self.finishes[piece.finish], self.finishes[piece.detail]]
        base = np.array([surface.linear(f[1]) for f in looks])
        edge = np.array([surface.linear(f[2]) if len(f) > 2 and f[2] is not None else b + (0.5 - b) * 0.3 for f, b in zip(looks, base)])
        # No two parts come out of the paint shop quite the same.
        c.color = base[label] * (0.95 + 0.1 * ((piece.seed * 0.618034) % 1))
        c.edge = edge[label]
        surface.paint_wear(c, piece.wear)
        for effect in piece.effects:
            effect(c)
        material = np.array([ORDER.index(f[0]) for f in looks])[t["label"]]
        if piece.glow is not None:
            material = np.where(piece.glow(c.p.reshape(-1, 3, 3).mean(1)), ORDER.index("glow"), material)
        normals, color = c.n, np.clip(c.color, 0, 1)
        if piece.flip:
            order = (np.arange(len(tris) * 3).reshape(-1, 3)[:, ::-1]).ravel()
            tris, normals, color = tris[:, ::-1], normals[order], color[order]
        return verts, tris, normals, color, material

    def _mesh(self, name, pieces, mats, to_local):
        parts, n = [], 0
        for piece in pieces:
            v, t, nrm, col, mat = self._paint(piece)
            parts.append((v, t + n, nrm, col, mat))
            n += len(v)
        if not parts:
            raise ValueError(f"{name!r} is empty")
        verts, tris, normals, color, material = (np.concatenate(x) for x in zip(*parts))
        m = np.array(to_local)
        verts = verts @ m[:3, :3].T + m[:3, 3]
        normals = normals @ m[:3, :3].T
        mesh = bpy.data.meshes.new(name)
        mesh.vertices.add(len(verts))
        mesh.vertices.foreach_set("co", verts.astype(np.float32).ravel())
        mesh.loops.add(tris.size)
        mesh.loops.foreach_set("vertex_index", tris.astype(np.int32).ravel())
        mesh.polygons.add(len(tris))
        mesh.polygons.foreach_set("loop_start", np.arange(0, tris.size, 3, dtype=np.int32))
        used = np.unique(material)
        for i in used:
            mesh.materials.append(mats[i])
        mesh.polygons.foreach_set("material_index", np.searchsorted(used, material).astype(np.int32))
        mesh.polygons.foreach_set("use_smooth", np.ones(len(tris), bool))
        mesh.update(calc_edges=True)
        attr = mesh.color_attributes.new("COLOR_0", "FLOAT_COLOR", "CORNER")
        attr.data.foreach_set("color", np.column_stack([color, np.ones(len(color))]).astype(np.float32).ravel())
        mesh.color_attributes.active_color = attr
        mesh.color_attributes.render_color_index = 0
        mesh.normals_split_custom_set(normals.astype(np.float32))
        return mesh

    def _material(self, name):
        """One of the five plain materials. Its color comes from the corners."""
        mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
        mat.use_nodes = True
        mat.use_backface_culling = name != "glass"
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        nodes.clear()
        out = nodes.new("ShaderNodeOutputMaterial")
        b = nodes.new("ShaderNodeBsdfPrincipled")
        col = nodes.new("ShaderNodeVertexColor")
        col.layer_name = "COLOR_0"
        b.inputs["Roughness"].default_value, b.inputs["Metallic"].default_value = MATERIALS[name]
        links.new(col.outputs["Color"], b.inputs["Base Color"])
        links.new(b.outputs["BSDF"], out.inputs["Surface"])
        if name == "glow":
            b.inputs["Emission Color"].default_value = (1, 1, 1, 1)
            links.new(col.outputs["Color"], b.inputs["Emission Color"])
            b.inputs["Emission Strength"].default_value = 1.5  # the game sets its own
        if name == "glass":
            b.inputs["Alpha"].default_value = 0.28
            mat.surface_render_method = "BLENDED"
        return mat
