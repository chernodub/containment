"""The walkable deck of Passenger vault: moonlit glacier hull plating, two engineered chasm-spanning
bridges with machined steel expansion-joint combs, recessed condensate drains, and organic cryo frost.

How it works: the whole deck is built from a single constrained Delaunay 2D net (`delaunay_2d_cdt`)
bounded by the room walls (`TUCK = 0.05 m` outward) and punched by the two octagonal chasm pits
(`PIT_TUCK = 0.08 m` inward, tucking cleanly under `chasm.py`'s 0.30 m ceramic kerbs without reaching
the shaft wall at 0.10 m). Every seam, expansion joint, comb rib, drain slot, and traffic guide line
is embedded in the shared net so material neighbours meet with zero cracks. Each material sub-mesh
(`glacier`, `slate`, `steel`) is then closed into watertight outward-facing solids beneath the inspection pans.

World space: X east, Y north, Z up, deck at Z = 0.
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

from service import rebates  # noqa: E402
from kit import shapes, surface  # noqa: E402
from kit.shapes import MAIN, Face, Shape  # noqa: E402
from kit.surface import linear, noise  # noqa: E402
from shared import (  # noqa: E402
    BOUNDARY,
    BRIDGE_N,
    BRIDGE_S,
    CHASM_E,
    CHASM_W,
    COVER_CART,
    EXIT_DOOR,
    NORTH_CHASM_N,
    NORTH_PIT,
    SOLID_PUMP,
    SOUTH_CHASM_S,
    SOUTH_PIT,
    bay_x,
)

# ------------------------------------------------------------------ layout constants

TUCK = 0.05            # outward tuck under room walls
PIT_TUCK = 0.08        # inward tuck under chasm.py's 0.30 m ceramic kerb (stops 2 cm short of 0.10 m shaft)
BASE_Z = -.296         # below the folded pans of the inspection bays

DOOR_W = 2.95
DOOR_X0 = EXIT_DOOR[0] - DOOR_W / 2     # 16.025
DOOR_X1 = EXIT_DOOR[0] + DOOR_W / 2     # 18.975
DOOR_SILL_Y = EXIT_DOOR[1] + 0.02       # -0.73: tucks 2 cm under door.py's sill without entering guide groove

# Four 0.38 m steel expansion-joint threshold strips at bridge abutments (X = 9.6875 and 25.3125).
JOINT_W = (9.50, 9.88)
JOINT_E = (25.12, 25.50)
CB_Y0, CB_Y1 = BRIDGE_S - 0.04, BRIDGE_N + 0.04       # -25.9775 .. -19.335 (Central Bridge)
NC_Y0, NC_Y1 = -9.14, -2.55                           # -9.14 .. -2.55 (North Crossing, south of airlock recess)

# Spanning bridge decks between expansion joints: transverse slate girder flanges on the 1.44 m bay grid.
BAY_SEAMS = [bay_x(i - 0.5) for i in (1, 4, 7)]  # three load frames between bearings
FLANGE_HALF = 0.052                                           # narrow flange visible between plates
CB_DECK_Y0, CB_DECK_Y1 = BRIDGE_S - 0.025, BRIDGE_N + 0.025  # tucks 2.5 cm under south & north bridge kerbs
NC_DECK_Y0, NC_DECK_Y1 = NORTH_CHASM_N - 0.025, NC_Y1        # tucks 2.5 cm under north chasm kerb, flush with NC_Y1
CB_LONG_SEAMS = (-23.75, -21.56)                             # longitudinal deck plate seams on Central Bridge
NC_LONG_SEAMS = (-6.90, -4.72)                               # longitudinal deck plate seams on North Crossing

# Hull plating outside the bridges: 1.75 m x 3.50 m staggered longitudinal ship plates.
FRAME = 1.75
COLUMNS = [17.50 + FRAME * k for k in range(-9, 10)]         # 1.75 .. 33.25

# Two recessed steel condensate drain channels (parallel to South Chasm, and along West Manifold).
DRAIN_HALF = 0.16
S_DRAIN_X0, S_DRAIN_X1, S_DRAIN_Y = 11.74, 23.26, -31.35
W_DRAIN_X, W_DRAIN_Y0, W_DRAIN_Y1 = 2.85, -23.20, -18.20

# Material tags
GLACIER, SLATE, STEEL = 0, 1, 2

# Calm moonlit glacier-silver palette (0x7A8B92..0x85969E) so dark enemies pop cleanly.
PLATE_HULL = linear(0x71858F)
PLATE_BRIDGE = linear(0x7D909A)
FLANGE_SLATE = linear(0x465964)
STEEL_BASE = linear(0x76828A)
STEEL_BRIGHT = linear(0xDCE4E8)
ICE = linear(0xCEE4EE)
BLACK = np.array([0.004, 0.006, 0.008])


# ------------------------------------------------------------------ plane geometry

def signed_area(loop):
    p = np.asarray(loop, float)
    return 0.5 * (p[:, 0] * np.roll(p[:, 1], -1) - p[:, 1] * np.roll(p[:, 0], -1)).sum()


def offset(loop, out):
    """Move a closed polygon `out` metres outward (positive expands, negative insets), independent of winding."""
    p = np.asarray(loop, float)
    # For CW in XY (signed_area < 0), outward normal is (-dy, dx). For CCW (signed_area > 0), (dy, -dx).
    sign = -1.0 if signed_area(p) > 0 else 1.0
    d = np.roll(p, -1, 0) - p
    d /= np.linalg.norm(d, axis=1)[:, None]
    n = np.column_stack([-d[:, 1], d[:, 0]]) * sign
    m = np.roll(n, 1, 0)
    return p + (n + m) * (out / (1.0 + (n * m).sum(1)))[:, None]


def box_xy(x0, x1, y0, y1):
    return np.array([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], float)


def in_box(p, x0, x1, y0, y1):
    return (p[:, 0] > x0) & (p[:, 0] < x1) & (p[:, 1] > y0) & (p[:, 1] < y1)


def clipped_spans(a, b, loop):
    """Return parameter intervals (s, t) in [0, 1] of segment a->b that lie strictly inside `loop`."""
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
    """Subtract a list of (h0, h1) exclusion intervals from a list of (s, t) intervals."""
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


def clip_segment(a, b, outer, exclusions):
    """Clip segment a->b to lie inside `outer` and outside all polygons in `exclusions`."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a
    spans = clipped_spans(a, b, outer)
    for hole in exclusions:
        if not spans:
            break
        spans = subtract_intervals(spans, clipped_spans(a, b, hole))
    return [(a + d * s, a + d * t) for s, t in spans if math.dist(a + d * s, a + d * t) > 0.06]


def far(p, a, b):
    """Distance of points `p` from segments `a->b`, one column per segment."""
    d = b - a
    t = np.clip(((p[:, None] - a) * d).sum(2) / np.maximum((d * d).sum(1), 1e-12), 0.0, 1.0)
    return np.linalg.norm(p[:, None] - a - t[..., None] * d, axis=2)


def from_line(p, line):
    line = np.asarray(line, float)
    return far(p, line[:-1], line[1:]).min(1)


def curve(points, step=0.55):
    """Smooth resampled Catmull-Rom polyline through control points."""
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
    """2D constrained Delaunay line/point net with grooved seams and height islands."""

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

    def groove(self, a, b, width=0.026, depth=0.010, step=1.20):
        """Shallow joint with soft shoulders; colors can vary every `step`."""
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
        """Nested closed contours with explicit heights (for drain slots and expansion comb ribs)."""
        c, s = (0.0, 1.0) if turn else (1.0, 0.0)
        for pts, z in rings:
            self.line([(x + c * u - s * v, y + s * u + c * v) for u, v in pts], closed=True, z=z)

    def slot(self, x, y, turn, long=0.22, wide=0.044):
        h, r = long / 2, wide / 2
        rim = [(-h, 0), (-h + r * 0.8, -r), (h - r * 0.8, -r), (h, 0), (h - r * 0.8, r), (-h + r * 0.8, r)]
        self.island(x, y, turn, [(rim, 0.0), ([(u * 0.92, v * 0.65) for u, v in rim], -0.030)])

    def comb_rib(self, x, y, w=0.115, h=0.095, height=0.005):
        """Low interlocking machined expansion-joint comb tooth (+5 mm proud, beveled rim)."""
        rim = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
        top = [(u * 0.78, v * 0.56) for u, v in rim]
        self.island(x, y, False, [(rim, 0.0), (top, height)])

    def solve(self, inside, grid):
        a, b = (np.array([w[i] for w in self.walls], float) for i in (0, 1))
        free = np.concatenate([p[far(p, a, b).min(1) > 0.18] for p in np.array_split(grid, 40)])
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
    """Split triangle array into edge-connected components so kissing islands never share a vertical edge."""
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


# ------------------------------------------------------------------ storytelling routes & zones

# Doctor's cryo service cart rubber-wheel trolley tracks (gauge = 0.34 m half-width).
GAUGE = 0.34
TROLLEY_ROUTES = [
    curve([(27.5, -40.1), (27.8, -35.5), (28.8, -28), (28.6, -22.4), (29.3, -16.3), (29.3, -13.3)], .58),
    # From doctor's cart northeast toward South Landing center (facing taped Bay 4 pod).
    curve([(8.6, -35.8), (11.2, -35.78), (14.3, -34.55), (16.65, -32.2)], .33),
    curve([(27.5, -40.1), (27.8, -35.5), (28.8, -28), (28.6, -22.4), (29.3, -16.3), (29.3, -13.3)], .58),
    # From doctor's cart north up the West Nave toward the cryo manifold bay.
    curve([(8.0, -35.4), (6.5, -32.2), (5.8, -28.0), (5.9, -23.4), (5.3, -20.5)], 0.55),
]

# Subtle boot-polished foot traffic across bridges, past Life-Support Console, up to North Airlock.
BOOT_PATHS = [
    # Across Central Bridge from West Nave to East Overlook.
    (curve([(6.8, -22.8), (11.5, -22.7), (17.5, -22.6), (23.5, -22.4), (27.6, -21.8)], 0.70), 1.0),
    # East Overlook north past Life-Support Console (COVER_CONSOLE east face is X = 27.25) to North Crossing.
    (curve([(27.6, -21.8), (28.3, -16.8), (28.1, -13.0), (27.7, -9.2), (26.2, -5.8)], 0.70), 0.95),
    # Across North Crossing and curving north into the North Airlock threshold.
    (curve([(26.2, -5.8), (22.2, -5.5), (18.4, -4.9), (17.5, -1.3)], 0.70), 1.0),
    # Lighter West Nave path up to North Crossing west abutment.
    (curve([(6.2, -20.0), (6.8, -13.2), (7.5, -6.2), (11.8, -5.6), (16.6, -4.8)], 0.70), 0.55),
    # South Landing arrival footsteps from spawn (17.5, -35.1) toward both flanks.
    (curve([(17.5, -35.1), (13.4, -34.0), (8.2, -31.8)], 0.70), 0.50),
    (curve([(17.5, -35.1), (22.2, -34.2), (27.4, -31.8), (28.0, -26.5), (27.6, -21.8)], 0.70), 0.65),
]


def is_expansion_joint(p):
    return (in_box(p, JOINT_W[0], JOINT_W[1], CB_Y0, CB_Y1)
            | in_box(p, JOINT_E[0], JOINT_E[1], CB_Y0, CB_Y1)
            | in_box(p, JOINT_W[0], JOINT_W[1], NC_Y0, NC_Y1)
            | in_box(p, JOINT_E[0], JOINT_E[1], NC_Y0, NC_Y1))


def is_drain(p):
    return (in_box(p, S_DRAIN_X0, S_DRAIN_X1, S_DRAIN_Y - DRAIN_HALF, S_DRAIN_Y + DRAIN_HALF)
            | in_box(p, W_DRAIN_X - DRAIN_HALF, W_DRAIN_X + DRAIN_HALF, W_DRAIN_Y0, W_DRAIN_Y1))


def is_flange(p):
    on_cb = (p[:, 1] > CB_DECK_Y0) & (p[:, 1] < CB_DECK_Y1)
    on_nc = (p[:, 1] > NC_DECK_Y0) & (p[:, 1] < NC_DECK_Y1)
    on_bridge_y = on_cb | on_nc
    hit = np.zeros(len(p), bool)
    for bx in BAY_SEAMS:
        hit |= on_bridge_y & (p[:, 0] > bx - FLANGE_HALF) & (p[:, 0] < bx + FLANGE_HALF)
    return hit


def is_bridge_span(p):
    in_x = (p[:, 0] > JOINT_W[1]) & (p[:, 0] < JOINT_E[0])
    return in_x & (((p[:, 1] > CB_DECK_Y0) & (p[:, 1] < CB_DECK_Y1))
                   | ((p[:, 1] > NC_DECK_Y0) & (p[:, 1] < NC_DECK_Y1)))


# ------------------------------------------------------------------ laying seams & features

def lay_expansion_joints(net):
    """Four 0.38 m steel bridge abutment expansion-joint threshold strips with interlocking comb ribs."""
    for x0, x1 in (JOINT_W, JOINT_E):
        xm = 0.5 * (x0 + x1)
        for y0, y1 in ((CB_Y0, CB_Y1), (NC_Y0, NC_Y1)):
            # Outer boundary grooves and central expansion joint seam.
            net.groove((x0, y0), (x0, y1), width=0.026, depth=0.010, step=0.90)
            net.groove((x1, y0), (x1, y1), width=0.026, depth=0.010, step=0.90)
            net.groove((xm, y0), (xm, y1), width=0.024, depth=0.010, step=0.90)
            net.groove((x0, y0), (x1, y0), width=0.024, depth=0.009)
            net.groove((x0, y1), (x1, y1), width=0.024, depth=0.009)

            # Four bolted threshold segments along Y, each carrying interlocking machined comb ribs.
            n_seg = 4
            seg_len = (y1 - y0) / n_seg
            for s in range(n_seg):
                sy0 = y0 + s * seg_len
                sy1 = sy0 + seg_len
                if s > 0:
                    net.groove((x0, sy0), (x1, sy0), width=0.020, depth=0.008)
                # 4 interlocking comb teeth per segment (staggered west/east of center expansion groove).
                margin = 0.14
                inner_span = seg_len - 2 * margin
                for k in range(4):
                    yt = sy0 + margin + (k + 0.5) * inner_span / 4.0
                    # Alternate west and east side of center groove so teeth visibly interlock.
                    cx = xm - 0.095 if (k % 2 == 0) else xm + 0.095
                    net.comb_rib(cx, yt, w=0.118, h=0.115, height=0.005)


def lay_bridges(net):
    """Engineered bridge deck spans: transverse slate girder flanges on the 1.44 m bay grid + panel seams."""
    x_west, x_east = JOINT_W[1], JOINT_E[0]
    for y0, y1, long_seams in ((CB_DECK_Y0, CB_DECK_Y1, CB_LONG_SEAMS),
                               (NC_DECK_Y0, NC_DECK_Y1, NC_LONG_SEAMS)):
        # North & south span borders along kerbs / airlock recess boundary.
        for yb in (y0, y1):
            net.groove((x_west, yb), (x_east, yb), width=0.024, depth=0.009, step=1.20)
        # Three transverse slate structural girder flange strips aligned to chasm rack bay grid.
        for bx in BAY_SEAMS:
            xl, xr = bx - FLANGE_HALF, bx + FLANGE_HALF
            net.groove((xl, y0), (xl, y1), width=0.043, depth=0.011, step=1.55)
            net.groove((xr, y0), (xr, y1), width=0.043, depth=0.011, step=1.55)
        # Longitudinal deck plate seams inside each bay between flanges (stopping cleanly at flange edges).
        bay_intervals = [(x_west, BAY_SEAMS[0] - FLANGE_HALF)]
        for a, b in zip(BAY_SEAMS[:-1], BAY_SEAMS[1:]):
            bay_intervals.append((a + FLANGE_HALF, b - FLANGE_HALF))
        bay_intervals.append((BAY_SEAMS[-1] + FLANGE_HALF, x_east))
        for yl in long_seams:
            for xa, xb in bay_intervals:
                net.groove((xa, yl), (xb, yl), width=0.054, depth=0.013, step=1.50)


def lay_channel(net, a, b, across, n, step=1.10):
    """Recessed steel slotted condensate drain channel in `n` grating lengths, 3 slots per length."""
    a, b = np.array(a, float), np.array(b, float)
    d = (b - a) / np.linalg.norm(b - a)
    side = np.array([-d[1], d[0]])
    for s in across:
        net.groove(a + side * s, b + side * s, width=0.024, depth=0.010, step=step)
    long_seg = np.linalg.norm(b - a) / n
    middle = side * sum(across) * 0.5
    horiz = abs(d[0]) > 0.5
    for i in range(n + 1):
        p = a + d * (long_seg * i)
        if 0 < i < n:
            net.groove(p + side * across[0], p + side * across[1], width=0.020, depth=0.008)
        if i < n:
            for k in range(3):
                q = p + d * (long_seg * 0.5 + (k - 1) * (long_seg * 0.25)) + middle
                net.slot(q[0], q[1], horiz)
    # Close both channel ends cleanly.
    net.groove(a + side * across[0], a + side * across[1], width=0.024, depth=0.010)
    net.groove(b + side * across[0], b + side * across[1], width=0.024, depth=0.010)


def lay_drains(net):
    # South Landing drain parallel to South Chasm (8 segments = 1.44 m pitch matching chasm bays).
    lay_channel(net, (S_DRAIN_X0, S_DRAIN_Y), (S_DRAIN_X1, S_DRAIN_Y), (-DRAIN_HALF, DRAIN_HALF), 8, step=0.60)
    # West Manifold drain in front of SOLID_PUMP (fine step because heavy cryo frost crosses it).
    lay_channel(net, (W_DRAIN_X, W_DRAIN_Y0), (W_DRAIN_X, W_DRAIN_Y1), (-DRAIN_HALF, DRAIN_HALF), 4, step=0.35)


def lay_hull_plating(net, outer, exclusions):
    """1.75 m x 3.50 m staggered longitudinal glacier hull plates outside the bridges and drains."""
    for x in COLUMNS:
        for a, b in clip_segment((x, -42.5), (x, -0.4), outer, exclusions):
            net.groove(a, b, width=0.045, depth=0.013, step=1.70)

    edges = [0.0] + COLUMNS + [35.2]
    for i, (w, e) in enumerate(zip(edges, edges[1:])):
        y = -2.25 - FRAME * (i % 2)
        while y > -41.5:
            # Avoid transverse hull seams landing too close to horizontal drain edges or bridge ends.
            if abs(y - S_DRAIN_Y) < 0.35 and w < S_DRAIN_X1 and e > S_DRAIN_X0:
                y -= 2.0 * FRAME
                continue
            for a, b in clip_segment((w, y), (e, y), outer, exclusions):
                if b[0] - a[0] > 0.20:
                    net.groove(a, b, width=0.045, depth=0.013, step=1.70)
            y -= 2.0 * FRAME


def lay_tracks(net, outer, exclusions):
    """Guide lines along trolley wheel tracks so smooth polished tracks hold crisp edges."""
    keep_pts = []
    # Build slightly padded exclusion boxes so track guide lines never touch drain slots or comb ribs.
    for route in TROLLEY_ROUTES:
        for wheel in (-GAUGE, GAUGE):
            for d in (-0.10, 0.0, 0.10):
                raw = beside(route, wheel + d)
                # Filter points safely inside open deck and clear of drains/joints/pits.
                ok = shapes._inside(outer, raw)
                for hole in exclusions:
                    ok &= ~shapes._inside(hole, raw)
                # Split into contiguous valid runs of length >= 2.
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
    """Background sampling grid: denser where cryo frost tongues spread, economical across open deck."""
    def grid(x0, x1, y0, y1, step):
        ys = np.arange(y0, y1, step * 0.9)
        return np.array([(x + (step * 0.5 if j % 2 else 0.0), y)
                         for j, y in enumerate(ys) for x in np.arange(x0, x1, step)], float)

    # Dense points inside the 4 frost zones (West Manifold, SW chasm corner, NW chasm corner, cryo cart).
    f_pump = grid(0.7, 6.6, -24.8, -16.8, 0.26)
    f_pump = f_pump[np.hypot((f_pump[:, 0] - 2.25) * 0.85, (f_pump[:, 1] + 20.7) * 0.95) < 3.9]

    f_sw = grid(6.8, 11.2, -31.0, -25.8, 0.28)
    f_sw = f_sw[np.hypot(f_sw[:, 0] - 9.7, f_sw[:, 1] + 28.3) < 2.6]

    f_nw = grid(6.8, 11.2, -17.0, -11.4, 0.28)
    f_nw = f_nw[np.hypot(f_nw[:, 0] - 9.7, f_nw[:, 1] + 14.2) < 2.6]

    f_cart = grid(6.4, 11.4, -37.8, -34.2, 0.30)
    f_cart = f_cart[np.hypot((f_cart[:, 0] - 8.6) * 0.85, (f_cart[:, 1] + 36.0) * 1.15) < 2.4]

    frost = np.concatenate([f_pump, f_sw, f_nw, f_cart])

    wide = grid(0.5, 34.6, -42.1, -0.6, 1.04)
    # Remove wide points that overlap the fine frost clouds.
    near_frost = ((np.hypot((wide[:, 0] - 2.25) * 0.85, (wide[:, 1] + 20.7) * 0.95) < 4.0)
                  | (np.hypot(wide[:, 0] - 9.7, wide[:, 1] + 28.3) < 2.7)
                  | (np.hypot(wide[:, 0] - 9.7, wide[:, 1] + 14.2) < 2.7)
                  | (np.hypot((wide[:, 0] - 8.6) * 0.85, (wide[:, 1] + 36.0) * 1.15) < 2.5))
    return frost, wide[~near_frost]


# ------------------------------------------------------------------ vertex-color storytelling

def frost_on(p):
    """Crisp organic frost sheets fanning from the cold West Manifold, west chasm corners, and cryo cart."""
    x, y = p[:, 0], p[:, 1]
    fine = noise(p, 3.8, 33) - 0.5

    # 1. West Manifold (SOLID_PUMP around (2.25, -20.7)): organic frost plume fanning east across West Nave.
    dx1, dy1 = np.maximum(x - 1.95, 0.0), y + 20.7
    r1 = np.hypot(dx1 * 0.90, dy1 * 0.84)
    a1 = np.degrees(np.arctan2(dy1, np.maximum(dx1, 1e-4)))
    tongues1 = noise(np.column_stack([a1 / 18.0, r1 * 0.48, np.zeros_like(a1)]), 1.0, 31)
    reach1 = 1.45 + (0.75 + 1.65 * tongues1) * (np.cos(np.radians(np.clip(a1, -85, 85))) ** 1.25)
    f1 = surface._step(0.0, 0.36, 1.0 - r1 / reach1 + 0.24 * fine) * (0.78 + 0.22 * noise(p, 1.6, 37))

    # 2. West chasm corners: cold air spilling west out of SOUTH_PIT (9.7, -28.3) & NORTH_PIT (9.7, -14.2).
    f2 = np.zeros(len(p))
    for cy, seed in ((-28.3, 41), (-14.2, 47)):
        dx = 9.85 - x
        dy = y - cy
        r = np.hypot(np.maximum(dx, 0.0), dy * 0.85)
        a = np.degrees(np.arctan2(dy, np.maximum(dx, 1e-4)))
        tongues = noise(np.column_stack([a / 24.0, r * 0.52, np.zeros_like(a)]), 1.0, seed)
        reach = 0.85 + (0.45 + 1.25 * tongues) * (np.cos(np.radians(np.clip(a, -82, 82))) ** 1.3)
        patch = surface._step(0.0, 0.38, 1.0 - r / reach + 0.22 * fine) * surface._step(9.95, 9.55, x)
        f2 = np.maximum(f2, patch * 0.82)

    # 3. Delicate cryo frost dusting under & beside COVER_CART (8.6, -36.0).
    cx0, cx1, cy0, cy1 = COVER_CART
    cart_cx, cart_cy = 0.5 * (cx0 + cx1), 0.5 * (cy0 + cy1)
    r3 = np.hypot((x - (cart_cx + 0.20)) * 0.72, (y - (cart_cy + 0.12)) * 1.15)
    t3 = noise(p, 1.1, 53)
    wisp = 0.45 + 0.55 * noise(p, 2.3, 59)
    f3 = surface._step(0.0, 0.52, 1.0 - r3 / (1.25 + 0.75 * t3) + 0.22 * fine) * 0.42 * wisp

    return np.clip(np.maximum(f1, np.maximum(f2, f3)), 0.0, 1.0)


def traffic_wear(p):
    """Returns (trolley_polish, boot_polish) in 0..1 across the deck."""
    xy = p[:, :2]
    wheels = np.zeros(len(p))
    for route in TROLLEY_ROUTES:
        for side in (-GAUGE, GAUGE):
            wheels = np.maximum(wheels, np.clip(1.0 - from_line(xy, beside(route, side)) / 0.10, 0.0, 1.0))
    wheels *= 0.80 + 0.35 * noise(p, 0.35, 8)

    boots = np.zeros(len(p))
    for line, weight in BOOT_PATHS:
        boots = np.maximum(boots, weight * np.clip(1.0 - from_line(xy, line) / 0.88, 0.0, 1.0))
    boots *= 0.55 + 0.65 * noise(p, 0.55, 19)
    return np.clip(wheels, 0.0, 1.0), np.clip(boots, 0.0, 1.0)


def glacier_color(p, mid, frost, wheels, boots):
    """Calm moonlit glacier-silver ship plating & bridge panels with subtle variation, traffic and frost."""
    xy_m = mid[:, :2]
    on_bridge = is_bridge_span(xy_m)

    # Per-plate value variation: bay-indexed on bridges, hull-column indexed elsewhere.
    col_h = np.searchsorted(COLUMNS, xy_m[:, 0])
    row_h = np.floor((xy_m[:, 1] + 2.25 + FRAME * (col_h % 2)) / (2.0 * FRAME))
    plate_h = (np.sin(col_h * 12.9898 + row_h * 78.233) * 43758.5453) % 1.0

    col_b = np.searchsorted(BAY_SEAMS, xy_m[:, 0])
    row_b = np.searchsorted((*CB_LONG_SEAMS, *NC_LONG_SEAMS), xy_m[:, 1])
    plate_b = (np.sin(col_b * 37.17 + row_b * 91.13 + 7.0) * 28411.31) % 1.0

    plate = np.where(on_bridge, plate_b, plate_h)
    tone = .96 + .32 * (plate - .5) + .16 * (noise(p, 0.45, 5) - 0.5)

    # Polished trolley rubber-wheel tracks & subtle boot-polished walkways.
    tone += .46 * wheels + .22 * boots
    x, y = p[:, 0], p[:, 1]
    # Light from the well falls off towards the darker hull. The cart,
    # telemetry stand and pipe plinths leave a cold contact band.
    shade = np.clip((np.abs(x - 17.5) - 11.2) / 5.2, 0, 1)
    tone *= 1 - .34 * shade
    for cx, cy, w, h in ((8.63, -36, 1.69, .88), (1.44, -20.68, .84, 1.95),
                         (26.28, -13.18, .98, 1.82), (27.5, -40.37, 2, .88),
                         (17.5, -8.13, 2, .94), (33.56, -13.5, .82, 2.13)):
        gap = np.hypot(np.maximum(abs(x-cx)-w, 0), np.maximum(abs(y-cy)-h, 0))
        tone *= .44 + .56 * surface._step(0, .86, gap)
    # Stained rebate under the lip. The wheels buff the middle of the span.
    edge = np.minimum(abs(y + 22.66), abs(y + 5.80))
    tone *= np.where(on_bridge, 1 - .38 * surface._step(1.38, 3.15, edge), 1)
    tone *= 1 - .32 * surface._step(36, 41.5, -y)

    # Subtle damp condensate darkening right beside both drains.
    ragged = 0.45 + 1.05 * noise(p, 1.1, 17)
    s_along = np.clip((p[:, 0] - S_DRAIN_X0 + 0.5) / 1.0, 0.0, 1.0) * np.clip((S_DRAIN_X1 + 0.5 - p[:, 0]) / 1.0, 0.0, 1.0)
    wet_s = np.clip(1.0 - np.abs(p[:, 1] - S_DRAIN_Y) / 0.85, 0.0, 1.0) * s_along
    w_along = np.clip((p[:, 1] - W_DRAIN_Y0 + 0.5) / 1.0, 0.0, 1.0) * np.clip((W_DRAIN_Y1 + 0.5 - p[:, 1]) / 1.0, 0.0, 1.0)
    wet_w = np.clip(1.0 - np.abs(p[:, 0] - W_DRAIN_X) / 0.85, 0.0, 1.0) * w_along
    wet = np.maximum(wet_s, wet_w)
    tone = tone * (1.0 - 0.64 * np.clip(wet * ragged, 0.0, 1.0))

    base = np.where(on_bridge[:, None], PLATE_BRIDGE, PLATE_HULL)
    color = base * tone[:, None]
    return color + (ICE - color) * (0.88 * frost)[:, None]


def slate_color(p, mid, frost, boots):
    """Transverse bridge structural girder flange strips aligned to the 1.44 m chasm bay grid."""
    tone = 1.0 + 0.045 * (noise(p, 0.7, 11) - 0.5) + 0.10 * boots
    # Slight metallic sheen along flange edges where boots step across.
    color = FLANGE_SLATE * tone[:, None]
    return color + (ICE - color) * (0.45 * frost)[:, None]


def steel_color(p, mid, frost, boots):
    """Machined expansion-joint thresholds (with bright rubbed comb ribs) and slotted drain grates."""
    on_joint = is_expansion_joint(mid[:, :2])
    tone = 1.0 + 0.04 * (noise(p, 0.8, 13) - 0.5)
    color = STEEL_BASE * tone[:, None]
    # Comb ribs (+5 mm proud) and main foot-traffic crossings rubbed bright bare steel.
    rib_lift = np.clip(p[:, 2] / 0.005, 0.0, 1.0) * on_joint
    cross_cb = np.exp(-((p[:, 1] + 22.6) / 1.75) ** 2)
    cross_nc = np.exp(-((p[:, 1] + 5.6) / 1.55) ** 2)
    bright = np.clip(0.55 * rib_lift + 0.42 * np.maximum(cross_cb, cross_nc) * on_joint + 0.25 * boots * on_joint, 0.0, 1.0)
    color = color + (STEEL_BRIGHT - color) * bright[:, None]
    return color + (ICE - color) * (0.65 * frost)[:, None]


# ------------------------------------------------------------------ build entry point

def build(kit):
    # 1. Room boundary offset outward by TUCK = 0.05 m, with doorway notch at Y = -0.73 under door.py's sill.
    floor_loop = offset(BOUNDARY, TUCK)
    k = next(i for i, p in enumerate(BOUNDARY) if abs(p[0] - 13.4375) < 1e-4 and abs(p[1] - (-0.75)) < 1e-4)
    north_y = floor_loop[k][1]
    floor_loop = np.concatenate([
        floor_loop[:k + 1],
        [(DOOR_X0, north_y), (DOOR_X0, DOOR_SILL_Y), (DOOR_X1, DOOR_SILL_Y), (DOOR_X1, north_y)],
        floor_loop[k + 1:],
    ])

    # 2. Twin octagonal chasm holes inset inward by PIT_TUCK = 0.08 m (tucked under chasm.py kerbs).
    north_hole = offset(NORTH_PIT, -PIT_TUCK)
    south_hole = offset(SOUTH_PIT, -PIT_TUCK)

    # Sanity check: floor_loop expanded outward, both pit holes inset inward.
    assert abs(signed_area(floor_loop)) > abs(signed_area(BOUNDARY)), "floor boundary must expand outward"
    assert abs(signed_area(north_hole)) < abs(signed_area(NORTH_PIT)), "north pit hole must inset inward"
    assert abs(signed_area(south_hole)) < abs(signed_area(SOUTH_PIT)), "south pit hole must inset inward"

    # 3. Build constrained Delaunay net.
    net = Net()
    for loop in (floor_loop, north_hole, south_hole):
        net.line(sum([net.run(a, b, step=1.20)[:-1] for a, b in zip(loop, np.roll(loop, -1, 0))], []), closed=True)

    # Exclusion polygons so hull-plating seams stop cleanly at bridges, expansion joints, pits, and drains.
    exclusions = [
        north_hole,
        south_hole,
        box_xy(JOINT_W[0], JOINT_E[1], CB_Y0, CB_Y1),
        box_xy(JOINT_W[0], JOINT_E[1], NC_Y0, NC_Y1),
        box_xy(S_DRAIN_X0, S_DRAIN_X1, S_DRAIN_Y - DRAIN_HALF, S_DRAIN_Y + DRAIN_HALF),
        box_xy(W_DRAIN_X - DRAIN_HALF, W_DRAIN_X + DRAIN_HALF, W_DRAIN_Y0, W_DRAIN_Y1),
    ]
    # Slightly padded exclusions for trolley track guide lines so they never clip comb ribs or slots.
    track_exclusions = [
        north_hole,
        south_hole,
        box_xy(JOINT_W[0] - 0.06, JOINT_E[1] + 0.06, CB_Y0 - 0.06, CB_Y1 + 0.06),
        box_xy(JOINT_W[0] - 0.06, JOINT_E[1] + 0.06, NC_Y0 - 0.06, NC_Y1 + 0.06),
        box_xy(S_DRAIN_X0 - 0.06, S_DRAIN_X1 + 0.06, S_DRAIN_Y - DRAIN_HALF - 0.06, S_DRAIN_Y + DRAIN_HALF + 0.06),
        box_xy(W_DRAIN_X - DRAIN_HALF - 0.06, W_DRAIN_X + DRAIN_HALF + 0.06, W_DRAIN_Y0 - 0.06, W_DRAIN_Y1 + 0.06),
    ]

    lay_expansion_joints(net)
    lay_bridges(net)
    lay_drains(net)
    lay_hull_plating(net, floor_loop, exclusions)

    # Cut the trays directly into the continuous skin. Split at both lips
    # so the crossing remains solid beneath the moving gear and the grates.
    trays = list(rebates())
    # A continuous web backs the joints between the three floor materials.
    # Cut out both shafts and every inspection tray so their depths survive.
    holes = [shapes.outline(offset(pit, .04), 0) for pit in (NORTH_PIT, SOUTH_PIT)]
    holes.extend(shapes.outline(tray, 0) for tray in trays)
    kit.plate(shapes.outline(offset(BOUNDARY, -.06), 0), .14, holes=holes,
              at=(0, 0, -.204), edge=0, finish='hull')
    for tray in trays:
        net.line(tray, closed=True)
        net.line(offset(tray, -.045), closed=True)

    frost_pts, wide_pts = loose_points()
    track_pts = lay_tracks(net, floor_loop, track_exclusions)
    if len(track_pts):
        wide_pts = wide_pts[np.concatenate(
            [np.linalg.norm(q[:, None] - track_pts, axis=2).min(1) for q in np.array_split(wide_pts, 20)]
        ) > 0.22]
        grid = np.concatenate([frost_pts, wide_pts, track_pts])
    else:
        grid = np.concatenate([frost_pts, wide_pts])

    def inside(p):
        return (shapes._inside(floor_loop, p)
                & ~shapes._inside(north_hole, p)
                & ~shapes._inside(south_hole, p))

    flat, tris, known = net.solve(inside, grid)

    # 4. Evaluate vertex heights: Z = 0 flat, grooved along joints, proud on comb ribs, deep in drain slots.
    z = np.zeros(len(flat), float)
    for a, b, half, depth in net.grooves:
        d = far(flat, a[None], b[None])[:, 0]
        z = np.minimum(z, -depth * np.clip(1.0 - d / half, 0.0, 1.0))
    for i, h in known.items():
        z[i] = h
    for tray in trays:
        inset = np.minimum(flat - tray.min(0), tray.max(0) - flat).min(1)
        z = np.minimum(z, -.249 * np.clip(inset / .045, 0, 1))
    z[np.abs(z) < 1e-5] = 0.0
    verts = np.column_stack([flat, z])

    # 5. Classify triangles by material and close every edge-connected component into a watertight solid.
    mid = flat[tris].mean(1)
    steel_mask = is_expansion_joint(mid) | is_drain(mid)
    slate_mask = (~steel_mask) & is_flange(mid)
    kind = np.where(steel_mask, STEEL, np.where(slate_mask, SLATE, GLACIER))

    for which, finish in ((GLACIER, "glacier"), (SLATE, "slate"), (STEEL, "steel")):
        mine = tris[kind == which]
        if not len(mine):
            continue
        for comp in _edge_components(mine):
            solid = kit.add(relief_solid(verts, comp, base=BASE_Z), finish=finish, wear=0,
                            group="vault-plating" if which == GLACIER else "static")

            def paint(c, which=which):
                m = np.repeat(c.p.reshape(-1, 3, 3).mean(1), 3, 0)
                top_face = c.face_n[:, 2] > 0.35
                frost = frost_on(c.p)
                wheels, boots = traffic_wear(c.p)

                if which == GLACIER:
                    col = glacier_color(c.p, m, frost, wheels, boots)
                elif which == SLATE:
                    col = slate_color(c.p, m, frost, boots)
                else:
                    col = steel_color(c.p, m, frost, boots)

                # Darken grooves & drain slots on the upper deck skin; keep hidden sides & underside dark.
                low = np.clip(-c.p[:, 2] / 0.010, 0.0, 1.0)
                col = col * (1.0 - .75 * low)[:, None]
                col = np.where((c.p[:, 2] < -0.024)[:, None], BLACK,
                               np.where((c.p[:, 2] < -0.014)[:, None], col * 0.32, col))
                c.color = np.where(top_face[:, None], col, BLACK)

                # Soft-shoulder normals on upper grooved skin only; keep side walls & underside crisp.
                level = np.array([0.0, 0.0, 1.0])
                tilted = top_face & (np.abs(c.face_n[:, 2]) < 0.9999)
                blend = np.where(tilted, 0.55, 0.0) * np.where(c.p[:, 2] < -0.004, 0.5, 1.0)
                n_top = level + (c.face_n - level) * blend[:, None]
                n_top /= np.maximum(np.linalg.norm(n_top, axis=1), 1e-9)[:, None]
                c.n = np.where(top_face[:, None], n_top, c.face_n)

            solid.effects.append(paint)
