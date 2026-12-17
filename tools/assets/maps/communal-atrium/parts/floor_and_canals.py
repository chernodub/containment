"""Walkable circular conservatory deck & four opened sub-deck irrigation canals
for Map 4: Communal atrium (`communal-atrium`).

Two seamlessly socketed, watertight layers (0 non-manifold edges, 0 inverted faces):

1. Watertight Circular Rotunda Stone Paving Deck (`delaunay_2d_cdt`, `Z = 0.0 m`,
   `BASE_Z = -0.08 m`, exact 4-pit cutouts, 2 cm north exit airlock sill notch):
   - Concentric circular `terrazzo` promenade courses centered on `(CX=21.25, CY=-20.50)`
     with mitered concentric grooves, staggered radial ashlar joints, ±3.5% per-slab
     tonal variation, and gentle radial promenade foot-polish wear.
   - Warm `travertine` bevelled `0.26 m` canal kerb collars (`+4 mm` proud bevelled crown)
     framing all 4 curved `PITS`, seamlessly meeting 4 warm `travertine` radial spoke
     bridge thresholds (`R = 6.20..9.30 m` along N, E, S, W) fitted with recessed slotted
     `steel` abutment expansion drains (`-0.022 m` dark slots).
   - Two flush architectural `brass` inlay rings (`0.11 m` wide, `+3.5 mm` proud bevel):
     inner Sanctuary Compass Ring (`R = 3.95 m`) and outer Promenade Horizon Ring
     (`R = 10.65 m`, clipped cleanly outside canal kerbs and perimeter walls).

2. Four Curved `-0.88 m` Opened Irrigation Canals (`shared.PITS`: NW, NE, SE, SW):
   - Stepped stone canal liners: upper recessed `travertine` ashlar wall (`Z = -0.45..-0.068 m`),
     inward `0.14 m` maintenance shelf & lower dark `curb` trough wall (`Z = -0.94..-0.435 m`),
     capped vertical masonry pilasters, and dark arched stone bridge culvert mouths on both
     radial end-walls.
   - Submerged `canal_tile` drainage bed (`Z = -0.90 m`) and glistening dark wet `water`
     greywater sheet (`Z = -0.74 m`) with culvert-shadow depth gradients.
   - Twin curved `brass` irrigation supply (`r = 0.052 m`, `Z = -0.58 m`) and return
     (`r = 0.036 m`, `Z = -0.66 m`) mains on submerged `curb` piers & `steel` saddle clamps,
     with bolted `brass` flanges, cast isolation check valves, and mist-branch stubs.
   - Surgical ribbed dark-oxblood brood `resin` arteries bursting from the tree-side inner
     wall, splicing cleanly onto the brass mains via bulbous manifold sleeves, and snaking
     with rhythmic peristaltic ribs into both dark radial culvert mouths.
   - Two heavy pried-open slotted `dark` cast-iron & `brass`-trimmed canal grates per canal
     (8 total, real open 3D slots via `kit.plate(..., holes=...)`) physically grounded
     against the stone maintenance shelf/walls with lower edges dipping into the greywater,
     strictly inside the pit openings and below `Z = +0.015 m`.

World space: X east, Y north, Z up, walkable deck at Z = 0.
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
from kit.shapes import MAIN, Face, Shape, circle, outline, rect, round_bar  # noqa: E402
from kit.surface import linear, noise  # noqa: E402
from shared import (  # noqa: E402
    BOUNDARY,
    CX,
    CY,
    EXIT_DOOR,
    PITS,
    SOLID_TREE_BASIN,
    darken,
)

# ------------------------------------------------------------------ layout constants

TUCK = 0.05           # outward tuck under perimeter walls
BASE_Z = -0.08        # watertight underside of deck solids

# North exit doorway sill notch at EXIT_DOOR = (21.25, -1.50)
DOOR_X0 = 19.85
DOOR_X1 = 22.65
DOOR_SILL_Y = -1.52

# Concentric architectural radii around (CX, CY)
BASIN_RING_R = 2.42      # crisp stone plinth perimeter ring beneath SOLID_TREE_BASIN
BRASS_IN_R = 3.95
BRASS_OUT_R = 10.65
BRASS_HALF_W = 0.058     # ~0.116 m total brass inlay ring width
BRASS_CROWN_W = 0.032    # flat top bevel crown (+3.5 mm proud)
BRASS_H = 0.0035

KERB_WIDTH = 0.26        # 0.26 m bevelled travertine stone kerb collar around each pit
KERB_H = 0.004           # +4 mm bevelled stone kerb crown

BRIDGE_R0 = 6.20         # radial spoke bridge threshold inner limit
BRIDGE_R1 = 9.30         # radial spoke bridge threshold outer limit
SPOKE_HALF = 3.3125 - KERB_WIDTH  # 3.0525 m, flush against the pit kerb straight walls

DRAIN_W = 0.26           # bridge abutment slotted steel expansion drains
DRAIN_HALF_SPAN = 2.52   # across each spoke, leaving clean travertine cheek margins

# Concentric terrazzo promenade ring course radii (~2.15 m spacing outside the brass rings)
CONCENTRIC_RADII = (BASIN_RING_R, 6.20, 12.80, 14.95, 17.10)

# Material tags for the watertight Delaunay deck net
TERRAZZO, TRAVERTINE, BRASS, STEEL = 0, 1, 2, 3

# Deck linear palette
TERRAZZO_BASE = linear(0x6E787C)      # ±3.5% slab range 0x697378..0x758085
TERRAZZO_WORN = linear(0x889397)
TRAVERTINE_BASE = linear(0x9C9484)
TRAVERTINE_CREST = linear(0xC6BEA9)
TRAVERTINE_WARM = linear(0xAB9F8B)
BRASS_BASE = linear(0xBF9752)
BRASS_BRIGHT = linear(0xEDD08D)
STEEL_BASE = linear(0x7D878E)
STEEL_BRIGHT = linear(0xCFD8DD)
BLACK = np.array([0.004, 0.005, 0.007])


# ------------------------------------------------------------------ 2D plane geometry

def signed_area(loop):
    p = np.asarray(loop, float)
    return 0.5 * (p[:, 0] * np.roll(p[:, 1], -1) - p[:, 1] * np.roll(p[:, 0], -1)).sum()


def ensure_ccw(loop):
    p = np.asarray(loop, float)
    return p if signed_area(p) >= 0 else p[::-1].copy()


def offset(loop, out):
    """Move a closed polygon `out` metres outward (negative = inward), winding-independent."""
    p = np.asarray(loop, float)
    sign = -1.0 if signed_area(p) > 0 else 1.0
    d = np.roll(p, -1, 0) - p
    d /= np.maximum(np.linalg.norm(d, axis=1), 1e-12)[:, None]
    n = np.column_stack([-d[:, 1], d[:, 0]]) * sign
    m = np.roll(n, 1, 0)
    denom = np.maximum(1.0 + (n * m).sum(1), 0.25)
    return p + (n + m) * (out / denom)[:, None]


def box_poly(x0, x1, y0, y1):
    return np.array([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], float)


def circle_poly(cx, cy, r, n=64):
    a = np.linspace(0.0, 2.0 * math.pi, n, endpoint=False)
    return np.column_stack([cx + r * np.cos(a), cy + r * np.sin(a)])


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


def clip_segment(a, b, outer, exclusions, min_len=0.12):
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


# ------------------------------------------------------------------ constrained Delaunay net

class Net:
    """2D constrained Delaunay net with soft-shouldered grooves and relief islands."""

    def __init__(self):
        self.points, self.edges, self.known = [], [], {}
        self.walls = []
        self.grooves = []

    def line(self, pts, closed=False, z=None, keep=True):
        pts = [tuple(map(float, p[:2])) for p in pts]
        if len(pts) < 2:
            return
        first = len(self.points)
        self.points += pts
        n = len(pts)
        if z is not None:
            self.known.update({first + i: float(z) for i in range(n)})
        pairs = [(i, (i + 1) % n) for i in range(n if closed else n - 1)]
        self.edges += [(first + i, first + j) for i, j in pairs]
        if keep:
            self.walls += [(pts[i], pts[j]) for i, j in pairs]

    def run(self, a, b, step=1.20):
        n = max(1, math.ceil(math.dist(a, b) / step - 0.15))
        return [np.array(a, float) + np.subtract(b, a) * i / n for i in range(n + 1)]

    def poly(self, loop, step=1.20, z=None, keep=True):
        pts = sum([self.run(a, b, step)[:-1] for a, b in zip(loop, np.roll(loop, -1, 0))], [])
        self.line(pts, closed=True, z=z, keep=keep)

    def groove(self, a, b, width=0.024, depth=0.008, step=1.20):
        """Shallow straight architectural joint with soft shoulders."""
        a, b = np.array(a, float), np.array(b, float)
        if math.dist(a, b) < 0.03:
            return
        d = (b - a) / np.linalg.norm(b - a)
        side = np.array([-d[1], d[0]]) * (width / 2.0)
        stops = self.run(a, b, step)
        for s in (-1, 0, 1):
            self.line([p + side * s for p in stops], keep=(s == 0))
        self.grooves.append((a, b, width / 2.0, depth))

    def groove_loop(self, loop, width=0.024, depth=0.008, step=1.10):
        """Continuous mitered groove around a closed polygon (zero corner flaps or slivers)."""
        p = ensure_ccw(loop)
        out_p = offset(p, width / 2.0)
        in_p = offset(p, -width / 2.0)
        self.poly(out_p, step=step, keep=False)
        self.poly(p, step=step, keep=True)
        self.poly(in_p, step=step, keep=False)
        for a, b in zip(p, np.roll(p, -1, 0)):
            self.grooves.append((np.array(a, float), np.array(b, float), width / 2.0, depth))

    def groove_arc(self, cx, cy, r, a0, a1, width=0.024, depth=0.008, chord_deg=6.0):
        """Continuous mitered circular arc groove from angle a0..a1 (radians); zero corner overlaps."""
        span = a1 - a0
        full = abs(span - 2.0 * math.pi) < 1e-4
        steps = max(3, int(round(span / math.radians(chord_deg))))
        th = np.linspace(a0, a1, steps, endpoint=False) if full else np.linspace(a0, a1, steps + 1)
        ca, sa = np.cos(th), np.sin(th)
        hw = width / 2.0
        for rr, kp in ((r - hw, False), (r, True), (r + hw, False)):
            pts = np.column_stack([cx + rr * ca, cy + rr * sa])
            self.line(pts, closed=full, keep=kp)
        mid_pts = np.column_stack([cx + r * ca, cy + r * sa])
        n = len(mid_pts)
        for i in range(n if full else n - 1):
            self.grooves.append((mid_pts[i], mid_pts[(i + 1) % n], hw, depth))

    def island(self, x, y, turn, rings):
        c, s = (0.0, 1.0) if turn else (1.0, 0.0)
        for pts, z in rings:
            self.line([(x + c * u - s * v, y + s * u + c * v) for u, v in pts], closed=True, z=z)

    def drain_slot(self, x, y, turn, long=0.17, wide=0.038, depth=0.022):
        h, r = long / 2.0, wide / 2.0
        rim = [(-h, 0), (-h + r * 0.8, -r), (h - r * 0.8, -r), (h, 0), (h - r * 0.8, r), (-h + r * 0.8, r)]
        self.island(x, y, turn, [(rim, 0.0), ([(u * 0.88, v * 0.60) for u, v in rim], -depth)])

    def solve(self, inside, grid):
        a, b = (np.array([w[i] for w in self.walls], float) for i in (0, 1))
        chunks = [p[far(p, a, b).min(1) > 0.22] for p in np.array_split(grid, 48) if len(p)]
        free = np.concatenate(chunks) if chunks else np.zeros((0, 2), float)
        points = self.points + [tuple(p) for p in free]
        verts, _, faces, origin, *_ = delaunay_2d_cdt(
            [Vector(p) for p in points], self.edges, [], 0, 1e-5, True
        )
        v = np.array([tuple(p) for p in verts], float)
        t = np.array([f[:] for f in faces], int)
        p = v[t]
        turn = (
            (p[:, 1, 0] - p[:, 0, 0]) * (p[:, 2, 1] - p[:, 0, 1])
            - (p[:, 1, 1] - p[:, 0, 1]) * (p[:, 2, 0] - p[:, 0, 0])
        )
        t = np.where((turn < 0)[:, None], t[:, ::-1], t)[np.abs(turn) > 1e-9]
        t = t[inside(v[t].mean(1))]
        known = {i: self.known[k] for i, ks in enumerate(origin) for k in ks if k in self.known}
        return v, t, known


# ------------------------------------------------------------------ watertight solid extrusion

def _edge_components(tris):
    """Split triangle array into edge-connected components so touching regions stay manifold."""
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
        return Shape(
            np.concatenate([top, low]),
            faces + [Face([[int(i) + n for i in t[::-1]]], MAIN, 2) for t in local_tris],
        )
    while follow:
        loop = [min(follow)]
        while loop[-1] in follow:
            loop.append(follow.pop(loop[-1]))
        loops.append(loop[:-1])
    loops.sort(key=lambda l: abs(signed_area(top[l, :2])), reverse=True)
    try:
        cap_face = Face([[i + n for i in l[::-1]] for l in loops], MAIN, 2)
        test_shape = Shape(np.concatenate([top, low]), faces + [cap_face])
        test_shape.triangles()
        return test_shape
    except ValueError:
        return Shape(
            np.concatenate([top, low]),
            faces + [Face([[int(i) + n for i in t[::-1]]], MAIN, 2) for t in local_tris],
        )


# ------------------------------------------------------------------ 1. Watertight Rotunda Paving Deck

def _bridge_specs():
    """Four cardinal travertine radial spoke bridges + their 8 recessed steel abutment drains."""
    specs = []
    specs.append((
        "N",
        (CX - SPOKE_HALF, CX + SPOKE_HALF, CY + BRIDGE_R0, CY + BRIDGE_R1),
        [
            (CX - DRAIN_HALF_SPAN, CX + DRAIN_HALF_SPAN, CY + BRIDGE_R0, CY + BRIDGE_R0 + DRAIN_W),
            (CX - DRAIN_HALF_SPAN, CX + DRAIN_HALF_SPAN, CY + BRIDGE_R1 - DRAIN_W, CY + BRIDGE_R1),
        ],
        True,
    ))
    specs.append((
        "S",
        (CX - SPOKE_HALF, CX + SPOKE_HALF, CY - BRIDGE_R1, CY - BRIDGE_R0),
        [
            (CX - DRAIN_HALF_SPAN, CX + DRAIN_HALF_SPAN, CY - BRIDGE_R0 - DRAIN_W, CY - BRIDGE_R0),
            (CX - DRAIN_HALF_SPAN, CX + DRAIN_HALF_SPAN, CY - BRIDGE_R1, CY - BRIDGE_R1 + DRAIN_W),
        ],
        True,
    ))
    specs.append((
        "E",
        (CX + BRIDGE_R0, CX + BRIDGE_R1, CY - SPOKE_HALF, CY + SPOKE_HALF),
        [
            (CX + BRIDGE_R0, CX + BRIDGE_R0 + DRAIN_W, CY - DRAIN_HALF_SPAN, CY + DRAIN_HALF_SPAN),
            (CX + BRIDGE_R1 - DRAIN_W, CX + BRIDGE_R1, CY - DRAIN_HALF_SPAN, CY + DRAIN_HALF_SPAN),
        ],
        False,
    ))
    specs.append((
        "W",
        (CX - BRIDGE_R1, CX - BRIDGE_R0, CY - SPOKE_HALF, CY + SPOKE_HALF),
        [
            (CX - BRIDGE_R0 - DRAIN_W, CX - BRIDGE_R0, CY - DRAIN_HALF_SPAN, CY + DRAIN_HALF_SPAN),
            (CX - BRIDGE_R1, CX - BRIDGE_R1 + DRAIN_W, CY - DRAIN_HALF_SPAN, CY + DRAIN_HALF_SPAN),
        ],
        False,
    ))
    return specs


def _clipped_circle_spans(cx, cy, r, half_w, safe_outer, exclusions, n_ang=360):
    """Find contiguous angular spans (a0, a1) where the circular band r +/- half_w lies cleanly
    inside `safe_outer` and outside all `exclusions`."""
    angles = np.linspace(0.0, 2.0 * math.pi, n_ang, endpoint=False)
    ok = np.ones(n_ang, bool)
    for r_test in (r - half_w, r, r + half_w):
        pts = np.column_stack([cx + r_test * np.cos(angles), cy + r_test * np.sin(angles)])
        ok &= shapes._inside(safe_outer, pts)
        for ex in exclusions:
            ok &= ~shapes._inside(ex, pts)

    if ok.all():
        return [(0.0, 2.0 * math.pi)]
    if not ok.any():
        return []

    start_zero = int(np.argmin(ok))
    spans = []
    i = 0
    while i < n_ang:
        idx = (start_zero + i) % n_ang
        if ok[idx]:
            run = []
            while i < n_ang and ok[(start_zero + i) % n_ang]:
                run.append((start_zero + i) % n_ang)
                i += 1
            if len(run) >= 4:
                a0 = angles[run[0]]
                a1 = angles[run[-1]]
                if a1 < a0:
                    a1 += 2.0 * math.pi
                spans.append((a0, a1))
        else:
            i += 1
    return spans


def _outer_brass_arcs(floor_loop, kerb_outers):
    """Exact closed CCW polygonal arc strips for the R = 10.65 m Promenade Horizon Ring."""
    margin_kerbs = [offset(k, 0.08) for k in kerb_outers]
    safe_outer = offset(floor_loop, -0.14)
    arcs = _clipped_circle_spans(CX, CY, BRASS_OUT_R, BRASS_HALF_W, safe_outer, margin_kerbs, n_ang=360)

    strips = []
    for a0, a1 in arcs:
        span = a1 - a0
        steps = max(4, int(round(span / math.radians(6.5))))
        th = np.linspace(a0, a1, steps + 1)
        r_lo = BRASS_OUT_R - BRASS_HALF_W
        r_hi = BRASS_OUT_R + BRASS_HALF_W
        outer_arc = np.column_stack([CX + r_hi * np.cos(th), CY + r_hi * np.sin(th)])
        inner_arc = np.column_stack([CX + r_lo * np.cos(th[::-1]), CY + r_lo * np.sin(th[::-1])])
        poly = np.vstack([outer_arc, inner_arc])

        ang_inset = 0.032 / BRASS_OUT_R
        if span > 3.0 * ang_inset:
            th_c = np.linspace(a0 + ang_inset, a1 - ang_inset, max(3, steps))
            c_lo = BRASS_OUT_R - BRASS_CROWN_W
            c_hi = BRASS_OUT_R + BRASS_CROWN_W
            c_out = np.column_stack([CX + c_hi * np.cos(th_c), CY + c_hi * np.sin(th_c)])
            c_in = np.column_stack([CX + c_lo * np.cos(th_c[::-1]), CY + c_lo * np.sin(th_c[::-1])])
            crown = np.vstack([c_out, c_in])
        else:
            crown = None
        strips.append((poly, crown))
    return strips


def _lay_pit_kerbs(net, pits_ccw):
    """Lay the 4 exact pit holes and their 0.26 m bevelled travertine stone kerb collars."""
    kerb_outers = []
    for pit in pits_ccw:
        net.poly(pit, step=0.90, z=0.0, keep=True)
        net.poly(offset(pit, 0.036), step=0.90, z=KERB_H, keep=False)
        net.poly(offset(pit, KERB_WIDTH - 0.036), step=0.90, z=KERB_H, keep=False)

        k_out = offset(pit, KERB_WIDTH)
        net.groove_loop(k_out, width=0.022, depth=0.008, step=0.90)
        kerb_outers.append(k_out)

        # Masonry kerb block joints spaced cleanly along straight & curved pit runs
        k_in_j = offset(pit, 0.022)
        k_out_j = offset(pit, KERB_WIDTH - 0.022)
        for idx in range(len(pit)):
            nxt = (idx + 1) % len(pit)
            seg_len = math.dist(pit[idx], pit[nxt])
            n_div = max(1, int(round(seg_len / 1.15)))
            for j in range(1, n_div):
                f = j / n_div
                pa = k_in_j[idx] * (1.0 - f) + k_in_j[nxt] * f
                pb = k_out_j[idx] * (1.0 - f) + k_out_j[nxt] * f
                net.groove(pa, pb, width=0.016, depth=0.005, step=0.22)
    return kerb_outers


def _lay_spoke_bridges(net, bridges):
    """Lay warm travertine radial spoke bridge thresholds + 8 recessed slotted steel drains."""
    bridge_polys = []
    drain_polys = []
    for _, (x0, x1, y0, y1), drains, horiz in bridges:
        bridge_polys.append(box_poly(x0, x1, y0, y1))

        if horiz:
            net.groove((x0, y0), (x1, y0), width=0.024, depth=0.008, step=0.95)
            net.groove((x0, y1), (x1, y1), width=0.024, depth=0.008, step=0.95)
            net.groove((x0, y0), (x0, y1), width=0.022, depth=0.007, step=0.90)
            net.groove((x1, y0), (x1, y1), width=0.022, depth=0.007, step=0.90)
        else:
            net.groove((x0, y0), (x0, y1), width=0.024, depth=0.008, step=0.95)
            net.groove((x1, y0), (x1, y1), width=0.024, depth=0.008, step=0.95)
            net.groove((x0, y0), (x1, y0), width=0.022, depth=0.007, step=0.90)
            net.groove((x0, y1), (x1, y1), width=0.022, depth=0.007, step=0.90)

        # Recessed slotted steel abutment drains (inner & outer ends of each spoke bridge)
        for dx0, dx1, dy0, dy1 in drains:
            drain_polys.append(box_poly(dx0, dx1, dy0, dy1))
            net.groove((dx0, dy0), (dx1, dy0), width=0.018, depth=0.007, step=0.80)
            net.groove((dx0, dy1), (dx1, dy1), width=0.018, depth=0.007, step=0.80)
            net.groove((dx0, dy0), (dx0, dy1), width=0.018, depth=0.007, step=0.40)
            net.groove((dx1, dy0), (dx1, dy1), width=0.018, depth=0.007, step=0.40)

            n_seg = 4
            if horiz:
                seg_l = (dx1 - dx0) / n_seg
                yc = 0.5 * (dy0 + dy1)
                for s in range(n_seg):
                    sx0 = dx0 + s * seg_l
                    if s > 0:
                        net.groove((sx0, dy0 + 0.018), (sx0, dy1 - 0.018), width=0.015, depth=0.006, step=0.30)
                    for k in range(2):
                        sx = sx0 + seg_l * (0.30 + 0.40 * k)
                        net.drain_slot(sx, yc, turn=True, long=0.16, wide=0.036, depth=0.022)
            else:
                seg_l = (dy1 - dy0) / n_seg
                xc = 0.5 * (dx0 + dx1)
                for s in range(n_seg):
                    sy0 = dy0 + s * seg_l
                    if s > 0:
                        net.groove((dx0 + 0.018, sy0), (dx1 - 0.018, sy0), width=0.015, depth=0.006, step=0.30)
                    for k in range(2):
                        sy = sy0 + seg_l * (0.30 + 0.40 * k)
                        net.drain_slot(xc, sy, turn=False, long=0.16, wide=0.036, depth=0.022)

        # Warm travertine ashlar masonry slabs across the bridge span (inset 2.5 cm from border grooves)
        if horiz:
            ya = y0 + DRAIN_W
            yb = y1 - DRAIN_W
            ym = 0.5 * (ya + yb)
            net.groove((x0 + 0.030, ym), (x1 - 0.030, ym), width=0.022, depth=0.008, step=0.95)
            for course_i, (ca, cb) in enumerate(((ya, ym), (ym, yb))):
                n_slabs = 4
                off = 0.5 if (course_i % 2 == 1) else 0.0
                for j in range(1, n_slabs + 1):
                    frac = (j - 0.5 * off) / n_slabs
                    if 0.08 < frac < 0.92:
                        xs = x0 + frac * (x1 - x0)
                        net.groove((xs, ca + 0.028), (xs, cb - 0.028), width=0.020, depth=0.007, step=0.80)
        else:
            xa = x0 + DRAIN_W
            xb = x1 - DRAIN_W
            xm = 0.5 * (xa + xb)
            net.groove((xm, y0 + 0.030), (xm, y1 - 0.030), width=0.022, depth=0.008, step=0.95)
            for course_i, (ca, cb) in enumerate(((xa, xm), (xm, xb))):
                n_slabs = 4
                off = 0.5 if (course_i % 2 == 1) else 0.0
                for j in range(1, n_slabs + 1):
                    frac = (j - 0.5 * off) / n_slabs
                    if 0.08 < frac < 0.92:
                        ys = y0 + frac * (y1 - y0)
                        net.groove((ca + 0.028, ys), (cb - 0.028, ys), width=0.020, depth=0.007, step=0.80)

    return bridge_polys, drain_polys


def _lay_brass_rings(net, floor_loop, kerb_outers):
    """Lay inner Sanctuary Compass Ring (R = 3.95 m) and clipped outer Promenade Horizon Ring (R = 10.65 m)."""
    n_in = 48
    in_outer = circle_poly(CX, CY, BRASS_IN_R + BRASS_HALF_W, n=n_in)
    in_inner = circle_poly(CX, CY, BRASS_IN_R - BRASS_HALF_W, n=n_in)
    net.groove_loop(in_outer, width=0.016, depth=0.005, step=0.65)
    net.groove_loop(in_inner, width=0.016, depth=0.005, step=0.65)
    net.poly(circle_poly(CX, CY, BRASS_IN_R + BRASS_CROWN_W, n=n_in), step=0.65, z=BRASS_H, keep=False)
    net.poly(circle_poly(CX, CY, BRASS_IN_R - BRASS_CROWN_W, n=n_in), step=0.65, z=BRASS_H, keep=False)

    outer_strips = _outer_brass_arcs(floor_loop, kerb_outers)
    outer_polys = []
    for poly, crown in outer_strips:
        net.groove_loop(poly, width=0.016, depth=0.005, step=0.95)
        if crown is not None:
            net.poly(crown, step=0.95, z=BRASS_H, keep=False)
        outer_polys.append(poly)

    return in_outer, in_inner, outer_polys


def _lay_terrazzo_courses(net, floor_loop, exclusions, inner_brass_outer, outer_brass_polys):
    """Lay mitered concentric circular stone paving courses and cleanly stopped staggered radial joints."""
    safe_outer = offset(floor_loop, -0.06)
    all_excl = [offset(e, 0.05) for e in exclusions] + [offset(p, 0.05) for p in outer_brass_polys]

    # 1. Mitered concentric circular arc grooves (zero chord-corner flaps or slivers!)
    for r in CONCENTRIC_RADII:
        chord_deg = 7.5 if r < 8.0 else 6.0
        arc_excl = [] if r < 3.0 else all_excl
        spans = _clipped_circle_spans(CX, CY, r, 0.020, safe_outer, arc_excl, n_ang=360)
        for a0, a1 in spans:
            net.groove_arc(CX, CY, r, a0, a1, width=0.024, depth=0.008, chord_deg=chord_deg)

    # 2. Staggered radial ashlar joints stopping 3.5 cm shy of concentric rings so zero acute slivers form
    gap = 0.036
    bands = [
        (BASIN_RING_R + gap, BRASS_IN_R - BRASS_HALF_W - 0.045, 22.5, 0.0),
        (BRASS_IN_R + BRASS_HALF_W + 0.045, 6.20 - gap, 22.5, 11.25),
        (6.20 + gap, BRASS_OUT_R - BRASS_HALF_W - 0.045, 15.0, 7.5),
        (BRASS_OUT_R + BRASS_HALF_W + 0.045, 12.80 - gap, 15.0, 0.0),
        (12.80 + gap, 14.95 - gap, 15.0, 7.5),
        (14.95 + gap, 17.10 - gap, 11.25, 0.0),
        (17.10 + gap, 20.40, 11.25, 5.625),
    ]
    rad_excl = all_excl + [offset(inner_brass_outer, 0.04)]
    for r0, r1, step_deg, phase_deg in bands:
        use_excl = all_excl if r1 < BRASS_IN_R else rad_excl
        ang = phase_deg
        while ang < 360.0 - 1e-4:
            rad = math.radians(ang)
            ca, sa = math.cos(rad), math.sin(rad)
            pa = (CX + r0 * ca, CY + r0 * sa)
            pb = (CX + r1 * ca, CY + r1 * sa)
            for s0, s1 in clip_segment(pa, pb, safe_outer, use_excl, min_len=0.20):
                # Trim clipped ends 2.5 cm inward from exclusion boundaries
                d = s1 - s0
                ln = float(np.linalg.norm(d))
                if ln > 0.22:
                    u = d / ln
                    net.groove(s0 + u * 0.025, s1 - u * 0.025, width=0.022, depth=0.007, step=1.25)
            ang += step_deg


def _deck_loose_points(floor_loop, pits_ccw):
    """Balanced triangular sampling grid across the circular rotunda for smooth foot-wear gradients."""
    x_min, y_min = floor_loop.min(0)
    x_max, y_max = floor_loop.max(0)
    step = 1.05
    ys = np.arange(y_min + 0.40, y_max - 0.40, step * 0.9)
    pts = np.array(
        [(x + (step * 0.5 if j % 2 else 0.0), y) for j, y in enumerate(ys) for x in np.arange(x_min + 0.40, x_max - 0.40, step)],
        float,
    )
    ok = shapes._inside(floor_loop, pts)
    for pit in pits_ccw:
        ok &= ~shapes._inside(pit, pts)
    return pts[ok]


def _promenade_wear(p):
    """Gentle circular promenade & cardinal avenue foot-polish wear (0..1)."""
    dx = p[:, 0] - CX
    dy = p[:, 1] - CY
    r = np.hypot(dx, dy)

    outer_ring = np.exp(-(((r - 13.5) / 1.85) ** 2)) * 0.80
    inner_ring = np.exp(-(((r - 5.05) / 0.85) ** 2)) * 0.68

    ew_band = np.exp(-((dy / 1.45) ** 2)) * surface._step(2.6, 4.2, np.abs(dx)) * surface._step(19.2, 16.0, np.abs(dx))
    ns_band = np.exp(-((dx / 1.45) ** 2)) * surface._step(2.6, 4.2, np.abs(dy)) * surface._step(19.0, 15.8, np.abs(dy))

    wear = np.maximum(np.maximum(outer_ring, inner_ring), 0.88 * np.maximum(ew_band, ns_band))
    wear *= 0.62 + 0.50 * noise(p, 0.45, seed=19)
    return np.clip(wear, 0.0, 1.0)


def _pit_edge_damp(p, pits_ccw):
    """Subtle moisture darkening along the canal stone kerbs and bridge drains."""
    xy = p[:, :2]
    best = np.full(len(p), 10.0)
    for pit in pits_ccw:
        best = np.minimum(best, shapes._gap(pit, xy))
    damp = np.clip(1.0 - best / 0.85, 0.0, 1.0)
    return damp * (0.50 + 0.65 * noise(p, 1.35, seed=27))


def _terrazzo_color(p, mid, wear, damp):
    """Concentric circular terrazzo stone courses with ±3.5% per-slab tonal variation."""
    dx_m = mid[:, 0] - CX
    dy_m = mid[:, 1] - CY
    r_m = np.hypot(dx_m, dy_m)
    ang_m = np.degrees(np.arctan2(dy_m, dx_m)) % 360.0

    band = np.digitize(r_m, [BASIN_RING_R, BRASS_IN_R, 6.20, BRASS_OUT_R, 12.80, 14.95, 17.10])
    step_tbl = np.array([22.5, 22.5, 22.5, 15.0, 15.0, 15.0, 11.25, 11.25])
    phase_tbl = np.array([0.0, 0.0, 11.25, 7.5, 0.0, 7.5, 0.0, 5.625])
    ang_idx = np.floor(((ang_m - phase_tbl[band]) % 360.0) / step_tbl[band])

    slab_hash = (np.sin(band * 41.317 + ang_idx * 93.719 + 5.1) * 43758.5453) % 1.0
    tone = 1.0 + 0.072 * (slab_hash - 0.5) + 0.036 * (noise(p, 0.65, seed=5) - 0.5)
    tone = tone + 0.055 * wear - 0.10 * np.clip(damp, 0.0, 1.0)

    col = TERRAZZO_BASE * tone[:, None]
    r_p = np.hypot(p[:, 0] - CX, p[:, 1] - CY)
    warm_pool = np.exp(-((r_p / 6.8) ** 2)) * 0.10
    dusk_tint = linear(0x888175)
    col = col + (TERRAZZO_WORN - col) * (0.14 * wear)[:, None]
    col = col + (dusk_tint - col) * warm_pool[:, None]
    return col


def _travertine_color(p, mid, wear, damp):
    """Warm limestone canal kerbs (+4 mm proud bevel crest) and radial spoke bridge ashlar."""
    cell_x = np.floor(mid[:, 0] / 1.35)
    cell_y = np.floor(mid[:, 1] / 1.35)
    block_hash = (np.sin(cell_x * 29.13 + cell_y * 67.41 + 1.7) * 31947.21) % 1.0

    tone = 1.0 + 0.078 * (block_hash - 0.5) + 0.035 * (noise(p, 1.15, seed=11) - 0.5)
    col = TRAVERTINE_BASE * tone[:, None]
    vein = surface._step(0.35, 0.72, noise(np.column_stack([p[:, 0] * 1.4, p[:, 1] * 0.8, p[:, 2]]), 1.5, seed=31))
    col = col + (TRAVERTINE_WARM - col) * (0.30 * vein)[:, None]
    crest_lift = np.clip(p[:, 2] / KERB_H, 0.0, 1.0)
    col = col + (TRAVERTINE_CREST - col) * (0.44 * crest_lift + 0.14 * wear)[:, None]
    col = col * (1.0 - 0.08 * np.clip(damp, 0.0, 1.0))[:, None]
    return col


def _brass_ring_color(p, wear):
    """Flush brushed brass conservatory rings with bright +3.5 mm bevelled crown highlight."""
    tone = 1.0 + 0.045 * (noise(p, 1.4, seed=17) - 0.5)
    col = BRASS_BASE * tone[:, None]
    crown = np.clip(p[:, 2] / BRASS_H, 0.0, 1.0)
    bright = np.clip(0.58 * crown + 0.28 * wear, 0.0, 0.94)
    return col + (BRASS_BRIGHT - col) * bright[:, None]


def _steel_drain_color(p, wear):
    """Machined recessed slotted steel bridge abutment drains."""
    tone = 1.0 + 0.040 * (noise(p, 1.2, seed=23) - 0.5)
    col = STEEL_BASE * tone[:, None]
    return col + (STEEL_BRIGHT - col) * (0.28 * wear)[:, None]


def _build_rotunda_deck(kit, pits_ccw):
    """Build the watertight circular stone paving deck with exact 4-pit cutouts."""
    floor_loop = offset(BOUNDARY, TUCK)
    k = next(
        i for i, p in enumerate(BOUNDARY)
        if abs(p[0] - 17.875) < 1e-4 and abs(p[1] - EXIT_DOOR[1]) < 1e-4
    )
    north_y = floor_loop[k][1]
    floor_loop = np.concatenate([
        floor_loop[:k + 1],
        [(DOOR_X0, north_y), (DOOR_X0, DOOR_SILL_Y), (DOOR_X1, DOOR_SILL_Y), (DOOR_X1, north_y)],
        floor_loop[k + 1:],
    ])
    assert abs(signed_area(floor_loop)) > abs(signed_area(BOUNDARY)), "floor boundary must expand outward"

    net = Net()
    net.poly(floor_loop, step=1.25, keep=True)

    kerb_outers = _lay_pit_kerbs(net, pits_ccw)
    bridges = _bridge_specs()
    bridge_polys, drain_polys = _lay_spoke_bridges(net, bridges)
    in_brass_outer, in_brass_inner, outer_brass_polys = _lay_brass_rings(net, floor_loop, kerb_outers)

    terrazzo_exclusions = kerb_outers + bridge_polys
    _lay_terrazzo_courses(net, floor_loop, terrazzo_exclusions, in_brass_outer, outer_brass_polys)

    grid = _deck_loose_points(floor_loop, pits_ccw)

    def inside_walkable(pts):
        ok = shapes._inside(floor_loop, pts)
        for pit in pits_ccw:
            ok &= ~shapes._inside(pit, pts)
        return ok

    flat, tris, known = net.solve(inside_walkable, grid)

    z = np.zeros(len(flat), float)
    for a, b, half, depth in net.grooves:
        d = far(flat, a[None], b[None])[:, 0]
        z = np.minimum(z, -depth * np.clip(1.0 - d / half, 0.0, 1.0))
    for i, h in known.items():
        z[i] = h
    z[np.abs(z) < 1e-5] = 0.0
    verts = np.column_stack([flat, z])

    mid = flat[tris].mean(1)

    steel_mask = np.zeros(len(mid), bool)
    for dp in drain_polys:
        steel_mask |= shapes._inside(dp, mid)

    brass_mask = shapes._inside(in_brass_outer, mid) & ~shapes._inside(in_brass_inner, mid)
    for bp in outer_brass_polys:
        brass_mask |= shapes._inside(bp, mid)
    brass_mask &= ~steel_mask

    travertine_mask = np.zeros(len(mid), bool)
    for ko in kerb_outers:
        travertine_mask |= shapes._inside(ko, mid)
    for br in bridge_polys:
        travertine_mask |= shapes._inside(br, mid)
    travertine_mask &= (~steel_mask) & (~brass_mask)

    kind = np.where(
        steel_mask, STEEL,
        np.where(brass_mask, BRASS, np.where(travertine_mask, TRAVERTINE, TERRAZZO)),
    )

    for which, finish in (
        (TERRAZZO, "terrazzo"),
        (TRAVERTINE, "travertine"),
        (BRASS, "brass"),
        (STEEL, "steel"),
    ):
        mine = tris[kind == which]
        if not len(mine):
            continue
        for comp in _edge_components(mine):
            solid = kit.add(relief_solid(verts, comp, base=BASE_Z), finish=finish, wear=0)

            def paint(c, which=which):
                m = np.repeat(c.p.reshape(-1, 3, 3).mean(1), 3, 0)
                top_face = c.face_n[:, 2] > 0.35
                wear = _promenade_wear(c.p)
                damp = _pit_edge_damp(c.p, pits_ccw)

                if which == TERRAZZO:
                    col = _terrazzo_color(c.p, m, wear, damp)
                elif which == TRAVERTINE:
                    col = _travertine_color(c.p, m, wear, damp)
                elif which == BRASS:
                    col = _brass_ring_color(c.p, wear)
                else:
                    col = _steel_drain_color(c.p, wear)

                low = np.clip(-c.p[:, 2] / 0.009, 0.0, 1.0)
                col = col * (1.0 - 0.44 * low)[:, None]
                col = np.where(
                    (c.p[:, 2] < -0.017)[:, None], BLACK,
                    np.where((c.p[:, 2] < -0.010)[:, None], col * 0.28, col),
                )
                under = c.face_n[:, 2] < -0.35
                side_col = TRAVERTINE_BASE * 0.44
                c.color = np.where(top_face[:, None], col, np.where(under[:, None], BLACK, side_col))

                level = np.array([0.0, 0.0, 1.0])
                tilted = top_face & (np.abs(c.face_n[:, 2]) < 0.9999)
                blend = np.where(tilted, 0.55, 0.0) * np.where(c.p[:, 2] < -0.004, 0.5, 1.0)
                n_top = level + (c.face_n - level) * blend[:, None]
                n_top /= np.maximum(np.linalg.norm(n_top, axis=1), 1e-9)[:, None]
                c.n = np.where(top_face[:, None], n_top, c.face_n)

            solid.effects.append(paint)


# ------------------------------------------------------------------ 2. Sub-Deck Canal Architecture

def _parallel_frames(spine, up_hint=(0.0, 0.0, 1.0)):
    """Twist-free orthonormal frames (ex, ey, tangent) along a 3D spine."""
    pts = np.asarray(spine, float)
    n = len(pts)
    tangents = []
    for i in range(n):
        if i == 0:
            t = pts[1] - pts[0]
        elif i == n - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[i + 1] - pts[i - 1]
        tangents.append(t / max(float(np.linalg.norm(t)), 1e-9))

    up = np.asarray(up_hint, float)
    if abs(float(up @ tangents[0])) > 0.94:
        up = np.array([1.0, 0.0, 0.0]) if abs(tangents[0][0]) < 0.9 else np.array([0.0, 1.0, 0.0])
    ey = up - tangents[0] * float(up @ tangents[0])
    ey /= max(float(np.linalg.norm(ey)), 1e-9)
    ex = np.cross(ey, tangents[0])
    ex /= max(float(np.linalg.norm(ex)), 1e-9)

    frames = [(ex, ey, tangents[0])]
    for i in range(1, n):
        a, b = tangents[i - 1], tangents[i]
        axis = np.cross(a, b)
        s = float(np.linalg.norm(axis))
        c = float(np.clip(a @ b, -1.0, 1.0))
        if s > 1e-9:
            axis /= s
            ey = ey * c + np.cross(axis, ey) * s + axis * float(axis @ ey) * (1.0 - c)
        ey = ey - b * float(ey @ b)
        ey /= max(float(np.linalg.norm(ey)), 1e-9)
        ex = np.cross(ey, b)
        ex /= max(float(np.linalg.norm(ex)), 1e-9)
        frames.append((ex, ey, b))
    return frames


def _organic_loft(
    kit,
    spine,
    radii,
    n=8,
    flutes=4,
    flute_amp=0.07,
    twist=0.55,
    phase=0.0,
    rib_amp=0.13,
    smooth=1,
    finish="resin",
    wear=0.72,
):
    """Watertight ribbed/fluted organic loft along a 3D spine (matches landmark.py resin language)."""
    pts = [np.asarray(p, float) for p in spine]
    rads = [float(r) for r in radii]
    frames = _parallel_frames(pts)
    chord = pts[-1] - pts[0]
    if float(frames[0][2] @ chord) < 0.05:
        pts = pts[::-1]
        rads = rads[::-1]
        frames = _parallel_frames(pts)

    angles = np.linspace(0.0, 2.0 * math.pi, n, endpoint=False)
    rings = []
    m = len(pts)
    for idx, (pt, rad, (ex, ey, _)) in enumerate(zip(pts, rads, frames)):
        u = idx / max(m - 1, 1)
        tw = phase + twist * u
        rib_scale = 1.0 + (rib_amp * (1.0 if idx % 2 == 1 else -0.45) if rib_amp else 0.0)
        ring = []
        for th in angles:
            lobe = 1.0
            if flute_amp > 0.0:
                lobe += flute_amp * math.sin(flutes * th + tw)
                lobe += 0.42 * flute_amp * math.cos(max(2, flutes - 2) * th - 0.65 * tw)
            rr = max(0.010, rad * lobe * rib_scale)
            ring.append(pt + ex * (rr * math.cos(th)) + ey * (rr * math.sin(th)))
        rings.append(np.array(ring))
    return kit.loft(rings, closed_ends=False, smooth=smooth, finish=finish, wear=wear)


def _shade_resin(pieces):
    """Glossy dark-oxblood/plum brood-resin peristaltic highlights & deep seam troughs."""
    crest = linear(0x8C374F)
    trough = linear(0x16040A)

    def paint(c):
        up = surface._step(0.12, 0.88, c.n[:, 2] * 0.72 - c.n[:, 1] * 0.38)
        m = 0.70 + 0.30 * noise(c.p, 6.0, seed=41)
        c.color = surface._mix(c.color, crest, np.clip(up * m * 0.54, 0.0, 0.54))
        down = surface._step(0.08, 0.82, -c.n[:, 2])
        c.color = surface._mix(c.color, trough, np.clip(down * 0.60, 0.0, 0.60))

    for p in pieces:
        p.effects.append(paint)


def _grime_fast(pieces, from_z=-0.90, height=0.40, under=0.45, amount=0.52):
    """Cheap bottom-up dampness & underside shading on sub-deck stone/metal without mesh bloat."""
    def paint(c):
        ragged = 0.65 + 0.70 * noise(c.p, 3.2, seed=13)
        low = np.clip(1.0 - (c.p[:, 2] - from_z) / max(height, 1e-6), 0.0, 1.0) ** 1.3
        a = np.clip(np.maximum(low * ragged, under * surface._step(0.2, 0.9, -c.n[:, 2])) * amount, 0.0, 0.88)
        c.color = surface._mix(c.color, surface.DIRT + c.color * 0.12, a)

    for p in (pieces if isinstance(pieces, (list, tuple)) else [pieces]):
        p.effects.append(paint)


def _canal_arc_points(pit_raw, radial_u, z, extend_ends=0.22, n_samples=11):
    """Smooth curved 3D spine along one canal pit from End Wall A (7-0) to End Wall B (3-4)."""
    p = np.asarray(pit_raw, float)
    ctrl = np.array([(1.0 - radial_u) * p[7 - i] + radial_u * p[i] for i in range(4)], float)
    dense = shapes._catmull(ctrl, 6)
    s = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(dense, axis=0), axis=1))])
    at = np.linspace(0.0, s[-1], n_samples)
    xy = np.column_stack([np.interp(at, s, dense[:, k]) for k in range(2)])

    if extend_ends > 0.0:
        d0 = xy[0] - xy[1]
        d0 /= max(float(np.linalg.norm(d0)), 1e-9)
        d1 = xy[-1] - xy[-2]
        d1 /= max(float(np.linalg.norm(d1)), 1e-9)
        xy = np.vstack([xy[0] + d0 * extend_ends, xy, xy[-1] + d1 * extend_ends])

    return np.column_stack([xy, np.full(len(xy), z)])


def _canal_frame(pit_raw, radial_u, frac_t):
    """Position (x, y), unit tangent (tx, ty) along canal A->B, and outward radial unit (rx, ry)."""
    pts = _canal_arc_points(pit_raw, radial_u, 0.0, extend_ends=0.0, n_samples=25)[:, :2]
    s = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    target = frac_t * s[-1]
    pos = np.array([np.interp(target, s, pts[:, k]) for k in range(2)])
    eps = 0.02 * s[-1]
    p_a = np.array([np.interp(max(0.0, target - eps), s, pts[:, k]) for k in range(2)])
    p_b = np.array([np.interp(min(s[-1], target + eps), s, pts[:, k]) for k in range(2)])
    tang = p_b - p_a
    tang /= max(float(np.linalg.norm(tang)), 1e-9)
    rad = pos - np.array([CX, CY])
    rad = rad - tang * float(rad @ tang)
    rad /= max(float(np.linalg.norm(rad)), 1e-9)
    return pos, tang, rad


def _build_culvert_mouth(kit, p_inner, p_outer, inward_dir):
    """Dark arched stone bridge culvert mouth mounted on one radial end-wall of a canal."""
    mid = 0.5 * (np.asarray(p_inner, float) + np.asarray(p_outer, float))
    wall_vec = np.asarray(p_outer, float) - np.asarray(p_inner, float)
    wall_len = float(np.linalg.norm(wall_vec))
    wall_u = wall_vec / max(wall_len, 1e-9)

    yaw = math.degrees(math.atan2(wall_u[1], wall_u[0]))
    test_y = np.array([-wall_u[1], wall_u[0]])
    if float(test_y @ inward_dir) < 0:
        yaw += 180.0

    at_xy = mid + inward_dir * 0.165
    arch_w = min(1.12, wall_len - 0.52)
    half_w = arch_w * 0.5
    arch_h = 0.48     # Z = -0.90 .. -0.42 m (throat clears pipes & resin arteries cleanly)
    pier_w = 0.13
    throat_hw = half_w - pier_w
    throat_h = arch_h - 0.10

    with kit.placed(at=(at_xy[0], at_xy[1], -0.90), turn=yaw):
        left_pier = [
            (-half_w, 0.0), (-throat_hw, 0.0), (-throat_hw, throat_h * 0.72), (-half_w, arch_h * 0.66),
        ]
        right_pier = [
            (throat_hw, 0.0), (half_w, 0.0), (half_w, arch_h * 0.66), (throat_hw, throat_h * 0.72),
        ]
        arch_hood = [
            (-half_w - 0.02, arch_h * 0.58),
            (-throat_hw, throat_h * 0.68),
            (-throat_hw * 0.56, throat_h),
            (throat_hw * 0.56, throat_h),
            (throat_hw, throat_h * 0.68),
            (half_w + 0.02, arch_h * 0.58),
            (half_w * 0.74, arch_h * 0.96),
            (half_w * 0.28, arch_h + 0.02),
            (-half_w * 0.28, arch_h + 0.02),
            (-half_w * 0.74, arch_h * 0.96),
        ]
        with kit.collect() as portal_stone:
            for prof, depth, y0 in (
                (left_pier, 0.24, -0.13),
                (right_pier, 0.24, -0.13),
                (arch_hood, 0.26, -0.14),
            ):
                kit.plate(
                    outline(prof, 0.008),
                    depth,
                    edge=0.010,
                    finish="curb",
                    at=(0.0, y0 + depth, 0.0),
                    turn=(90.0, 0.0, 0.0),
                    wear=0.72,
                )
            kit.plate(
                outline([(-0.095, 0.0), (0.095, 0.0), (0.125, 0.125), (-0.125, 0.125)], 0.006),
                0.15,
                edge=0.010,
                finish="travertine",
                at=(0.0, 0.145, arch_h - 0.085),
                turn=(90.0, 0.0, 0.0),
                wear=0.76,
            )
        _grime_fast(portal_stone, from_z=-0.90, height=0.45, under=0.50, amount=0.58)

        throat_prof = [
            (-throat_hw - 0.02, -0.02),
            (throat_hw + 0.02, -0.02),
            (throat_hw + 0.02, throat_h * 0.72),
            (throat_hw * 0.56, throat_h + 0.015),
            (-throat_hw * 0.56, throat_h + 0.015),
            (-throat_hw - 0.02, throat_h * 0.72),
        ]
        throat = kit.plate(
            outline(throat_prof, 0),
            0.09,
            edge=0,
            finish="dark",
            at=(0.0, 0.025, 0.0),
            turn=(90.0, 0.0, 0.0),
            wear=0,
        )
        darken(throat, lambda p: np.ones(len(p)) * 0.96)


def _build_canal_valve(kit, at_xyz, yaw_deg):
    """Cast brass pressure check & isolation valve with weathered-red spoked handwheel."""
    with kit.placed(at=at_xyz, turn=yaw_deg):
        kit.lathe(
            [
                (0.0, -0.068), (0.072, -0.068), (0.076, 0.064),
                (0.052, 0.112), (0.032, 0.158), (0.0, 0.158),
            ],
            sides=10,
            r=0,
            finish="brass",
            wear=0.86,
        )
        kit.plate(circle(0.034, n=6), 0.034, edge=0, finish="steel", at=(0.0, 0.0, 0.140), wear=0.85)
        kit.drum(0.014, 0.072, flange=0, n=6, finish="steel", at=(0.0, 0.0, 0.184), wear=0.85)

        with kit.placed(at=(0.0, 0.0, 0.208)):
            r_maj, r_min = 0.132, 0.017
            rim_prof = [
                (r_maj + r_min * math.cos(a), r_min * math.sin(a))
                for a in np.linspace(0.0, 2.0 * math.pi, 6, endpoint=False)
            ]
            with kit.collect() as wheel_parts:
                kit.lathe(rim_prof, sides=12, r=0, finish="wall", wear=0.72)
                for i in range(4):
                    ang = math.radians(i * 90.0 + 45.0)
                    ca, sa = math.cos(ang), math.sin(ang)
                    kit.sweep(
                        round_bar(0.010, n=6),
                        [(0.018 * ca, 0.018 * sa, 0.0), (0.128 * ca, 0.128 * sa, 0.0)],
                        chamfer=0,
                        finish="wall",
                        wear=0.68,
                    )
                kit.lathe(
                    [(0.0, -0.020), (0.028, -0.020), (0.026, 0.026), (0.0, 0.030)],
                    sides=8,
                    r=0,
                    finish="wall",
                    wear=0.72,
                )
            surface.tint(wheel_parts, 0xB22E24, lambda p: np.ones(len(p)), amount=0.92)


def _build_canal_grate_on_wall(
    kit,
    pit_ccw,
    wall_a,
    wall_b,
    frac_along=0.50,
    tilt_deg=44.0,
    yaw_skew=6.0,
    roll_skew=4.0,
    length=0.92,
    width=0.58,
    thick=0.044,
):
    """Heavy pried-open slotted cast-iron & brass canal grate physically propped against a canal wall
    and stepped maintenance shelf, with its lower edge dipping solidly into the -0.74 m greywater!

    Asserts every vertex stays strictly inside `pit_ccw` and at `Z <= +0.015 m`.
    """
    pa, pb = np.asarray(wall_a, float), np.asarray(wall_b, float)
    wall_vec = pb - pa
    wall_len = float(np.linalg.norm(wall_vec))
    u_wall = wall_vec / max(wall_len, 1e-9)

    # Inward normal pointing into the canal interior
    inward = np.array([-u_wall[1], u_wall[0]])
    anchor_xy = pa + wall_vec * frac_along
    if not shapes._inside(pit_ccw, (anchor_xy + inward * 0.30)[None])[0]:
        inward = -inward
        u_wall = -u_wall  # keep right-handed: +X along wall, +Y inward into canal

    # Compute physically grounded placement:
    # - Local +Y points INWARD into canal; pitching +tilt_deg about local +X lifts -Y (wall side) UP
    #   and plunges +Y (canal side) DOWN into the -0.74 m greywater!
    # Wait: rotation about +X by +deg sends (0, y, 0) -> (0, y*cos, y*sin).
    # So pitch = -tilt_deg sends:
    #   - top edge (y = -width/2) -> y_world = -(width/2)*cos(t) toward wall, z = +(width/2)*sin(t) UP!
    #   - bottom edge (y = +width/2) -> y_world = +(width/2)*cos(t) into canal, z = -(width/2)*sin(t) DOWN!
    rad_t = math.radians(tilt_deg)
    half_horiz = 0.5 * width * math.cos(rad_t)
    half_vert = 0.5 * width * math.sin(rad_t)

    # Target top edge leaning cleanly into the upper wall / shelf (inward_dist ~ 0.14 m, Z ~ -0.34 m)
    # and bottom edge plunging 4-5 cm into the dark -0.74 m greywater (Z ~ -0.79 m).
    center_inward = 0.145 + half_horiz
    center_z = -0.795 + half_vert
    center_xy = anchor_xy + inward * center_inward
    base_yaw = math.degrees(math.atan2(u_wall[1], u_wall[0])) + yaw_skew

    # 2 rows x 6 real open 3D drainage slots cut through the heavy cast-iron frame
    slot_holes = []
    n_cols, n_rows = 6, 2
    frame_x, frame_y = 0.062, 0.056
    bar_x, bar_y = 0.034, 0.044
    slot_w = (length - 2.0 * frame_x - (n_cols - 1) * bar_x) / n_cols
    slot_h = (width - 2.0 * frame_y - (n_rows - 1) * bar_y) / n_rows
    for r in range(n_rows):
        sy = -width * 0.5 + frame_y + slot_h * 0.5 + r * (slot_h + bar_y)
        for c in range(n_cols):
            sx = -length * 0.5 + frame_x + slot_w * 0.5 + c * (slot_w + bar_x)
            slot_holes.append(rect(slot_w, slot_h, 0.012, x=sx, y=sy))

    with kit.collect() as grate_pieces:
        with kit.placed(at=(center_xy[0], center_xy[1], center_z), turn=(-tilt_deg, roll_skew, base_yaw)):
            kit.plate(
                rect(length, width, 0.022),
                thick,
                holes=slot_holes,
                edge=0.005,
                finish="dark",
                wear=0.85,
            )
            for sy in (-width * 0.5 + 0.028, width * 0.5 - 0.028):
                kit.plate(
                    rect(length - 0.06, 0.032, 0.006),
                    0.014,
                    edge=0.003,
                    finish="brass",
                    at=(0.0, sy, thick - 0.006),
                    wear=0.88,
                )
            kit.plate(
                rect(length - 0.08, 0.024, 0.004),
                0.012,
                edge=0.003,
                finish="brass",
                at=(0.0, 0.0, thick - 0.006),
                wear=0.86,
            )
            for sx in (-length * 0.5 + 0.042, length * 0.5 - 0.042):
                for sy in (-width * 0.5 + 0.042, width * 0.5 - 0.042):
                    kit.plate(
                        circle(0.018, n=6),
                        0.012,
                        edge=0,
                        finish="steel",
                        at=(sx, sy, thick - 0.004),
                        wear=0.88,
                    )

    _grime_fast(grate_pieces, from_z=-0.88, height=0.45, under=0.45, amount=0.48)

    # Strict geometric verification: every grate vertex strictly inside pit & below +0.015 m
    safe_pit = offset(pit_ccw, -0.025)
    for pc in grate_pieces:
        v = pc.world_verts()
        if float(v[:, 2].max()) > 0.015:
            raise ValueError(f"Canal grate protrudes above Z = +0.015 m: max Z = {v[:, 2].max():.4f}")
        if not shapes._inside(safe_pit, v[:, :2]).all():
            bad = v[~shapes._inside(safe_pit, v[:, :2])][0]
            raise ValueError(f"Canal grate vertex {bad.round(3).tolist()} extends outside pit opening")


def _build_single_canal(kit, idx, pit_raw, pit_ccw):
    """Build one complete sub-deck opened irrigation canal."""
    # 1. Stepped Stone Canal Liner Walls (upper travertine + lower curb maintenance shelf)
    upper_outer = offset(pit_ccw, 0.24)
    upper_inner = offset(pit_ccw, -0.022)
    upper_liner = kit.plate(
        outline(upper_outer, 0),
        0.382,
        holes=[outline(upper_inner, 0)],
        edge=0.008,
        finish="travertine",
        at=(0.0, 0.0, -0.450),
        wear=0.72,
    )

    lower_outer = offset(pit_ccw, 0.20)
    lower_inner = offset(pit_ccw, -0.165)
    lower_liner = kit.plate(
        outline(lower_outer, 0),
        0.505,
        holes=[outline(lower_inner, 0)],
        edge=0.012,
        finish="curb",
        at=(0.0, 0.0, -0.940),
        wear=0.68,
    )
    _grime_fast([upper_liner, lower_liner], from_z=-0.90, height=0.52, under=0.45, amount=0.54)

    # Capped vertical masonry rib pilasters socketed cleanly into wall & maintenance shelf
    p_raw = np.asarray(pit_raw, float)
    pilasters = []
    for seg_list in (((0, 1), (1, 2), (2, 3)), ((4, 5), (5, 6), (6, 7))):
        for ia, ib in seg_list:
            pa, pb = p_raw[ia], p_raw[ib]
            seg = pb - pa
            slen = float(np.linalg.norm(seg))
            if slen < 1.25:
                continue
            mid_xy = 0.5 * (pa + pb)
            u_seg = seg / slen
            yaw = math.degrees(math.atan2(u_seg[1], u_seg[0]))
            n_try = np.array([-u_seg[1], u_seg[0]])
            if not shapes._inside(pit_ccw, (mid_xy + n_try * 0.25)[None])[0]:
                n_try = -n_try
            pil_at = mid_xy + n_try * 0.045
            pilasters.append(
                kit.plate(
                    rect(0.18, 0.11, 0.008),
                    0.355,
                    edge=0.006,
                    finish="curb",
                    at=(pil_at[0], pil_at[1], -0.460),
                    turn=yaw,
                    wear=0.72,
                )
            )
            pilasters.append(
                kit.plate(
                    rect(0.21, 0.13, 0.008),
                    0.042,
                    edge=0.006,
                    finish="travertine",
                    at=(pil_at[0], pil_at[1], -0.118),
                    turn=yaw,
                    wear=0.76,
                )
            )
    _grime_fast(pilasters, from_z=-0.46, height=0.35, under=0.40, amount=0.46)

    # 2. Arched Stone Bridge Culvert Mouths on Radial End Wall A (7->0) & End Wall B (3->4)
    for p_in_v, p_out_v in ((p_raw[7], p_raw[0]), (p_raw[4], p_raw[3])):
        end_mid = 0.5 * (p_in_v + p_out_v)
        w_vec = p_out_v - p_in_v
        inward = np.array([-w_vec[1], w_vec[0]])
        inward /= max(float(np.linalg.norm(inward)), 1e-9)
        if not shapes._inside(pit_ccw, (end_mid + inward * 0.35)[None])[0]:
            inward = -inward
        _build_culvert_mouth(kit, p_in_v, p_out_v, inward)

    # 3. Submerged Drainage Tile Bed (`canal_tile`, Z = -0.90 m) & Glistening Greywater (`water`, Z = -0.74 m)
    bed_poly = offset(pit_ccw, -0.140)
    water_poly = offset(pit_ccw, -0.145)

    tile_bed = kit.plate(
        outline(bed_poly, 0),
        0.060,
        edge=0,
        finish="canal_tile",
        at=(0.0, 0.0, -0.960),
        wear=0,
        cut=0.65,
    )
    water_sheet = kit.plate(
        outline(water_poly, 0),
        0.045,
        edge=0,
        finish="water",
        at=(0.0, 0.0, -0.785),
        wear=0,
        cut=0.52,
    )

    end_a_mid = 0.5 * (p_raw[7] + p_raw[0])
    end_b_mid = 0.5 * (p_raw[4] + p_raw[3])
    tile_hi = linear(0x364D57)
    tile_lo = linear(0x0E1A1F)

    def paint_tiles(c, ea=end_a_mid, eb=end_b_mid):
        gx = np.abs(np.sin(c.p[:, 0] * math.pi / 0.36))
        gy = np.abs(np.sin(c.p[:, 1] * math.pi / 0.36))
        grout = surface._step(0.18, 0.06, np.minimum(gx, gy))
        d_end = np.minimum(np.hypot(c.p[:, 0] - ea[0], c.p[:, 1] - ea[1]), np.hypot(c.p[:, 0] - eb[0], c.p[:, 1] - eb[1]))
        culv_sh = surface._step(1.35, 0.25, d_end)
        c.color = surface._mix(c.color, tile_hi, (0.20 * noise(c.p, 1.8, seed=7 + idx)) * (1.0 - culv_sh))
        c.color = surface._mix(c.color, tile_lo, np.clip(0.45 * grout + 0.65 * culv_sh, 0.0, 0.85))

    tile_bed.effects.append(paint_tiles)

    water_sheen = linear(0x386170)
    water_dusk = linear(0x5E5346)
    water_deep = linear(0x040B0F)
    water_mid = p_raw.mean(0)

    def paint_water(c, ea=end_a_mid, eb=end_b_mid, wm=water_mid, pit_ref=pit_ccw):
        top = c.face_n[:, 2] > 0.5
        d_end = np.minimum(np.hypot(c.p[:, 0] - ea[0], c.p[:, 1] - ea[1]), np.hypot(c.p[:, 0] - eb[0], c.p[:, 1] - eb[1]))
        culv_sh = surface._step(1.55, 0.22, d_end)
        wall_gap = shapes._gap(pit_ref, c.p[:, :2])
        edge_sh = surface._step(0.68, 0.18, wall_gap)
        ripple = 0.55 * noise(c.p * np.array([2.0, 2.0, 1.0]), 1.6, seed=31 + idx) + 0.45 * noise(c.p, 3.6, seed=53 + idx)
        center_glow = np.exp(-(((c.p[:, 0] - wm[0]) ** 2 + (c.p[:, 1] - wm[1]) ** 2) / 3.6))
        col = c.color.copy()
        col = surface._mix(col, water_sheen, np.clip(ripple * (1.0 - edge_sh * 0.72) * (1.0 - culv_sh) * 0.66, 0.0, 0.66))
        col = surface._mix(col, water_dusk, np.clip(center_glow * (0.45 + 0.55 * ripple) * 0.24, 0.0, 0.28))
        col = surface._mix(col, water_deep, np.clip(np.maximum(culv_sh * 0.86, edge_sh * 0.64), 0.0, 0.88))
        c.color = np.where(top[:, None], col, water_deep)

    water_sheet.effects.append(paint_water)

    # 4. Twin Curved `brass` Greywater Supply (Z = -0.58 m, r = 0.052) & Return (Z = -0.66 m, r = 0.036) Mains
    supply_u = 0.35
    return_u = 0.55
    supply_z = -0.58
    return_z = -0.66
    supply_pts = _canal_arc_points(pit_raw, supply_u, supply_z, extend_ends=0.22, n_samples=12)
    return_pts = _canal_arc_points(pit_raw, return_u, return_z, extend_ends=0.22, n_samples=12)

    with kit.collect() as brass_pipes:
        kit.sweep(round_bar(0.052, n=10), supply_pts, chamfer=0, finish="brass", wear=0.88)
        kit.sweep(round_bar(0.036, n=8), return_pts, chamfer=0, finish="brass", wear=0.86)
    _grime_fast(brass_pipes, from_z=-0.76, height=0.24, under=0.48, amount=0.36)

    # Submerged `curb` saddle piers + `steel` pipe clamps at 3 stations
    for frac in (0.22, 0.50, 0.78):
        pos_s, tang_s, _ = _canal_frame(pit_raw, supply_u, frac)
        pos_r, _, _ = _canal_frame(pit_raw, return_u, frac)
        mid_sr = 0.5 * (pos_s + pos_r)
        span_sr = math.dist(pos_s, pos_r) + 0.22
        yaw_p = math.degrees(math.atan2(tang_s[1], tang_s[0]))

        pier = kit.plate(
            rect(0.14, span_sr, 0.012),
            0.295,
            edge=0.008,
            finish="curb",
            at=(mid_sr[0], mid_sr[1], -0.925),
            turn=yaw_p,
            wear=0.68,
        )
        _grime_fast(pier, from_z=-0.90, height=0.30, under=0.45, amount=0.55)

        for p_xy, pz, pr in ((pos_s, supply_z, 0.052), (pos_r, return_z, 0.036)):
            kit.plate(
                rect(0.054, pr * 2.55, 0.004),
                pr * 2.35,
                edge=0.004,
                finish="steel",
                at=(p_xy[0], p_xy[1], pz - pr - 0.025),
                turn=yaw_p,
                wear=0.85,
            )

    # Bolted `brass` pipe flanges + `steel` hex bolts at 3 stations
    for frac in (0.14, 0.52, 0.86):
        for u_val, pz, pr in ((supply_u, supply_z, 0.052), (return_u, return_z, 0.036)):
            pos_f, tang_f, _ = _canal_frame(pit_raw, u_val, frac)
            m_fl = shapes.along((pos_f[0], pos_f[1], pz), (pos_f[0] + tang_f[0], pos_f[1] + tang_f[1], pz))
            kit.lathe(
                [(0.0, -0.022), (pr + 0.036, -0.022), (pr + 0.036, 0.022), (0.0, 0.022)],
                sides=10,
                r=0,
                finish="brass",
                turn=m_fl,
                wear=0.88,
            )
            kit.plate(
                circle(0.018, n=6),
                0.028,
                edge=0,
                finish="steel",
                at=(pos_f[0], pos_f[1], pz + pr + 0.018),
                wear=0.86,
            )

    # Cast brass + weathered-red handwheel isolation check valve on the primary supply main
    valve_frac = 0.65 if idx in (0, 2) else 0.35
    v_pos, v_tang, _ = _canal_frame(pit_raw, supply_u, valve_frac)
    _build_canal_valve(kit, (v_pos[0], v_pos[1], supply_z), math.degrees(math.atan2(v_tang[1], v_tang[0])))

    # Two vertical brass mist-branch riser stubs per canal
    for stub_frac in (0.28, 0.72):
        st_pos, _, st_rad = _canal_frame(pit_raw, supply_u, stub_frac)
        kit.lathe(
            [(0.0, 0.0), (0.044, 0.0), (0.038, 0.042), (0.022, 0.056), (0.0, 0.056)],
            sides=8,
            r=0,
            finish="brass",
            at=(st_pos[0], st_pos[1], supply_z + 0.02),
            wear=0.86,
        )
        kit.sweep(
            round_bar(0.018, n=6),
            [
                (st_pos[0], st_pos[1], supply_z + 0.05),
                (st_pos[0], st_pos[1], -0.35),
                (st_pos[0] - st_rad[0] * 0.13, st_pos[1] - st_rad[1] * 0.13, -0.30),
            ],
            bend=0.045,
            chamfer=0,
            finish="brass",
            wear=0.86,
        )
        kit.lathe(
            [(0.0, -0.018), (0.028, -0.018), (0.030, 0.020), (0.0, 0.020)],
            sides=8,
            r=0,
            finish="steel",
            at=(st_pos[0] - st_rad[0] * 0.13, st_pos[1] - st_rad[1] * 0.13, -0.30),
            wear=0.84,
        )

    # 5. Surgical Ribbed Brood `resin` Arteries splicing cleanly onto both brass mains & diving into culverts
    resin_pieces = []
    tap_frac = 0.44 if idx in (0, 2) else 0.56
    in_pos, in_tang, in_rad = _canal_frame(pit_raw, 0.05, tap_frac)
    sp_pos, _, _ = _canal_frame(pit_raw, supply_u, tap_frac)

    # Tree-side inner wall breakthrough entry collar
    wall_at = in_pos - in_rad * 0.08
    m_port = shapes.along(
        (wall_at[0] - in_rad[0] * 0.06, wall_at[1] - in_rad[1] * 0.06, -0.55),
        (wall_at[0] + in_rad[0] * 0.14, wall_at[1] + in_rad[1] * 0.14, -0.55),
    )
    resin_pieces.append(
        kit.lathe(
            [(0.0, 0.0), (0.112, 0.0), (0.122, 0.052), (0.092, 0.102), (0.0, 0.102)],
            sides=10,
            r=0,
            finish="resin",
            turn=m_port,
            wear=0.72,
        )
    )

    # Ribbed feeder artery sweeping from tree-side wall into the bulbous supply manifold sleeve
    feeder_spine = [
        (wall_at[0] - in_rad[0] * 0.03, wall_at[1] - in_rad[1] * 0.03, -0.55),
        (0.74 * in_pos[0] + 0.26 * sp_pos[0] + in_tang[0] * 0.05,
         0.74 * in_pos[1] + 0.26 * sp_pos[1] + in_tang[1] * 0.05, -0.52),
        (0.46 * in_pos[0] + 0.54 * sp_pos[0] + in_tang[0] * 0.02,
         0.46 * in_pos[1] + 0.54 * sp_pos[1] + in_tang[1] * 0.02, -0.53),
        (0.20 * in_pos[0] + 0.80 * sp_pos[0] - in_tang[0] * 0.02,
         0.20 * in_pos[1] + 0.80 * sp_pos[1] - in_tang[1] * 0.02, -0.55),
        (sp_pos[0], sp_pos[1], supply_z + 0.012),
    ]
    resin_pieces.append(
        _organic_loft(
            kit, feeder_spine, [0.068, 0.062, 0.058, 0.062, 0.066],
            n=8, flutes=4, flute_amp=0.07, twist=0.6, phase=idx * 0.9, rib_amp=0.14, smooth=1, finish="resin",
        )
    )

    # Bulbous surgical resin manifold splice sleeve clamped right over the brass supply main
    sleeve_spine = []
    for dt in (-0.068, -0.034, 0.0, 0.034, 0.068):
        p_sl, _, _ = _canal_frame(pit_raw, supply_u, min(0.92, max(0.08, tap_frac + dt)))
        sleeve_spine.append((p_sl[0], p_sl[1], supply_z + 0.005))
    resin_pieces.append(
        _organic_loft(
            kit, sleeve_spine, [0.068, 0.088, 0.102, 0.088, 0.068],
            n=10, flutes=5, flute_amp=0.07, twist=0.45, phase=idx * 1.1, rib_amp=0.13, smooth=1, finish="resin",
        )
    )

    # Main ribbed brood artery coiling organically along supply main into End A dark culvert throat
    n_a = 15
    a_fracs = np.linspace(tap_frac, 0.0, n_a)
    a_spine = []
    for k, fr in enumerate(a_fracs):
        t_prog = k / max(n_a - 1, 1)
        ang_w = k * 0.72 + idx * 0.7
        p_c, _, r_c = _canal_frame(pit_raw, supply_u, fr)
        # Taper lateral coil & drop slightly at culvert mouth so it dives squarely inside the arch throat
        end_fade = 1.0 - 0.75 * surface._step(0.75, 1.0, np.array([t_prog]))[0]
        lat = 0.068 * math.sin(ang_w) * end_fade
        dz = 0.048 * end_fade + 0.026 * math.cos(ang_w) * end_fade - 0.02 * (1.0 - end_fade)
        a_spine.append((p_c[0] + r_c[0] * lat, p_c[1] + r_c[1] * lat, supply_z + dz))
    d_a = np.asarray(a_spine[-1]) - np.asarray(a_spine[-2])
    d_a[2] = 0.0
    d_a /= max(float(np.linalg.norm(d_a)), 1e-9)
    a_spine.append(tuple(np.asarray(a_spine[-1]) + d_a * 0.22 + np.array([0.0, 0.0, -0.02])))
    a_rads = [0.064 if k < 2 else (0.054 if k % 2 == 0 else 0.060) for k in range(len(a_spine))]
    resin_pieces.append(
        _organic_loft(
            kit, a_spine, a_rads,
            n=8, flutes=4, flute_amp=0.06, twist=1.3, phase=idx * 0.6, rib_amp=0.14, smooth=1, finish="resin",
        )
    )

    # Secondary ribbed brood branch: smooth sweeping S-curve from supply sleeve onto return main -> End B culvert
    # (Zero sharp bends, guaranteeing 0 inverted faces!)
    n_b = 15
    b_fracs = np.linspace(tap_frac, 1.0, n_b)
    b_spine = []
    for k, fr in enumerate(b_fracs):
        t_prog = k / max(n_b - 1, 1)
        # Smoothly transition radial_u from supply_u -> return_u over first 35% of arc
        blend_u = float(surface._step(0.0, 0.35, np.array([t_prog]))[0])
        u_now = supply_u * (1.0 - blend_u) + return_u * blend_u
        z_now = (supply_z + 0.015) * (1.0 - blend_u) + (return_z + 0.040) * blend_u
        p_c, _, r_c = _canal_frame(pit_raw, u_now, fr)
        end_fade = 1.0 - 0.80 * float(surface._step(0.72, 1.0, np.array([t_prog]))[0])
        ang_w = k * 0.78 - idx * 0.5
        lat = 0.052 * math.sin(ang_w) * blend_u * end_fade
        dz = 0.022 * math.cos(ang_w) * blend_u * end_fade - 0.025 * (1.0 - end_fade)
        b_spine.append((p_c[0] + r_c[0] * lat, p_c[1] + r_c[1] * lat, z_now + dz))
    d_b = np.asarray(b_spine[-1]) - np.asarray(b_spine[-2])
    d_b[2] = 0.0
    d_b /= max(float(np.linalg.norm(d_b)), 1e-9)
    b_spine.append(tuple(np.asarray(b_spine[-1]) + d_b * 0.22 + np.array([0.0, 0.0, -0.02])))
    b_rads = [0.056 if k % 2 == 0 else 0.050 for k in range(len(b_spine))]
    resin_pieces.append(
        _organic_loft(
            kit, b_spine, b_rads,
            n=8, flutes=4, flute_amp=0.06, twist=1.2, phase=idx * 1.3 + 0.4, rib_amp=0.14, smooth=1, finish="resin",
        )
    )

    # Compact resin graft collar where the secondary branch locks onto the return main
    ret_tap = min(0.90, tap_frac + 0.35 * (1.0 - tap_frac))
    ret_sleeve = []
    for dt in (-0.042, 0.0, 0.042):
        p_rs, _, _ = _canal_frame(pit_raw, return_u, min(0.94, max(0.06, ret_tap + dt)))
        ret_sleeve.append((p_rs[0], p_rs[1], return_z + 0.008))
    resin_pieces.append(
        _organic_loft(
            kit, ret_sleeve, [0.054, 0.076, 0.054],
            n=8, flutes=4, flute_amp=0.06, twist=0.35, phase=idx * 0.8, rib_amp=0.10, smooth=1, finish="resin",
        )
    )

    _shade_resin(resin_pieces)

    # 6. Two Heavy Pried-Open Slotted Cast-Iron / Brass Architectural Canal Grates per canal
    #    Physically propped against the outer stone wall & shelf with lower edges dipping into the water!
    grate_specs = [
        # Each canal: [(seg_a, seg_b, frac_along, tilt_deg, yaw_skew, roll_skew), ...]
        # Outer wall segments are (0,1), (1,2), (2,3). Vary segment & skew organically per quadrant.
        [(0, 1, 0.46, 44.0, 5.0, 3.0), (2, 3, 0.56, 42.0, -6.0, -3.5)],
        [(0, 1, 0.48, 43.0, -5.5, 2.5), (2, 3, 0.48, 45.0, 6.0, -3.0)],
        [(0, 1, 0.46, 44.0, 6.0, -3.0), (2, 3, 0.52, 42.0, -5.0, 3.5)],
        [(0, 1, 0.52, 43.0, -6.0, 3.0), (2, 3, 0.46, 45.0, 5.5, -2.5)],
    ]
    for ia, ib, frac_w, tilt_d, y_sk, r_sk in grate_specs[idx]:
        _build_canal_grate_on_wall(
            kit,
            pit_ccw,
            p_raw[ia],
            p_raw[ib],
            frac_along=frac_w,
            tilt_deg=tilt_d,
            yaw_skew=y_sk,
            roll_skew=r_sk,
            length=0.92,
            width=0.58,
            thick=0.044,
        )


def _build_all_canals(kit, pits_ccw):
    for idx, (pit_raw, pit_ccw) in enumerate(zip(PITS, pits_ccw)):
        _build_single_canal(kit, idx, pit_raw, pit_ccw)


# ------------------------------------------------------------------ build entry point

def build(kit):
    pits_ccw = [ensure_ccw(pit) for pit in PITS]
    _build_rotunda_deck(kit, pits_ccw)
    _build_all_canals(kit, pits_ccw)
