"""The three outer-wall enemy breach entrances for Passenger vault.

(`'stripped rack'` on the Central Bridge north lip is already built in `chasm.py`.)

Each opening reads as a dangerous physical breach into dark ship structure BEFORE anything
emerges:
1. `'west plenum'`   (0.625, -25.625, faces +X): cryo-return plenum housing with pried-up
   louver blades, dark descending duct throat, and ribbed brood resin creeping onto the deck.
2. `'suture cut'`    (32.5, -29.875, faces -X): diagonal surgical breach through the East
   lower cutaway wall layers with peeled slate flaps, snapped resin sutures, and deck tongue.
3. `'return grille'` (6.875, -2.5, faces -Y): 0.48 m insulated cryo-air return trunk
   sweeping down the tall NW wall into a cast plenum hood, with its bent grille shoved aside
   and brood resin gripping the sill.

World space: X east, Y north, Z up, deck at Z = 0. All deck-touching solids socket to
Z = -0.015 m with zero coplanar faces, 0 non-manifold edges, and 0 inverted faces.
"""

import math
import sys
from pathlib import Path

import numpy as np
from mathutils import Matrix

_PARTS = str(Path(__file__).resolve().parent)
if _PARTS not in sys.path:
    sys.path.insert(0, _PARTS)

from kit import shapes, surface  # noqa: E402
from kit.shapes import EDGE, MAIN, Face, Shape, outline, rect, round_bar  # noqa: E402
from shared import ABYSS, HATCHES, bar, box, darken  # noqa: E402

DECK_SOCKET = -0.015
SLIDE = math.cos(math.radians(54)) / math.sin(math.radians(54))
BLACK = np.array([0.0014, 0.0022, 0.0038])


# ------------------------------------------------------------------------------ shared organic & relief helpers

def relief(top, tris, base=DECK_SOCKET):
    """Closed manifold solid from its upper skin: upright border walls and flat underside at `base`.

    `tris` run counter-clockwise seen from above.
    """
    top = np.asarray(top, float)
    used = np.unique(np.array(tris).ravel())
    index = np.full(len(top), -1)
    index[used] = np.arange(len(used))
    top, tris, n = top[used], index[np.array(tris)], len(used)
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
    faces.append(Face([[i + n for i in l[::-1]] for l in loops]))
    return Shape(np.concatenate([top, low]), faces)


def sheet(grid, thick, smooth=None):
    """Closed bent metal plate. `grid` holds (m, k, 3) points; grows away from their normal."""
    g = np.asarray(grid, float)
    m, k = g.shape[:2]
    guide = g if smooth is None else np.asarray(smooth, float)
    nrm = np.cross(np.gradient(guide, axis=0), np.gradient(guide, axis=1))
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


def flesh(lines, x, y, melt=0.035):
    """Signed depth inside organic resin lobes (metres, negative outside)."""
    total = 0
    for line in lines:
        for (x0, y0, r0), (x1, y1, r1) in zip(line, line[1:]):
            denom = max((x1 - x0) ** 2 + (y1 - y0) ** 2, 1e-9)
            t = np.clip(((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / denom, 0, 1)
            gap = np.hypot(x - x0 - t * (x1 - x0), y - y0 - t * (y1 - y0)) - (r0 + t * (r1 - r0))
            total = total + np.exp(np.clip(-gap / melt, -60, 60))
    return melt * np.log(np.maximum(total, 1e-26))


def resin(kit, lines, ground=lambda x, y: 0 * x, cell=0.068, thick=0.044, ribs=None, base=DECK_SOCKET):
    """Closed manifold low-profile organic brood resin skin socketed to `base`."""
    pts = np.array([p for l in lines for p in l])
    r = pts[:, 2].max() + 0.1
    xs = np.arange(pts[:, 0].min() - r, pts[:, 0].max() + r + cell, cell)
    ys = np.arange(pts[:, 1].min() - r, pts[:, 1].max() + r + cell, cell)
    x, y = np.meshgrid(xs, ys, indexing="ij")
    f = flesh(lines, x, y)
    h = 1e-3
    gx, gy = (flesh(lines, x + h, y) - f) / h, (flesh(lines, x, y + h) - f) / h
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

    v = np.array(verts)
    deep = np.clip(flesh(lines, v[:, 0], v[:, 1]), 0, None)
    round_ = np.sqrt(1 - (1 - np.clip(deep / 0.08, 0, 1)) ** 2)
    z = 0.015 + thick * round_ + 0.20 * np.clip(deep - 0.05, 0, 0.2)
    if ribs is not None:
        z = z + ribs(v[:, 0], v[:, 1]) * round_
    z_world = np.maximum(ground(v[:, 0], v[:, 1]) + z, base + 0.022)
    skin = kit.add(relief(np.column_stack([v, z_world]), tris, base=base), finish="resin", wear=0)
    surface.tint(skin, 0x220B12, lambda p: 0.26 + 0.52 * surface.noise(p, 3.6, 7))
    return skin


def strand(kit, points, radii, n=6):
    """One pulled tendon rope of oxblood brood resin, thick where it grips and thin where it hangs."""
    route = shapes._catmull(np.column_stack([points, radii]), 2)
    piece = kit.add(shapes._tube(route[:, :3], route[:, 3], n), finish="resin", wear=0)
    surface.tint(piece, 0x220B12, lambda p: 0.26 + 0.52 * surface.noise(p, 3.6, 7))
    return piece


def breath(kit, at, wide, deep, z):
    """Subtle recessed brood ember sliver far down inside a dark duct throat."""
    a = np.radians(np.linspace(200, 340, 9)[::-1])
    out = np.column_stack([at[0] + wide * np.cos(a), at[1] - deep * np.sin(a)])
    inside = np.column_stack([at[0] + wide * 0.90 * np.cos(a), at[1] - deep * 0.72 * np.sin(a)])
    n = len(a)
    verts = np.column_stack([np.concatenate([out, inside]), np.full(2 * n, z)])
    tris = []
    for i in range(n - 1):
        for t in ((i, i + 1, n + i + 1), (i, n + i + 1, n + i)):
            p, q, r = verts[list(t)][:, :2]
            tris.append(t if (q - p)[0] * (r - p)[1] - (q - p)[1] * (r - p)[0] > 0 else t[::-1])
    kit.add(relief(verts, tris, base=z - 0.014), finish="brood", wear=0)


# ------------------------------------------------------------------------------ 1. 'west plenum'

def west_plenum(kit):
    """Cryo-return plenum breach on West cutaway wall (`X = 0.625, Y = -26.45 .. -24.80`, faces +X).

    Extends west outside the room (`X = 0.00 .. 0.625`) with cutaway wall end-caps, heavy
    cast petrol/dark plenum housing, a darkened descending duct throat + faint brood ember,
    steel/primer louver blades pried upward and wedged open from within, and low-profile
    ribbed brood resin gripping the frame and creeping ~0.35 m east onto the deck.
    """
    wx, yc = HATCHES["west_plenum"]  # (0.625, -25.625)
    ys, yn = -26.45, -24.80          # 1.65 m wall opening
    wall_top = 1.04

    # 1. Cutaway wall ends & outer heavy cast petrol/dark plenum housing (`X = 0.00 .. 0.65`)
    # Cutaway layered cheeks at south & north ends of the opening so they stitch into walls.py
    wall_layers = [
        (0.56, 0.625, wall_top, "slate"),
        (0.35, 0.57, wall_top - 0.09, "pad"),
        (0.24, 0.36, wall_top - 0.24, "hull"),
        (0.16, 0.26, wall_top, "dark"),
    ]
    for x0, x1, top, fin in wall_layers:
        for y0, y1 in ((ys - 0.03, ys + 0.12), (yn - 0.12, yn + 0.03)):
            bar(kit, [(y0, DECK_SOCKET), (y1, DECK_SOCKET), (y1, top), (y0, top)],
                (x0, 0, 0), (x1, 0, 0), fin, wear=0.35)

    # Heavy petrol outer plenum duct box extending west outside the room (X = 0.00 .. 0.64)
    # South & north heavy cast side walls + thick petrol flanged bezel around the room mouth
    with kit.collect() as plenum_cut:
        for y0, y1 in ((ys + 0.02, ys + 0.17), (yn - 0.17, yn - 0.02)):
            kit.plate(rect(0.66, y1 - y0, 0.014), wall_top - DECK_SOCKET + 0.01, edge=0.014,
                      finish="petrol", at=(0.33, 0.5 * (y0 + y1), DECK_SOCKET), wear=0.55)
        # Top cutaway petrol perimeter rim framing an OPEN pitch-black cutaway duct shaft visible from 54 deg!
        kit.plate(
            rect(0.70, yn - ys + 0.02, 0.018), 0.095,
            holes=[rect(0.42, yn - ys - 0.38, 0.02, -0.02, 0.0)],
            edge=0.014, finish="petrol", at=(0.35, yc, 0.96), wear=0.35,
        )
        # Recessed dark cutaway outer back wall of the plenum housing (X = 0.00 .. 0.12)
        kit.plate(rect(0.12, yn - ys - 0.04, 0.012), wall_top - DECK_SOCKET + 0.01, edge=0.012,
                  finish="hull", at=(0.04, yc, DECK_SOCKET), wear=0.3)
    darken(plenum_cut, lambda p: 0.76 * np.clip((p[:, 2] - 0.80) / 0.24, 0.0, 1.0), to=ABYSS)
    # Cast dark inner collar jambs framing the mouth (X = 0.56 .. 0.70)
    for y_j in (ys + 0.14, yn - 0.14):
        kit.plate(rect(0.15, 0.12, 0.012), wall_top - DECK_SOCKET + 0.02, edge=0.010,
                  finish="dark", at=(0.625, y_j, DECK_SOCKET), wear=0.45)
    # Lower cast dark threshold sill at the mouth (Z = -0.015 .. 0.075 m)
    kit.plate(rect(0.18, yn - ys - 0.12, 0.015), 0.090, edge=0.012,
              finish="dark", at=(0.61, yc, DECK_SOCKET), wear=0.55)

    # 2. Dark descending duct throat (`shared.darken` into ABYSS + faint deep `brood` ember sliver)
    with kit.collect() as throat:
        # Pitch-black rear plenum back-plate (X = 0.07 .. 0.13)
        kit.plate(rect(0.06, yn - ys - 0.28, 0), 0.96, edge=0,
                  finish="rubber", at=(0.10, yc, DECK_SOCKET), wear=0)
        # Inner dark south & north shaft liners so the open cutaway throat reads abyssal from above!
        for ly in (ys + 0.19, yn - 0.19):
            kit.plate(rect(0.46, 0.036, 0), 0.95, edge=0, finish="dark", at=(0.34, ly, DECK_SOCKET), wear=0)
        # Stepped descending dark duct throat floor (X = 0.12 .. 0.59, Y = ys+0.16 .. yn-0.16)
        xs_t = np.linspace(0.12, 0.59, 9)
        ys_t = np.linspace(ys + 0.16, yn - 0.16, 7)
        verts_t, tris_t = [], []
        ny_t = len(ys_t)
        for i, xt in enumerate(xs_t):
            # Subtle descending baffle ribs stepping down toward the west duct shaft
            rib = 0.014 if i in (2, 4, 6) else 0.0
            zt = 0.018 + 0.045 * ((xt - 0.12) / 0.47) + rib
            for yt in ys_t:
                verts_t.append((xt, yt, zt))
        for i in range(len(xs_t) - 1):
            for j in range(ny_t - 1):
                a, b, c, d = i * ny_t + j, (i + 1) * ny_t + j, (i + 1) * ny_t + j + 1, i * ny_t + j + 1
                tris_t += [(a, b, c), (a, c, d)]
        kit.add(relief(verts_t, tris_t, base=DECK_SOCKET), finish="primer", wear=0, cut=0.25)
        # Two recessed dark vertical air-turning vanes deep inside the west throat
        for vy in (yc - 0.34, yc + 0.34):
            kit.plate(rect(0.32, 0.036, 0), 0.88, edge=0, finish="dark", at=(0.28, vy, 0.02), wear=0)
    darken(throat, lambda p: np.interp(p[:, 0], [0.10, 0.34, 0.56, 0.68], [0.99, 0.88, 0.58, 0.18]), to=ABYSS)

    # Faint recessed `brood` ember sliver deep inside the west plenum throat
    kit.sweep(outline([(yc - 0.22, 0.10), (yc + 0.20, 0.09), (yc + 0.14, 0.22), (yc - 0.16, 0.21)], 0),
              [(0.135, 0, 0), (0.150, 0, 0)], chamfer=0, finish="brood", wear=0)

    # 3. Heavy `steel` / `primer` louver blades pried upward and wedged open from within!
    def _louver_blade(z_base, pry_out, pry_up, twist_y, bow, finish="primer"):
        """Bent rectangular steel louver blade spanning the plenum width, pried east (+X) & up (+Z)."""
        us = np.linspace(-1.0, 1.0, 9)   # along Y (south -> north)
        vs = np.linspace(0.0, 1.0, 4)    # across blade chord (inner hinge -> outer lip)
        chord = 0.155
        half_len = 0.64
        grid = []
        for u in us:
            y = yc + u * half_len
            # Centre-south of blade is pried farthest outward and upward where creatures forced it!
            push = (0.35 + 0.65 * math.cos(0.5 * math.pi * max(-1.0, min(1.0, u + 0.15))))
            row = []
            for v in vs:
                bx = wx - 0.05 + v * (chord + pry_out * push)
                bz = z_base + v * (pry_up * push + twist_y * u) + bow * push * math.sin(math.pi * v)
                row.append((bx, y, bz))
            grid.append(row)
        piece = kit.add(sheet(np.array(grid), 0.022), finish=finish, detail="steel", wear=0.6)
        surface.tint(piece, 0x252D33, lambda p: 0.45 * np.clip((wx - p[:, 0]) / 0.18, 0, 1))

    # Top blade: buckled upward against the lintel
    _louver_blade(0.86, pry_out=0.06, pry_up=0.08, twist_y=-0.03, bow=0.02, finish="primer")
    # Second blade: sharply pried upward and outward (+X) into the room!
    _louver_blade(0.68, pry_out=0.16, pry_up=0.17, twist_y=-0.06, bow=0.04, finish="steel")
    # Third blade: violently bent upward & skewed toward north, leaving the centre-south mouth gaping!
    _louver_blade(0.49, pry_out=0.22, pry_up=0.23, twist_y=0.12, bow=0.05, finish="primer")
    # Bottom blade: snapped loose on the north side and twisted downward onto the south sill
    _louver_blade(0.16, pry_out=0.12, pry_up=-0.05, twist_y=0.11, bow=-0.02, finish="steel")

    # Sheared steel louver linkage bar dangling crookedly on the north jamb
    kit.sweep(round_bar(0.016, n=6),
              [(wx + 0.05, yn - 0.18, 0.94), (wx + 0.09, yn - 0.21, 0.62), (wx + 0.16, yn - 0.25, 0.34)],
              0.04, chamfer=0, finish="steel", wear=0.5)

    # 4. Low-profile ribbed oxblood `resin` grip pads creeping ~0.35 m east onto the deck (`X = 0.625 .. 0.98`)
    def _plenum_ground(x, y):
        # Smooth step over the 0.075 m dark sill at X = 0.52 .. 0.70 down onto Z = 0 deck
        return 0.072 * np.clip((0.70 - x) / 0.12, 0.0, 1.0) * np.clip((x - 0.48) / 0.06, 0.0, 1.0)

    def _plenum_ribs(x, y):
        # Organic longitudinal pull-ribs oriented east-west where creatures gripped the sill
        return 0.014 * np.sin(24.0 * y) ** 2 * np.clip((0.92 - x) / 0.30, 0.0, 1.0)

    resin(
        kit,
        [
            [(0.52, yc - 0.32, 0.08), (0.68, yc - 0.30, 0.12), (0.84, yc - 0.26, 0.10), (0.95, yc - 0.22, 0.06)],
            [(0.52, yc + 0.04, 0.09), (0.70, yc + 0.02, 0.13), (0.88, yc - 0.02, 0.10), (0.98, yc - 0.06, 0.055)],
            [(0.54, yc + 0.36, 0.075), (0.72, yc + 0.34, 0.10), (0.86, yc + 0.32, 0.075)],
            [(0.66, yc - 0.42, 0.07), (0.68, yc + 0.42, 0.085)],
        ],
        ground=_plenum_ground,
        cell=0.056,
        thick=0.040,
        ribs=_plenum_ribs,
        base=DECK_SOCKET,
    )

    # Pulled resin tendon strands anchoring the pried-up louvers to the upper plenum frame
    strand(kit, [(0.62, yc - 0.42, 0.96), (0.72, yc - 0.36, 0.88), (0.78, yc - 0.28, 0.72), (0.74, yc - 0.24, 0.56)],
           [0.024, 0.048, 0.036, 0.018])
    strand(kit, [(0.64, yc + 0.40, 0.96), (0.74, yc + 0.35, 0.85), (0.78, yc + 0.28, 0.68), (0.70, yc + 0.24, 0.50)],
           [0.022, 0.044, 0.032, 0.016])
    strand(kit, [(0.66, ys + 0.16, 0.52), (0.72, ys + 0.24, 0.36), (0.74, ys + 0.28, 0.14), (0.72, ys + 0.26, 0.02)],
           [0.020, 0.042, 0.034, 0.024])
    strand(kit, [(0.66, yn - 0.16, 0.64), (0.74, yn - 0.22, 0.42), (0.70, yn - 0.26, 0.18), (0.68, yn - 0.22, 0.02)],
           [0.020, 0.040, 0.030, 0.022])


# ------------------------------------------------------------------------------ 2. 'suture cut'

SUTURE_X = 32.50
SUTURE_SOUTH, SUTURE_NORTH = -30.75, -29.00
SUTURE_TOP = 1.04
SUTURE_LAYERS = [
    (0.00, 0.06, SUTURE_TOP, "slate"),
    (0.05, 0.27, SUTURE_TOP - 0.09, "pad"),
    (0.25, 0.36, SUTURE_TOP - 0.26, "hull"),
    (0.34, 0.42, SUTURE_TOP, "dark"),
]


def _suture_lips(z):
    """Y of the diagonal surgical cut's south and north edges at height z (slants south, gapes wide at top)."""
    z = np.asarray(z, float)
    wave = 0.024 * np.sin(5.8 * z)
    return -30.08 - 0.42 * z + wave, -29.52 - 0.08 * z + wave


def suture_cut(kit):
    """Diagonal surgical wall breach on East lower cutaway wall (`X = 32.50, Y = -30.75 .. -29.00`, faces -X).

    Adapted from Map 1's `stitched_cut` for Map 2's insulated slate/pad/hull/dark cutaway wall:
    peeled inner slate flaps rolling west into the room, pitch-black hull void with faint brood
    ember, snapped glossy oxblood resin suture strands, and a low rounded resin tongue creeping
    ~0.42 m west onto the deck.
    """
    # 1. Cutaway wall layers terminating along the diagonal surgical cut
    made = []
    for x0, x1, top, finish in SUTURE_LAYERS:
        zs = np.linspace(DECK_SOCKET, top, 6)
        south, north = _suture_lips(np.maximum(zs, 0.0))
        back = 0.032 if finish == "pad" else 0.0  # quilted insulation pulled back from the cut
        for pts in (
            [(SUTURE_SOUTH, DECK_SOCKET)] + [(y - back, z) for y, z in zip(south, zs)] + [(SUTURE_SOUTH, top)],
            [(y + back, z) for y, z in zip(north, zs)] + [(SUTURE_NORTH, top), (SUTURE_NORTH, DECK_SOCKET)],
        ):
            made.append(
                kit.sweep(outline(pts, 0), [(SUTURE_X + x0, 0, 0), (SUTURE_X + x1, 0, 0)],
                          chamfer=0, finish=finish, wear=0, cut=0.28)
            )
    surface.tint(
        [p for p in made if p.finish in ("pad", "slate")],
        0x020304,
        lambda p: 0.78 * (p[:, 2] > 0.82) * (p[:, 0] > SUTURE_X + 0.01),
    )
    surface.tint(
        made,
        0x050304,
        lambda p: np.interp(p[:, 2], [0.10, 0.88], [0.97, 0.35])
        * (p[:, 0] > SUTURE_X + 0.01)
        * (p[:, 1] > SUTURE_SOUTH + 0.01)
        * (p[:, 1] < SUTURE_NORTH - 0.01),
    )

    # Petrol wall handrail and dark skirting running in from both ends and ending at the peeled flaps
    for a, b in ((SUTURE_SOUTH, float(_suture_lips(0.80)[0]) - 0.12), (float(_suture_lips(0.80)[1]) + 0.14, SUTURE_NORTH)):
        if b > a + 0.04:
            kit.sweep(outline([(0.02, 0.74), (-0.05, 0.76), (-0.05, 0.88), (0.02, 0.90)], 0),
                      [(SUTURE_X, b, 0), (SUTURE_X, a, 0)], chamfer=0, finish="petrol", wear=0.35)
    for a, b in ((SUTURE_SOUTH, float(_suture_lips(0.0)[0]) - 0.18), (float(_suture_lips(0.0)[1]) + 0.18, SUTURE_NORTH)):
        if b > a + 0.04:
            kit.sweep(outline([(-0.025, DECK_SOCKET), (0.02, DECK_SOCKET), (0.02, 0.13), (-0.025, 0.13)], 0),
                      [(SUTURE_X, b, 0), (SUTURE_X, a, 0)], chamfer=0, finish="dark", wear=0.3)

    # Pitch-black hull void behind the surgical cut + faint recessed brood ember sliver
    dark_void = [
        kit.plate(rect(0.46, 1.38, 0), 0.032, edge=0, finish="rubber", wear=0,
                  at=(SUTURE_X + 0.24, -29.88, DECK_SOCKET)),
        kit.sweep(outline([(-30.52, DECK_SOCKET), (-29.36, DECK_SOCKET), (-29.46, 0.68), (-30.66, 0.68)], 0),
                  [(SUTURE_X + 0.41, 0, 0), (SUTURE_X + 0.46, 0, 0)], chamfer=0, finish="rubber", wear=0),
    ]
    surface.tint(dark_void, 0x030203, lambda p: 1.0 + 0 * p[:, 0])
    kit.sweep(outline([(-29.98, 0.08), (-29.78, 0.08), (-29.82, 0.24), (-29.96, 0.20)], 0),
              [(SUTURE_X + 0.37, 0, 0), (SUTURE_X + 0.385, 0, 0)], chamfer=0, finish="brood", wear=0)

    # 2. Peeled inner slate metal flaps curled west into the room (X < 32.50)
    for side, bow in ((0, 0.85), (1, 1.02)):
        zs = np.linspace(0.0, SUTURE_TOP, 7)
        roll = shapes._catmull([(0.28, 0.008), (0.15, -0.016), (0.03, -0.095), (0.03, -0.175), (0.095, -0.220)], 2)
        grid = []
        for z in zs:
            y = float(_suture_lips(z)[side])
            size = bow * (0.45 + 0.55 * math.sin(math.pi * min(1.0, 0.25 + 0.75 * (z / SUTURE_TOP)))) * (1.0 + 0.10 * math.sin(8.5 * z + side))
            grid.append([
                (SUTURE_X + (out * size if out < 0 else out), y + (1 if side else -1) * along, z * 0.995 + 0.004)
                for along, out in roll
            ])
        g = np.array(grid)
        flap = kit.add(sheet(g[:, ::-1] if side == 0 else g, 0.015), finish="slate", detail="primer", wear=0.55)
        surface.tint(flap, 0x261C1E, lambda p: 0.55 * np.clip((SUTURE_X - 0.05 - p[:, 0]) / 0.15, 0, 1))

    # 3. Snapped glossy oxblood resin tendon strands across the top wall and peeled lips
    t_south, t_north = float(_suture_lips(SUTURE_TOP)[0]), float(_suture_lips(SUTURE_TOP)[1])
    for x, r, droop in ((SUTURE_X + 0.03, 0.044, 0.22), (SUTURE_X + 0.26, 0.038, 0.14)):
        strand(kit, [
            (x + 0.03, t_north + 0.30, SUTURE_TOP - 0.04),
            (x + 0.01, t_north + 0.14, SUTURE_TOP + 0.02),
            (x, t_north - 0.04, SUTURE_TOP - 0.01),
            (x - 0.03, t_north - 0.22, SUTURE_TOP - 0.03 - droop),
            (x - 0.04, t_north - 0.32, SUTURE_TOP - 0.22 - droop),
        ], [0.5 * r, 1.5 * r, 1.2 * r, 0.8 * r, 0.5 * r])
        strand(kit, [
            (x + 0.03, t_south - 0.22, SUTURE_TOP - 0.04),
            (x + 0.01, t_south - 0.08, SUTURE_TOP + 0.02),
            (x - 0.01, t_south + 0.06, SUTURE_TOP - 0.01),
            (x - 0.02, t_south + 0.17, SUTURE_TOP - 0.15),
        ], [0.6 * r, 1.5 * r, 1.1 * r, 0.6 * r])

    for z, r in ((0.64, 0.042), (0.31, 0.046)):
        s_y, n_y = (float(v) for v in _suture_lips(z))
        strand(kit, [
            (SUTURE_X - 0.03, s_y - 0.30, z + 0.06),
            (SUTURE_X - 0.09, s_y - 0.16, z + 0.05),
            (SUTURE_X - 0.21, s_y - 0.02, z + 0.02),
            (SUTURE_X - 0.27, s_y + 0.10, z - 0.10),
            (SUTURE_X - 0.27, s_y + 0.12, z - 0.21),
        ], [0.5 * r, 1.5 * r, 1.2 * r, 0.8 * r, 0.6 * r])
        strand(kit, [
            (SUTURE_X - 0.03, n_y + 0.32, z + 0.04),
            (SUTURE_X - 0.10, n_y + 0.16, z + 0.06),
            (SUTURE_X - 0.22, n_y, z + 0.02),
            (SUTURE_X - 0.25, n_y - 0.16, z - 0.10),
        ], [0.5 * r, 1.5 * r, 1.2 * r, 0.6 * r])

    # 4. Low rounded brood-resin tongue creeping ~0.42 m west onto the deck (`X = 32.72 -> 32.08`)
    resin(
        kit,
        [
            [(SUTURE_X + 0.22, -29.82, 0.10), (SUTURE_X - 0.04, -29.88, 0.14), (SUTURE_X - 0.26, -29.98, 0.13), (SUTURE_X - 0.42, -30.02, 0.09)],
            [(SUTURE_X + 0.02, -30.06, 0.08), (SUTURE_X - 0.20, -30.24, 0.10), (SUTURE_X - 0.32, -30.30, 0.075)],
            [(SUTURE_X + 0.02, -29.68, 0.075), (SUTURE_X - 0.20, -29.66, 0.095), (SUTURE_X - 0.30, -29.62, 0.07)],
        ],
        ground=lambda x, y: 0.09 * np.clip((x - (SUTURE_X - 0.25)) / 0.40, 0.0, 1.0),
        cell=0.060,
        thick=0.042,
        base=DECK_SOCKET,
    )


# ------------------------------------------------------------------------------ 3. 'return grille'

def return_grille(kit):
    """Cryo-air return trunk & cast plenum hood breach on NW full-height wall (`X = 6.875, Y = -2.5`, faces -Y).

    - 0.48 m-diameter insulated ceramic/primer return trunk emerges from the upper NW wall at
      `Z = 2.65 m` (`X = 5.35 -> 6.875, Y = -2.86`), turns 90 deg downward with swollen/split
      seam ribs and petrol wall straps into a cast petrol/dark return plenum hood
      (`X = 6.16 .. 7.59, Y = -2.92 .. -2.05, Z = -0.015 .. 1.50 m`).
    - Pitch-black throat drops into a darkened sub-deck perspective shaft (`relief` + `breath` ember).
    - Heavy cast primer/steel slotted return grille shoved aside at ~19 deg west of the mouth
      (`X ~ 5.88, Y ~ -3.02`) with bent louver bars, and ribbed brood resin gripping the lower sill.
    """
    cx, wy = HATCHES["return_grille"]  # (6.875, -2.50)
    x0, x1 = 6.16, 7.59                # hood spans wall opening X = 6.18 .. 7.57

    # 1. Heavy 0.48 m-diameter insulated cryo-air return trunk (`radius = 0.24 m`)
    trunk_y = -2.86
    trunk_z = 2.65
    trunk_r = 0.24
    with kit.collect() as trunk:
        # Short wall penetration stub & cast elbow junction cap at (5.35, -2.86, 2.65)
        kit.sweep(round_bar(trunk_r, n=16),
                  [(5.35, wy + 0.14, trunk_z), (5.35, trunk_y, trunk_z)],
                  chamfer=0, finish="ceramic", wear=0.3)
        kit.lathe([(0, -0.04), (0.33, -0.04), (0.33, 0.06), (0, 0.06)],
                  sides=16, r=0.010, finish="primer", at=(5.35, wy - 0.01, trunk_z), turn=(90, 0, 0), wear=0.45)
        # Cast primer elbow junction sphere-drum seamlessly uniting the wall stub and horizontal trunk
        elbow_prof = [(0, -0.275)] + shapes.arc(0, 0, 0.275, -82, 82, 8) + [(0, 0.275)]
        kit.lathe(elbow_prof, sides=16, r=0.006, finish="primer", at=(5.35, trunk_y, trunk_z), wear=0.4)
        # Main horizontal-to-vertical 90 deg cryo-air return trunk elbow (bend = 0.38 > 0.24 -> clean bend!)
        kit.sweep(round_bar(trunk_r, n=16),
                  [(5.35, trunk_y, trunk_z), (cx, trunk_y, trunk_z), (cx, trunk_y, 1.44)],
                  0.38, chamfer=0, finish="ceramic", wear=0.35)
        # Heavy primer clamp collar where the trunk seats into the top of the cast plenum hood
        kit.lathe([(0, 1.44), (0.32, 1.44), (0.32, 1.56), (0, 1.56)],
                  sides=16, r=0.012, finish="primer", at=(cx, trunk_y, 0), wear=0.5)
        # Swollen / split seam ribs along the vertical drop (`Z = 1.66 .. 2.28 m`) showing pressure strain!
        for sz, swell in ((1.72, 0.038), (1.96, 0.056), (2.20, 0.032)):
            kit.lathe([
                (trunk_r - 0.01, sz - 0.055),
                (trunk_r + swell, sz - 0.025),
                (trunk_r + swell, sz + 0.025),
                (trunk_r - 0.01, sz + 0.055),
            ], sides=16, r=0.008, finish="primer", at=(cx, trunk_y, 0), wear=0.55)
        # Dark split seam gash on the south-facing side of the swollen vertical trunk
        kit.plate(rect(0.055, 0.42, 0.012), 0.055, edge=0.006, finish="dark",
                  at=(cx - 0.04, trunk_y - trunk_r - 0.01, 1.96), turn=(90, 0, 8), wear=0.3)

    # Heavy petrol wall-mounting straps anchoring the trunk back into the NW wall (`Y = -2.50`)
    # Horizontal trunk strap at X = 5.98
    kit.lathe([(trunk_r - 0.01, -0.055), (trunk_r + 0.038, -0.055),
               (trunk_r + 0.038, 0.055), (trunk_r - 0.01, 0.055)],
              sides=16, r=0.006, finish="petrol", at=(5.98, trunk_y, trunk_z), turn=(0, 90, 0), wear=0.45)
    kit.plate(rect(0.14, 0.46, 0.015), 0.48, edge=0.012, finish="petrol",
              at=(5.98, -2.64, trunk_z - 0.24), wear=0.45)
    # Vertical trunk wall bracket strap at Z = 2.04
    kit.lathe([(trunk_r - 0.01, 2.00), (trunk_r + 0.042, 2.00),
               (trunk_r + 0.042, 2.10), (trunk_r - 0.01, 2.10)],
              sides=16, r=0.006, finish="petrol", at=(cx, trunk_y, 0), wear=0.45)
    kit.plate(rect(0.56, 0.42, 0.015), 0.14, edge=0.010, finish="petrol",
              at=(cx, -2.66, 1.98), wear=0.45)

    # Light cryogenic frost clinging to the cold upper elbow & seam flanges
    surface.frost(trunk, points=[(cx, trunk_y, trunk_z), (5.95, trunk_y, trunk_z)],
                  radius=0.85, up_bias=0.55, amount=0.55)
    # Small dried resin ooze bulging out of the split trunk seam
    strand(kit, [(cx - 0.04, trunk_y - trunk_r - 0.02, 2.12),
                 (cx - 0.06, trunk_y - trunk_r - 0.04, 1.94),
                 (cx - 0.03, trunk_y - trunk_r - 0.03, 1.76)],
           [0.016, 0.038, 0.018])

    # 2. Heavy cast `petrol` / `dark` return plenum hood (`X = 6.16 .. 7.59, Y = -2.92 .. -2.05, Z = -0.015 .. 1.50 m`)
    # Side cheeks framing the 1.39 m wall opening (X = 6.16..6.32 and 7.43..7.59)
    cheek_yz = [
        (-2.92, DECK_SOCKET), (-2.05, DECK_SOCKET), (-2.05, 1.50),
        (-2.82, 1.50), (-2.94, 1.32), (-2.94, 0.12),
    ]
    for sx0, sx1 in ((x0, x0 + 0.16), (x1 - 0.16, x1)):
        kit.sweep(outline(cheek_yz, 0.018), [(sx0, 0, 0), (sx1, 0, 0)],
                  chamfer=0.014, finish="petrol", wear=0.55)
    # Heavy stepped top hood cowl connecting trunk to the wall opening (Z = 1.30 .. 1.50 m)
    hood_yz = [
        (-2.95, 1.30), (-2.05, 1.30), (-2.05, 1.50),
        (-2.54, 1.50), (-2.95, 1.42),
    ]
    kit.sweep(outline(hood_yz, 0.016), [(x0, 0, 0), (x1, 0, 0)],
              chamfer=0.016, finish="petrol", wear=0.55)
    # Dark flanged mouth brow trim & recessed cast lower threshold sill (Z = -0.015 .. 0.082 m)
    kit.plate(rect(x1 - x0 - 0.06, 0.14, 0.012), 0.10, edge=0.010,
              finish="dark", at=(cx, -2.89, 1.24), wear=0.45)
    kit.plate(rect(x1 - x0 - 0.04, 0.44, 0.014), 0.095, edge=0.012,
              finish="dark", at=(cx, -2.74, DECK_SOCKET), wear=0.55)
    # Torn steel hinge knuckles on the west cheek where the return grille was wrenched off
    for hz in (0.34, 1.04):
        kit.plate(rect(0.09, 0.12, 0.015), 0.085, edge=0.008, finish="steel",
                  at=(x0 + 0.12, -2.95, hz), wear=0.6)

    # 3. Pitch-black duct throat & sub-deck perspective shaft (`relief` + faint `brood` ember)
    with kit.collect() as throat:
        # Pitch-black rear plenum back wall (`Y = -2.12 .. -2.05`)
        kit.plate(rect(1.22, 0.08, 0), 1.36, edge=0, finish="rubber", at=(cx, -2.09, DECK_SOCKET), wear=0)
        # Perspective sub-deck shaft relief inside the mouth (`X = 6.30 .. 7.45, Y = -2.84 .. -2.14`)
        # Camera looks north (+Y) and down at 54 deg, so depth steps run north-to-south!
        xs_s = np.linspace(6.30, 7.45, 9)
        ys_s = np.linspace(-2.14, -2.84, 11)
        verts_s, tris_s = [], []
        nx_s = len(xs_s)
        for i, ys_i in enumerate(ys_s):
            d = (-2.14 - ys_i) / SLIDE  # apparent depth along sightline
            rib = 0.014 if i in (2, 5, 8) else 0.0
            zs_i = 0.042 - 0.016 * min(d, 1.0) + rib
            for xs_j in xs_s:
                verts_s.append((xs_j, ys_i, zs_i))
        for i in range(len(ys_s) - 1):
            for j in range(nx_s - 1):
                a, b, c, d_idx = i * nx_s + j, (i + 1) * nx_s + j, (i + 1) * nx_s + j + 1, i * nx_s + j + 1
                # ys_s decreases as i increases, so (a, c, b) & (a, d, c) are CCW from above (+Z)!
                tris_s += [(a, b, c), (a, c, d_idx)]
        # Verify CCW winding: (b - a) = (0, -dy), (c - a) = (+dx, -dy) -> cross = (0)*(-dy) - (-dy)*(+dx) = +dx*dy > 0!
        kit.add(relief(verts_s, tris_s, base=DECK_SOCKET), finish="primer", wear=0)
        # Inner dark duct baffle ribs along the rear throat wall
        for bz in (0.34, 0.72, 1.08):
            kit.plate(rect(1.14, 0.24, 0), 0.048, edge=0, finish="dark", at=(cx, -2.26, bz), wear=0)

    darken(
        throat,
        lambda p: np.interp(p[:, 1], [-2.88, -2.70, -2.45, -2.10], [0.84, 0.94, 0.985, 0.998]),
        to=ABYSS,
    )
    # Faint recessed brood ember tucked deep against the rear duct wall
    kit.plate(rect(0.36, 0.022, 0), 0.09, edge=0, finish="brood", at=(cx, -2.16, 0.08), wear=0)

    # 4. Heavy cast `primer` / `steel` slotted return grille shoved aside at ~19 deg west of the mouth!
    # Positioned around (5.76, -3.02), staying cleanly clear of the NW chamfer wall (which is at X ~ 4.60 at Y = -3.02)
    gw, gh, gthick = 1.24, 1.08, 0.068
    # Stand the grille up, rotate ~19 deg around Z, and lean it 16 deg back against the NW wall,
    # socketed slightly into the deck at its lower edge so it sits solidly without hovering!
    grille_rot = (
        Matrix.Rotation(math.radians(-19), 4, "Z")
        @ Matrix.Rotation(math.radians(74), 4, "X")
    )
    with kit.placed(at=(5.74, -3.00, 0.51), turn=grille_rot):
        # Outer cast primer perimeter frame with central rectangular louver cutout
        kit.plate(
            rect(gw, gh, 0.045), gthick,
            holes=[rect(gw - 0.22, gh - 0.22, 0.025)],
            edge=0.012, finish="primer", at=(0, 0, -gthick / 2), wear=0.65,
        )
        # Seven heavy bare-steel horizontal slotted louver bars (middle-bottom 3 visibly bowed/bent outward!)
        for k in range(7):
            by = -gh / 2 + 0.18 + k * ((gh - 0.36) / 6.0)
            bend = {1: (0.11, 0.04), 2: (0.16, -0.03), 3: (0.09, 0.02)}.get(k, (0.0, 0.0))
            half_span = gw / 2 - 0.09
            if any(bend):
                bar_pts = shapes._catmull([
                    (-half_span, by, 0.0),
                    (-0.45 * half_span, by + 0.35 * bend[1], 0.35 * bend[0]),
                    (0.05 * half_span, by + bend[1], bend[0]),
                    (0.55 * half_span, by + 0.35 * bend[1], 0.30 * bend[0]),
                    (half_span, by, 0.0),
                ], 2)
                kit.sweep(outline(box(0.044, 0.028), 0), bar_pts, 0.0, chamfer=0, finish="steel", wear=0.6)
            else:
                bar(kit, box(0.044, 0.028), (-half_span, by, 0.0), (half_span, by, 0.0), "steel", wear=0.55)
        # Central vertical steel stiffener bar (snapped/bent in the middle where creatures kicked out!)
        kit.sweep(outline(box(0.034, 0.032), 0),
                  [(0.0, -gh / 2 + 0.10, 0.0), (0.04, -0.14, 0.13), (0.0, gh / 2 - 0.10, 0.0)],
                  0.06, chamfer=0, finish="steel", wear=0.6)

    # 5. Ribbed brood `resin` claw-anchors gripping the lower sill & creeping south onto the deck
    def _grille_ground(x, y):
        # Smooth rise over the 0.08 m cast threshold sill (`Y = -2.96 .. -2.52`) down to Z = 0 deck
        return 0.076 * np.clip((y + 2.98) / 0.10, 0.0, 1.0)

    def _grille_ribs(x, y):
        return 0.015 * np.sin(22.0 * x) ** 2 * np.clip((y + 3.35) / 0.38, 0.0, 1.0)

    resin(
        kit,
        [
            [(cx - 0.42, -2.68, 0.08), (cx - 0.44, -2.92, 0.12), (cx - 0.48, -3.16, 0.10), (cx - 0.50, -3.32, 0.06)],
            [(cx - 0.08, -2.68, 0.09), (cx - 0.06, -2.96, 0.13), (cx - 0.02, -3.22, 0.10), (cx + 0.02, -3.38, 0.055)],
            [(cx + 0.34, -2.68, 0.085), (cx + 0.38, -2.94, 0.11), (cx + 0.42, -3.18, 0.08)],
            [(cx - 0.54, -2.92, 0.075), (cx + 0.48, -2.92, 0.085)],
        ],
        ground=_grille_ground,
        cell=0.058,
        thick=0.042,
        ribs=_grille_ribs,
        base=DECK_SOCKET,
    )

    # Pulled resin tendon strands gripping the broken west hinge cheek & hood mouth corners
    strand(kit, [(x0 + 0.14, -2.92, 0.62), (x0 + 0.18, -2.98, 0.42), (x0 + 0.22, -3.02, 0.20), (x0 + 0.24, -3.00, 0.02)],
           [0.020, 0.044, 0.036, 0.022])
    strand(kit, [(x1 - 0.14, -2.92, 0.54), (x1 - 0.18, -2.98, 0.34), (x1 - 0.20, -3.00, 0.14), (x1 - 0.22, -2.96, 0.02)],
           [0.018, 0.040, 0.032, 0.020])
    strand(kit, [(x0 + 0.14, -2.90, 1.24), (x0 + 0.22, -2.95, 1.12), (x0 + 0.28, -2.92, 0.94)],
           [0.022, 0.040, 0.018])


# ------------------------------------------------------------------------------ assembly

def build(kit):
    west_plenum(kit)
    suture_cut(kit)
    return_grille(kit)
