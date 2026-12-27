"""Bake the sky visible from the deck into the GLB. No UVs or new draw batches."""

import base64
import math
import struct
import zlib

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


# The map light uses one texel per four plan units. Begin above flush skins,
# below the axles, so even the gap between two wheel contacts stays visible.
STEP = 4/32
HEIGHT = .048
REACH = 2.4


def static_surfaces(objects):
    vertices, triangles = [], []
    offset = 0
    for obj in objects:
        # Pivoted groups include doors, breakaway shutters and moving lifts.
        if obj.parent:
            continue
        mesh = obj.data
        m = np.asarray(obj.matrix_world)
        vertices_local = np.empty(len(mesh.vertices)*3, np.float32)
        mesh.vertices.foreach_get("co", vertices_local)
        v = vertices_local.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]
        if v[:, 2].max() < HEIGHT or v[:, 2].min() > HEIGHT+REACH:
            continue
        # The map kit only emits triangles.
        faces = np.empty(len(mesh.loops), np.int32)
        mesh.loops.foreach_get("vertex_index", faces)
        f = faces.reshape(-1, 3)
        materials = np.empty(len(mesh.polygons), np.int32)
        mesh.polygons.foreach_get("material_index", materials)
        solid = np.array([mat.name not in ("glass", "glow") for mat in mesh.materials])
        z = v[f, 2]
        f = f[solid[materials] & (z.max(1) > HEIGHT) & (z.min(1) < HEIGHT+REACH)]
        if len(f):
            vertices.append(v)
            triangles.append(f+offset)
            offset += len(v)
    if triangles:
        return np.concatenate(vertices), np.concatenate(triangles)
    return None


def grayscale(values):
    """Single-channel, linear bytes with no display transform or file metadata."""
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag+data))

    h, w = values.shape
    header = struct.pack('>2I5B', w, h, 8, 0, 0, 0, 0)
    scanlines = b''.join(b'\0'+row.tobytes() for row in values)
    png = (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) +
           chunk(b'IDAT', zlib.compress(scanlines, 9)) + chunk(b'IEND', b''))
    return base64.b64encode(png).decode('ascii')


def deck_occlusion(objects):
    surfaces = static_surfaces(objects)
    if surfaces is None:
        # A partial build can contain only a rotating group or a floor.
        return None
    vertices, triangles = surfaces
    tree = BVHTree.FromPolygons(vertices.tolist(), triangles.tolist(), all_triangles=True)
    width = max(1, math.ceil(vertices[:, 0].max()/STEP))
    height = max(1, math.ceil(-vertices[:, 1].min()/STEP))
    # Fixed cosine-weighted hemisphere. Weight the near blocker more than an
    # overhead guard. Openings in a frame admit light even under the overhang.
    directions = []
    samples = 32
    for i in range(samples):
        angle = i*math.pi*(3-math.sqrt(5))
        r = math.sqrt((i+.5)/samples)
        directions.append(Vector((r*math.cos(angle), r*math.sin(angle), math.sqrt(1-r*r))))
    field = np.zeros((height, width))
    for y in range(height):
        for x in range(width):
            origin = Vector(((x+.5)*STEP, -(y+.5)*STEP, HEIGHT))
            obscured = 0.
            for direction in directions:
                distance = tree.ray_cast(origin, direction, REACH)[3]
                if distance is not None:
                    obscured += (1-distance/REACH)**2
            field[y, x] = obscured/samples
    # A separable tent covers the gaps between samples. Quantize after
    # filtering so large stretches of open deck cost only a few bytes.
    for _ in range(2):
        band = np.pad(field, ((0, 0), (1, 1)), mode='edge')
        field = (.5*field + .25*(band[:, :-2] + band[:, 2:])).T
    return grayscale((255-np.rint(field*25)*8).astype(np.uint8))
