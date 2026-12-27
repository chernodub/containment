"""Bake contact and soft shadows from static fittings. No UVs or new draw batches."""

import base64
import math
import struct
import zlib

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


# The map light uses one texel per four plan units. Begin above flush skins,
# below the axles, so even the gap between two wheel contacts stays visible.
UNITS = 32
STEP = 4/UNITS
HEIGHT = .048
REACH = 2.4
GOLDEN_ANGLE = math.pi*(3-math.sqrt(5))


def static_surfaces(objects, top):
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
        if v[:, 2].max() < HEIGHT or v[:, 2].min() > top:
            continue
        # The map kit only emits triangles.
        faces = np.empty(len(mesh.loops), np.int32)
        mesh.loops.foreach_get("vertex_index", faces)
        f = faces.reshape(-1, 3)
        materials = np.empty(len(mesh.polygons), np.int32)
        mesh.polygons.foreach_get("material_index", materials)
        solid = np.array([mat.name not in ("glass", "glow") for mat in mesh.materials])
        z = v[f, 2]
        f = f[solid[materials] & (z.max(1) > HEIGHT) & (z.min(1) < top)]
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
    # Standard PNG Paeth filter. Gradual changes in the penumbra then cost
    # very few bytes without reducing its precision or adding dither.
    padded = np.pad(values.astype(np.int16), ((1, 0), (1, 0)))
    left, up, corner = padded[1:, :-1], padded[:-1, 1:], padded[:-1, :-1]
    p = left+up-corner
    a, b, c = np.abs(p-left), np.abs(p-up), np.abs(p-corner)
    near = np.where((a <= b) & (a <= c), left, np.where(b <= c, up, corner))
    residual = (values-near).astype(np.uint8)
    scanlines = b''.join(b'\x04'+row.tobytes() for row in residual)
    png = (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) +
           chunk(b'IDAT', zlib.compress(scanlines, 9)) + chunk(b'IEND', b''))
    return base64.b64encode(png).decode('ascii')


def penumbra(tree, shape, lamps):
    """Fraction of work light blocked by the model. Lamp lengths are plan units."""
    blocked = np.zeros(shape)
    total = np.zeros(shape)
    y, x = np.ogrid[:shape[0], :shape[1]]
    samples = 32
    for cx, cy, height, radius, reach, strength in lamps:
        # Interleave four parts of one disc across neighbouring texels.
        # The tent filter blends them with equal weight. Thin bars then cast
        # one soft edge even at grazing angles.
        discs = [[], [], [], []]
        for i in range(4*samples):
            angle = i*GOLDEN_ANGLE
            r = radius*math.sqrt((i+.5)/(4*samples))
            point = Vector((cx+r*math.cos(angle), -cy-r*math.sin(angle), height))
            discs[i%4].append(point/UNITS)

        # Only trace texels inside the lamp's falloff. Shadow width increases
        # naturally with distance from the caster. A machine can shade one
        # work light without cutting off the one across the aisle.
        d2 = (((x+.5)*STEP*UNITS-cx)**2 + ((y+.5)*STEP*UNITS-cy)**2) / reach**2
        weight = strength * np.maximum(0, 1-d2)**2
        total += weight
        for row, col in np.argwhere(weight > .002):
            origin = Vector(((col+.5)*STEP, -(row+.5)*STEP, HEIGHT))
            hits = 0
            for point in discs[2*(row%2)+col%2]:
                ray = point-origin
                if tree.ray_cast(origin, ray, ray.length-.01)[3] is not None:
                    hits += 1
            blocked[row, col] += weight[row, col] * (hits/samples)
    return blocked / np.maximum(1, total)


def deck_occlusion(objects, lamps=()):
    top = max([HEIGHT+REACH] + [lamp[2]/UNITS for lamp in lamps])
    surfaces = static_surfaces(objects, top)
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
        angle = i*GOLDEN_ANGLE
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
    if lamps:
        shadow = penumbra(tree, field.shape, lamps)
        field = 1 - (1-field)*(1-shadow)
    # Keep eight bits through the penumbra so the falloff has no dark bands.
    for _ in range(2):
        band = np.pad(field, ((0, 0), (1, 1)), mode='edge')
        field = (.5*field + .25*(band[:, :-2] + band[:, 2:])).T
    return grayscale((255-np.rint(field*200)).astype(np.uint8))
