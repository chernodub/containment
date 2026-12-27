"""Walkable habitation deck for Residential gallery.

One constrained Delaunay net follows the cut edges of the waiting-bay carpets,
drain slots and thresholds on the terrazzo, and the planks and bound rugs inside
the cabins. Face groups select the map's three fine surface finishes. Vertex
colours carry the larger patterns of wear, wheel marks and warm spill.

World space is X east, Y north, Z up, deck at Z = 0.
"""

import math
import sys
from pathlib import Path

import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

_PARTS = str(Path(__file__).resolve().parent)
if _PARTS not in sys.path:
    sys.path.insert(0, _PARTS)

from kit import shapes, surface  # noqa: E402
from kit.shapes import MAIN, Face, Shape  # noqa: E402
from kit.surface import linear, noise  # noqa: E402
from shared import (  # noqa: E402
    BOUNDARY,
    CABIN_EAST_X,
    CABIN_FRONT_N,
    CABIN_FRONT_S,
    CABIN_NORTH_Y,
    CABIN_WEST_X,
    EXIT_DOOR,
    SOLID_WALL_E,
    SOLID_WALL_W,
)

# ------------------------------------------------------------------ layout constants

TUCK = 0.05           # outward tuck under perimeter walls
BASE_Z = -0.07        # watertight underside of deck solids

# East exit doorway notch on X = 45.75: tucks cleanly under street_and_door.py's grooved sill.
DOOR_HALF_W = 1.40
DOOR_Y0 = EXIT_DOOR[1] - DOOR_HALF_W     # -18.5875
DOOR_Y1 = EXIT_DOOR[1] + DOOR_HALF_W     # -15.7875
DOOR_SILL_X = EXIT_DOOR[0] - 0.02        # 45.73

# Three machined steel expansion-joint threshold strips (0.36 m wide, +4 mm bevelled comb ribs).
# (a) South entrance throat (horizontal along X), (b) street bend transverse joint, (c) east airlock approach.
JOINT_SOUTH = (9.0625, 17.1875, -32.68, -32.32)
JOINT_BEND = (22.90, 23.26, -32.48, CABIN_FRONT_S)
JOINT_AIRLOCK = (44.18, 44.54, -20.9375, -13.4375)

# Three cabin doorway threshold plates along the cutaway street-front wall strip (Y = -11.25..-10.375).
CABIN_SILLS = (
    (CABIN_WEST_X - TUCK, SOLID_WALL_W[0], CABIN_FRONT_S, CABIN_FRONT_N),   # Cabin 1 doorway
    (SOLID_WALL_W[1], SOLID_WALL_E[0], CABIN_FRONT_S, CABIN_FRONT_N),       # Cabin 2 doorway
    (SOLID_WALL_E[1], CABIN_EAST_X + TUCK, CABIN_FRONT_S, CABIN_FRONT_N),   # Cabin 3 doorway
)

# Two recessed slotted steel habitation deck utility drains (0.28 m wide, -0.026 m dark slots).
DRAIN_HALF = 0.14
ARRIVAL_DRAIN = (5.60, 17.40, -21.95)    # (x0, x1, y_center)
STREET_DRAIN = (28.80, 41.00, -24.70)    # (x0, x1, y_center)

# Public promenade plating: 1.80 x 3.60 m staggered longitudinal slate deck plates.
PLATE_W = 1.80
PLATE_L = 3.60
STREET_COLS = [13.125 + PLATE_W * k for k in range(-7, 19)]  # centred on south arrival axis X = 13.125

# Cabin parquet planks & partition bay bounds (clear of partition wall tracks at 27.25..28.125 & 36.00..36.875).
PLANK_PITCH = 0.58
CABIN_BAYS_X = (
    (CABIN_WEST_X - TUCK, 27.25),
    (27.25, 28.125),
    (28.125, 36.00),
    (36.00, 36.875),
    (36.875, CABIN_EAST_X + TUCK),
)

# Independently bound rugs, with the longer edge of the steward's runner along the bed.
RUNNERS = (
    (20.36, 26.38, -7.76, -4.46),
    (29.36, 34.74, -7.40, -4.22),
    (39.14, 42.64, -9.05, -4.18),
)

# Fitted moquette in the waiting bays, trimmed back at the caster turns and drains.
# A hard apron runs through the queue and around the two wall returns.
BAYS = [
    [(4.42,-31.85), (10.68,-31.85), (10.68,-28.06), (9.13,-26.51), (4.42,-26.51)],
    [(15.54,-31.85), (22.36,-31.85), (22.36,-25.13), (20.13,-25.13), (15.54,-29.65)],
    [(4.42,-25.51), (9.53,-25.51), (11.24,-23.8), (11.24,-22.41), (4.42,-22.41)],
    [(19.98,-15.58), (19.98,-11.63), (22.50,-11.63), (22.50,-15.58), (21.74,-16.34), (20.74,-16.34)],
    [(23.63,-14.53), (23.63,-11.63), (29.72,-11.63), (29.72,-13.75), (27.77,-15.70), (24.80,-15.70)],
    [(35.28,-13.75), (35.28,-11.63), (43.79,-11.63), (43.79,-14.53), (42.62,-15.70), (37.23,-15.70)],
    [(24.01,-20.71), (27.55,-18.95), (32.90,-18.95), (34.72,-20.77), (34.72,-24.2), (24.01,-24.2)],
    [(35.45,-20.77), (37.27,-18.95), (41.52,-18.95), (43.41,-20.84), (43.41,-23.41), (42.62,-24.2), (35.45,-24.2)],
]

# Warm tungsten cabin lamp floor pool centres (Cabins 1, 2, 3).
CABIN_LAMP_POOLS = (
    (22.0, -2.6),
    (31.4, -2.7),
    (40.8, -2.6),
)

# Material tags
SLATE, STEEL, PARQUET, BLANKET = 0, 1, 2, 3

# Palette (linear RGB)
SLATE_BASE = linear(0x83837B)          # calm mid-slate 0x677580..0x73828E
SLATE_WORN = linear(0xB0ACA0)
STEEL_BASE = linear(0x7D878E)
STEEL_BRIGHT = linear(0xD2DADF)
PARQUET_WARM = linear(0x99734D)        # honey wood-cork
PARQUET_DEEP = linear(0x664334)        # walnut wood-cork
TUNGSTEN_POOL = linear(0xC99E6E)       # warm lamp spill tint on cabin planks
BLACK = np.array([0.004, 0.005, 0.007])


# ------------------------------------------------------------------ plane geometry

def signed_area(loop):
    p = np.asarray(loop, float)
    return 0.5 * (p[:, 0] * np.roll(p[:, 1], -1) - p[:, 1] * np.roll(p[:, 0], -1)).sum()


def offset(loop, out):
    """Move a closed polygon `out` metres outward, independent of winding."""
    p = np.asarray(loop, float)
    sign = -1.0 if signed_area(p) > 0 else 1.0
    d = np.roll(p, -1, 0) - p
    d /= np.linalg.norm(d, axis=1)[:, None]
    n = np.column_stack([-d[:, 1], d[:, 0]]) * sign
    m = np.roll(n, 1, 0)
    return p + (n + m) * (out / (1.0 + (n * m).sum(1)))[:, None]


def box_poly(x0, x1, y0, y1):
    return np.array([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], float)


def in_box(p, x0, x1, y0, y1):
    return (p[:, 0] > x0) & (p[:, 0] < x1) & (p[:, 1] > y0) & (p[:, 1] < y1)


def clipped_spans(a, b, loop):
    """Parameter intervals (s, t) in [0, 1] of segment a->b lying strictly inside `loop`."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a
    cuts = [0.0, 1.0]
    for p, q in zip(loop, np.roll(loop, -1, 0)):
        e = q - p
        det = d[0] * e[1] - d[1] * e[0]
        if abs(det) > 1e-12:
            r = p - a
            t = (r[0] * e[1] - r[1] * e[0]) / det
            u = (r[0] * d[1] - r[1] * d[0]) / det
            if 0.0 < t < 1.0 and -1e-9 <= u <= 1.0 + 1e-9:
                cuts.append(t)
    cuts.sort()
    spans = [(s, t) for s, t in zip(cuts, cuts[1:]) if t - s > 1e-6]
    if not spans:
        return []
    mids = np.array([a + d * (s + t) * 0.5 for s, t in spans])
    inside = shapes._inside(loop, mids)
    return [(s, t) for (s, t), ok in zip(spans, inside) if ok]


def subtract_intervals(spans, holes):
    out = list(spans)
    for h0, h1 in holes:
        nxt = []
        for s, t in out:
            if h1 <= s or h0 >= t:
                nxt.append((s, t))
            else:
                if h0 > s + 1e-6:
                    nxt.append((s, h0))
                if h1 < t - 1e-6:
                    nxt.append((h1, t))
        out = nxt
    return out


def clip_segment(a, b, outer, exclusions, min_len=0.08):
    """Clip segment a->b inside `outer` and outside all `exclusions`."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a
    spans = clipped_spans(a, b, outer)
    for hole in exclusions:
        if not spans:
            break
        spans = subtract_intervals(spans, clipped_spans(a, b, hole))
    return [(a + d * s, a + d * t) for s, t in spans if math.dist(a + d * s, a + d * t) > min_len]


def far(p, a, b):
    """Distance of points `p` from segments `a->b`."""
    d = b - a
    t = np.clip(((p[:, None] - a) * d).sum(2) / np.maximum((d * d).sum(1), 1e-12), 0.0, 1.0)
    return np.linalg.norm(p[:, None] - a - t[..., None] * d, axis=2)


def from_line(p, line):
    line = np.asarray(line, float)
    return far(p, line[:-1], line[1:]).min(1)


def curve(points, step=0.55):
    """Smooth resampled Catmull-Rom 2D polyline."""
    line = shapes._catmull(np.array(points, float), 8)
    s = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    at = np.linspace(0.0, s[-1], max(2, round(s[-1] / step) + 1))
    return np.column_stack([np.interp(at, s, line[:, i]) for i in range(2)])


def beside(line, d):
    """Offset a 2D polyline `d` metres to its left."""
    t = np.gradient(line, axis=0)
    t /= np.maximum(np.linalg.norm(t, axis=1)[:, None], 1e-9)
    return line + np.column_stack([-t[:, 1], t[:, 0]]) * d


# ------------------------------------------------------------------ constrained Delaunay net

class Net:
    """2D constrained Delaunay net with soft-shouldered grooves and relief islands."""

    def __init__(self):
        self.points, self.edges, self.known = [], [], {}
        self.walls = []
        self.grooves = []

    def line(self, pts, closed=False, z=None, keep=True):
        first = len(self.points)
        self.points += [tuple(map(float, p[:2])) for p in pts]
        n = len(pts)
        if z is not None:
            self.known.update({first + i: z for i in range(n)})
        pairs = [(i, (i + 1) % n) for i in range(n if closed else n - 1)]
        self.edges += [(first + i, first + j) for i, j in pairs]
        if keep:
            self.walls += [(pts[i], pts[j]) for i, j in pairs]

    def run(self, a, b, step=1.20):
        n = max(1, math.ceil(math.dist(a, b) / step - 0.2))
        return [np.array(a, float) + np.subtract(b, a) * i / n for i in range(n + 1)]

    def groove(self, a, b, width=0.024, depth=0.008, step=1.20):
        """Shallow joint with soft shoulders."""
        a, b = np.array(a, float), np.array(b, float)
        if math.dist(a, b) < 0.02:
            return
        d = (b - a) / np.linalg.norm(b - a)
        side = np.array([-d[1], d[0]]) * (width / 2)
        stops = self.run(a, b, step)
        for s in (-1, 0, 1):
            self.line([p + side * s for p in stops], keep=(s == 0))
        self.grooves.append((a, b, width / 2, depth))

    def island(self, x, y, turn, rings):
        c, s = (0.0, 1.0) if turn else (1.0, 0.0)
        for pts, z in rings:
            self.line([(x + c * u - s * v, y + s * u + c * v) for u, v in pts], closed=True, z=z)

    def drain_slot(self, x, y, turn, long=0.19, wide=0.040, depth=0.026):
        h, r = long / 2, wide / 2
        rim = [(-h, 0), (-h + r * 0.8, -r), (h - r * 0.8, -r), (h, 0), (h - r * 0.8, r), (-h + r * 0.8, r)]
        self.island(x, y, turn, [(rim, 0.0), ([(u * 0.90, v * 0.62) for u, v in rim], -depth)])

    def comb_rib(self, x, y, turn, w=0.110, h=0.095, height=0.004):
        """Low interlocking machined expansion-joint comb tooth (+4 mm proud, bevelled)."""
        rim = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
        top = [(u * 0.76, v * 0.54) for u, v in rim]
        self.island(x, y, turn, [(rim, 0.0), (top, height)])

    def solve(self, inside, grid):
        a, b = (np.array([w[i] for w in self.walls], float) for i in (0, 1))
        free = np.concatenate([p[far(p, a, b).min(1) > 0.16] for p in np.array_split(grid, 40)])
        points = self.points + [tuple(p) for p in free]
        verts, _, faces, origin, *_ = delaunay_2d_cdt([Vector(p) for p in points], self.edges, [], 0, 1e-5, True)
        v = np.array([tuple(p) for p in verts], float)
        t = np.array([f[:] for f in faces], int)
        p = v[t]
        turn = (p[:, 1, 0] - p[:, 0, 0]) * (p[:, 2, 1] - p[:, 0, 1]) - (p[:, 1, 1] - p[:, 0, 1]) * (p[:, 2, 0] - p[:, 0, 0])
        t = np.where((turn < 0)[:, None], t[:, ::-1], t)[np.abs(turn) > 1e-9]
        t = t[inside(v[t].mean(1))]
        known = {i: self.known[k] for i, ks in enumerate(origin) for k in ks if k in self.known}
        return v, t, known


# ------------------------------------------------------------------ watertight solid extrusion

def _edge_components(tris):
    """Split triangle array into edge-connected components so kissing islands stay manifold."""
    n_tri = len(tris)
    parent = list(range(n_tri))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    seen = {}
    for ti, (a, b, c) in enumerate(tris.tolist()):
        for u, v in ((a, b), (b, c), (c, a)):
            key = (u, v) if u < v else (v, u)
            other = seen.get(key)
            if other is None:
                seen[key] = ti
            else:
                ra, rb = find(ti), find(other)
                if ra != rb:
                    parent[rb] = ra
    groups = {}
    for ti in range(n_tri):
        groups.setdefault(find(ti), []).append(ti)
    return [tris[idxs] for idxs in groups.values()]


def relief_solid(top_verts, tris, base=BASE_Z):
    """Close one edge-connected CCW upper skin into a watertight outward-facing solid down to `base`."""
    top = np.asarray(top_verts, float)
    used = np.unique(np.asarray(tris, int).ravel())
    index = np.full(len(top), -1, int)
    index[used] = np.arange(len(used))
    top, local_tris, n = top[used], index[np.asarray(tris, int)], len(used)
    low = np.column_stack([top[:, :2], np.full(n, base)])
    faces = [Face([list(map(int, t))], MAIN, 1) for t in local_tris]
    ways = {(int(a), int(b)) for t in local_tris for a, b in zip(t, np.roll(t, -1))}
    border = sorted((a, b) for a, b in ways if (b, a) not in ways)
    faces += [Face([[b, a, a + n, b + n]], MAIN, 1) for a, b in border]
    follow, loops = dict(border), []
    if len(follow) < len(border):
        return Shape(np.concatenate([top, low]), faces + [Face([[int(i) + n for i in t[::-1]]], MAIN, 2) for t in local_tris])
    while follow:
        loop = [min(follow)]
        while loop[-1] in follow:
            loop.append(follow.pop(loop[-1]))
        loops.append(loop[:-1])
    loops.sort(key=lambda l: abs(signed_area(top[l, :2])), reverse=True)
    faces.append(Face([[i + n for i in l[::-1]] for l in loops], MAIN, 2))
    return Shape(np.concatenate([top, low]), faces)


# ------------------------------------------------------------------ traffic routes & zone classifiers

CART_GAUGE = 0.36
CART_ROUTES = [
    # South entrance throat curving northwest into the arrival luggage queue.
    curve([(13.1, -33.2), (12.8, -30.0), (11.5, -26.8), (8.8, -24.0)], 0.55),
    # South entrance throat running north to the sealed arrival gate threshold.
    curve([(13.1, -33.2), (13.3, -29.4), (13.0, -24.8), (12.4, -20.4)], 0.55),
    # The loaded trolleys turn off the hard surface, compressing the nap in the bays.
    curve([(30.8,-17.35), (28.2,-17.5), (26.8,-19.05), (24.6,-19.28)], .37),
    curve([(33.9,-17.16), (35.6,-17.5), (37.3,-19.76), (39.65,-20.25)], .34),
    # Main street bend carrying luggage carts east toward the working airlock exit.
    curve([(13.2, -31.2), (16.4, -28.2), (20.5, -24.5), (26.5, -17.5), (33.0, -17.1), (38.5, -17.2), (45.2, -17.2)], 0.55),
]

FOOT_PATHS = [
    # Arrival concourse pacing between entrance, luggage queue and manifest podium.
    (curve([(13.1, -33.1), (13.2, -27.5), (13.8, -22.5), (16.4, -21.0)], 0.70), 0.90),
    (curve([(12.5, -27.5), (9.5, -26.2), (5.5, -25.6), (3.8, -28.0)], 0.70), 0.55),
    # Main boarding promenade sweeping around the street bend to the east exit.
    (curve([(15.0, -26.5), (20.5, -24.5), (26.5, -17.5), (33.0, -17.1), (38.5, -17.2), (45.2, -17.2)], 0.70), 1.00),
    # Branch foot paths stepping into all three watch-crew cabins.
    (curve([(22.0, -17.5), (21.9, -13.0), (22.0, -9.2), (23.2, -6.3)], 0.65), 0.72),
    (curve([(32.5, -17.1), (32.5, -13.0), (32.2, -9.0), (32.0, -6.3)], 0.65), 0.75),
    (curve([(41.8, -17.2), (41.8, -13.0), (41.5, -9.0), (40.5, -6.3)], 0.65), 0.72),
]


def is_expansion_joint(p):
    return (in_box(p, *JOINT_SOUTH)
            | in_box(p, *JOINT_BEND)
            | in_box(p, *JOINT_AIRLOCK))


def is_cabin_sill(p):
    hit = np.zeros(len(p), bool)
    for box in CABIN_SILLS:
        hit |= in_box(p, *box)
    return hit


def is_drain(p):
    ax0, ax1, ay = ARRIVAL_DRAIN
    sx0, sx1, sy = STREET_DRAIN
    return (in_box(p, ax0, ax1, ay - DRAIN_HALF, ay + DRAIN_HALF)
            | in_box(p, sx0, sx1, sy - DRAIN_HALF, sy + DRAIN_HALF))


def is_runner(p):
    hit = np.zeros(len(p), bool)
    for loop in CARPETS:
        hit |= shapes._inside(loop, p)
    return hit


def is_cabin_floor(p):
    return (p[:, 1] > CABIN_FRONT_N) & (p[:, 0] > CABIN_WEST_X - TUCK - 0.05) & (p[:, 0] < CABIN_EAST_X + TUCK + 0.05)


# ------------------------------------------------------------------ laying seams & features

def lay_expansion_joints(net):
    """Three 0.36 m machined steel expansion joints with +4 mm bevelled interlocking comb ribs."""
    # (a) Horizontal south entrance throat joint
    x0, x1, y0, y1 = JOINT_SOUTH
    ym = 0.5 * (y0 + y1)
    net.groove((x0, y0), (x1, y0), width=0.024, depth=0.009, step=0.90)
    net.groove((x0, y1), (x1, y1), width=0.024, depth=0.009, step=0.90)
    net.groove((x0, ym), (x1, ym), width=0.022, depth=0.009, step=0.90)
    net.groove((x0, y0), (x0, y1), width=0.022, depth=0.008)
    net.groove((x1, y0), (x1, y1), width=0.022, depth=0.008)
    n_seg = 5
    seg_len = (x1 - x0) / n_seg
    for s in range(n_seg):
        sx0 = x0 + s * seg_len
        if s > 0:
            net.groove((sx0, y0), (sx0, y1), width=0.018, depth=0.007)
        margin = 0.14
        inner = seg_len - 2 * margin
        for k in range(4):
            xt = sx0 + margin + (k + 0.5) * inner / 4.0
            cy = ym - 0.090 if (k % 2 == 0) else ym + 0.090
            net.comb_rib(xt, cy, turn=True, w=0.106, h=0.112, height=0.004)

    # (b) Street bend transverse joint & (c) East airlock approach joint (vertical along Y)
    for (x0, x1, y0, y1), n_seg in ((JOINT_BEND, 12), (JOINT_AIRLOCK, 5)):
        xm = 0.5 * (x0 + x1)
        net.groove((x0, y0), (x0, y1), width=0.024, depth=0.009, step=0.95)
        net.groove((x1, y0), (x1, y1), width=0.024, depth=0.009, step=0.95)
        net.groove((xm, y0), (xm, y1), width=0.022, depth=0.009, step=0.95)
        net.groove((x0, y0), (x1, y0), width=0.022, depth=0.008)
        net.groove((x0, y1), (x1, y1), width=0.022, depth=0.008)
        seg_len = (y1 - y0) / n_seg
        for s in range(n_seg):
            sy0 = y0 + s * seg_len
            if s > 0:
                net.groove((x0, sy0), (x1, sy0), width=0.018, depth=0.007)
            margin = 0.14
            inner = seg_len - 2 * margin
            for k in range(4):
                yt = sy0 + margin + (k + 0.5) * inner / 4.0
                cx = xm - 0.090 if (k % 2 == 0) else xm + 0.090
                net.comb_rib(cx, yt, turn=False, w=0.106, h=0.112, height=0.004)


def lay_cabin_kerb_strip(net):
    """Crisp 0.875 m boundary strip along Y = -11.25..-10.375 separating street slate from cabin parquet."""
    x_min = CABIN_WEST_X - TUCK
    x_max = CABIN_EAST_X + TUCK
    # Full-width north and south boundary grooves so slate stops at -11.25 and parquet starts at -10.375.
    net.groove((x_min, CABIN_FRONT_S), (x_max, CABIN_FRONT_S), width=0.024, depth=0.009, step=1.10)
    net.groove((x_min, CABIN_FRONT_N), (x_max, CABIN_FRONT_N), width=0.022, depth=0.008, step=1.10)
    # Transverse joints framing the cutaway wall footprints vs. the three steel cabin doorway sills.
    for x in (SOLID_WALL_W[0], SOLID_WALL_W[1], SOLID_WALL_E[0], SOLID_WALL_E[1]):
        net.groove((x, CABIN_FRONT_S), (x, CABIN_FRONT_N), width=0.022, depth=0.008, step=0.45)
    # Machined longitudinal threshold grooves across each steel cabin doorway plate.
    for x0, x1, y0, y1 in CABIN_SILLS:
        xa = max(x0, CABIN_WEST_X)
        xb = min(x1, CABIN_EAST_X)
        for frac in (0.32, 0.68):
            yg = y0 + frac * (y1 - y0)
            net.groove((xa, yg), (xb, yg), width=0.018, depth=0.006, step=1.00)
        # Subtle mid-span sill plate seam.
        xm = 0.5 * (xa + xb)
        net.groove((xm, y0), (xm, y1), width=0.018, depth=0.006, step=0.45)


def lay_drain(net, x0, x1, yc, n_seg):
    """Recessed 0.28 m slotted steel utility drain channel with -0.026 m dark slots."""
    y0, y1 = yc - DRAIN_HALF, yc + DRAIN_HALF
    net.groove((x0, y0), (x1, y0), width=0.022, depth=0.009, step=0.80)
    net.groove((x0, y1), (x1, y1), width=0.022, depth=0.009, step=0.80)
    net.groove((x0, y0), (x0, y1), width=0.022, depth=0.009)
    net.groove((x1, y0), (x1, y1), width=0.022, depth=0.009)
    seg_len = (x1 - x0) / n_seg
    for i in range(n_seg):
        px = x0 + i * seg_len
        if i > 0:
            net.groove((px, y0), (px, y1), width=0.018, depth=0.007)
        for k in range(3):
            sx = px + seg_len * (0.5 + (k - 1) * 0.26)
            net.drain_slot(sx, yc, turn=True, long=0.18, wide=0.040, depth=0.026)


def lay_drains(net):
    ax0, ax1, ay = ARRIVAL_DRAIN
    sx0, sx1, sy = STREET_DRAIN
    lay_drain(net, ax0, ax1, ay, n_seg=8)
    lay_drain(net, sx0, sx1, sy, n_seg=8)


def lay_street_plating(net, outer, exclusions):
    """1.80 x 3.60 m staggered longitudinal slate promenade plates across the public street."""
    for x in STREET_COLS:
        # Avoid longitudinal plate seams landing nearly flush with vertical expansion joints.
        if abs(x - JOINT_BEND[0]) < 0.28 or abs(x - JOINT_BEND[1]) < 0.28:
            continue
        if abs(x - JOINT_AIRLOCK[0]) < 0.28 or abs(x - JOINT_AIRLOCK[1]) < 0.28:
            continue
        for a, b in clip_segment((x, -34.0), (x, CABIN_FRONT_S), outer, exclusions):
            net.groove(a, b, width=0.024, depth=0.008, step=1.20)

    edges = [0.4] + STREET_COLS + [46.2]
    for i, (w, e) in enumerate(zip(edges, edges[1:])):
        y = CABIN_FRONT_S - 1.40 - (PLATE_L * 0.5) * (i % 2)
        while y > -33.6:
            # Skip transverse seams crowding drains or the horizontal south joint.
            if abs(y - ARRIVAL_DRAIN[2]) < 0.34 and w < ARRIVAL_DRAIN[1] + 0.15 and e > ARRIVAL_DRAIN[0] - 0.15:
                y -= PLATE_L
                continue
            if abs(y - STREET_DRAIN[2]) < 0.34 and w < STREET_DRAIN[1] + 0.15 and e > STREET_DRAIN[0] - 0.15:
                y -= PLATE_L
                continue
            if abs(y - 0.5 * (JOINT_SOUTH[2] + JOINT_SOUTH[3])) < 0.36 and w < JOINT_SOUTH[1] + 0.15 and e > JOINT_SOUTH[0] - 0.15:
                y -= PLATE_L
                continue
            for a, b in clip_segment((w, y), (e, y), outer, exclusions, min_len=0.18):
                net.groove(a, b, width=0.024, depth=0.008, step=1.20)
            y -= PLATE_L


def lay_cabin_floors(net, outer):
    """Warm wood-cork cabin parquet planks (0.58 m pitch) + three flush-embedded woven blanket runners."""
    runner_polys = [box_poly(*r) for r in RUNNERS]
    # Subtle partition wall track seams framing the two cut cabin partitions (X = 27.25..28.125 and 36.00..36.875).
    for x in (27.25, 28.125, 36.00, 36.875):
        for a, b in clip_segment((x, CABIN_FRONT_N), (x, CABIN_NORTH_Y + TUCK), outer, runner_polys):
            net.groove(a, b, width=0.018, depth=0.006, step=0.95)

    # Use these same courses to shade planks. The rugs interrupt the saw cuts.
    for y in COURSES[1:-1]:
        for a, b in clip_segment((CABIN_WEST_X - TUCK, y), (CABIN_EAST_X + TUCK, y), outer, runner_polys):
            net.groove(a, b, width=.018, depth=.006, step=.95)

    for row_idx, (ya, yb) in enumerate(zip(COURSES, COURSES[1:])):
        if yb - ya < 0.20:
            continue
        for x in BUTTS[row_idx]:
            for a, b in clip_segment((x, ya), (x, yb), outer, runner_polys, min_len=.05):
                net.groove(a, b, width=.016, depth=.005, step=.60)


COURSES = [CABIN_FRONT_N] + [y for y in np.arange(CABIN_FRONT_N + PLANK_PITCH, CABIN_NORTH_Y - .16, PLANK_PITCH)
                            if all(abs(y - ry) > .06 for _, _, y0, y1 in RUNNERS for ry in (y0, y1))] + [CABIN_NORTH_Y + TUCK]
BUTTS = [[x for x in np.arange(CABIN_WEST_X + .90 + (i % 3) * .85, CABIN_EAST_X - .40, 2.65)
          if all(abs(x - px) > .11 for bay in CABIN_BAYS_X for px in bay)]
         for i in range(len(COURSES) - 1)]


def lay_cart_tracks(net, outer, exclusions):
    """Flush guide lines along bellhop-cart wheel tracks so rubber-wheel wear holds smooth curves."""
    keep_pts = []
    for route in CART_ROUTES:
        for wheel in (-CART_GAUGE, CART_GAUGE):
            for d in (-0.09, 0.0, 0.09):
                raw = beside(route, wheel + d)
                ok = shapes._inside(outer, raw) & (raw[:, 1] < CABIN_FRONT_S - 0.08)
                for hole in exclusions:
                    ok &= ~shapes._inside(hole, raw)
                run = []
                for pt, good in zip(raw, ok):
                    if good:
                        run.append(pt)
                    else:
                        if len(run) >= 2:
                            net.line(run, keep=False)
                            keep_pts.extend(run)
                        run = []
                if len(run) >= 2:
                    net.line(run, keep=False)
                    keep_pts.extend(run)
    return np.array(keep_pts, float) if keep_pts else np.zeros((0, 2), float)


def loose_points():
    """Economical sampling grid: finer around cabin lamp pools and woven runners, broad on open deck."""
    def grid(x0, x1, y0, y1, step):
        ys = np.arange(y0, y1, step * 0.9)
        return np.array([(x + (step * 0.5 if j % 2 else 0.0), y)
                         for j, y in enumerate(ys) for x in np.arange(x0, x1, step)], float)

    # Finer points inside the cabin lamp pools and runners so warm pools & woven borders blend cleanly.
    fine_chunks = [grid(x0 + 0.28, x1 - 0.28, y0 + 0.28, y1 - 0.28, 0.42) for x0, x1, y0, y1 in RUNNERS]
    for lx, ly in CABIN_LAMP_POOLS:
        g = grid(lx - 2.6, lx + 2.6, ly - 2.6, ly + 0.7, 0.42)
        fine_chunks.append(g[np.hypot(g[:, 0] - lx, g[:, 1] - ly) < 2.55])
    fine = np.concatenate(fine_chunks)

    wide = grid(0.8, 45.8, -33.6, -1.8, 0.85)
    near_fine = np.zeros(len(wide), bool)
    for x0, x1, y0, y1 in RUNNERS:
        near_fine |= in_box(wide, x0 - 0.1, x1 + 0.1, y0 - 0.1, y1 + 0.1)
    for lx, ly in CABIN_LAMP_POOLS:
        near_fine |= np.hypot(wide[:, 0] - lx, wide[:, 1] - ly) < 2.65
    return fine, wide[~near_fine]


# ------------------------------------------------------------------ vertex-color storytelling

def traffic_wear(p):
    """Returns (cart_wheels, foot_polish) in 0..1 across the public street and cabin paths."""
    xy = p[:, :2]
    wheels = np.zeros(len(p))
    for route in CART_ROUTES:
        for side in (-CART_GAUGE, CART_GAUGE):
            wheels = np.maximum(wheels, np.clip(1.0 - from_line(xy, beside(route, side)) / 0.11, 0.0, 1.0))
    wheels *= 0.72 + 0.35 * noise(p, 0.38, 8)
    wheels *= surface._step(CABIN_FRONT_S + 0.10, CABIN_FRONT_S - 0.35, xy[:, 1])

    feet = np.zeros(len(p))
    for line, weight in FOOT_PATHS:
        feet = np.maximum(feet, weight * np.clip(1.0 - from_line(xy, line) / 0.92, 0.0, 1.0))
    feet *= 0.55 + 0.60 * noise(p, 0.55, 19)
    return np.clip(wheels, 0.0, 1.0), np.clip(feet, 0.0, 1.0)


def slate_color(p, mid, wheels, feet):
    """Cool staggered 1.80 x 3.60 m promenade slate plates with ±8.5% plate variation and subtle wear."""
    xy_m = mid[:, :2]
    col = np.searchsorted(STREET_COLS, xy_m[:, 0])
    row = np.floor((CABIN_FRONT_S - 1.40 - (PLATE_L * 0.5) * (col % 2) - xy_m[:, 1]) / PLATE_L)
    plate_hash = (np.sin(col * 12.9898 + row * 78.233) * 43758.5453) % 1.0

    # ±8.5% per-plate tonal shift (0x677580..0x73828E) + gentle low-frequency variation.
    tone = 1.0 + 0.17 * (plate_hash - 0.5) + 0.18 * (noise(p, 0.42, 5) - 0.5)
    # Soft boot-traffic brightening along main promenade walkways.
    tone = tone + 0.075 * feet

    # Subtle darkening beside the two utility drains.
    ax0, ax1, ay = ARRIVAL_DRAIN
    sx0, sx1, sy = STREET_DRAIN
    a_along = np.clip((p[:, 0] - ax0 + 0.4) / 0.8, 0, 1) * np.clip((ax1 + 0.4 - p[:, 0]) / 0.8, 0, 1)
    s_along = np.clip((p[:, 0] - sx0 + 0.4) / 0.8, 0, 1) * np.clip((sx1 + 0.4 - p[:, 0]) / 0.8, 0, 1)
    damp = np.maximum(
        np.clip(1.0 - np.abs(p[:, 1] - ay) / 0.65, 0, 1) * a_along,
        np.clip(1.0 - np.abs(p[:, 1] - sy) / 0.65, 0, 1) * s_along,
    ) * (0.45 + 0.75 * noise(p, 1.2, 17))
    tone = tone * (1.0 - 0.14 * np.clip(damp, 0.0, 1.0))

    color = SLATE_BASE * tone[:, None]
    # Bellhop-cart rubber wheel tracks leave subtle warm-charcoal scuff + faint edge polish.
    scuff = np.array([0.075, 0.088, 0.102])
    color = color + (SLATE_WORN - color) * (0.14 * feet)[:, None]
    color = color + (scuff - color) * (0.58 * wheels)[:, None]
    # Warm pools escaping the reading bays and the wall cut between them.
    return spill(p, color)


def spill(p, color):
    x, y = p[:, 0], p[:, 1]
    light = np.zeros(len(x))
    for cx, cy, width, reach in ((21.8,-10.65,1.67,2.77), (32.3,-10.45,2.12,3.54), (41.6,-10.65,1.71,2.88),
                                 (40.72,-2.62,1.48,2.0), (43.95,-17.3,1.46,2.05)):
        light += np.exp(-(((x-cx)/width)**2 + ((y-cy)/reach)**2))
    for cx in (24.96,38.84):
        halo = np.exp(-(((x-cx)/1.20)**2 + ((y+11.36)/1.80)**2))
        color += halo[:,None] * [.32,.131,.031]
    return color * (1 + light[:, None] * [1.67,.62,.06])


def steel_color(p, mid, wheels, feet):
    """Machined steel expansion thresholds (+4 mm comb ribs), cabin sills, and slotted drains."""
    xy_m = mid[:, :2]
    on_joint = is_expansion_joint(xy_m)
    on_sill = is_cabin_sill(xy_m)

    tone = 1.0 + 0.045 * (noise(p, 0.75, 13) - 0.5)
    color = STEEL_BASE * tone[:, None]
    rib_lift = np.clip(p[:, 2] / 0.004, 0.0, 1.0) * on_joint
    bright = np.clip(0.58 * rib_lift + 0.34 * feet * (on_joint | on_sill) + 0.28 * wheels * on_joint, 0.0, 1.0)
    color += (STEEL_BRIGHT - color) * bright[:, None]
    return np.where((on_joint | on_sill)[:, None], color * [1.71, .98, .42], color)


def parquet_color(p, mid, feet):
    """Warm honey/walnut wood-cork cabin parquet with plank-to-plank variation and tungsten pools."""
    xy_m = mid[:, :2]
    row = np.searchsorted(COURSES[1:-1], xy_m[:, 1])
    col = np.zeros_like(row)
    for i, joints in enumerate(BUTTS):
        col[row == i] = np.searchsorted(joints, xy_m[row == i, 0])
    plank_hash = (np.sin(col * 37.17 + row * 91.13 + 3.0) * 28411.31) % 1.0

    base = PARQUET_DEEP + (PARQUET_WARM - PARQUET_DEEP) * plank_hash[:, None]
    # Subtle lengthwise wood-cork grain modulation along X.
    grain = 1.0 + 0.055 * (noise(np.column_stack([p[:, 0] * 0.45, p[:, 1] * 2.8, p[:, 2]]), 1.0, 23) - 0.5)
    color = base * (grain + 0.055 * feet)[:, None]

    # Gentle warm tungsten lamp pools around the three cabin bedside/desk lamp positions.
    pool = np.zeros(len(p))
    for lx, ly in CABIN_LAMP_POOLS:
        r = np.hypot((p[:, 0] - lx) * 0.88, (p[:, 1] - ly) * 0.85)
        pool = np.maximum(pool, np.exp(-((r / 2.35) ** 2)))
    return spill(p, color + (TUNGSTEN_POOL - color) * (0.21 * pool)[:, None])


CARPETS = [box_poly(*r) for r in RUNNERS] + [np.array(bay) for bay in BAYS]


def lay_textiles(net):
    # The binding, piping and guard border are part of the same top skin.
    for loop in CARPETS:
        for inset, height in ((0, 0), (.042, .014), (.105, .011), (.155, .011), (.295, .011), (.335, .011)):
            ring = offset(loop, -inset)
            net.line(sum([net.run(a, b, step=.78)[:-1] for a, b in zip(ring, np.roll(ring, -1, 0))], []),
                     closed=True, z=height, keep=inset == 0)


def blanket_color(p, mid, feet, wheels):
    # Ground, selvedge, accent yarn and warp. The watch brought their own rugs.
    dyes = (
        (0x416B70, 0x233E4A, 0xC19B66, 0x883F32),
        (0x8D4840, 0x4E3032, 0xE2B779, 0x2F5555),
        (0x6A626D, 0x423D52, 0xD6B678, 0x2F5963),
        (0x456369, 0x233C48, 0xBE9663, 0x5D7876),
    )
    col = np.zeros_like(p)
    for i, loop in enumerate(CARPETS):
        inside = shapes._inside(loop, mid[:, :2])
        if not inside.any():
            continue
        ground, binding, braid, weft = map(linear, dyes[min(i, 3)])
        if i in (6, 7, 8):
            ground, weft = linear(0x576677), linear(0x73483A)
        d = shapes._gap(loop, mid[inside, :2])
        color = np.tile(ground, (len(d), 1))
        color[d < .335] = braid * .63
        color[d < .295] = weft
        color[d < .155] = braid
        color[d < .105] = binding
        color[d < .042] = binding * .58
        col[inside] = color
    nap = .75 + .38 * noise(p, .84, 29) + .38 * feet
    # Matted, faded pile under the loaded wheels and out from the cabin doors.
    x, y = p[:, 0], p[:, 1]
    pressure = np.zeros(len(x))
    for cx, cy, dx, dy in ((7.85,-23.92,2.92,1.22), (25.3,-19.3,2.38,1.36), (39,-20.24,2.1,1.36),
                           (21.75,-11.28,1.44,2.76), (41.6,-11.38,1.93,2.97)):
        pressure = np.maximum(pressure, np.exp(-(((x-cx)/dx)**2 + ((y-cy)/dy)**2)))
    patch = pressure * (.26 + 1.23 * noise(p, 1.74, 26))
    col = surface._mix(col, linear(0xBCA77E), .49 * patch)
    return spill(p, col * (nap - .39 * wheels)[:, None])


# ------------------------------------------------------------------ build entry point

def build(kit):
    # 1. Room boundary offset outward by TUCK = 0.05 m, with 2 cm east exit sill notch at X = 45.73.
    floor_loop = offset(BOUNDARY, TUCK)
    k = next(i for i, p in enumerate(BOUNDARY) if abs(p[0] - 45.75) < 1e-4 and abs(p[1] - (-13.4375)) < 1e-4)
    east_x = floor_loop[k][0]
    floor_loop = np.concatenate([
        floor_loop[:k + 1],
        [(east_x, DOOR_Y1), (DOOR_SILL_X, DOOR_Y1), (DOOR_SILL_X, DOOR_Y0), (east_x, DOOR_Y0)],
        floor_loop[k + 1:],
    ])
    assert abs(signed_area(floor_loop)) > abs(signed_area(BOUNDARY)), "floor boundary must expand outward"

    # The subfloor spans joints in the separately packed stone, thresholds,
    # carpet and planks. Recess its edge from the visible skirting.
    kit.plate(shapes.outline(offset(BOUNDARY, -.06), 0), .14,
              at=(0, 0, -.19), edge=0, finish='hull')

    # 2. Build constrained Delaunay net.
    net = Net()
    net.line(
        sum([net.run(a, b, step=1.20)[:-1] for a, b in zip(floor_loop, np.roll(floor_loop, -1, 0))], []),
        closed=True,
    )

    ax0, ax1, ay = ARRIVAL_DRAIN
    sx0, sx1, sy = STREET_DRAIN
    street_exclusions = [
        box_poly(*JOINT_SOUTH),
        box_poly(*JOINT_BEND),
        box_poly(*JOINT_AIRLOCK),
        box_poly(ax0, ax1, ay - DRAIN_HALF, ay + DRAIN_HALF),
        box_poly(sx0, sx1, sy - DRAIN_HALF, sy + DRAIN_HALF),
        box_poly(CABIN_WEST_X - TUCK - 0.1, CABIN_EAST_X + TUCK + 0.1, CABIN_FRONT_S, CABIN_NORTH_Y + TUCK + 0.1),
    ]
    track_exclusions = [
        box_poly(JOINT_SOUTH[0] - 0.06, JOINT_SOUTH[1] + 0.06, JOINT_SOUTH[2] - 0.06, JOINT_SOUTH[3] + 0.06),
        box_poly(JOINT_BEND[0] - 0.06, JOINT_BEND[1] + 0.06, JOINT_BEND[2] - 0.06, JOINT_BEND[3] + 0.06),
        box_poly(JOINT_AIRLOCK[0] - 0.06, JOINT_AIRLOCK[1] + 0.06, JOINT_AIRLOCK[2] - 0.06, JOINT_AIRLOCK[3] + 0.06),
        box_poly(ax0 - 0.06, ax1 + 0.06, ay - DRAIN_HALF - 0.06, ay + DRAIN_HALF + 0.06),
        box_poly(sx0 - 0.06, sx1 + 0.06, sy - DRAIN_HALF - 0.06, sy + DRAIN_HALF + 0.06),
    ]

    lay_expansion_joints(net)
    lay_cabin_kerb_strip(net)
    lay_drains(net)
    lay_textiles(net)
    lay_street_plating(net, floor_loop, street_exclusions + CARPETS[3:])
    lay_cabin_floors(net, floor_loop)

    fine_pts, wide_pts = loose_points()
    track_pts = lay_cart_tracks(net, floor_loop, track_exclusions)
    if len(track_pts):
        wide_pts = wide_pts[np.concatenate(
            [np.linalg.norm(q[:, None] - track_pts, axis=2).min(1) for q in np.array_split(wide_pts, 20)]
        ) > 0.22]
        grid = np.concatenate([fine_pts, wide_pts, track_pts])
    else:
        grid = np.concatenate([fine_pts, wide_pts])

    flat, tris, known = net.solve(lambda p: shapes._inside(floor_loop, p), grid)

    # 3. Evaluate vertex heights: Z = 0 flat, grooved along joints, +4 mm on comb ribs, -26 mm in drain slots.
    z = np.zeros(len(flat), float)
    for a, b, half, depth in net.grooves:
        d = far(flat, a[None], b[None])[:, 0]
        z = np.minimum(z, -depth * np.clip(1.0 - d / half, 0.0, 1.0))
    for i, h in known.items():
        z[i] = h
    z[np.abs(z) < 1e-5] = 0.0
    pile = is_runner(flat)
    z[pile] = np.maximum(.011, z[pile])
    for loop in CARPETS:
        z[shapes._gap(loop, flat) < .001] = 0
    verts = np.column_stack([flat, z])

    # 4. Classify triangles by finish and extrude each edge-connected component into a watertight solid.
    mid = flat[tris].mean(1)
    steel_mask = is_expansion_joint(mid) | is_drain(mid) | is_cabin_sill(mid)
    blanket_mask = (~steel_mask) & is_runner(mid)
    parquet_mask = (~steel_mask) & (~blanket_mask) & is_cabin_floor(mid)
    kind = np.where(steel_mask, STEEL, np.where(blanket_mask, BLANKET, np.where(parquet_mask, PARQUET, SLATE)))

    for which, finish in (
        (SLATE, "slate"),
        (STEEL, "steel"),
        (PARQUET, "parquet"),
        (BLANKET, "blanket"),
    ):
        mine = tris[kind == which]
        if not len(mine):
            continue
        for comp in _edge_components(mine):
            group = ("terrazzo", "static", "parquet", "moquette")[which]
            solid = kit.add(relief_solid(verts, comp, base=BASE_Z), finish=finish, group=group, wear=0)

            def paint(c, which=which):
                m = np.repeat(c.p.reshape(-1, 3, 3).mean(1), 3, 0)
                top_face = c.face_n[:, 2] > 0.35
                wheels, feet = traffic_wear(c.p)

                if which == SLATE:
                    col = slate_color(c.p, m, wheels, feet)
                elif which == STEEL:
                    col = steel_color(c.p, m, wheels, feet)
                elif which == PARQUET:
                    col = parquet_color(c.p, m, feet)
                else:
                    col = blanket_color(c.p, m, feet, wheels)

                # Darken grooves & drain slots on upper skin; keep hidden sides & underside dark.
                low = np.clip(-c.p[:, 2] / 0.009, 0.0, 1.0)
                col = col * (1.0 - 0.42 * low)[:, None]
                col = np.where((c.p[:, 2] < -0.020)[:, None], BLACK,
                               np.where((c.p[:, 2] < -0.012)[:, None], col * 0.30, col))
                c.color = np.where(top_face[:, None], col, BLACK)

                # Soft-shoulder normals on upper grooved skin; crisp normals on hidden walls/underside.
                level = np.array([0.0, 0.0, 1.0])
                tilted = top_face & (np.abs(c.face_n[:, 2]) < 0.9999)
                blend = np.where(tilted, 0.55, 0.0) * np.where(c.p[:, 2] < -0.004, 0.5, 1.0)
                n_top = level + (c.face_n - level) * blend[:, None]
                n_top /= np.maximum(np.linalg.norm(n_top, axis=1), 1e-9)[:, None]
                c.n = np.where(top_face[:, None], n_top, c.face_n)

            solid.effects.append(paint)
