"""Architectural interior walls, four physical enemy hatches, and exterior ship hull framing
for Residential gallery.

Space: Blender metres, Z up, deck at Z = 0, +X east, +Y north.
Walking clockwise around `shared.BOUNDARY`, `on_wall(kit, a, b)` puts local +X along the wall,
local +Y outward, and local +Z up.

Mandatory clear openings preserved for sibling parts:
- Sealed Arrival Bulkhead (`landmark.py`) on Y = -19.25: X = 9.20..15.68, Z = 0..1.84 m open,
  exterior gangway bay X = 9.00..15.88, Y = -19.25..-15.50 clear, and inside corner
  X = 18.92..19.375, Y = -19.78..-19.25, Z = 1.38..1.72 m clear for `ai_eye`.
- Working East Exit Door (`street_and_door.py`) on X = 45.75: Y = -18.5875..-15.7875,
  Z = 0..2.90 m open, recessed header Z = 2.92..3.60 m (face >= 0.08), and exterior vestibule
  X = 45.75..48.60, Y = -19.25..-15.10 clear.
"""

import math
import sys
from pathlib import Path

import numpy as np

_PARTS = str(Path(__file__).resolve().parent)
if _PARTS not in sys.path:
    sys.path.insert(0, _PARTS)

from kit import shapes, surface  # noqa: E402
from kit.shapes import EDGE, MAIN, Face, Shape, arc, outline, rect, round_bar  # noqa: E402
from shared import (  # noqa: E402
    ABYSS,
    ARRIVAL_GATE_TOP,
    ARRIVAL_GATE_X0,
    ARRIVAL_GATE_X1,
    ARRIVAL_WALL_Y,
    BOUNDARY,
    CABIN_EAST_X,
    CABIN_FRONT_N,
    CABIN_NORTH_Y,
    CABIN_WEST_X,
    EXIT_DOOR,
    HATCHES,
    SOLID_CABIN1_BERTH,
    SOLID_CABIN2_DESK,
    SOLID_CABIN3_BERTH,
    SOLID_MANIFEST,
    SOLID_PORTER_RACK,
    SOLID_WEST_CART,
    box,
    box_xy,
    darken,
    on_wall,
)

# ------------------------------------------------------------------ layout constants

TALL = 3.60
CUT = 1.04
THICK = 0.40
DECK_SOCKET = -0.02
RIB_PITCH = 2.40
STUD_PITCH = 1.75

# Working east exit doorway on X = 45.75
EXIT_Y0 = EXIT_DOOR[1] - 1.40     # -18.5875
EXIT_Y1 = EXIT_DOOR[1] + 1.40     # -15.7875
EXIT_TOP = 2.90

# Physical hatch clear opening spans
H_C1_X0, H_C1_X1, H_C1_Z1 = 24.155, 25.595, 1.62    # cabin_1_breach on Y = -1.875
H_C3_X0, H_C3_X1, H_C3_Z1 = 37.905, 39.345, 1.58    # cabin_3_suture on Y = -1.875
H_BH_Y0, H_BH_Y1 = -26.09, -24.53                   # baggage_hoist on X = 0.875
H_SD_X0, H_SD_X1 = 30.355, 31.895                   # steward_duct on Y = -25.625

STAND = shapes.Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0)))  # extrude (out, up) along wall +X
_ROOM = np.array(BOUNDARY, float)


# ------------------------------------------------------------------ low-level geometry helpers

def path_bar(kit, section, path, finish, bend=0.0, cut=None, wear=0, **more):
    """Sharp-edged profile swept along a 3D path."""
    return kit.sweep(outline(section, 0), path, bend=bend, chamfer=0, finish=finish, cut=cut, wear=wear, **more)


def slab(kit, points, low, high, finish, at=(0, 0), cut=None):
    """Flat sharp-edged horizontal slab from Z = `low` to `high`."""
    return kit.sweep(
        outline(points, 0), [(*at, low), (*at, high)],
        chamfer=0, up=(0, 1, 0), finish=finish, cut=cut, wear=0,
    )


def silhouette(kit, points, at, width, finish, edge=0.02, **more):
    """Extrude a (out, up) cross-section along wall +X, `width` thick, centred at `at`."""
    if not edge:
        return path_bar(kit, points, [(at - width / 2, 0, 0), (at + width / 2, 0, 0)], finish, **more)
    return kit.plate(outline(points, 0), width, edge=edge, finish=finish, at=(at - width / 2, 0, 0), turn=STAND, **more)


def flat_panel(foot, top, face=0.0, sheet=0.055):
    """Upright wall panel in (out, up) space with crisp top bevel."""
    return outline([(face, foot), (face + sheet, foot), (face + sheet, top), (face + 0.018, top), (face, top - 0.018)], 0)


def rolled_panel(foot, top, face=0.0, sheet=0.055, roll=0.14, over=0.08):
    """Upper wall coving panel that rolls cleanly back over the top of the wall."""
    front = arc(face + roll, top - roll, roll, 180, 90, 4)
    back = arc(face + roll, top - roll, roll - sheet, 90, 180, 2)
    pts = [(face, foot)] + front + [(face + roll + over, top), (face + roll + over, top - sheet)] + back + [(face + sheet, foot)]
    return outline(pts, 0)


def ship_rib(kit, at, top=TALL + 0.03, deep=0.095, width=0.18, finish="curb"):
    """Full-height structural ship frame pilaster: deck foot, upright web, rolled crown."""
    pts = [(0.08, DECK_SOCKET), (-0.16, DECK_SOCKET), (-0.16, 0.07), (-0.12, 0.14), (-deep, 0.32)]
    pts += arc(-deep + 0.24, top - 0.24, 0.24, 180, 90, 4) + [(0.40, top), (0.40, top - 0.18), (0.08, top - 0.30)]
    silhouette(kit, pts, at, width, finish, 0.025, wear=0.35)


def cabin_batten(kit, at, foot=0.14, top=3.14, deep=0.045, width=0.12, finish="curb"):
    """Slim vertical architectural trim pilaster for domestic watch-crew cabin walls."""
    pts = [(0.06, foot), (-deep, foot), (-deep, top - 0.02), (0.06, top)]
    silhouette(kit, pts, at, width, finish, 0.014, wear=0.25)


def stations(length, spacing, margin=0.22):
    """Evenly spaced stations inside `[margin, length - margin]`."""
    usable = length - 2 * margin
    if usable <= 0.1:
        return []
    n = max(1, round(usable / spacing))
    return [margin + usable * (i + 0.5) / n for i in range(n)]


def offset_polyline(path, out):
    """Offset a clockwise 2D polyline outward (left of travel) by `out` metres."""
    p = np.array(path, float)
    d = np.diff(p, axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None]
    n = np.column_stack([-d[:, 1], d[:, 0]])
    moved = [p[0] + n[0] * out]
    for i in range(len(n) - 1):
        denom = max(1.0 + float(n[i] @ n[i + 1]), 0.25)
        moved.append(p[i + 1] + (n[i] + n[i + 1]) * out / denom)
    moved.append(p[-1] + n[-1] * out)
    return [tuple(q) for q in moved]


def from_room(p):
    """Horizontal distance of world points outside `BOUNDARY` (0 inside)."""
    xy = p[:, :2]
    return np.where(shapes._inside(_ROOM, xy), 0.0, shapes._gap(_ROOM, xy))


def _edge_components(tris):
    """Split triangle indices into edge-connected components so disconnected lobes stay manifold."""
    tris = np.asarray(tris, int)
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


def relief(top, tris, base=DECK_SOCKET):
    """Close one edge-connected CCW upper skin into a watertight outward-facing solid."""
    top = np.asarray(top, float)
    tris = np.asarray(tris, int)
    used = np.unique(tris.ravel())
    index = np.full(len(top), -1, int)
    index[used] = np.arange(len(used))
    top, tris, n = top[used], index[tris], len(used)
    low = np.column_stack([top[:, :2], np.full(n, base)])
    faces = [Face([list(map(int, t))], MAIN, 1) for t in tris]
    ways = {(int(a), int(b)) for t in tris for a, b in zip(t, np.roll(t, -1))}
    border = sorted((a, b) for a, b in ways if (b, a) not in ways)
    faces += [Face([[b, a, a + n, b + n]], MAIN, 1) for a, b in border]
    follow, loops = dict(border), []
    if len(follow) < len(border):
        return Shape(
            np.concatenate([top, low]),
            faces + [Face([[int(i) + n for i in t[::-1]]], MAIN, 2) for t in tris],
        )
    while follow:
        loop = [min(follow)]
        while loop[-1] in follow:
            loop.append(follow.pop(loop[-1]))
        loops.append(loop[:-1])
    area = lambda l: abs((top[l][:, 0] * np.roll(top[l][:, 1], -1) - top[l][:, 1] * np.roll(top[l][:, 0], -1)).sum())
    loops.sort(key=area, reverse=True)
    faces.append(Face([[i + n for i in l[::-1]] for l in loops], MAIN, 2))
    return Shape(np.concatenate([top, low]), faces)


def bent_sheet(grid, thick):
    """Closed bent metal/panel plate from an `(m, k, 3)` point grid, extruded along `-normal`."""
    g = np.asarray(grid, float)
    m, k = g.shape[:2]
    nrm = np.cross(np.gradient(g, axis=0), np.gradient(g, axis=1))
    nrm /= np.maximum(np.linalg.norm(nrm, axis=2), 1e-9)[..., None]
    at = lambda i, j, s: (i * k + j) + s * m * k
    faces = []
    for i in range(m - 1):
        for j in range(k - 1):
            a, b, c, d = (i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)
            for t in ((a, b, c), (a, c, d)):
                faces.append(Face([[at(*p, 0) for p in t]], MAIN, 1))
                faces.append(Face([[at(*p, 1) for p in t[::-1]]], MAIN, 2, 1))
    ring = (
        [(i, 0) for i in range(m)]
        + [(m - 1, j) for j in range(1, k)]
        + [(i, k - 1) for i in range(m - 2, -1, -1)]
        + [(0, j) for j in range(k - 2, 0, -1)]
    )
    for p, q in zip(ring, ring[1:] + ring[:1]):
        faces.append(Face([[at(*q, 0), at(*p, 0), at(*p, 1), at(*q, 1)]], EDGE, 0, 1))
    return Shape(np.concatenate([g.reshape(-1, 3), (g - nrm * thick).reshape(-1, 3)]), faces)


def _flesh(lines, x, y, melt=0.032):
    total = 0
    for line in lines:
        for (x0, y0, r0), (x1, y1, r1) in zip(line, line[1:]):
            denom = max((x1 - x0) ** 2 + (y1 - y0) ** 2, 1e-9)
            t = np.clip(((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / denom, 0, 1)
            gap = np.hypot(x - x0 - t * (x1 - x0), y - y0 - t * (y1 - y0)) - (r0 + t * (r1 - r0))
            total = total + np.exp(np.clip(-gap / melt, -60, 60))
    return melt * np.log(np.maximum(total, 1e-26))


def resin_pad(kit, lines, ground=lambda x, y: 0 * x, cell=0.058, thick=0.038, ribs=None, base=DECK_SOCKET):
    """Watertight low-profile organic dark-oxblood brood-resin lobes socketed to `base`."""
    pts = np.array([p for l in lines for p in l])
    r = pts[:, 2].max() + 0.10
    xs = np.arange(pts[:, 0].min() - r, pts[:, 0].max() + r + cell, cell)
    ys = np.arange(pts[:, 1].min() - r, pts[:, 1].max() + r + cell, cell)
    x, y = np.meshgrid(xs, ys, indexing="ij")
    f = _flesh(lines, x, y)
    h = 1e-3
    gx, gy = (_flesh(lines, x + h, y) - f) / h, (_flesh(lines, x, y + h) - f) / h
    near = np.abs(f) < 0.3 * cell
    s = np.where(near, f / np.maximum(gx ** 2 + gy ** 2, 0.4), 0)
    x, y = x - s * gx, y - s * gy
    f = np.where(near, 0.0, f)
    verts, f = list(np.stack([x.ravel(), y.ravel()], 1)), list(f.ravel())
    n, cuts, tris = len(ys), {}, []

    def edge(a, b):
        if f[a] == 0:
            return a
        k = (min(a, b), max(a, b))
        if k not in cuts:
            t = f[a] / (f[a] - f[b])
            cuts[k] = len(verts)
            verts.append(verts[a] + (verts[b] - verts[a]) * t)
        return cuts[k]

    for i in range(len(xs) - 1):
        for j in range(n - 1):
            a, b, c, d = i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1
            for t in (((a, b, c), (a, c, d)) if (i + j) % 2 else ((a, b, d), (b, c, d))):
                if max(f[p] for p in t) <= 0:
                    continue
                poly = []
                for p, q in zip(t, t[1:] + t[:1]):
                    if f[p] >= 0:
                        poly.append(p)
                    if (f[p] >= 0) != (f[q] >= 0):
                        poly.append(edge(p, q) if f[p] >= 0 else edge(q, p))
                poly = list(dict.fromkeys(poly))
                if len(poly) >= 3:
                    tris += [(poly[0], poly[m], poly[m + 1]) for m in range(1, len(poly) - 1)]

    if not tris:
        return []
    v = np.array(verts)
    deep = np.clip(_flesh(lines, v[:, 0], v[:, 1]), 0, None)
    round_ = np.sqrt(1 - (1 - np.clip(deep / 0.08, 0, 1)) ** 2)
    z = 0.014 + thick * round_ + 0.18 * np.clip(deep - 0.05, 0, 0.2)
    if ribs is not None:
        z = z + ribs(v[:, 0], v[:, 1]) * round_
    z_world = np.maximum(ground(v[:, 0], v[:, 1]) + z, base + 0.022)
    top_pts = np.column_stack([v, z_world])
    out = []
    for comp in _edge_components(tris):
        piece = kit.add(relief(top_pts, comp, base=base), finish="resin", wear=0)
        surface.tint(piece, 0x220B12, lambda p: 0.26 + 0.50 * surface.noise(p, 3.6, 7))
        out.append(piece)
    return out


def resin_strand(kit, points, radii, n=6):
    """Organic pulled dark-oxblood brood-resin suture tendon."""
    route = shapes._catmull(np.column_stack([points, radii]), 2)
    piece = kit.add(shapes._tube(route[:, :3], route[:, 3], n), finish="resin", wear=0)
    surface.tint(piece, 0x220B12, lambda p: 0.26 + 0.50 * surface.noise(p, 3.6, 7))
    return piece


# ------------------------------------------------------------------ A. Public Concourse & Airlock Walls (3.60 m)

def _dead_light_trough(kit, x0, x1, face=0.0):
    """Unpowered recessed overhead corridor light trough (Z = 3.16..3.34 m, never glow)."""
    if x1 - x0 < 0.55:
        return
    # Dark outer housing recessed flush at wall face.
    path_bar(kit, box_xy(face - 0.015, face + 0.09, 3.16, 3.34), [(x0, 0, 0), (x1, 0, 0)], "dark", wear=0.3)
    # Cold unpowered slate diffuser lens bar inset inside the trough.
    path_bar(kit, box_xy(face - 0.025, face + 0.03, 3.20, 3.30), [(x0 + 0.08, 0, 0), (x1 - 0.08, 0, 0)], "slate", wear=0.1)
    # End bezel caps.
    for ex in (x0 + 0.03, x1 - 0.03):
        path_bar(kit, box_xy(face - 0.032, face + 0.04, 3.16, 3.34), [(ex - 0.03, 0, 0), (ex + 0.03, 0, 0)], "curb", wear=0.4)


def _grab_rail(kit, x0, x1, z=0.96, standoff=0.075):
    """Brushed brass passenger grab-rail with dark cast wall standoff brackets."""
    if x1 - x0 < 0.45:
        return
    kit.sweep(
        round_bar(0.022, n=10),
        [(x0, 0.02, z), (x0, -standoff, z), (x1, -standoff, z), (x1, 0.02, z)],
        bend=0.045, chamfer=0, finish="brass", wear=0.82,
    )
    n_mid = max(0, int((x1 - x0) / 1.85) - 1)
    for i in range(n_mid):
        bx = x0 + (x1 - x0) * (i + 1) / (n_mid + 1)
        kit.sweep(round_bar(0.014, n=8), [(bx, 0.02, z), (bx, -standoff + 0.01, z)], chamfer=0, finish="dark", wear=0.4)
        kit.plate(rect(0.065, 0.085, 0.01), 0.028, edge=0.004, finish="dark", at=(bx, -0.008, z), turn=(90, 0, 0), wear=0.4)


def _public_wall_span(kit, x0, x1, rib_xs=(), rail_spans=(), trough_spans=(), foot=0.0, face=0.0):
    """Build a cool promenade bulkhead span along local +X in `on_wall` coordinates."""
    if x1 <= x0 + 0.02:
        return
    # Solid dark structural backing behind inner skin.
    path_bar(kit, box_xy(face + 0.08, THICK, max(foot, DECK_SOCKET), TALL - 0.05), [(x0 - 0.02, 0, 0), (x1 + 0.02, 0, 0)], "dark")

    if foot <= 0.05:
        # Rubber base cove + lower curb dado + mid reveal strip + upper bulkhead panels.
        path_bar(kit, box_xy(face - 0.024, face + 0.08, DECK_SOCKET, 0.14), [(x0, 0, 0), (x1, 0, 0)], "rubber")
        dado = kit.sweep(flat_panel(0.14, 0.90, face + 0.012, 0.06), [(x0, 0, 0), (x1, 0, 0)], finish="curb", chamfer=0, wear=0.35, cut=1.2)
        surface.grime(dado, from_floor=0.42, under=0.25, amount=0.40)
        path_bar(kit, box_xy(face + 0.005, face + 0.09, 0.90, 1.00), [(x0, 0, 0), (x1, 0, 0)], "dark")
        lower_mid = kit.sweep(flat_panel(1.00, 2.12, face + 0.012, 0.06), [(x0, 0, 0), (x1, 0, 0)], finish="bulkhead", chamfer=0, wear=0.25, cut=1.4)
        surface.grime(lower_mid, from_floor=0.20, under=0.15, amount=0.22)
        path_bar(kit, box_xy(face + 0.02, face + 0.09, 2.12, 2.18), [(x0, 0, 0), (x1, 0, 0)], "dark")
        kit.sweep(flat_panel(2.18, 3.10, face + 0.012, 0.06), [(x0, 0, 0), (x1, 0, 0)], finish="bulkhead", chamfer=0, wear=0.2, cut=1.4)
        kit.sweep(rolled_panel(3.10, TALL, face + 0.01, 0.055, roll=0.14, over=0.09), [(x0, 0, 0), (x1, 0, 0)], finish="curb", chamfer=0, wear=0.3)
    else:
        # Upper transom / header span above an opening (Arrival Gate or East Exit).
        path_bar(kit, box_xy(face, THICK, foot, foot + 0.09), [(x0 - 0.02, 0, 0), (x1 + 0.02, 0, 0)], "dark")
        if foot < 2.25:
            kit.sweep(flat_panel(foot + 0.08, 3.10, face + 0.012, 0.06), [(x0, 0, 0), (x1, 0, 0)], finish="bulkhead", chamfer=0, wear=0.2, cut=1.2)
            kit.sweep(rolled_panel(3.10, TALL, face + 0.01, 0.055, roll=0.14, over=0.09), [(x0, 0, 0), (x1, 0, 0)], finish="curb", chamfer=0, wear=0.3)
        else:
            kit.sweep(rolled_panel(foot + 0.06, TALL, face + 0.01, 0.055, roll=0.12, over=0.06), [(x0, 0, 0), (x1, 0, 0)], finish="bulkhead", chamfer=0, wear=0.2)

    for rx in rib_xs:
        if foot <= 0.05:
            ship_rib(kit, rx, top=TALL + 0.03, deep=0.095, width=0.18, finish="curb")
        else:
            # Short upper transom rib above the lintel brow.
            pts = [(face + 0.08, foot), (face - 0.06, foot + 0.02), (face - 0.08, foot + 0.16)]
            pts += arc(face - 0.08 + 0.22, TALL - 0.21, 0.22, 180, 90, 4) + [(0.40, TALL + 0.03), (0.40, TALL - 0.16), (face + 0.08, TALL - 0.28)]
            silhouette(kit, pts, rx, 0.16, "curb", 0.02, wear=0.35)

    for ra, rb in rail_spans:
        _grab_rail(kit, ra, rb)

    for ta, tb in trough_spans:
        _dead_light_trough(kit, ta, tb, face=face)


def public_tall_walls(kit):
    """Tall 3.60 m public concourse, Arrival Bulkhead wings/transom, and East Airlock walls."""
    # 1. NW Arrival chamfer: BOUNDARY[0] (2.50, -21.125) -> BOUNDARY[1] (4.375, -19.25), length ~2.652 m.
    a, b = BOUNDARY[0], BOUNDARY[1]
    L = math.dist(a, b)
    with on_wall(kit, a, b):
        _public_wall_span(
            kit, 0.0, L,
            rib_xs=(0.14, L - 0.14),
            rail_spans=((0.34, L - 0.34),),
            trough_spans=((0.36, L - 0.36),),
        )

    # 2. Arrival Bulkhead wall: BOUNDARY[1] (4.375, -19.25) -> BOUNDARY[2] (19.375, -19.25), length = 15.0 m.
    # Local x = X - 4.375.
    # Opening X = 9.20..15.68 -> local x = 4.825..11.305, Z = 0..1.84 m (100% open!).
    # ai_eye clearance X = 18.92..19.375 -> local x = 14.545..15.00 (no ribs or rails!).
    a, b = BOUNDARY[1], BOUNDARY[2]
    g0 = ARRIVAL_GATE_X0 - a[0]   # 4.825
    g1 = ARRIVAL_GATE_X1 - a[0]   # 11.305
    L = b[0] - a[0]               # 15.000
    with on_wall(kit, a, b):
        # West arrival wing (X = 4.375..9.20): grab rail stops before SOLID_WEST_CART (X=5.875 -> local 1.50).
        _public_wall_span(
            kit, 0.0, g0,
            rib_xs=(0.16, 2.45, g0 - 0.16),
            rail_spans=((0.30, 1.38),),
            trough_spans=((0.38, 2.25), (2.65, g0 - 0.35)),
        )
        # Structural transom header across X = 9.20..15.68 strictly above Z = 1.85 m (clears 1.84 m lintel brow).
        _public_wall_span(
            kit, g0, g1,
            rib_xs=(g0 + 1.55, g1 - 1.55),
            trough_spans=((g0 + 0.25, g0 + 1.35), (g0 + 1.75, g1 - 1.75), (g1 - 1.35, g1 - 0.25)),
            foot=ARRIVAL_GATE_TOP + 0.01,
        )
        # East arrival wing (X = 15.68..19.375): ribs stop at local 14.00 (X = 18.375), keeping ai_eye corner flush.
        _public_wall_span(
            kit, g1, L,
            rib_xs=(g1 + 0.36, 13.95),
            trough_spans=((g1 + 0.56, 13.75),),
        )

    # 3. Street portion of Cabin 1 west wall: (19.375, -19.25) -> (19.375, -10.375), length = 8.875 m.
    # Local x = Y - (-19.25). Keep x < 0.35 clear of ai_eye corner.
    a, b = (CABIN_WEST_X, ARRIVAL_WALL_Y), (CABIN_WEST_X, CABIN_FRONT_N)
    L = b[1] - a[1]   # 8.875
    with on_wall(kit, a, b):
        _public_wall_span(
            kit, 0.0, L,
            rib_xs=(0.55, 2.95, 5.45, 7.95, L - 0.12),
            rail_spans=((0.75, 2.75), (3.15, 5.25), (5.65, 7.75)),
            trough_spans=((0.75, 2.75), (3.15, 5.25), (5.65, 7.75)),
        )

    # 4. Street portion of Cabin 3 east wall: (44.375, -10.375) -> (44.375, -13.4375), length = 3.0625 m.
    a, b = (CABIN_EAST_X, CABIN_FRONT_N), BOUNDARY[7]
    L = math.dist(a, b)
    with on_wall(kit, a, b):
        _public_wall_span(
            kit, 0.0, L,
            rib_xs=(0.12, L - 0.16),
            rail_spans=((0.34, L - 0.36),),
            trough_spans=((0.34, L - 0.36),),
        )

    # 5. East Airlock Recess: BOUNDARY[7]->[8]->[9]->[10].
    # North cheek [7]->[8]: (44.375, -13.4375) -> (45.75, -13.4375), L = 1.375 m.
    a, b = BOUNDARY[7], BOUNDARY[8]
    L = math.dist(a, b)
    with on_wall(kit, a, b):
        _public_wall_span(
            kit, 0.0, L,
            rib_xs=(0.14, L - 0.14),
            rail_spans=((0.32, L - 0.32),),
            trough_spans=((0.32, L - 0.32),),
        )

    # East exit doorway wall [8]->[9]: (45.75, -13.4375) -> (45.75, -20.9375), L = 7.50 m.
    # Local x = -13.4375 - Y.
    # Doorway opening Y = -18.5875..-15.7875 -> local x = 2.35..5.15, Z = 0..2.90 m open!
    # Header fascia Z = 2.92..3.60 m recessed face >= 0.08 so street_and_door.py rail/leadscrew clears cleanly!
    a, b = BOUNDARY[8], BOUNDARY[9]
    d0 = a[1] - EXIT_Y1    # 2.35
    d1 = a[1] - EXIT_Y0    # 5.15
    L = a[1] - b[1]        # 7.50
    with on_wall(kit, a, b):
        _public_wall_span(
            kit, 0.0, d0,
            rib_xs=(0.14, d0 - 0.16),
            rail_spans=((0.34, d0 - 0.36),),
            trough_spans=((0.34, d0 - 0.36),),
        )
        _public_wall_span(
            kit, d0, d1,
            foot=EXIT_TOP + 0.02,
            face=0.09,
        )
        _public_wall_span(
            kit, d1, L,
            rib_xs=(d1 + 0.16, L - 0.14),
            rail_spans=((d1 + 0.36, L - 0.34),),
            trough_spans=((d1 + 0.36, L - 0.34),),
        )

    # Solid dark exterior corner posts behind tall-wall junctions so zero vertical light cracks open.
    corner_fills = [
        (BOUNDARY[1], (-0.28, 0.24)),   # NW arrival chamfer -> Arrival wall
        (BOUNDARY[2], (-0.22, 0.22)),   # Arrival wall -> Cabin 1 west wall (strictly outside room)
        (BOUNDARY[3], (-0.26, 0.24)),   # Cabin 1 west -> NW cabin chamfer
        (BOUNDARY[4], (-0.24, 0.26)),   # NW cabin chamfer -> North cabin wall
        (BOUNDARY[5], (0.24, 0.26)),    # North cabin wall -> NE cabin chamfer
        (BOUNDARY[6], (0.26, 0.24)),    # NE cabin chamfer -> Cabin 3 east wall
        (BOUNDARY[7], (0.22, 0.22)),    # Cabin 3 east -> East airlock north cheek
        (BOUNDARY[8], (0.24, 0.24)),    # East airlock north cheek -> Exit wall
        (BOUNDARY[9], (0.22, 0.14)),    # South end cap of tall Exit wall (above 1.04 m south cheek cutaway)
    ]
    for (cx, cy), (dx, dy) in corner_fills:
        kit.plate(rect(0.36, 0.36, 0), TALL - 0.05 - DECK_SOCKET, edge=0, finish="dark", at=(cx + dx, cy + dy, DECK_SOCKET), wear=0)


# ------------------------------------------------------------------ B. Domestic Watch-Crew Cabin Walls (3.60 m)

def _domestic_pipes(kit, x0, x1):
    """Twin overhead insulated domestic hot/chilled water pipes (Z = 3.24, 3.38 m) + brass clamps."""
    if x1 - x0 < 0.60:
        return
    for pz, pr in ((3.24, 0.044), (3.38, 0.034)):
        kit.sweep(
            round_bar(pr, n=8),
            [(x0, -0.095, pz), (x1, -0.095, pz)],
            chamfer=0, finish="steel", wear=0.45,
        )
    for cx in stations(x1 - x0, 2.20, margin=0.45):
        px = x0 + cx
        # Vertical dark mounting backbar + brass clamp rings around both pipes.
        path_bar(kit, box_xy(-0.04, 0.06, 3.16, 3.46), [(px - 0.025, 0, 0), (px + 0.025, 0, 0)], "dark")
        for pz, pr in ((3.24, 0.044), (3.38, 0.034)):
            kit.lathe(
                [(pr - 0.004, -0.026), (pr + 0.016, -0.026), (pr + 0.016, 0.026), (pr - 0.004, 0.026)],
                sides=6, r=0, finish="brass", at=(px, -0.095, pz), turn=(0, 90, 0), wear=0.85,
            )


def _cabin_wall_span(kit, x0, x1, chair_spans=(), batten_xs=(), foot=0.0):
    """Warm habitation domestic panelling: wood wainscot, brass chair-rail, ivory upper acoustic panels."""
    if x1 <= x0 + 0.02:
        return
    # Solid dark backing behind cabin panels.
    path_bar(kit, box_xy(0.08, THICK, max(foot, DECK_SOCKET), TALL - 0.05), [(x0 - 0.02, 0, 0), (x1 + 0.02, 0, 0)], "dark")

    if foot <= 0.05:
        # Base floor cove + warm wood wainscot (Z = 0.14..0.94 m) + warm ivory upper acoustic wall (0.98..3.10 m).
        path_bar(kit, box_xy(-0.022, 0.08, DECK_SOCKET, 0.14), [(x0, 0, 0), (x1, 0, 0)], "rubber")
        wainscot = kit.sweep(flat_panel(0.14, 0.94, 0.010, 0.06), [(x0, 0, 0), (x1, 0, 0)], finish="wood", chamfer=0, wear=0.35, cut=1.2)
        surface.grime(wainscot, from_floor=0.34, under=0.20, amount=0.30)
        path_bar(kit, box_xy(0.022, 0.09, 0.94, 0.99), [(x0, 0, 0), (x1, 0, 0)], "dark")
        ivory = kit.sweep(flat_panel(0.98, 3.10, 0.012, 0.06), [(x0, 0, 0), (x1, 0, 0)], finish="ivory", chamfer=0, wear=0.18, cut=1.4)
        surface.grime(ivory, from_floor=0.0, under=0.15, amount=0.18)
        # Rolled bulkhead/curb upper deckhead coving (Z = 3.12..3.60 m).
        kit.sweep(rolled_panel(3.12, TALL, 0.010, 0.055, roll=0.14, over=0.09), [(x0, 0, 0), (x1, 0, 0)], finish="bulkhead", chamfer=0, wear=0.25)
        path_bar(kit, box_xy(-0.012, 0.08, 3.09, 3.14), [(x0, 0, 0), (x1, 0, 0)], "curb")
    else:
        # Header span above cabin north hatch openings (Z = foot..3.60 m).
        path_bar(kit, box_xy(0.06, THICK, foot, foot + 0.08), [(x0 - 0.02, 0, 0), (x1 + 0.02, 0, 0)], "dark")
        kit.sweep(flat_panel(foot, 3.10, 0.012, 0.06), [(x0, 0, 0), (x1, 0, 0)], finish="ivory", chamfer=0, wear=0.18, cut=1.0)
        kit.sweep(rolled_panel(3.12, TALL, 0.010, 0.055, roll=0.14, over=0.09), [(x0, 0, 0), (x1, 0, 0)], finish="bulkhead", chamfer=0, wear=0.25)
        path_bar(kit, box_xy(-0.012, 0.08, 3.09, 3.14), [(x0, 0, 0), (x1, 0, 0)], "curb")

    # Brushed brass chair-rail strip at Z = 0.95 m (strictly skipping behind berths, desk & partitions).
    for ca, cb in chair_spans:
        if cb - ca > 0.20:
            path_bar(kit, box_xy(-0.026, 0.028, 0.928, 0.976), [(ca, 0, 0), (cb, 0, 0)], "brass", wear=0.80)

    # Slim vertical trim battens framing acoustic bays cleanly.
    for bx in batten_xs:
        cabin_batten(kit, bx)


def _robe_rail(kit):
    """Hooks over the footlocker. One thick, folded watch coat hangs from its loop."""
    slab(kit, box_xy(-.86,.86,-.10,.04), 2.36, 2.55, "wood")
    for x in (-.58,0,.58):
        path_bar(kit, box(.052,.055), [(x,-.06,2.44),(x,-.19,2.40),(x,-.23,2.51)], "brass")
    cloth = []
    for u in np.linspace(-1,1,16):
        fold = math.sin(10*u)
        cloth.append([(u*w, -.16 + .053*fold*(1-.28*level), z+.023*math.cos(11*u))
                      for level,(w,z) in enumerate(((.45,1.08),(.39,1.42),(.40,2.10),(.45,2.25),(.10,2.42)))])
    kit.add(bent_sheet(cloth,.064),finish="lagoon",detail="wood")
    for side in (-1,1):
        kit.sweep(rect(.195,.145,.024), [(side*.25,-.145,2.29),(side*.46,-.156,2.14),
                  (side*.53,-.214,1.49)], bend=.11, chamfer=.018, finish="lagoon")
        path_bar(kit,box(.153,.17),[(side*.53,-.21,1.48),(side*.54,-.22,1.59)],"wool",up=(1,0,0))
    kit.sweep(round_bar(.055,n=7),[(-.21,-.19,2.36),(0,-.253,2.11),(.22,-.19,2.36)],
              bend=.08, finish="ochre")


def _vanity(kit):
    """Steward's round shaving glass, comb shelf and two small stoneware jars."""
    for radius, y, depth, finish in ((.70,-.012,.12,"wood"), (.63,-.074,.12,"brass"), (.555,-.112,.082,"steel")):
        mirror = kit.drum(radius,depth,n=24,flange=0,finish=finish,at=(0,y,2.09),turn=(90,0,0),wear=.7)
        if finish == "steel":
            surface.tint(mirror,0x457786,lambda p: np.clip((2.75-p[:,2])*.72,0,1))
    slab(kit, box_xy(-.83,.83,-.205,.035), 1.18, 1.27, "wood")
    for x, h, finish in ((-.45,.26,"ivory"), (-.17,.18,"jade")):
        kit.lathe([(0,0),(.10,0),(.119,.095),(.092,h),(0,h)],sides=9,r=0,finish=finish,at=(x,-.1,1.255))
        kit.drum(.097,.05,n=9,flange=0,finish="brass",at=(x,-.1,1.26+h))
    kit.plate(rect(.40,.115,.033),.05,edge=.01,finish="trunk",at=(.41,-.112,1.257),turn=-5)


def _night_bay(kit, x, width, finish):
    """An upholstered acoustic panel in a recessed timber frame with a reading light."""
    kit.plate(rect(width,.13,0),1.82,edge=0,finish="wood",at=(x,-.04,1.10))
    kit.plate(rect(width-.16,.142,.024),1.64,edge=.026,finish=finish,at=(x,-.068,1.18))
    kit.plate(rect(width-.09,.25,.015),.109,edge=0,finish="brass",at=(x,-.121,2.79))
    kit.plate(rect(width-.24,.08,0),.067,edge=0,finish="tungsten",group="cabin-lamp",at=(x,-.18,2.738))


def _side_services(kit):
    """Look down into the hot-water return beside the bunks, behind the inner pressure skin."""
    for east, wall, y0, y1 in ((True,44.78,-12.75,-3.68), (False,18.98,-17.98,-3.68)):
        side = 1 if east else -1
        with kit.collect() as made:
            # The elbows penetrate a common hull plate below the pipe rack.
            for end in (y0, y1):
                kit.plate(rect(1.99,.92,.07),.51,edge=.016,finish="curb",
                          at=(wall+side*.83,end,2.93))
                kit.plate(rect(1.78,.74,.05),.09,edge=.009,finish="steel",
                          at=(wall+side*.86,end,3.396))
            for i,(dx,rad,finish) in enumerate(((.41,.138,"steel"),(.89,.203,"jade"),(1.34,.115,"brass"))):
                x = wall+side*dx
                z = 3.64+rad
                for end in (y0, y1):
                    kit.drum(rad+.04,.154,n=10,flange=.031,flange_width=.04,
                             finish="dark",at=(x,end,3.535))
                kit.sweep(round_bar(rad,n=8),[(x,y0,3.35),(x,y0,z),(x,y1,z),(x,y1,3.35)],
                          bend=.28,chamfer=0,finish=finish,wear=.64)
                for yy in np.arange(y0+.71+i*.13,y1-.62,2.4):
                    kit.drum(rad+.05,.16,n=8,flange=0,finish="curb",at=(x,yy,z),turn=(90,0,0),wear=.65)
            for yy in np.arange(y0+.19,y1-.12,2.40):
                x = wall+side*.88
                kit.plate(rect(1.67,.17,0),.39,edge=0,finish="curb",at=(x,yy,3.42))
                kit.plate(rect(1.86,.10,0),.11,edge=0,finish="steel",at=(x,yy,3.77))
            # Expansion vessels in cradles with one bolted end under the inspection hatch.
            for yy in ((-11.43,-8.99,-6.61) if east else (-8.99,)):
                x = wall+side*2.15
                kit.plate(rect(1.02,1.90,.024),.20,edge=0,finish="dark",at=(x,yy,3.42))
                kit.lathe([(0,-.85),(.24,-.80),(.41,-.57),(.41,.57),(.24,.80),(0,.85)],
                          sides=8,r=0,finish="bulkhead",at=(x,yy,3.88),turn=(90,0,0))
                for dy in (-.40,.40):
                    kit.drum(.44,.12,n=8,flange=0,finish="dark",at=(x,yy+dy,3.88),turn=(90,0,0))
                kit.sweep(round_bar(.057,n=7),[(x,yy+.73,3.88),(x,yy+.91,3.83),
                          (wall+side*1.34,yy+.91,3.78)],bend=.11,chamfer=0,finish="brass")
        shade = [.09,.26,.45] if east else [.58,.74,.85]
        darken(made, lambda p, origin=wall, stop=shade: np.interp(abs(p[:,0]-origin), [0,1.5,2.9],stop))
        # Deep blue inspection light in the inter-deck void.
        for yy in ((-8.01,-5.56) if east else (-8.01,)):
            kit.plate(rect(.86,.22,.02),.34,edge=.01,finish="dark",at=(wall+side*2.17,yy,3.41))
            kit.plate(rect(.57,.118,.02),.09,edge=.012,finish="pilot",at=(wall+side*2.17,yy,3.71))


def cabin_tall_walls(kit):
    """Tall 3.60 m domestic watch-crew cabin walls (`BOUNDARY[2..7]` north of Y = -10.375)."""
    # 1. Cabin 1 west wall: (19.375, -10.375) -> (19.375, -3.75), L = 6.625 m.
    # SOLID_CABIN1_BERTH is Y = -3.50..-1.875 -> skip chair rail north of Y = -3.70 (local x > 6.675, i.e. whole run up to 6.45 is clear!).
    a, b = (CABIN_WEST_X, CABIN_FRONT_N), BOUNDARY[3]
    L = math.dist(a, b)
    with on_wall(kit, a, b):
        _cabin_wall_span(
            kit, 0.0, L,
            chair_spans=((0.18, L - 0.16),),
            batten_xs=(2.15, 4.35),
        )
        _domestic_pipes(kit, 0.10, L - 0.10)

        _night_bay(kit, 3.25, 1.93, "blanket")

    # 2. NW cabin chamfer: BOUNDARY[3] (19.375, -3.75) -> BOUNDARY[4] (21.25, -1.875), L = 2.652 m.
    # Behind SOLID_CABIN1_BERTH -> omit protruding chair rail so nothing clips the bunk!
    a, b = BOUNDARY[3], BOUNDARY[4]
    L = math.dist(a, b)
    with on_wall(kit, a, b):
        _cabin_wall_span(kit, 0.0, L, chair_spans=(), batten_xs=(0.14, L - 0.14))
        _domestic_pipes(kit, 0.12, L - 0.12)

        with kit.placed(at=(L*.5,0,0)):
            _robe_rail(kit)

    # 3. North cabin wall: BOUNDARY[4] (21.25, -1.875) -> BOUNDARY[5] (42.50, -1.875), L = 21.25 m.
    # Local x = X - 21.25.
    # Hatch openings:
    #   cabin_1_breach: X = 24.155..25.595 -> local x = 2.905..4.345, Z = 0..1.62 open
    #   cabin_3_suture: X = 37.905..39.345 -> local x = 16.655..18.095, Z = 0..1.58 open
    # Furniture / partition skips for brass chair-rail:
    #   SOLID_CABIN1_BERTH: X <= 23.00 -> local <= 1.75 (leave 0.12 buffer -> start at 1.90)
    #   Partition 1-2: X = 27.25..28.125 -> local 6.00..6.875
    #   SOLID_CABIN2_DESK: X = 28.75..35.25 -> local 7.50..14.00
    #   Partition 2-3: X = 36.00..36.875 -> local 14.75..15.625
    #   SOLID_CABIN3_BERTH: X >= 40.375 -> local >= 19.125
    a, b = BOUNDARY[4], BOUNDARY[5]
    x0 = a[0]
    L = b[0] - x0
    c1a, c1b = H_C1_X0 - x0, H_C1_X1 - x0   # 2.905 .. 4.345
    c3a, c3b = H_C3_X0 - x0, H_C3_X1 - x0   # 16.655 .. 18.095
    with on_wall(kit, a, b):
        # Span 1: NW chamfer to cabin_1_breach
        _cabin_wall_span(
            kit, 0.0, c1a,
            chair_spans=((1.92, c1a - 0.12),),
            batten_xs=(2.02,),
        )
        # Header above cabin_1_breach (Z = 1.62..3.60)
        _cabin_wall_span(kit, c1a, c1b, foot=H_C1_Z1)

        # Span 2: cabin_1_breach to cabin_3_suture (spans Cabin 1 east, Cabin 2, Cabin 3 west)
        _cabin_wall_span(
            kit, c1b, c3a,
            chair_spans=((c1b + 0.12, 5.90), (6.98, 7.40), (14.10, 14.65), (15.72, c3a - 0.12)),
            batten_xs=(5.40, 7.20, 14.38, 16.12),
        )
        # Header above cabin_3_suture (Z = 1.58..3.60)
        _cabin_wall_span(kit, c3a, c3b, foot=H_C3_Z1)

        # Span 3: cabin_3_suture to NE chamfer (berth starts at local 19.125)
        _cabin_wall_span(
            kit, c3b, L,
            chair_spans=((c3b + 0.12, 18.96),),
            batten_xs=(18.70,),
        )

        for x, w, fabric in ((5.0,.62,"blanket"),(15.91,.46,"madder"),(18.46,.57,"wood")):
            _night_bay(kit, x, w, fabric)
        # Custom storage over the emergency openings, framed by the pipes.
        for x in (3.625,17.375):
            kit.plate(rect(1.50,.14,.026),.68,edge=.022,finish="wood",at=(x,-.05,2.08))
            for side in (-1,1):
                kit.plate(rect(.68,.104,.026),.565,edge=.021,finish="jade",at=(x+.36*side,-.13,2.139))
                path_bar(kit, box(.10,.045), [(x+side*.09,-.19,2.3),(x+side*.09,-.19,2.51)],"brass",up=(0,1,0))

        # Continuous overhead domestic hot/chilled water pipes across the full north cabin wall.
        _domestic_pipes(kit, 0.14, L - 0.14)

    # 4. NE cabin chamfer: BOUNDARY[5] (42.50, -1.875) -> BOUNDARY[6] (44.375, -3.75), L = 2.652 m.
    a, b = BOUNDARY[5], BOUNDARY[6]
    L = math.dist(a, b)
    with on_wall(kit, a, b):
        _cabin_wall_span(kit, 0.0, L, chair_spans=(), batten_xs=(0.14, L - 0.14))
        _domestic_pipes(kit, 0.12, L - 0.12)

        with kit.placed(at=(L*.5,0,0)):
            _vanity(kit)

    # 5. Cabin 3 east wall: BOUNDARY[6] (44.375, -3.75) -> (44.375, -10.375), L = 6.625 m.
    a, b = BOUNDARY[6], (CABIN_EAST_X, CABIN_FRONT_N)
    L = math.dist(a, b)
    with on_wall(kit, a, b):
        _cabin_wall_span(
            kit, 0.0, L,
            chair_spans=((0.16, L - 0.18),),
            batten_xs=(2.25, 4.45),
        )
        _domestic_pipes(kit, 0.10, L - 0.10)
        _night_bay(kit, 1.14, 1.8, "wood")
        _night_bay(kit, 3.37, 1.8, "blanket")


# ------------------------------------------------------------------ C. Waist-High Cutaway Perimeter Walls (1.04 m)

def _south_arrival_door_relief(kit):
    """Subtle cutaway closed boarding-door threshold & lower bulkhead leaf relief on Y = -33.50 (center X = 13.125)."""
    y = BOUNDARY[16][1]   # -33.50
    cx = 13.125           # midpoint of 9.0625..17.1875
    half = 1.45           # 2.90 m wide closed passenger-vault boarding door
    with kit.collect() as made:
        # Twin closed lower bulkhead leaves cut cleanly at Z = 0.98 m (local -Y is north into the room).
        for side in (-1, 1):
            xa = cx + side * 0.042
            xb = cx + side * (half - 0.02)
            x0, x1 = min(xa, xb), max(xa, xb)
            path_bar(kit, box_xy(-0.045, 0.05, 0.045, 0.98), [(x1, y, 0), (x0, y, 0)], "bulkhead", wear=0.3)
            # Low brushed steel kickplate on each closed leaf.
            path_bar(kit, box_xy(-0.058, -0.022, 0.045, 0.34), [(x1 - 0.05, y, 0), (x0 + 0.05, y, 0)], "steel", wear=0.65)
        # Central rubber meeting gasket between the two leaves.
        path_bar(kit, box_xy(-0.052, 0.05, 0.045, 0.98), [(cx + 0.045, y, 0), (cx - 0.045, y, 0)], "rubber")
        # Low worn steel boarding threshold plate (Z <= 0.048 m) + inset rubber tread strip.
        path_bar(kit, box_xy(-0.28, 0.06, DECK_SOCKET, 0.044), [(cx + half + 0.14, y, 0), (cx - half - 0.14, y, 0)], "steel", wear=0.75)
        path_bar(kit, box_xy(-0.20, -0.10, 0.032, 0.050), [(cx + half - 0.04, y, 0), (cx - half + 0.04, y, 0)], "rubber")
        # Flanking curb pressure-frame jamb shoes.
        for side in (-1, 1):
            jx = cx + side * (half + 0.12)
            path_bar(kit, box_xy(-0.15, 0.06, DECK_SOCKET, 0.99), [(jx + 0.12, y, 0), (jx - 0.12, y, 0)], "curb", wear=0.5)
    darken([p for p in made if p.finish in ("bulkhead", "curb")], lambda p: 0.78 * np.clip((p[:, 2] - 0.80) / 0.18, 0, 1))


def low_cutaway_walls(kit):
    """Double-skin 1.04 m cutaway perimeter walls around BOUNDARY[9..24] -> BOUNDARY[0].

    Dropping the south cheek BOUNDARY[9]->[10] to 1.04 m cutaway keeps the working East Airlock
    Exit Door 100% unobstructed from the 54 deg south camera. Split cleanly around `steward_duct`
    (X = 30.355..31.895 on Y = -25.625) and `baggage_hoist` (Y = -26.09..-24.53 on X = 0.875).
    """
    run_se = [(*p, 0) for p in BOUNDARY[9:13]] + [(H_SD_X1, -25.625, 0)]
    run_sw = [(H_SD_X0, -25.625, 0)] + [(*p, 0) for p in BOUNDARY[13:23]] + [(0.875, H_BH_Y0, 0)]
    run_nw = [(0.875, H_BH_Y1, 0)] + [(*p, 0) for p in BOUNDARY[23:25]] + [(*BOUNDARY[0], 0)]

    inner_sec = box_xy(0.0, 0.06, DECK_SOCKET, CUT)
    insul_sec = [(0.05, 0.02), (0.27, 0.02), (0.27, 0.84), (0.22, 0.90), (0.11, 0.90), (0.05, 0.85)]
    hull_sec = box_xy(0.25, 0.36, -0.04, 0.74)
    flange_sec = box_xy(0.34, 0.41, -1.15, CUT - 0.01)
    skirt_sec = box_xy(-0.025, 0.02, DECK_SOCKET, 0.13)

    with kit.collect() as made:
        for p in (run_se, run_sw, run_nw):
            path_bar(kit, inner_sec, p, "bulkhead")
            path_bar(kit, insul_sec, p, "insulation")
            path_bar(kit, hull_sec, p, "hull")
            path_bar(kit, flange_sec, p, "dark")
            path_bar(kit, skirt_sec, p, "rubber")

        # Internal C-stud frames crossing the insulation layer every ~1.75 m.
        low_pts = BOUNDARY[9:] + [BOUNDARY[0]]
        for idx, (a, b) in enumerate(zip(low_pts, low_pts[1:])):
            L = math.dist(a, b)
            is_steward_seg = (idx == 3)   # (41.875, -25.625) -> (28.125, -25.625)
            is_south_door = (idx == 7)    # (17.1875, -33.50) -> (9.0625, -33.50)
            is_hoist_seg = (idx == 13)    # (0.875, -27.8125) -> (0.875, -22.8125)
            is_west_rack = (idx == 11)    # (2.50, -30.625) -> (2.50, -27.8125)
            with on_wall(kit, a, b):
                for s_i, at in enumerate(stations(L, STUD_PITCH, margin=0.25)):
                    t = at / max(L, 1e-6)
                    wx = a[0] + (b[0] - a[0]) * t
                    wy = a[1] + (b[1] - a[1]) * t
                    if is_steward_seg and (H_SD_X0 - 0.16 < wx < H_SD_X1 + 0.16):
                        continue
                    if is_hoist_seg and (H_BH_Y0 - 0.16 < wy < H_BH_Y1 + 0.16):
                        continue
                    if is_south_door and (11.45 < wx < 14.80):
                        continue
                    # Internal C-stud frame rib bridging inner skin to outer hull plate.
                    path_bar(kit, box_xy(0.045, 0.355, 0.44, 0.96), [(at - 0.065, 0, 0), (at + 0.065, 0, 0)], "dark")
                    path_bar(kit, box_xy(0.065, 0.325, 0.92, 0.985), [(at - 0.045, 0, 0), (at + 0.045, 0, 0)], "steel")
                    # Subtle inner curb wall pilasters on long cutaway runs (skipping behind SOLID_PORTER_RACK).
                    if L > 2.6 and not (is_west_rack and SOLID_PORTER_RACK[2] - 0.15 < wy < SOLID_PORTER_RACK[3] + 0.15):
                        if s_i % 2 == 0:
                            silhouette(kit, [(0.02, DECK_SOCKET), (-0.04, DECK_SOCKET), (-0.04, 0.96), (0.02, 0.98)], at, 0.14, "curb", 0)

    # Darken the cut top plane cleanly above Z = 0.80 m.
    darken(
        [p for p in made if p.finish in ("insulation", "bulkhead", "curb", "steel")],
        lambda p: 0.82 * np.clip((p[:, 2] - 0.80) / 0.16, 0, 1),
    )
    _south_arrival_door_relief(kit)


# ------------------------------------------------------------------ D. Four Physical Story Hatches

def _hatch_cabin_1_breach(kit):
    """`cabin_1_breach` at (24.875, -1.875) facing south: breached habitation HVAC/service trunk
    with heavy curb/steel duct frame, 3 wrenched steel louvre blades, blackened throat, resin sutures
    and deep recessed ember glow at Y = -0.75."""
    cx, wy = HATCHES["cabin_1_breach"]  # (24.875, -1.875)
    x0, x1 = H_C1_X0, H_C1_X1          # 24.155 .. 25.595 (1.44 m wide)
    top = H_C1_Z1                      # 1.62 m
    back_y = -0.55

    # 1. Heavy curb/steel flanged duct frame framing the wall opening.
    for sx0, sx1 in ((x0 - 0.04, x0 + 0.13), (x1 - 0.13, x1 + 0.04)):
        kit.plate(
            rect(sx1 - sx0, 0.28, 0.014), top - DECK_SOCKET + 0.04, edge=0.012,
            finish="curb", at=(0.5 * (sx0 + sx1), wy + 0.02, DECK_SOCKET), wear=0.65,
        )
    # Upper cast curb header brow + lower steel threshold sill.
    kit.plate(rect(x1 - x0 + 0.12, 0.30, 0.016), 0.16, edge=0.012, finish="curb", at=(cx, wy + 0.02, top - 0.11), wear=0.65)
    kit.plate(rect(x1 - x0 + 0.06, 0.34, 0.014), 0.095, edge=0.010, finish="steel", at=(cx, wy + 0.04, DECK_SOCKET), wear=0.78)
    # Inner steel liner flange + hex bolts around the frame.
    for fx in (x0 + 0.14, x1 - 0.14):
        kit.plate(rect(0.055, 0.22, 0.008), top - 0.14, edge=0.006, finish="steel", at=(fx, wy - 0.02, 0.05), wear=0.75)
    bolt_pts = [(x0 + 0.04, wy - 0.12, z) for z in (0.30, 0.78, 1.26)] + [(x1 - 0.04, wy - 0.12, z) for z in (0.30, 0.78, 1.26)]
    kit.fasteners(bolt_pts, normal=(0, -1, 0), size=0.036, kind="hex", finish="steel", wear=0.75)

    # 2. Deep blackened exterior hull/dark HVAC trunk throat (`Y = -1.875..-0.55`, enclosed on all sides).
    with kit.collect() as throat:
        depth = back_y - (wy - 0.04)  # ~1.365 m
        ym = 0.5 * (back_y + wy - 0.04)
        # Side walls, ceiling, floor, and rear bulkhead of duct trunk.
        for sx in (x0 + 0.06, x1 - 0.06):
            kit.plate(rect(0.14, depth, 0), top + 0.06, edge=0, finish="hull", at=(sx, ym, DECK_SOCKET), cut=0.5, wear=0)
        kit.plate(rect(x1 - x0 + 0.04, depth, 0), 0.14, edge=0, finish="hull", at=(cx, ym, top - 0.06), cut=0.5, wear=0)
        kit.plate(rect(x1 - x0 + 0.04, depth, 0), 0.08, edge=0, finish="dark", at=(cx, ym, DECK_SOCKET), cut=0.5, wear=0)
        kit.plate(rect(x1 - x0 + 0.08, 0.12, 0), top + 0.08, edge=0, finish="hull", at=(cx, back_y + 0.04, DECK_SOCKET), wear=0)
        # Internal steel turning baffles inside the dark throat.
        for by in (-1.45, -1.05):
            kit.plate(rect(x1 - x0 - 0.26, 0.045, 0), 0.055, edge=0, finish="dark", at=(cx, by, 0.42), wear=0)
            kit.plate(rect(x1 - x0 - 0.26, 0.045, 0), 0.055, edge=0, finish="dark", at=(cx, by, 0.96), wear=0)
    darken(throat, lambda p: np.interp(p[:, 1], [wy - 0.05, wy + 0.30, back_y + 0.02], [0.55, 0.92, 0.995]), to=ABYSS)

    # Recessed dim ember glow plate deep at Y = -0.75.
    kit.plate(rect(0.54, 0.032, 0.01), 0.26, edge=0, finish="ember", at=(cx, -0.75, 0.18), wear=0)

    # 3. Three buckled steel louvre blades wrenched outward toward -Y into Cabin 1.
    def _louvre(z_base, pry_south, pry_up, skew_x, bow):
        us = np.linspace(-1.0, 1.0, 9)
        vs = np.linspace(0.0, 1.0, 4)
        half_w = 0.56
        chord = 0.165
        grid = []
        for u in us:
            x = cx + u * half_w
            push = 0.35 + 0.65 * math.cos(0.5 * math.pi * max(-1.0, min(1.0, u - 0.12)))
            row = []
            for v in vs:
                by = wy + 0.04 - v * (chord + pry_south * push)
                bz = z_base + v * (pry_up * push + skew_x * u) + bow * push * math.sin(math.pi * v)
                row.append((x, by, bz))
            grid.append(row)
        # Order grid so normal points outward (+Z/-Y) cleanly.
        piece = kit.add(bent_sheet(np.array(grid)[:, ::-1], 0.022), finish="steel", detail="dark", wear=0.72)
        surface.tint(piece, 0x20272E, lambda p: 0.45 * np.clip((p[:, 1] - (wy - 0.04)) / 0.18, 0, 1))

    _louvre(1.26, pry_south=0.08, pry_up=0.09, skew_x=0.04, bow=0.025)
    _louvre(0.96, pry_south=0.22, pry_up=0.20, skew_x=-0.08, bow=0.045)
    _louvre(0.64, pry_south=0.28, pry_up=0.24, skew_x=0.14, bow=0.055)

    # 4. Organic dark-oxblood resin corner sutures & sill grip pad.
    resin_pad(
        kit,
        [
            [(cx - 0.48, wy - 0.02, 0.08), (cx - 0.44, wy - 0.22, 0.10), (cx - 0.40, wy - 0.32, 0.06)],
            [(cx + 0.44, wy - 0.02, 0.08), (cx + 0.42, wy - 0.24, 0.10), (cx + 0.36, wy - 0.34, 0.055)],
            [(cx - 0.50, wy - 0.08, 0.07), (cx + 0.48, wy - 0.08, 0.07)],
        ],
        ground=lambda x, y: 0.072 * np.clip((y - (wy - 0.16)) / 0.10, 0.0, 1.0),
        cell=0.054,
        thick=0.036,
    )
    resin_strand(kit, [(x0 + 0.14, wy - 0.06, 1.48), (x0 + 0.22, wy - 0.14, 1.24), (x0 + 0.28, wy - 0.18, 0.96)], [0.022, 0.040, 0.020])
    resin_strand(kit, [(x1 - 0.14, wy - 0.06, 1.46), (x1 - 0.24, wy - 0.14, 1.20), (x1 - 0.26, wy - 0.20, 0.88)], [0.020, 0.038, 0.018])
    resin_strand(kit, [(x0 + 0.14, wy - 0.08, 0.56), (x0 + 0.18, wy - 0.16, 0.30), (x0 + 0.22, wy - 0.18, 0.04)], [0.018, 0.036, 0.022])
    resin_strand(kit, [(x1 - 0.14, wy - 0.08, 0.52), (x1 - 0.20, wy - 0.15, 0.26), (x1 - 0.22, wy - 0.16, 0.04)], [0.018, 0.034, 0.020])


def _hatch_cabin_3_suture(kit):
    """`cabin_3_suture` at (38.625, -1.875) facing south: brood-cut north cabin wall breach with
    peeled ivory/wood wall skins, exposed insulation core, sculpted oxblood resin suture ribs
    framing the arch, blackened crawl-void, and recessed ember glow at Y = -0.75."""
    cx, wy = HATCHES["cabin_3_suture"]  # (38.625, -1.875)
    x0, x1 = H_C3_X0, H_C3_X1          # 37.905 .. 39.345 (1.44 m wide)
    top = H_C3_Z1                      # 1.58 m
    back_y = -0.55

    def _arch_lips(z):
        """West and east X coordinates of the organic arched wall cut at height z."""
        t = np.clip(z / top, 0.0, 1.0)
        narrow = 0.26 * (t ** 2.2)
        wave = 0.022 * np.sin(5.5 * z)
        return (x0 + 0.16 + narrow + wave), (x1 - 0.16 - narrow + wave)

    # 1. Exposed insulation core & cut wall cheeks along the organic breach arch.
    zs = np.linspace(DECK_SOCKET, top, 7)
    lx, rx = _arch_lips(np.maximum(zs, 0.0))
    for y_a, y_b, fin, inset in (
        (wy + 0.01, wy + 0.08, "ivory", 0.0),
        (wy + 0.07, wy + 0.28, "insulation", 0.03),
        (wy + 0.26, wy + 0.40, "hull", 0.0),
    ):
        # West & east torn cheeks filling back to x0 and x1 cleanly.
        w_pts = [(x0, DECK_SOCKET)] + [(x - inset, z) for x, z in zip(lx, zs)] + [(x0, top)]
        e_pts = [(x + inset, z) for x, z in zip(rx, zs)] + [(x1, top), (x1, DECK_SOCKET)]
        for pts in (w_pts, e_pts):
            # Sweep along Y from y_a to y_b: local section in XZ -> use plate turned (90, 0, 0) at y_b.
            kit.plate(outline(pts, 0), y_b - y_a, edge=0, finish=fin, at=(0, y_b, 0), turn=(90, 0, 0), wear=0.2)

    # 2. Peeled wood lower skin (Z = 0.05..0.92) & peeled ivory upper skin (Z = 0.94..1.54) curled south into Cabin 3!
    roll = shapes._catmull([(0.22, 0.006), (0.12, -0.014), (0.02, -0.095), (0.03, -0.175), (0.10, -0.210)], 2)
    for z_lo, z_hi, fin in ((0.05, 0.92, "wood"), (0.94, 1.54, "ivory")):
        z_grid = np.linspace(z_lo, z_hi, 6)
        for side in (0, 1):
            grid = []
            for z in z_grid:
                edge_x = float(_arch_lips(z)[side])
                bow = 0.72 + 0.35 * math.sin(math.pi * (z - z_lo) / max(z_hi - z_lo, 0.1))
                row = []
                for along, out in roll:
                    px = edge_x + (1 if side else -1) * along
                    py = wy + (out * bow if out < 0 else out)
                    row.append((px, py, z))
                grid.append(row)
            g = np.array(grid)
            flap = kit.add(bent_sheet(g if side == 0 else g[:, ::-1], 0.016), finish=fin, detail="insulation", wear=0.45)
            surface.tint(flap, 0x261519, lambda p: 0.45 * np.clip((wy - 0.04 - p[:, 1]) / 0.16, 0, 1))

    # 3. Deep blackened crawl-void (`Y = -1.875..-0.55`) + recessed ember depth at Y = -0.75.
    with kit.collect() as void:
        depth = back_y - (wy + 0.02)
        ym = 0.5 * (back_y + wy + 0.02)
        for sx in (x0 + 0.04, x1 - 0.04):
            kit.plate(rect(0.14, depth, 0), top + 0.06, edge=0, finish="hull", at=(sx, ym, DECK_SOCKET), cut=0.5, wear=0)
        kit.plate(rect(x1 - x0 + 0.04, depth, 0), 0.14, edge=0, finish="hull", at=(cx, ym, top - 0.04), cut=0.5, wear=0)
        kit.plate(rect(x1 - x0 + 0.04, depth, 0), 0.08, edge=0, finish="dark", at=(cx, ym, DECK_SOCKET), cut=0.5, wear=0)
        kit.plate(rect(x1 - x0 + 0.08, 0.12, 0), top + 0.08, edge=0, finish="hull", at=(cx, back_y + 0.04, DECK_SOCKET), wear=0)
    darken(void, lambda p: np.interp(p[:, 1], [wy, wy + 0.35, back_y + 0.02], [0.58, 0.94, 0.996]), to=ABYSS)
    kit.plate(rect(0.48, 0.030, 0.01), 0.24, edge=0, finish="ember", at=(cx, -0.75, 0.16), wear=0)

    # 4. Heavy sculpted dark-oxblood resin suture ribs framing the arch + creeping deck tongue.
    arch_pts, arch_r = [], []
    for k in range(13):
        ang = math.pi * k / 12.0
        px = cx - 0.58 * math.cos(ang)
        pz = 0.04 + 1.44 * math.sin(ang) ** 0.72
        py = wy - 0.055 - 0.025 * math.sin(ang)
        arch_pts.append((px, py, pz))
        arch_r.append(0.044 + 0.018 * (k % 2))
    resin_strand(kit, arch_pts, arch_r, n=8)
    # Cross-suture resin stitch ribs pinning the peeled wall skin back around the arch.
    for z, rad in ((0.38, 0.036), (0.82, 0.040), (1.22, 0.034)):
        wlx, erx = (float(v) for v in _arch_lips(z))
        resin_strand(kit, [(wlx - 0.24, wy - 0.02, z + 0.04), (wlx - 0.08, wy - 0.14, z + 0.02), (wlx + 0.06, wy - 0.02, z - 0.04)], [0.5 * rad, 1.3 * rad, 0.7 * rad])
        resin_strand(kit, [(erx + 0.24, wy - 0.02, z + 0.03), (erx + 0.08, wy - 0.14, z + 0.02), (erx - 0.06, wy - 0.02, z - 0.04)], [0.5 * rad, 1.3 * rad, 0.7 * rad])
    # Crown suture strands hanging across the upper arch lip.
    resin_strand(kit, [(cx - 0.22, wy - 0.04, top - 0.02), (cx - 0.14, wy - 0.12, top - 0.18), (cx - 0.06, wy - 0.08, top - 0.32)], [0.024, 0.042, 0.016])
    resin_strand(kit, [(cx + 0.20, wy - 0.04, top - 0.02), (cx + 0.12, wy - 0.11, top - 0.16), (cx + 0.05, wy - 0.06, top - 0.28)], [0.022, 0.038, 0.015])

    resin_pad(
        kit,
        [
            [(cx - 0.08, wy + 0.08, 0.11), (cx - 0.04, wy - 0.14, 0.14), (cx + 0.02, wy - 0.34, 0.09)],
            [(cx - 0.36, wy + 0.02, 0.09), (cx - 0.40, wy - 0.20, 0.10), (cx - 0.34, wy - 0.30, 0.06)],
            [(cx + 0.34, wy + 0.02, 0.085), (cx + 0.38, wy - 0.18, 0.095), (cx + 0.32, wy - 0.28, 0.06)],
        ],
        ground=lambda x, y: 0.05 * np.clip((y - (wy - 0.18)) / 0.20, 0.0, 1.0),
        cell=0.056,
        thick=0.040,
    )


def _hatch_baggage_hoist(kit):
    """`baggage_hoist` at (0.875, -25.3125) facing east (Z <= 1.04 m): breached vertical baggage-hoist
    dumbwaiter shaft (`X = -0.85..+0.875, Z = -2.80..+1.04 m`) with machined steel vertical lift guide
    rails, jammed curb counterweight shutter, resin threshold lip, and deep ember glint inside shaft."""
    wx, yc = HATCHES["baggage_hoist"]   # (0.875, -25.3125)
    ys, yn = H_BH_Y0, H_BH_Y1          # -26.09 .. -24.53 (1.56 m wide)
    x_back = -0.85
    z_bot = -2.80

    # 1. Exterior hull/dark hoist shaft enclosure (`X = -0.85..+0.875, Z = -2.80..+1.04 m`), open at top!
    with kit.collect() as shaft_body:
        span_x = wx - x_back   # 1.725 m
        xm = 0.5 * (x_back + wx)
        # South & north shaft walls descending to Z = -2.80.
        for sy in (ys + 0.04, yn - 0.04):
            kit.plate(rect(span_x, 0.14, 0.01), CUT - z_bot, edge=0.008, finish="hull", at=(xm, sy, z_bot), cut=0.8, wear=0.25)
        # West outer shaft wall & deep shaft floor slab.
        kit.plate(rect(0.14, yn - ys + 0.06, 0.01), CUT - z_bot, edge=0.008, finish="hull", at=(x_back + 0.04, yc, z_bot), cut=0.8, wear=0.25)
        kit.plate(rect(span_x + 0.06, yn - ys + 0.06, 0), 0.14, edge=0, finish="dark", at=(xm, yc, z_bot), wear=0)
        # Cutaway open-top curb perimeter frame collar at Z = 0.96..1.04 m framing the open hoist well.
        kit.plate(
            rect(span_x + 0.08, yn - ys + 0.08, 0.016), 0.095,
            holes=[rect(span_x - 0.34, yn - ys - 0.34, 0.02)],
            edge=0.010, finish="curb", at=(xm, yc, 0.955), wear=0.4,
        )
        # Room-side cast dark jamb collars & machined steel hoist sill plate.
        for jy in (ys + 0.11, yn - 0.11):
            kit.plate(rect(0.16, 0.12, 0.012), CUT - DECK_SOCKET + 0.01, edge=0.008, finish="dark", at=(wx, jy, DECK_SOCKET), wear=0.45)
        kit.plate(rect(0.24, yn - ys - 0.12, 0.014), 0.090, edge=0.010, finish="steel", at=(wx - 0.02, yc, DECK_SOCKET), wear=0.75)

    # Darken the cut top plane and the deep interior of the vertical shaft.
    darken(
        shaft_body,
        lambda p: np.maximum(
            0.78 * np.clip((p[:, 2] - 0.80) / 0.22, 0.0, 1.0),
            np.interp(p[:, 2], [-2.6, -1.2, -0.15, 0.20], [0.985, 0.88, 0.55, 0.0]),
        ),
        to=ABYSS,
    )

    # 2. Machined steel vertical lift guide rails descending down north & south shaft walls.
    with kit.collect() as rails:
        for ry in (ys + 0.16, yn - 0.16):
            for rx in (-0.36, 0.34):
                # Vertical guide track web + flange.
                kit.plate(rect(0.065, 0.055, 0.006), 3.45, edge=0.004, finish="steel", at=(rx, ry, -2.45), wear=0.65)
                for bz in (-2.0, -1.2, -0.4, 0.4):
                    kit.plate(rect(0.14, 0.075, 0.006), 0.055, edge=0.004, finish="dark", at=(rx, ry, bz), wear=0.4)
        # Horizontal steel lift carriage cross-tie visible partway down the shaft.
        kit.plate(rect(0.18, yn - ys - 0.34, 0.01), 0.09, edge=0.006, finish="steel", at=(-0.02, yc, -1.35), wear=0.55)
    darken(rails, lambda p: np.interp(p[:, 2], [-2.4, -1.0, 0.2], [0.94, 0.65, 0.12]), to=ABYSS)

    # Deep ember glint down inside the vertical hoist shaft.
    kit.plate(rect(0.56, 0.42, 0.04), 0.05, edge=0, finish="ember", at=(-0.15, yc, -1.68), wear=0)

    # 3. Jammed curb counterweight shutter wedged crookedly in the upper south mouth + snapped cable.
    with kit.placed(at=(wx + 0.04, yc - 0.14, 0.68), turn=(14, -8, -10)):
        kit.plate(rect(0.075, 1.18, 0.015), 0.42, edge=0.010, finish="curb", at=(0, 0, -0.21), wear=0.65)
        for rib_y in (-0.42, 0.0, 0.42):
            kit.plate(rect(0.105, 0.065, 0.008), 0.36, edge=0.006, finish="steel", at=(0, rib_y, -0.18), wear=0.75)
    kit.sweep(
        round_bar(0.014, n=6),
        [(wx - 0.18, yc + 0.42, 0.94), (wx - 0.04, yc + 0.34, 0.64), (wx + 0.08, yc + 0.28, 0.28)],
        bend=0.05, chamfer=0, finish="steel", wear=0.6,
    )

    # 4. Organic dark-oxblood resin threshold lip & tendons gripping the hoist sill.
    resin_pad(
        kit,
        [
            [(wx - 0.06, yc - 0.32, 0.08), (wx + 0.12, yc - 0.30, 0.11), (wx + 0.28, yc - 0.26, 0.07)],
            [(wx - 0.06, yc + 0.08, 0.09), (wx + 0.16, yc + 0.06, 0.12), (wx + 0.32, yc + 0.02, 0.065)],
            [(wx - 0.04, yc + 0.40, 0.08), (wx + 0.14, yc + 0.38, 0.095), (wx + 0.26, yc + 0.36, 0.06)],
            [(wx + 0.06, yc - 0.42, 0.07), (wx + 0.08, yc + 0.44, 0.08)],
        ],
        ground=lambda x, y: 0.070 * np.clip((wx + 0.12 - x) / 0.12, 0.0, 1.0),
        cell=0.055,
        thick=0.038,
    )
    resin_strand(kit, [(wx + 0.04, yn - 0.14, 0.92), (wx + 0.12, yn - 0.22, 0.58), (wx + 0.10, yn - 0.24, 0.14)], [0.020, 0.038, 0.022])
    resin_strand(kit, [(wx + 0.04, ys + 0.14, 0.88), (wx + 0.14, ys + 0.22, 0.50), (wx + 0.12, ys + 0.24, 0.12)], [0.020, 0.036, 0.020])


def _hatch_steward_duct(kit):
    """`steward_duct` at (31.125, -25.625) facing north (Z <= 1.04 m): breached south street steward
    return duct (`X = 30.355..31.895`) with cast curb frame, bent steel grille bars, exterior hull/dark
    duct box (`Y = -26.85..-25.625`), resin sutures, and recessed ember depth."""
    cx, wy = HATCHES["steward_duct"]   # (31.125, -25.625)
    x0, x1 = H_SD_X0, H_SD_X1          # 30.355 .. 31.895 (1.54 m wide)
    y_back = -26.85

    # 1. Cast curb perimeter frame + open-top cutaway exterior hull/dark duct box (`Y = -26.85..-25.625`).
    with kit.collect() as box_parts:
        depth = wy - y_back   # 1.225 m
        ym = 0.5 * (wy + y_back)
        for sx in (x0 + 0.05, x1 - 0.05):
            kit.plate(rect(0.14, depth + 0.06, 0.01), CUT - DECK_SOCKET + 0.01, edge=0.008, finish="hull", at=(sx, ym, DECK_SOCKET), cut=0.5, wear=0.25)
        kit.plate(rect(x1 - x0 + 0.06, 0.14, 0.01), CUT - DECK_SOCKET + 0.01, edge=0.008, finish="hull", at=(cx, y_back + 0.04, DECK_SOCKET), cut=0.5, wear=0.25)
        kit.plate(rect(x1 - x0 + 0.04, depth + 0.04, 0), 0.08, edge=0, finish="dark", at=(cx, ym, DECK_SOCKET), cut=0.5, wear=0)
        # Cutaway open-top curb collar rim framing the open duct interior.
        kit.plate(
            rect(x1 - x0 + 0.10, depth + 0.10, 0.016), 0.095,
            holes=[rect(x1 - x0 - 0.34, depth - 0.34, 0.02)],
            edge=0.010, finish="curb", at=(cx, ym, 0.955), wear=0.4,
        )
        # Room-side cast curb jambs + threshold sill facing north into the street.
        for jx in (x0 + 0.10, x1 - 0.10):
            kit.plate(rect(0.14, 0.16, 0.012), CUT - DECK_SOCKET + 0.01, edge=0.008, finish="curb", at=(jx, wy, DECK_SOCKET), wear=0.55)
        kit.plate(rect(x1 - x0 - 0.08, 0.22, 0.014), 0.088, edge=0.010, finish="curb", at=(cx, wy + 0.02, DECK_SOCKET), wear=0.6)
    darken(
        box_parts,
        lambda p: np.maximum(
            0.80 * np.clip((p[:, 2] - 0.80) / 0.22, 0.0, 1.0),
            np.interp(p[:, 1], [y_back + 0.05, wy - 0.45, wy + 0.02], [0.985, 0.82, 0.10]),
        ),
        to=ABYSS,
    )

    # Recessed ember depth plate tucked deep inside the south duct box.
    kit.plate(rect(0.56, 0.032, 0.01), 0.24, edge=0, finish="ember", at=(cx, y_back + 0.22, 0.18), wear=0)

    # 2. Heavy bent steel grille bars across the north mouth (center 3 violently bowed outward into the street!).
    bar_xs = np.linspace(x0 + 0.26, x1 - 0.26, 5)
    for k, bx in enumerate(bar_xs):
        bow_y = {0: 0.03, 1: 0.19, 2: 0.28, 3: 0.16, 4: 0.02}[k]
        bow_x = {0: 0.0, 1: -0.06, 2: 0.04, 3: 0.08, 4: 0.0}[k]
        if k == 2:
            # Center bar snapped near the bottom and bent upward/northward!
            pts = [(bx, wy + 0.02, 0.96), (bx + 0.03, wy + 0.18, 0.72), (bx + 0.06, wy + 0.30, 0.46)]
        else:
            pts = [
                (bx, wy + 0.02, 0.06),
                (bx + 0.5 * bow_x, wy + 0.02 + 0.65 * bow_y, 0.36),
                (bx + bow_x, wy + 0.02 + bow_y, 0.62),
                (bx + 0.35 * bow_x, wy + 0.02 + 0.45 * bow_y, 0.84),
                (bx, wy + 0.02, 0.96),
            ]
        kit.sweep(outline(box(0.034, 0.028), 0), shapes._catmull(pts, 2), chamfer=0, finish="steel", wear=0.72)

    # Bent horizontal steel tie-bar linking the bowed grille bars.
    tie_pts = shapes._catmull([
        (x0 + 0.16, wy + 0.02, 0.54),
        (cx - 0.28, wy + 0.18, 0.58),
        (cx + 0.10, wy + 0.24, 0.50),
        (x1 - 0.16, wy + 0.02, 0.54),
    ], 2)
    kit.sweep(outline(box(0.028, 0.036), 0), tie_pts, chamfer=0, finish="steel", wear=0.7)

    # 3. Organic dark-oxblood resin sutures & low sill tongue creeping north (Y <= -25.28, clear of STREET_DRAIN at -24.84).
    resin_pad(
        kit,
        [
            [(cx - 0.38, wy - 0.04, 0.08), (cx - 0.36, wy + 0.16, 0.11), (cx - 0.32, wy + 0.30, 0.065)],
            [(cx + 0.06, wy - 0.04, 0.09), (cx + 0.08, wy + 0.18, 0.12), (cx + 0.10, wy + 0.33, 0.065)],
            [(cx + 0.42, wy - 0.04, 0.08), (cx + 0.40, wy + 0.14, 0.10), (cx + 0.36, wy + 0.26, 0.06)],
            [(cx - 0.46, wy + 0.06, 0.07), (cx + 0.46, wy + 0.06, 0.075)],
        ],
        ground=lambda x, y: 0.068 * np.clip((wy + 0.12 - y) / 0.10, 0.0, 1.0),
        cell=0.055,
        thick=0.036,
    )
    resin_strand(kit, [(x0 + 0.14, wy + 0.04, 0.94), (x0 + 0.22, wy + 0.12, 0.58), (x0 + 0.24, wy + 0.14, 0.14)], [0.020, 0.038, 0.022])
    resin_strand(kit, [(x1 - 0.14, wy + 0.04, 0.92), (x1 - 0.22, wy + 0.12, 0.54), (x1 - 0.24, wy + 0.14, 0.12)], [0.020, 0.036, 0.020])


def hatches(kit):
    """Build all four physical story hatches."""
    _hatch_cabin_1_breach(kit)
    _hatch_cabin_3_suture(kit)
    _hatch_baggage_hoist(kit)
    _hatch_steward_duct(kit)


# ------------------------------------------------------------------ E. Complete Exterior Habitation Hull Framing

def _stepped_rib_profile(out_start, out_end, top_z=-0.35):
    """Stepped structural ship hull rib profile extending outward & stepping down smoothly."""
    span = out_end - out_start
    s1 = out_start + 0.32 * span
    s2 = out_start + 0.66 * span
    return [
        (out_start, top_z),
        (s1, top_z),
        (s1, top_z - 0.80),
        (s2, top_z - 0.80),
        (s2, top_z - 1.65),
        (out_end, top_z - 1.65),
        (out_end, top_z - 2.65),
        (out_end - 0.45, top_z - 2.65),
        (s2 - 0.30, top_z - 1.95),
        (s1 - 0.30, top_z - 1.15),
        (out_start, top_z - 0.95),
    ]


def exterior_hull(kit):
    """Comprehensive exterior habitation ship framing around every perimeter edge and chamfer.

    Eliminates raw black exterior voids in all camera stops while strictly keeping clear:
    - Arrival embarkation gangway bay: X = 9.00..15.88, Y = -19.25..-15.50
    - Working east exit vestibule:     X = 45.75..48.60, Y = -19.25..-15.10
    - Exterior hatch wells:            baggage_hoist (X=-0.95..0.875, Y=-26.20..-24.42),
                                       steward_duct  (X=30.25..32.00, Y=-27.00..-25.625)
    """
    with kit.collect() as made:
        # -------------------------------------------------- 1. Tall-wall roof-cap aprons (Z = 3.26..3.45 m)
        # (a) North cabin wall + NW/NE chamfers + Cabin 1 west & Cabin 3 east wings.
        # Strictly east of X = 16.00 (clears arrival gangway) and north of Y = -15.05 on east side (clears exit vestibule).
        north_apron = [
            (16.00, -18.85), (18.98, -18.85), (18.98, -3.55), (21.10, -1.48),
            (42.65, -1.48), (44.78, -3.55), (44.78, -13.05), (46.15, -13.05),
            (46.15, -15.05), (48.40, -15.05), (48.40, -2.20), (44.40, 2.55),
            (18.60, 2.55), (16.00, -0.40),
        ]
        slab(kit, north_apron, 3.26, 3.45, "hull", cut=2.2)

        # Grounded dark outer bulkhead skirt walls dropping from the 3.26 m roof-cap outer edge down to the
        # stepped lower-deck bays so zero floating overhang gaps appear from any 3/4 camera angle.
        skirt_sec = box_xy(-0.14, 0.14, 0.65, 3.30)
        north_skirt_path = [
            (16.12, -18.75, 0), (16.12, -0.45, 0), (18.65, 2.42, 0),
            (44.35, 2.42, 0), (48.26, -2.25, 0), (48.26, -14.95, 0),
        ]
        path_bar(kit, skirt_sec, north_skirt_path, "hull")

        # (b) West Arrival wing roof-cap apron tightly crowning BOUNDARY[0]->[1] & west portion of [1]->[2] (X <= 8.92).
        west_arrival_apron = [
            (1.98, -21.15), (4.22, -18.85), (8.92, -18.85),
            (8.92, -16.65), (3.45, -16.65), (1.05, -19.65),
        ]
        slab(kit, west_arrival_apron, 3.26, 3.45, "hull", cut=1.8)
        path_bar(
            kit, box_xy(-0.14, 0.14, -1.40, 3.30),
            [(8.80, -18.80, 0), (8.80, -16.78, 0), (3.52, -16.78, 0), (1.18, -19.65, 0), (2.05, -21.05, 0)],
            "hull",
        )

        # (c) Compact backing crown behind the south wing of the tall Exit wall [8]->[9] (X = 46.05..46.65, Y = -21.05..-19.30).
        slab(kit, box_xy(46.05, 46.65, -21.05, -19.30), -1.20, 3.45, "hull", cut=1.5)

        # Transverse roof structural ribs + insulated domestic pipe headers atop the North & NW/NE roof aprons.
        for rx in np.arange(19.6, 44.4, 2.40):
            path_bar(kit, box_xy(-0.08, 0.08, 0.0, 0.18), [(float(rx), -1.45, 3.44), (float(rx), 2.50, 3.44)], "curb")
        for a, b in ((BOUNDARY[3], BOUNDARY[4]), (BOUNDARY[5], BOUNDARY[6])):
            L = math.dist(a, b)
            with on_wall(kit, a, b):
                for at in (0.45, L * 0.5, L - 0.45):
                    path_bar(kit, box_xy(-0.08, 0.08, 0.0, 0.18), [(at, 0.36, 3.44), (at, 2.75, 3.44)], "curb")
        for ry in np.arange(-17.8, -4.0, 2.40):
            path_bar(kit, box_xy(-0.08, 0.08, 0.0, 0.18), [(16.05, float(ry), 3.44), (18.96, float(ry), 3.44)], "curb")
        for ry in np.arange(-12.6, -4.0, 2.40):
            path_bar(kit, box_xy(-0.08, 0.08, 0.0, 0.18), [(44.80, float(ry), 3.44), (48.30, float(ry), 3.44)], "curb")
        for py, pz, pr, fin in ((0.15, 3.56, 0.11, "steel"), (1.10, 3.54, 0.095, "curb"), (1.95, 3.52, 0.08, "steel")):
            kit.sweep(round_bar(pr, n=8), [(18.6, py, pz), (44.4, py, pz)], chamfer=0, finish=fin, wear=0)
            for cx in np.arange(20.0, 44.0, 3.2):
                kit.plate(rect(0.08, pr * 2.5, 0.01), pr * 2.2, edge=0, finish="dark", at=(float(cx), py, pz - pr), wear=0)

        # -------------------------------------------------- 2. Stepped Lower-Deck Bays behind North, NW & NE Tall Walls
        # (a) North cabin stepped lower-deck terraces (strictly behind cabin block X = 15.8..52.2, Y = 2.35..6.80).
        slab(kit, box_xy(15.80, 48.60, 2.35, 4.65), 0.75, 1.25, "hull", cut=2.4)
        slab(kit, box_xy(12.00, 52.40, 4.45, 7.00), -0.95, -0.45, "hull", cut=2.6)
        for rx in np.arange(16.8, 48.2, 2.60):
            path_bar(kit, box_xy(-0.10, 0.10, 0.75, 1.40), [(float(rx), 2.38, 0), (float(rx), 4.62, 0)], "curb")
        for rx in np.arange(13.0, 51.8, 2.60):
            path_bar(kit, box_xy(-0.10, 0.10, -0.95, -0.30), [(float(rx), 4.48, 0), (float(rx), 6.95, 0)], "hull")
        kit.sweep(round_bar(0.11, n=8), [(16.0, 3.40, 1.42), (48.4, 3.40, 1.42)], chamfer=0, finish="steel", wear=0)
        kit.sweep(round_bar(0.10, n=8), [(12.2, 5.55, -0.26), (52.0, 5.55, -0.26)], chamfer=0, finish="curb", wear=0)

        # (b) Broad NW exterior courtyard bay (north of arrival gangway Y >= -15.42, west of Cabin 1 X <= 18.65).
        # Steps cleanly down westward from Cabin 1 (Z = 1.25 -> 0.10 -> -1.15) with zero floating northern arms!
        slab(kit, box_xy(11.80, 18.65, -15.42, 4.65), 0.75, 1.25, "hull", cut=2.4)
        slab(kit, box_xy(4.50, 12.10, -15.42, 6.95), -0.40, 0.08, "hull", cut=2.4)
        slab(kit, box_xy(-4.50, 4.80, -19.20, 6.95), -1.65, -1.15, "hull", cut=2.4)
        # Fill the compact terrace directly north of west_arrival_apron (Y = -16.75..-15.35, X = 1.0..8.92) at Z = -0.40..0.08.
        slab(kit, box_xy(1.05, 8.92, -16.85, -15.30), -0.40, 0.08, "hull", cut=2.0)
        for ry in np.arange(-14.6, 4.2, 2.50):
            path_bar(kit, box_xy(-0.10, 0.10, 0.75, 1.40), [(11.85, float(ry), 0), (18.60, float(ry), 0)], "curb")
        for ry in np.arange(-14.6, 6.5, 2.50):
            path_bar(kit, box_xy(-0.10, 0.10, -0.40, 0.22), [(4.55, float(ry), 0), (12.05, float(ry), 0)], "curb")
            path_bar(kit, box_xy(-0.10, 0.10, -1.65, -1.00), [(-4.35, float(ry), 0), (4.75, float(ry), 0)], "hull")
        for px, pz, pr, fin in ((14.2, 1.42, 0.115, "steel"), (12.6, 1.40, 0.095, "curb"), (8.4, 0.24, 0.11, "steel"), (1.8, -0.98, 0.10, "curb")):
            y_top = 4.55 if px > 11.5 else 6.80
            kit.sweep(round_bar(pr, n=8), [(px, -15.35, pz), (px, y_top, pz)], chamfer=0, finish=fin, wear=0)

        # (c) Broad NE / East exterior hull bays (notched cleanly around the X = 45.75 airlock cheek and exit vestibule!).
        ne_east_bay = [
            (44.80, -13.00), (46.18, -13.00), (46.18, -15.05),
            (52.40, -15.05), (52.40, 4.65), (44.80, 4.65),
        ]
        slab(kit, ne_east_bay, 0.70, 1.15, "hull", cut=2.2)
        for ry in np.arange(-14.2, 4.2, 2.50):
            path_bar(kit, box_xy(-0.10, 0.10, 0.70, 1.30), [(48.10, float(ry), 0), (52.30, float(ry), 0)], "curb")
        kit.sweep(round_bar(0.11, n=8), [(49.6, -15.00, 1.30), (49.6, 4.55, 1.30)], chamfer=0, finish="steel", wear=0)
        # Far-east deep backing strictly east of X = 48.72 behind the exit vestibule.
        slab(kit, box_xy(48.72, 52.40, -21.25, -14.95), -2.40, -1.85, "hull", cut=2.2)
        for ry in (-19.8, -17.2, -15.4):
            path_bar(kit, box_xy(-0.10, 0.10, -2.40, -1.68), [(48.75, ry, 0), (52.30, ry, 0)], "curb")

        # -------------------------------------------------- 3. West Flank Exterior Hull (X = -4.5..2.1, Y = -35.8..-18.8)
        # Keep baggage_hoist shaft bay (X = -0.95..0.875, Y = -26.22..-24.40) cleanly open!
        slab(kit, box_xy(-0.90, 2.12, -34.20, -28.20), -1.45, -0.95, "hull", cut=2.0)
        slab(kit, box_xy(-0.90, 2.12, -22.42, -18.80), -1.45, -0.95, "hull", cut=2.0)
        slab(kit, box_xy(-2.65, -0.90, -37.80, -18.80), -1.65, -1.15, "hull", cut=2.4)
        slab(kit, box_xy(-4.50, -2.55, -37.80, -18.80), -2.75, -2.20, "hull", cut=2.4)
        west_rib_ys = [-19.5, -21.9, -24.30, -26.30, -28.5, -30.5]
        for ry in west_rib_ys:
            in_alcove = (-28.0 <= ry <= -22.6)
            x_start = 0.44 if in_alcove else 2.08
            prof = _stepped_rib_profile(0.0, x_start - (-4.40), top_z=-0.38)
            with kit.placed(at=(x_start, ry, 0.0), turn=90.0):
                silhouette(kit, prof, 0.0, 0.20, "hull", 0)
                silhouette(kit, [(0.0, -0.36), (1.30, -0.36), (1.30, -0.48), (0.0, -0.48)], 0.0, 0.14, "curb", 0)
        for px, pz, pr, fin in ((-1.30, -0.78, 0.11, "steel"), (-2.15, -1.00, 0.095, "curb"), (-3.25, -2.02, 0.09, "steel")):
            kit.sweep(round_bar(pr, n=8), [(px, -37.4, pz), (px, -18.9, pz)], chamfer=0, finish=fin, wear=0)

        # -------------------------------------------------- 4. South Shore Exterior Hull (BOUNDARY[14..20])
        south_shore = [BOUNDARY[14], BOUNDARY[15], BOUNDARY[16], BOUNDARY[17], BOUNDARY[18], BOUNDARY[19], BOUNDARY[20]]
        skin_s = [
            (0.38, -0.85), (1.35, -0.85), (1.35, -1.75), (2.45, -1.75),
            (2.45, -2.75), (3.85, -2.75), (3.85, -3.05), (2.25, -3.05),
            (2.25, -2.00), (1.15, -2.00), (1.15, -1.10), (0.38, -1.10),
        ]
        s_sheet = shapes.sweep(outline(skin_s, 0), [(*p, 0) for p in south_shore], chamfer=0)
        for f in s_sheet.faces:
            f.smooth = 0
        kit.add(s_sheet, finish="hull", cut=2.6, wear=0)
        slab(kit, box_xy(-4.5, 25.2, -37.8, -33.85), -2.85, -2.40, "hull", cut=2.6)

        rib_s = _stepped_rib_profile(0.38, 3.65, top_z=-0.35)
        for a, b in zip(south_shore, south_shore[1:]):
            L = math.dist(a, b)
            if L < 1.8:
                continue
            with on_wall(kit, a, b):
                for at in stations(L, 2.35, margin=0.35):
                    silhouette(kit, rib_s, at, 0.18, "curb", 0)
        for out, z, r, fin in ((0.85, -0.52, 0.105, "steel"), (1.75, -1.42, 0.09, "curb")):
            kit.sweep(
                round_bar(r, n=8), [(*p, z) for p in offset_polyline(south_shore, out)],
                bend=0.22, chamfer=0, finish=fin, wear=0,
            )

        # -------------------------------------------------- 5. South-East Diagonal Setback & East Lower Flank
        # Strictly keeps steward_duct (X=30.25..32.00, Y=-27.00..-25.625) and exit vestibule (Y=-19.25..-15.10) clear!
        se_mid_poly = [
            (24.15, -32.85), (28.45, -26.05), (30.22, -26.05), (30.22, -26.98),
            (32.02, -26.98), (32.02, -26.05), (42.05, -26.05), (44.80, -23.95),
            (44.80, -20.95), (48.60, -20.95), (48.60, -32.85),
        ]
        slab(kit, se_mid_poly, -1.35, -0.82, "hull", cut=2.6)
        # Outer stepped SE & far-east lower bay plate closing out to X = 52.4, Y = -37.8.
        se_deep_poly = [
            (24.15, -32.60), (48.40, -32.60), (48.40, -20.95),
            (52.40, -20.95), (52.40, -37.80), (24.15, -37.80),
        ]
        slab(kit, se_deep_poly, -2.55, -2.02, "hull", cut=2.8)

        # Stepped structural ship hull ribs radiating out from BOUNDARY[10..14].
        se_segs = [(BOUNDARY[10], BOUNDARY[11]), (BOUNDARY[11], BOUNDARY[12]), (BOUNDARY[12], BOUNDARY[13]), (BOUNDARY[13], BOUNDARY[14])]
        rib_se = _stepped_rib_profile(0.38, 3.65, top_z=-0.38)
        for seg_idx, (a, b) in enumerate(se_segs):
            L = math.dist(a, b)
            with on_wall(kit, a, b):
                for at in stations(L, 2.40, margin=0.35):
                    t = at / max(L, 1e-6)
                    wx = a[0] + (b[0] - a[0]) * t
                    if seg_idx == 2 and (H_SD_X0 - 0.25 < wx < H_SD_X1 + 0.25):
                        continue
                    silhouette(kit, rib_se, at, 0.20, "curb", 0)

        # Grounded transverse structural girders stepping cleanly with the two SE deck tiers (mid & deep).
        for gx in np.arange(26.8, 48.2, 3.00):
            y_top = -27.05 if gx > 29.0 else -29.80
            path_bar(kit, box_xy(-0.10, 0.10, -1.35, -0.68), [(float(gx), -32.80, 0), (float(gx), y_top, 0)], "curb")
            path_bar(kit, box_xy(-0.10, 0.10, -2.55, -1.86), [(float(gx), -37.50, 0), (float(gx), -32.65, 0)], "hull")
        for py, pz, pr, fin in ((-27.55, -0.62, 0.11, "steel"), (-29.80, -0.66, 0.095, "curb"), (-34.60, -1.82, 0.10, "steel")):
            x_left = 26.0 if py < -29.0 else 32.15
            x_right = 48.4 if py > -32.5 else 52.0
            kit.sweep(round_bar(pr, n=8), [(x_left, py, pz), (x_right, py, pz)], chamfer=0, finish=fin, wear=0)
        for px, pz, pr, fin in ((45.40, -0.60, 0.11, "steel"), (46.85, -0.64, 0.095, "curb")):
            kit.sweep(round_bar(pr, n=8), [(px, -32.75, pz), (px, -21.05, pz)], chamfer=0, finish=fin, wear=0)

        # The cabin heating loop folds down behind the exit pressure box.
        # Both headers are below the vestibule and stop inside the end caps.
        for px, radius, finish in ((49.67, .302, "curb"), (50.73, .41, "jade")):
            kit.sweep(round_bar(radius, n=12), [(px, -14.91, .871), (px, -15.48, .871),
                      (px, -15.48, -.637), (px, -20.15, -.637), (px, -20.15, -2.218)],
                      bend=.31, finish=finish, chamfer=0)
            for py in (-16.35, -18.38, -19.55):
                kit.drum(radius+.076, .197, n=12, turn=(90, 0, 0),
                         at=(px, py, -.637), finish="steel")
        for py in (-16.35, -19.55):
            slab(kit, box_xy(49.06, 51.49, py-.203, py+.203), -1.917, -.79, "hull")
        slab(kit, box_xy(49.04, 51.55, -20.52, -19.87), -2.03, -1.19, "curb")

    # Smooth distance fade into ABYSS so exterior structure frames the room with depth without competing with combat.
    darken(made, lambda p: np.interp(from_room(p), [0.35, 1.8, 4.8], [0.36, 0.63, 0.84]))


# ------------------------------------------------------------------ entry point

def build(kit):
    public_tall_walls(kit)
    cabin_tall_walls(kit)
    low_cutaway_walls(kit)
    hatches(kit)
    exterior_hull(kit)
    _side_services(kit)
