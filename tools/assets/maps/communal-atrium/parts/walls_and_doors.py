"""16-sided circular botanical conservatory rotunda walls, louvered warm-dusk horizon coves,
working north security airlock exit, closed west arrival portal, four distinct forced-entry
enemy hatches, the AI's Eye, and curved exterior conservatory pressure-hull framing for
Map 4: Communal atrium (`communal-atrium`).

Space: Blender metres, Z up, walkable deck at Z = 0, +X east, +Y north.
Walking clockwise around `shared.BOUNDARY`, `on_wall(kit, a, b)` places local +X along the
edge (`0..L`), local +Y outward away from walkable deck, and local +Z up.

Groups exported with exact pivots:
  - `static`     : rotunda walls, pilasters, recessed botanical planters, frames, hatches,
                   west arrival portal, airlock vestibule & exterior conservatory hull ribs
  - `dusk-cove`  : recessed warm-dusk horizon light emitter panels (`pivot=(21.25, -6.0, 2.82)`)
  - `door-left`  : west sliding airlock leaf (`X = 19.83..21.25`, slides `-1.35 m` along `-X`)
  - `door-right` : east sliding airlock leaf (`X = 21.25..22.67`, slides `+1.35 m` along `+X`)
  - `door-lamp`  : sloped 45-deg lintel status lens at `(21.25, -1.74, 3.08)` (red -> green)
  - `exit-lamp`  : twin cantilevered hooded threshold lamp lenses at `X = 20.35, 22.15, Y = -1.92, Z = 3.02`
  - `ai-eye`     : glowing amber optic lens at `(17.55, -4.05, 2.86)` aimed at `(CX, CY, 1.0)`

Every mesh is closed manifold (0 non-manifold edges, 0 inverted faces), socketed >= 1 cm
(deck bases down to Z = -0.04 m), with low foreground parapets and planted reveals at the room boundary.
"""

import math
import sys
from pathlib import Path

import numpy as np
from mathutils import Matrix, Vector

_PARTS = str(Path(__file__).resolve().parent)
if _PARTS not in sys.path:
    sys.path.insert(0, _PARTS)

from kit import shapes, surface  # noqa: E402
from kit.shapes import EDGE, MAIN, Face, Shape, arc, circle, outline, rect, round_bar, slot  # noqa: E402
from shared import (  # noqa: E402
    ABYSS,
    BOUNDARY,
    BOUNDARY_GAME,
    CX,
    CY,
    DRUM_R,
    EXIT_DOOR,
    HATCHES,
    WEST_PORTAL,
    bar,
    box,
    box_xy,
    darken,
    folded_leaf,
    is_tall_edge,
    on_wall,
)

# ------------------------------------------------------------------ layout constants

TALL_H = 3.60
CUT_H = 1.06
WALL_THICK = 0.48
CUT_THICK = 0.44
DECK_SOCKET = -0.04

# North Security Airlock on E06: (17.875, -1.50) -> (24.625, -1.50)
DOOR_WIDTH = 2.80
DOOR_HALF = DOOR_WIDTH / 2.0      # 1.40 m -> X = 19.85..22.65
DOOR_HEIGHT = 2.90
DOOR_TRAVEL = 1.35
LEAF_Y0 = 0.08                    # world Y = -1.42
LEAF_Y1 = 0.20                    # world Y = -1.30
LEAF_MID = 0.5 * (LEAF_Y0 + LEAF_Y1)  # local Y = 0.14 (world Y = -1.36)
RAIL_Y = 0.15
RAIL_Z = 3.22
SCREW_Y = 0.05
SCREW_Z = 3.31
WHEEL_R = 0.088

# West Arrival Portal on E24: (1.625, -23.875) -> (1.625, -17.125), centered at Y = -20.50
PORTAL_CUT_H = 1.22               # <= 1.24 m foreground camera clearance

# Four clockwise hatch edge indices & local-X opening spans along their edges:
#   E02: (6.8125, -8.00) -> (10.375, -8.00), L = 3.5625, greywater_main at local_x = 1.8125
#   E09: (30.90625, -6.0625) -> (35.6875, -10.84375), L = 6.762, misting_return at local_x = 3.4692
#   E16: (35.6875, -33.00) -> (32.125, -33.00), L = 3.5625, root_drain_sump at local_x = 1.8125
#   E21: (11.59375, -34.9375) -> (6.8125, -30.15625), L = 6.762, pantry_shutter at local_x = 3.4692
HATCH_SPECS = {
    2: dict(name="greywater_main", cx=1.8125, half_w=0.95, top_z=1.85, tall=True),
    9: dict(name="misting_return", cx=3.4692, half_w=1.00, top_z=1.75, tall=True),
    16: dict(name="root_drain_sump", cx=1.8125, half_w=0.95, top_z=0.92, tall=False),
    21: dict(name="pantry_shutter", cx=3.4692, half_w=0.925, top_z=0.92, tall=False),
}

# Main tall northern chords receiving Louvered Warm-Dusk Horizon Light Coves (4 facets)
COVE_EDGES = {0, 4, 8, 9}
# Intact tall northern chords receiving Recessed Botanical Wall Planter Niches (4 facets)
PLANTER_EDGES = {0, 4, 8, 10}

# Orientation matrices
FLAT = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))     # extrude (X, Z) toward local -Y (south)
STAND = Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0)))     # extrude (out Y, up Z) along wall +X
_ROOM = np.array(BOUNDARY, float)


# ------------------------------------------------------------------ low-level geometry helpers

def path_bar(kit, section, path, finish, bend=0.0, cut=None, wear=0, **more):
    """Sharp-edged closed profile swept along a 3D path."""
    return kit.sweep(outline(section, 0), path, bend=bend, chamfer=0, finish=finish, cut=cut, wear=wear, **more)


def slab(kit, points, low, high, finish, at=(0, 0), cut=None, wear=0, **more):
    """Flat sharp-edged horizontal slab from Z = `low` to `high`."""
    return kit.sweep(
        outline(points, 0), [(*at, low), (*at, high)],
        chamfer=0, up=(0, 1, 0), finish=finish, cut=cut, wear=wear, **more,
    )


def silhouette(kit, points, at, width, finish, edge=0.015, **more):
    """Extrude a (local Y outward, local Z up) section along wall +X, `width` thick, centred at `at`."""
    if not edge:
        return path_bar(kit, points, [(at - width / 2, 0, 0), (at + width / 2, 0, 0)], finish, **more)
    return kit.plate(outline(points, 0), width, edge=edge, finish=finish, at=(at - width / 2, 0, 0), turn=STAND, **more)


def from_room(p):
    """Horizontal distance of world points outside `BOUNDARY` (0 inside)."""
    xy = p[:, :2]
    return np.where(shapes._inside(_ROOM, xy), 0.0, shapes._gap(_ROOM, xy))


def bent_sheet(grid, thick):
    """Closed manifold bent sheet from an `(m, k, 3)` point grid, extruded along `-normal`."""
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


def resin_strand(kit, points, radii, n=8, ribs=0.0):
    """Organic dark-oxblood brood-resin arterial tendon with optional peristaltic rib bulges."""
    pts = np.asarray(points, float)
    rads = np.asarray(radii, float)
    route = shapes._catmull(np.column_stack([pts, rads]), 3)
    if ribs > 0.0:
        t = np.linspace(0.0, 1.0, len(route))
        wave = 1.0 + ribs * np.sin(t * math.pi * max(4, len(pts) * 3))
        route[:, 3] = np.maximum(0.012, route[:, 3] * wave)
    piece = kit.add(shapes._tube(route[:, :3], route[:, 3], n), finish="resin", wear=0)
    surface.tint(piece, 0x200911, lambda p: 0.24 + 0.52 * surface.noise(p, 4.0, 7))
    return piece


def _fern_frond(kit, length, width, arch_h, droop, curl=0.0, roll_deg=0.0, finish="foliage"):
    """Keep the arch and folded blade readable in the shadow of the wall niche."""
    t_vals = (0.00, 0.26, 0.48, 0.76, 1.00)
    w_facs = (0.18, 0.48, 0.56, 0.38, 0.05)
    th_vals = (0.010, 0.014, 0.015, 0.010, 0.005)
    roll = math.radians(roll_deg)

    rings = []
    for t, wf, th in zip(t_vals, w_facs, th_vals):
        x = length * t
        z = arch_h * math.sin(math.pi * (t ** 0.76)) - droop * (t ** 2.05)
        y_c = curl * length * (t ** 1.75)
        hw = width * wf
        ang = roll * t
        cr, sr = math.cos(ang), math.sin(ang)
        v_lift = hw * 0.14
        pts = [
            (x, y_c, z + th),
            (x, y_c - hw * cr, z + v_lift - hw * sr),
            (x, y_c, z - th),
            (x, y_c + hw * cr, z + v_lift + hw * sr),
        ]
        rings.append(np.array(pts))
    return kit.loft(rings, closed_ends=False, smooth=1, finish=finish, wear=0.08)


def _edge_geom(idx):
    n = len(BOUNDARY)
    a, b = BOUNDARY[idx % n], BOUNDARY[(idx + 1) % n]
    L = math.dist(a, b)
    tx, ty = (b[0] - a[0]) / L, (b[1] - a[1]) / L
    nx, ny = -ty, tx  # outward normal (+Y in on_wall)
    return a, b, L, (tx, ty), (nx, ny)


def _fluted_pilaster_profile(r_out=0.19, r_flute=0.155, n_flutes=8):
    """Closed 16-vertex fluted octagonal/conservatory pilaster section centered at (0, 0)."""
    pts = []
    for i in range(n_flutes * 2):
        ang = (2.0 * math.pi * i) / (n_flutes * 2) + math.pi / (n_flutes * 2)
        r = r_out if (i % 2 == 0) else r_flute
        pts.append((r * math.cos(ang), r * math.sin(ang)))
    return outline(pts, 0)


# ------------------------------------------------------------------ 1. Rotunda Perimeter Walls & Pilasters

def _wall_base_and_dado(kit, x0, x1, z_top=1.16, y_front=0.00):
    """Stepped `curb` base kick-plinth (`Z = -0.04..0.28 m`) + lower `travertine` dado (`0.26..z_top`)."""
    if x1 - x0 < 0.04:
        return
    # Stepped curb kick-plinth (strictly local Y >= y_front).
    plinth_sec = [
        (y_front, DECK_SOCKET),
        (y_front + 0.38, DECK_SOCKET),
        (y_front + 0.38, 0.29),
        (y_front + 0.04, 0.29),
        (y_front + 0.032, 0.24),
        (y_front, 0.21),
    ]
    plinth = path_bar(kit, plinth_sec, [(x0, 0, 0), (x1, 0, 0)], "curb", wear=0.35, cut=1.4)
    surface.grime(plinth, from_floor=0.26, under=0.22, amount=0.38)

    if z_top > 0.32:
        # Warm travertine lower conservatory wainscot panel (`local Y = 0.02..0.38`).
        dado = path_bar(
            kit, box_xy(y_front + 0.02, y_front + 0.38, 0.26, z_top),
            [(x0, 0, 0), (x1, 0, 0)], "travertine", wear=0.25, cut=1.5,
        )
        surface.grime(dado, from_floor=0.45, under=0.18, amount=0.24)
        # Subtle recessed curb reveal band along dado top if full height.
        if z_top >= 1.12:
            path_bar(
                kit, box_xy(y_front + 0.005, y_front + 0.11, z_top - 0.04, z_top + 0.04),
                [(x0, 0, 0), (x1, 0, 0)], "curb", wear=0.40,
            )
            path_bar(
                kit, box_xy(y_front, y_front + 0.055, z_top + 0.02, z_top + 0.062),
                [(x0, 0, 0), (x1, 0, 0)], "brass", wear=0.78,
            )


def _wall_mid_bulkhead(kit, x0, x1, z_lo=1.20, z_hi=2.40, y_front=0.02):
    """Panelled architectural `wall` & `travertine` conservatory bulkhead bays (`Z = 1.20..2.40 m`)."""
    span = x1 - x0
    if span < 0.06:
        return
    # Continuous recessed dark shadow backing behind panels.
    path_bar(kit, box_xy(y_front + 0.07, WALL_THICK, z_lo - 0.02, z_hi + 0.02), [(x0, 0, 0), (x1, 0, 0)], "curb", wear=0.15)
    # Architectural bulkhead panelling divided into calm vertical bays (~1.4..2.0 m each).
    n_bays = max(1, int(round(span / 1.65)))
    bay_w = span / n_bays
    for bi in range(n_bays):
        bx0 = x0 + bi * bay_w
        bx1 = bx0 + bay_w
        # Recessed `wall` panel slab inside travertine stile borders.
        inset = min(0.09, bay_w * 0.15)
        if bx1 - bx0 > 0.30:
            panel = path_bar(
                kit, box_xy(y_front + 0.032, y_front + 0.10, z_lo + 0.04, z_hi - 0.04),
                [(bx0 + inset, 0, 0), (bx1 - inset, 0, 0)], "wall", wear=0.22, cut=1.4,
            )
            surface.grime(panel, from_floor=0.20, under=0.14, amount=0.18)
        # Vertical travertine mullion dividing bays (skip outer boundary edges where pilasters sit).
        if bi > 0:
            path_bar(
                kit, box_xy(y_front, y_front + 0.095, z_lo - 0.01, z_hi + 0.01),
                [(bx0 - 0.065, 0, 0), (bx0 + 0.065, 0, 0)], "travertine", wear=0.35,
            )
    # Horizontal top & bottom travertine rails framing the mid panels.
    path_bar(kit, box_xy(y_front + 0.006, y_front + 0.095, z_lo - 0.01, z_lo + 0.055), [(x0, 0, 0), (x1, 0, 0)], "travertine", wear=0.3)
    path_bar(kit, box_xy(y_front + 0.006, y_front + 0.095, z_hi - 0.055, z_hi + 0.02), [(x0, 0, 0), (x1, 0, 0)], "travertine", wear=0.3)


def _wall_upper_frieze(kit, x0, x1, has_cove=False, y_front=0.02):
    """Upper frieze (`Z = 2.40..3.38 m`): either calm coffered `wall`/`curb` bays or Louvered Warm-Dusk Horizon Cove."""
    span = x1 - x0
    if span < 0.06:
        return
    if not has_cove:
        path_bar(kit, box_xy(y_front + 0.05, WALL_THICK, 2.38, 3.38), [(x0, 0, 0), (x1, 0, 0)], "curb", wear=0.2)
        if span > 0.45:
            path_bar(
                kit, box_xy(y_front + 0.02, y_front + 0.09, 2.46, 3.28),
                [(x0 + 0.12, 0, 0), (x1 - 0.12, 0, 0)], "wall", wear=0.2, cut=1.5,
            )
        # Slim brass frieze moulding line.
        path_bar(kit, box_xy(y_front, y_front + 0.06, 3.27, 3.33), [(x0, 0, 0), (x1, 0, 0)], "brass", wear=0.75)
        return

    # Louvered Warm-Dusk Horizon Light Cove (`Z = 2.48..3.16 m`) recessed outward into wall thickness.
    # Solid structural back wall behind the cove cavity (`local Y = 0.32..WALL_THICK`).
    path_bar(kit, box_xy(0.32, WALL_THICK, 2.38, 3.38), [(x0, 0, 0), (x1, 0, 0)], "curb", wear=0.15)
    # Flanking cheek panels left and right of the cove aperture.
    cx0 = x0 + 0.96
    cx1 = x1 - 0.96
    for sx0, sx1 in ((x0, cx0 + 0.04), (cx1 - 0.04, x1)):
        path_bar(kit, box_xy(y_front + 0.015, 0.34, 2.38, 3.38), [(sx0, 0, 0), (sx1, 0, 0)], "wall", wear=0.2)
    # Sill & lintel wall aprons below Z = 2.46 and above Z = 3.18.
    path_bar(kit, box_xy(y_front + 0.01, 0.34, 2.38, 2.47), [(cx0, 0, 0), (cx1, 0, 0)], "travertine", wear=0.35)
    path_bar(kit, box_xy(y_front + 0.01, 0.34, 3.17, 3.38), [(cx0, 0, 0), (cx1, 0, 0)], "curb", wear=0.3)

    # Brushed `brass` outer architectural horizon bezel (`Z = 2.44..3.20 m`, `local Y = 0.00..0.28`).
    bezel_t = 0.065
    path_bar(kit, box_xy(0.00, 0.28, 2.44, 2.44 + bezel_t), [(cx0, 0, 0), (cx1, 0, 0)], "brass", wear=0.82)
    path_bar(kit, box_xy(0.00, 0.28, 3.20 - bezel_t, 3.20), [(cx0, 0, 0), (cx1, 0, 0)], "brass", wear=0.82)
    for jx in (cx0 + 0.035, cx1 - 0.035):
        path_bar(kit, box_xy(0.00, 0.28, 2.44, 3.20), [(jx - 0.038, 0, 0), (jx + 0.038, 0, 0)], "brass", wear=0.82)

    # Two intermediate vertical `brass` architectural muntin struts dividing the panoramic horizon into 3 bays.
    cove_w = cx1 - cx0
    for frac in (1.0 / 3.0, 2.0 / 3.0):
        mx = cx0 + cove_w * frac
        path_bar(kit, box_xy(0.015, 0.26, 2.48, 3.16), [(mx - 0.032, 0, 0), (mx + 0.032, 0, 0)], "brass", wear=0.78)

    # Recessed luminous warm-sunset `cove` emitter panel (`group="dusk-cove"`, `local Y = 0.13..0.22`).
    # Subtle sunset gradient: golden-peach glow at the lower horizon, warmer rose-amber near top.
    emitter = path_bar(
        kit, box_xy(0.13, 0.22, 2.50, 3.14),
        [(cx0 + 0.06, 0, 0), (cx1 - 0.06, 0, 0)], "cove", group="dusk-cove", wear=0, cut=0.55,
    )
    surface.tint(emitter, 0xFF7E3A, lambda p: 0.45 * np.clip((p[:, 2] - 2.68) / 0.44, 0.0, 1.0))

    # 2 slim brushed `brass` horizontal horizon louvers pitched parallel to the 54-deg south camera
    # sightline so three wide glowing sunset horizon bands shine clearly across the northern rotunda!
    for lz in (2.71, 2.93):
        louver_sec = [
            (0.045, lz + 0.016),
            (0.112, lz - 0.010),
            (0.112, lz + 0.006),
            (0.045, lz + 0.032),
        ]
        path_bar(kit, louver_sec, [(cx0 + 0.05, 0, 0), (cx1 - 0.05, 0, 0)], "brass", wear=0.85)


def _wall_cornice(kit, x0, x1):
    """Continuous upper `curb` & `brass` conservatory cornice beam (`Z = 3.36..3.64 m`).
    Projects only 4 cm inward strictly above Z = 3.36 m (well above 2.75 m walkable height)."""
    if x1 - x0 < 0.04:
        return
    cornice_sec = [
        (0.00, 3.36),
        (WALL_THICK + 0.04, 3.36),
        (WALL_THICK + 0.04, 3.64),
        (-0.04, 3.64),
        (-0.04, 3.52),
        (0.00, 3.44),
    ]
    path_bar(kit, cornice_sec, [(x0 - 0.02, 0, 0), (x1 + 0.02, 0, 0)], "curb", wear=0.42)
    # Recessed brushed brass cornice highlight fillet catching the overhead light.
    path_bar(kit, box_xy(-0.048, 0.02, 3.53, 3.585), [(x0 - 0.01, 0, 0), (x1 + 0.01, 0, 0)], "brass", wear=0.88)


def _wall_planter_niche(kit, x0, x1, seed_id=0):
    """Recessed `travertine`-framed botanical wall planter niche (`local Y = 0.02..0.34`, `Z = 0.72..2.02 m`).
    Strictly >= 2 cm outside `BOUNDARY` so walkable clearance is 100% preserved."""
    span = x1 - x0
    if span < 1.20:
        return
    # Solid dark structural backplate behind the recessed niche (`local Y = 0.32..WALL_THICK`).
    path_bar(kit, box_xy(0.32, WALL_THICK, DECK_SOCKET, 2.40), [(x0 - 0.02, 0, 0), (x1 + 0.02, 0, 0)], "curb", wear=0.15)
    # Lower dado base & kick-plinth under the planter (`Z = -0.04..0.74 m`).
    _wall_base_and_dado(kit, x0, x1, z_top=0.74, y_front=0.00)
    # Upper wall lintel above the botanical niche (`Z = 2.02..2.40 m`).
    path_bar(kit, box_xy(0.02, 0.34, 2.00, 2.40), [(x0, 0, 0), (x1, 0, 0)], "wall", wear=0.22)
    path_bar(kit, box_xy(0.005, 0.34, 1.98, 2.05), [(x0 - 0.02, 0, 0), (x1 + 0.02, 0, 0)], "travertine", wear=0.42)
    # Recessed `wall` conservatory niche backplate with soft vertical shadowing so emerald ferns pop!
    back = path_bar(kit, box_xy(0.28, 0.34, 0.74, 2.02), [(x0 + 0.04, 0, 0), (x1 - 0.04, 0, 0)], "wall", wear=0.1, cut=0.7)
    surface.tint(back, 0x303C42, lambda p: 0.42 * np.clip((p[:, 2] - 0.85) / 1.10, 0.0, 1.0))

    # Travertine side jamb cheeks framing the niche opening (`local Y = 0.005..0.32`).
    for jx in (x0 + 0.05, x1 - 0.05):
        path_bar(kit, box_xy(0.005, 0.32, 0.72, 2.04), [(jx - 0.055, 0, 0), (jx + 0.055, 0, 0)], "travertine", wear=0.42)

    # Recessed `travertine` botanical planter trough (`local Y = 0.02..0.30, Z = 0.72..1.08 m`).
    # Front lip (`local Y = 0.02..0.085`), trough bottom (`Z = 0.72..0.96`), side cheeks.
    trough_front = [
        (0.02, 0.72),
        (0.09, 0.72),
        (0.09, 1.08),
        (0.025, 1.08),
        (0.02, 1.04),
    ]
    path_bar(kit, trough_front, [(x0 + 0.06, 0, 0), (x1 - 0.06, 0, 0)], "travertine", wear=0.45)
    path_bar(kit, box_xy(0.06, 0.30, 0.72, 0.96), [(x0 + 0.06, 0, 0), (x1 - 0.06, 0, 0)], "travertine", wear=0.2)
    # Crisp brushed brass irrigation drip-trim along the planter lip (`local Y = 0.018..0.06`).
    path_bar(kit, box_xy(0.018, 0.062, 1.045, 1.085), [(x0 + 0.08, 0, 0), (x1 - 0.08, 0, 0)], "brass", wear=0.82)

    # Rich dark `soil` bed (`Z = 0.94..1.05 m`, `local Y = 0.08..0.29`).
    soil = path_bar(kit, box_xy(0.08, 0.29, 0.94, 1.045), [(x0 + 0.10, 0, 0), (x1 - 0.10, 0, 0)], "soil", wear=0, cut=0.4)
    surface.tint(soil, 0x16110D, lambda p: 0.35 * surface.noise(p, 5.5, seed_id + 3))

    # Sculpted continuous mossy groundcover pillows + lush multi-frond arching `foliage` conservatory ferns
    # strictly inside the recessed niche (`local Y >= 0.030`, filling the trough richly from Z = 1.05..1.90 m).
    rng = kit.random(f"wall-planter-{seed_id}")
    n_clumps = max(4, int(round((span - 0.24) / 0.56)))
    fronds = []
    for ci in range(n_clumps):
        fx = x0 + 0.28 + (span - 0.56) * (ci / max(1, n_clumps - 1)) if n_clumps > 1 else 0.5 * (x0 + x1)
        fy = 0.195 + rng.uniform(-0.018, 0.018)
        # Overlapping lush moss cushion mounds bridging the entire trough length.
        moss_r = 0.175 + rng.uniform(-0.02, 0.025)
        kit.lathe(
            [(0.0, 1.00), (moss_r, 1.00), (moss_r * 0.88, 1.09), (moss_r * 0.45, 1.14), (0.0, 1.16)],
            sides=8, r=0, finish="moss", at=(fx, fy, 0.0), wear=0,
        )
        # Four varied-height arching conservatory fern fronds fanning along the niche (`local Y >= 0.032`).
        fan_angles = (-28, 26, 128, 178)
        for fi, base_ang in enumerate(fan_angles):
            ang = base_ang + rng.uniform(-9.0, 9.0)
            rad = math.radians(ang)
            inward_comp = max(0.0, -math.sin(rad))
            max_len = (fy - 0.042) / max(inward_comp, 0.16) if inward_comp > 0.16 else 0.62
            tall_frond = (fi % 2 == 1)
            flen = min(rng.uniform(0.46, 0.60) if tall_frond else rng.uniform(0.34, 0.46), max_len)
            fwid = rng.uniform(0.115, 0.155)
            farch = rng.uniform(0.38, 0.58) if tall_frond else rng.uniform(0.24, 0.38)
            fdroop = rng.uniform(0.08, 0.16)
            pitch = rng.uniform(-44.0, -24.0) if tall_frond else rng.uniform(-24.0, -10.0)
            with kit.placed(at=(fx + rng.uniform(-0.04, 0.04), fy, 1.06), turn=(0.0, pitch, ang)):
                fronds.append(
                    _fern_frond(kit, flen, fwid, farch, fdroop, curl=rng.uniform(-0.07, 0.07), roll_deg=rng.uniform(-14, 14))
                )

    # The vines run out of the lit upper hydroponic gutter and into a lower fern bed.
    path_bar(kit, box_xy(-.14,.11,2.14,2.32), [(x0-.03,0,0),(x1+.03,0,0)], "brass")
    path_bar(kit, box_xy(-.165,-.095,2.16,2.235), [(x0,0,0),(x1,0,0)], "cove", group="dusk-cove")
    for j in range(n_clumps+2):
        sx = x0+.19+(span-.38)*j/(n_clumps+1)
        _creeper(kit,sx,-.122,2.23,rng,rng.randint(3,8))
        for k in range(5):
            tip = (sx+rng.uniform(-.30,.30),rng.uniform(-.25,-.11),rng.uniform(1.10,1.67))
            folded_leaf(kit,(sx,.08,1.03),tip,rng.uniform(.07,.14),.12,
                        rng.choice((0x399C45,0x9CC636,0x409F75,0xE5C244)))
    fern_tip = surface.linear(0x99D84D)
    fern_mid = surface.linear(0x40723F)
    fern_base = surface.linear(0x1D3B27)
    for fp in fronds:
        fp.effects.append(
            lambda c, tip=fern_tip, mid=fern_mid, base=fern_base: setattr(
                c, "color",
                surface._mix(
                    surface._mix(
                        surface._mix(c.color, mid, np.full(len(c.p), 0.22)),
                        tip, np.clip((c.p[:, 2] - 1.18) / 0.58, 0.0, 1.0) * 0.52,
                    ),
                    base, np.clip((1.24 - c.p[:, 2]) / 0.25, 0.0, 1.0) * 0.42,
                ),
            )
        )


def _under_glass(c):
    height = surface._step(.35,2.15,c.p[:,2])
    c.color *= 1 + np.outer(height,[2.45,1.18,.32])


def _tall_edge_wall(kit, idx):
    """Build one tall northern conservatory wall edge (`Z = -0.04..3.64 m`)."""
    a, b, L, _, _ = _edge_geom(idx)
    with on_wall(kit, a, b):
        # Edge E06: North Security Airlock wall with recessed pocket cavities for sliding leaves!
        if idx == 6:
            d0 = 19.85 - a[0]    # 1.975 m
            d1 = 22.65 - a[0]    # 4.775 m
            # Flanking wings with real internal door pockets (`local Y = 0.065..0.225`) so the
            # sliding leaves (`local Y = 0.08..0.20`) glide into pockets without clipping solid panels!
            for sx0, sx1 in ((0.0, d0), (d1, L)):
                # Rear solid bulkhead behind pocket (`local Y = 0.23..WALL_THICK`, full height).
                path_bar(kit, box_xy(0.23, WALL_THICK, DECK_SOCKET, TALL_H), [(sx0, 0, 0), (sx1, 0, 0)], "curb", wear=0.2)
                # Front fascia skin (`local Y = 0.00..0.065`) with kick-plinth, travertine dado & wall panels.
                path_bar(kit, box_xy(0.00, 0.065, DECK_SOCKET, 0.28), [(sx0, 0, 0), (sx1, 0, 0)], "curb", wear=0.35)
                path_bar(kit, box_xy(0.015, 0.065, 0.26, 1.16), [(sx0, 0, 0), (sx1, 0, 0)], "travertine", wear=0.28, cut=1.0)
                path_bar(kit, box_xy(0.002, 0.065, 1.14, 1.22), [(sx0, 0, 0), (sx1, 0, 0)], "brass", wear=0.78)
                path_bar(kit, box_xy(0.02, 0.065, 1.20, 2.94), [(sx0, 0, 0), (sx1, 0, 0)], "wall", wear=0.22, cut=1.2)
                # Dark pocket ceiling & outer vertical pocket stop cap so pocket is a closed real slot.
                path_bar(kit, box_xy(0.04, 0.26, 2.90, 2.98), [(sx0, 0, 0), (sx1, 0, 0)], "dark", wear=0.2)
                center = (sx0 + sx1)/2
                _hanging_garden(kit, center-0.63, center+0.63, 30+int(sx0), high=True)
                for dx in (-0.48, 0.48):
                    x = center + dx
                    path_bar(kit, box_xy(0, 0.05, 0.32, 3.12), [(x-0.04,0,0),(x+0.04,0,0)], "brass")
                path_bar(kit, box_xy(0.004, 0.04, 1.53, 2.67),
                         [(center-0.085,0,0),(center+0.085,0,0)], "cove", group="dusk-cove")
            # Outer pocket end caps at x = 0 and x = L.
            path_bar(kit, box_xy(0.04, 0.26, DECK_SOCKET, 2.94), [(0.0, 0, 0), (0.18, 0, 0)], "curb", wear=0.2)
            path_bar(kit, box_xy(0.04, 0.26, DECK_SOCKET, 2.94), [(L - 0.18, 0, 0), (L, 0, 0)], "curb", wear=0.2)
            # Recessed upper header behind overhead airlock track (`local Y = 0.27..WALL_THICK, Z = 2.92..3.60 m`).
            path_bar(kit, box_xy(0.27, WALL_THICK, 2.92, TALL_H), [(0.0, 0, 0), (L, 0, 0)], "curb", wear=0.2)
            # Upper cornice crowning the whole airlock recess (`Z = 3.48..3.64 m`, clears track top 3.46 m!).
            path_bar(kit, box_xy(0.00, WALL_THICK + 0.04, 3.48, 3.64), [(0.0, 0, 0), (L, 0, 0)], "curb", wear=0.4)
            path_bar(kit, box_xy(-0.015, 0.04, 3.54, 3.60), [(0.0, 0, 0), (L, 0, 0)], "brass", wear=0.85)
            return

        # Tall hatch edges (`E02`: greywater_main, `E09`: misting_return).
        if idx in HATCH_SPECS:
            spec = HATCH_SPECS[idx]
            h0 = spec["cx"] - spec["half_w"]
            h1 = spec["cx"] + spec["half_w"]
            top_z = spec["top_z"]
            # Flanking solid full-height wall sections on left & right of hatch opening.
            for sx0, sx1 in ((0.0, h0), (h1, L)):
                path_bar(kit, box_xy(0.10, WALL_THICK, DECK_SOCKET, TALL_H), [(sx0, 0, 0), (sx1, 0, 0)], "curb", wear=0.15)
                _wall_base_and_dado(kit, sx0, sx1, z_top=1.16)
                _wall_mid_bulkhead(kit, sx0, sx1, z_lo=1.20, z_hi=2.40)
            # Solid transom header strictly above the hatch opening (`Z = top_z..2.40 m`).
            path_bar(kit, box_xy(0.02, WALL_THICK, top_z, 2.40), [(h0 - 0.02, 0, 0), (h1 + 0.02, 0, 0)], "wall", wear=0.22)
            path_bar(kit, box_xy(0.005, 0.14, top_z, top_z + 0.08), [(h0 - 0.02, 0, 0), (h1 + 0.02, 0, 0)], "curb", wear=0.45)
            # Upper frieze (with Louvered Dusk Cove on E09!) + cornice.
            _wall_upper_frieze(kit, 0.0, L, has_cove=(idx in COVE_EDGES))
            _wall_cornice(kit, 0.0, L)
            return

        # Intact tall rotunda facets with Recessed Botanical Wall Planter Niches (E00, E04, E08, E10).
        if idx in PLANTER_EDGES:
            margin = 1.48 if L > 6.0 else 1.05
            p0, p1 = margin, L - margin
            for sx0, sx1 in ((0.0, p0), (p1, L)):
                path_bar(kit, box_xy(0.10, WALL_THICK, DECK_SOCKET, 2.40), [(sx0, 0, 0), (sx1, 0, 0)], "curb", wear=0.15)
                _wall_base_and_dado(kit, sx0, sx1, z_top=1.16)
                _wall_mid_bulkhead(kit, sx0, sx1, z_lo=1.20, z_hi=2.40)
            with kit.collect() as pocket:
                _wall_planter_niche(kit, p0, p1, seed_id=idx)
            for piece in pocket:
                if piece.finish in ("foliage", "moss", "travertine"):
                    piece.effects.append(_under_glass)
            _wall_upper_frieze(kit, 0.0, L, has_cove=(idx in COVE_EDGES))
            _wall_cornice(kit, 0.0, L)
            return

        # Narrow tall alcove cheeks & jambs (E25, E01, E03, E05, E07, E11).
        path_bar(kit, box_xy(0.10, WALL_THICK, DECK_SOCKET, TALL_H), [(0.0, 0, 0), (L, 0, 0)], "curb", wear=0.15)
        _wall_base_and_dado(kit, 0.0, L, z_top=1.16)
        _wall_mid_bulkhead(kit, 0.0, L, z_lo=1.20, z_hi=2.40)
        _wall_upper_frieze(kit, 0.0, L, has_cove=False)
        _wall_cornice(kit, 0.0, L)


def _cutaway_wall_segment(kit, x0, x1):
    """Clean cutaway architectural parapet wall (`local Y = 0.00..0.44, Z = -0.04..1.06 m`):
    stepped `curb` base plinth, recessed `wall` panels, chamfered `travertine` cap + `brass` inlay."""
    if x1 - x0 < 0.04:
        return
    # Stepped curb base plinth (`Z = -0.04..0.24 m`).
    plinth = path_bar(
        kit, box_xy(0.00, CUT_THICK, DECK_SOCKET, 0.24),
        [(x0, 0, 0), (x1, 0, 0)], "curb", wear=0.35, cut=2.8,
    )
    surface.grime(plinth, from_floor=0.22, under=0.20, amount=0.35)
    # Recessed architectural wall body (`Z = 0.22..0.97 m`).
    body = path_bar(
        kit, box_xy(0.02, CUT_THICK - 0.02, 0.22, 0.97),
        [(x0, 0, 0), (x1, 0, 0)], "wall", wear=0.25, cut=2.6,
    )
    surface.grime(body, from_floor=0.35, under=0.18, amount=0.22)
    # Outer structural hull skirt lip on exterior face (`local Y = 0.36..0.44`).
    path_bar(kit, box_xy(0.36, CUT_THICK, 0.22, 0.97), [(x0, 0, 0), (x1, 0, 0)], "curb", wear=0.2)
    # Crisp chamfered `travertine` cutaway coping cap (`Z = 0.96..1.06 m`, `local Y = 0.00..0.45`).
    cap_sec = [
        (0.00, 0.96),
        (CUT_THICK + 0.01, 0.96),
        (CUT_THICK + 0.01, 1.035),
        (CUT_THICK - 0.015, CUT_H),
        (0.025, CUT_H),
        (0.00, 1.035),
    ]
    path_bar(kit, cap_sec, [(x0, 0, 0), (x1, 0, 0)], "travertine", wear=0.45, cut=2.8)
    # Recessed brushed `brass` inlay strip along the cutaway cap centerline (`Z = 1.045..1.062 m`).
    path_bar(kit, box_xy(0.16, 0.28, 1.045, 1.062), [(x0, 0, 0), (x1, 0, 0)], "brass", wear=0.85)


def _hanging_garden(kit, left, right, seed, *, high=False):
    """Folded, pointed leaves cascade from a recessed brass-edged irrigation box."""
    rng = kit.random(f"cascade-{seed}")
    sign, y, z = (-1, .035, 3.32) if high else (1, .33, .965)
    def rail(d0, d1, bottom, top, finish, **options):
        lo, hi = sorted((y + sign*d0, y + sign*d1))
        return path_bar(kit, box_xy(lo, hi, z+bottom, z+top),
                        [(left, 0, 0), (right, 0, 0)], finish, **options)

    rail(-0.06, 0.22, -0.24, 0.02, "soil")
    rail(0.18, 0.25, -0.25, -0.16, "brass")
    rail(0.215, 0.254, -0.17, -0.115, "cove", group="dusk-cove")
    count = max(2, round((right-left) / (0.36 if seed == 19 else 0.48)))
    palette = (0x297363, 0x659849, 0xA7BE56, 0x428951, 0x226051, 0xDB9342)
    for i in range(count):
        x = left + (i + rng.uniform(0.33, 0.67)) * (right-left)/count
        depth = rng.uniform(0.36, 0.82)
        for j in range(7 if seed == 19 else 5):
            side = (-1 if j % 2 else 1)
            reach = rng.uniform(0.24, 0.43) if j < 4 else rng.uniform(0.06, 0.23)
            drop = depth * (0.03 + 0.12*j)
            root = np.array((x, y + sign*0.13, z-0.015))
            delta = np.array((side*reach, sign*rng.uniform(0.32, 0.61), -drop))
            if high:
                delta[1] = max(delta[1], -0.38)
                delta[2] = max(delta[2], -0.51)
            tone = rng.choice(palette[:5]) if rng.random()>.06 else palette[-1]
            folded_leaf(kit,root,root+delta,rng.uniform(.086,.155),.075,tone)
        if high:
            _creeper(kit, x, -.19, z, rng, 6 if i%2 else 4)
        elif i%3 != 1:
            # Foliage drapes over the hull side, clear of the playable border.
            _creeper(kit, x, .57, z, rng, 4, side=1)


def _creeper(kit, x, y, z, rng, segments, side=-1):
    """Paired pendulous shoots and occasional copper-coloured new growth."""
    path = [(x,y,z)]
    for j in range(segments):
        path.append((x + .095*math.sin(1.3*j), y+side*(.045+.009*j), z-(j+1)*.178))
    kit.sweep(round_bar(.018,n=3),path,finish="moss",chamfer=0,wear=0)
    for i,base in enumerate(path[1:]):
        for d in (-1,1):
            reach = rng.uniform(.14,.31)*(1-.32*i/segments)
            tip = np.array(base)+[d*reach,side*rng.uniform(.055,.108),rng.uniform(-.24,-.05)]
            tone = rng.choice((0x208967,0x219A52,0x66BF35,0x278E4B,0x79B831))
            if i==0 and rng.random()<.3:
                tone = 0xFFA638
            folded_leaf(kit,base,tip,reach*.41,.044,tone)


def _cutaway_edge_wall(kit, idx):
    """Build one cutaway southern/eastern/western parapet edge (`Z = -0.04..1.06 m`)."""
    a, b, L, _, _ = _edge_geom(idx)
    with on_wall(kit, a, b):
        if idx == 24:
            # West Arrival Portal edge E24: leave Y = -22.45..-18.55 open for `west_arrival_portal`!
            # a = (1.625, -23.875), b = (1.625, -17.125), local_x = Y - (-23.875).
            p0 = -22.45 - a[1]   # 1.425 m
            p1 = -18.55 - a[1]   # 5.325 m
            _cutaway_wall_segment(kit, 0.0, p0)
            _cutaway_wall_segment(kit, p1, L)
            return

        if idx in HATCH_SPECS:
            spec = HATCH_SPECS[idx]
            h0 = spec["cx"] - spec["half_w"]
            h1 = spec["cx"] + spec["half_w"]
            _cutaway_wall_segment(kit, 0.0, h0)
            _cutaway_wall_segment(kit, h1, L)
            return

        _cutaway_wall_segment(kit, 0.0, L)
        if idx == 12:
            rng = kit.random("tea-loggia")
            path_bar(kit, box_xy(-.07,.075,.68,.85), [(2.78,0,0),(L-.27,0,0)], "brass")
            path_bar(kit, box_xy(-.095,-.046,.69,.76), [(2.81,0,0),(L-.30,0,0)], "cove", group="dusk-cove")
            for x in np.linspace(2.94,L-.41,20):
                for _ in range(6):
                    folded_leaf(kit,(x,-.04,.82),
                                (x+rng.uniform(-.31,.31),rng.uniform(-.36,-.12),rng.uniform(.36,.88)),
                                .12,.133,rng.choice((0x6CBE37,0xC5BA50,0x17865F,0x2BAD54)))
        if idx in (12, 18, 19, 20, 22):
            _hanging_garden(kit, 0.43, L-0.43, idx)


def rotunda_pilasters(kit):
    """Sculpted octagonal/fluted `curb` & `brass`-collared conservatory rib pilasters at every vertex joint
    along the northern tall arc (with inward-curving upper haunch brackets strictly above Z = 2.75 m),
    plus clean cutaway corner buttresses along the southern/east/west foreground parapet."""
    n = len(BOUNDARY)
    fluted_prof = _fluted_pilaster_profile(r_out=0.185, r_flute=0.152, n_flutes=8)
    oct_base = _fluted_pilaster_profile(r_out=0.205, r_flute=0.192, n_flutes=4)

    for i in range(n):
        prev_tall = is_tall_edge((i - 1) % n)
        next_tall = is_tall_edge(i)
        is_tall_joint = prev_tall or next_tall

        _, _, _, t0, n0 = _edge_geom((i - 1) % n)
        _, _, _, t1, n1 = _edge_geom(i)
        vx, vy = BOUNDARY[i]

        # Outward bisector pointing strictly into the wall masonry of BOTH adjacent edges!
        bx, by = n0[0] + n1[0], n0[1] + n1[1]
        blen = math.hypot(bx, by)
        if blen < 1e-5:
            bx, by = n0
        else:
            bx, by = bx / blen, by / blen
        cos_half = max(0.45, bx * n0[0] + by * n0[1])
        is_reflex = (t0[0] * t1[1] - t0[1] * t1[0]) > 1e-4
        bis_deg = math.degrees(math.atan2(by, bx))

        # Solid corner backing post behind every vertex so mitered walls never show vertical light cracks.
        back_h = TALL_H - 0.02 if is_tall_joint else CUT_H - 0.04
        back_d = (0.30 if not is_reflex else 0.26) / cos_half
        kit.plate(
            rect(0.40, 0.40, 0), back_h - DECK_SOCKET, edge=0,
            finish="curb", at=(vx + bx * back_d, vy + by * back_d, DECK_SOCKET), turn=bis_deg, wear=0.2,
        )

        if is_tall_joint:
            # Position pilaster cleanly outside both wall planes below Z = 2.75 m.
            # On reflex corners (inner alcove corners), tuck slightly further into masonry so collars never clip dadoes!
            r_clear = 0.215 if not is_reflex else 0.225
            d_out = min(0.36, r_clear / cos_half)
            px, py = vx + bx * d_out, vy + by * d_out

            # Stepped octagonal `curb` base plinth (`Z = -0.04..0.34 m`).
            p_base = kit.sweep(oct_base, [(px, py, DECK_SOCKET), (px, py, 0.34)], chamfer=0, up=(1, 0, 0), finish="curb", wear=0.45)
            surface.grime(p_base, from_floor=0.28, under=0.2, amount=0.35)

            # Fluted 16-sided `curb` conservatory shaft (`Z = 0.30..3.38 m`).
            kit.sweep(fluted_prof, [(px, py, 0.30), (px, py, 3.38)], chamfer=0, up=(1, 0, 0), finish="curb", wear=0.38)

            # Machined `brass` conservatory collar rings (`Z = 1.18, 2.40 m`).
            collar_r = 0.198 if not is_reflex else 0.192
            for cz, ch, cr in ((1.16, 0.062, collar_r), (2.39, 0.058, collar_r)):
                kit.lathe([(0, 0), (cr, 0), (cr, ch), (0, ch)], sides=8, r=0,
                          finish="brass", at=(px, py, cz), wear=0.88)

            # Pilaster capital abacus (`Z = 3.38..3.64 m`).
            kit.sweep(oct_base, [(px, py, 3.38), (px, py, 3.64)], chamfer=0, up=(1, 0, 0), finish="curb", wear=0.48)

            # Inward-curving upper conservatory haunch bracket (`Z = 2.85..3.64 m`),
            # projecting <= 0.15 m inward strictly above Z = 2.75 m so walkable clearance below is untouched!
            with kit.placed(at=(vx, vy, 0.0), turn=bis_deg - 90.0):
                haunch_pts = [
                    (d_out + 0.10, 2.82),
                    (0.02, 2.85),
                    (-0.04, 3.04),
                    (-0.11, 3.28),
                    (-0.15, 3.48),
                    (-0.15, 3.64),
                    (d_out + 0.12, 3.64),
                ]
                silhouette(kit, haunch_pts, 0.0, 0.22, "curb", edge=0, wear=0.52)
                # Curved brushed `brass` soffit rib tracing the underside of the haunch bracket!
                strap_pts = [
                    (0.00, 2.86),
                    (-0.06, 3.05),
                    (-0.13, 3.29),
                    (-0.16, 3.49),
                    (-0.13, 3.53),
                    (-0.09, 3.30),
                    (-0.02, 3.06),
                    (0.04, 2.88),
                ]
                silhouette(kit, strap_pts, 0.0, 0.085, "brass", edge=0, wear=0.88)
        else:
            # Cutaway parapet corner cap pier (`Z = -0.04..1.07 m`, strictly outside BOUNDARY).
            d_out = min(0.32, 0.21 / cos_half)
            px, py = vx + bx * d_out, vy + by * d_out
            kit.plate(
                rect(0.42, 0.42, 0), CUT_H - 0.08 - DECK_SOCKET, edge=0,
                finish="curb", at=(px, py, DECK_SOCKET), turn=bis_deg, wear=0.35,
            )
            kit.plate(
                rect(0.45, 0.45, 0), 0.105, edge=0,
                finish="travertine", at=(px, py, 0.96), turn=bis_deg, wear=0.48,
            )
            kit.plate(
                rect(0.16, 0.16, 0), 0.022, edge=0,
                finish="brass", at=(px, py, 1.052), turn=bis_deg, wear=0.88,
            )


def perimeter_walls(kit):
    """Build all 26 rotunda perimeter walls, dusk coves, botanical wall planters & fluted pilasters."""
    # Set shared world pivot for all 4 Louvered Warm-Dusk Horizon Light Coves.
    kit.pivot("dusk-cove", (CX, -6.0, 2.82))

    for idx in range(len(BOUNDARY)):
        if is_tall_edge(idx):
            _tall_edge_wall(kit, idx)
        else:
            _cutaway_edge_wall(kit, idx)

    rotunda_pilasters(kit)


# ------------------------------------------------------------------ 2. Working North Security Airlock Exit

def north_security_airlock(kit):
    """Working two-leaf North Security Airlock at `EXIT_DOOR = (21.25, -1.50)` wired for
    `slidingDoor(model, 1.35, 'x')`:
      - `door-left`  : west leaf (`X = 19.83..21.25`), slides `-1.35 m` along `-X`
      - `door-right` : east leaf (`X = 21.25..22.67`), slides `+1.35 m` along `+X`
      - `door-lamp`  : sloped 45-deg lintel status lens at `(21.25, -1.74, 3.08)`
      - `exit-lamp`  : twin cantilevered hooded threshold work-lamps at `(20.35/22.15, -1.92, 3.02)`
      - Receding dark ribbed north security corridor vestibule (`Y = -1.30..+1.35`).
    """
    half = DOOR_HALF  # 1.40 m
    with kit.placed(at=(EXIT_DOOR[0], EXIT_DOOR[1], 0.0)):
        _airlock_pressure_frame(kit, half)
        _airlock_threshold_sill(kit, half)
        _airlock_lintel_and_lamps(kit, half)
        _airlock_overhead_track(kit, half)

        # Twin sliding airlock leaves + overhead carriages + interlocking rubber gasket teeth.
        for side, group in ((-1, "door-left"), (1, "door-right")):
            kit.pivot(group, (side * 0.70, LEAF_MID, 1.48))
            with kit.mirrored() if side > 0 else kit.placed():
                _airlock_sliding_leaf(kit, half, group)
                _airlock_overhead_carriage(kit, -0.70, group)
            _airlock_center_teeth(kit, side, group)

        _airlock_corridor_vestibule(kit, half)


def _airlock_pressure_frame(kit, half):
    """Heavy splayed `curb` & `steel` pressure-frame piers flanking `X = 19.85..22.65`,
    with rubber jamb seals, dark deck anchor shoes, and a manual override release handle."""
    # Heavy splayed jamb piers (`local X = ±(1.40..1.78)`, strictly `local Y >= 0.00` below Z = 2.75 m!).
    for side in (-1, 1):
        # Splayed curb main pier column (`local Y = 0.00..0.46, Z = -0.04..2.94 m`).
        jx_in = side * half
        jx_out = side * (half + 0.36)
        pier_poly = [
            (jx_in, 0.05),
            (jx_in + side * 0.07, 0.00),
            (jx_out, 0.00),
            (jx_out, 0.46),
            (jx_in, 0.46),
        ]
        pier = slab(kit, pier_poly, DECK_SOCKET, DOOR_HEIGHT + 0.04, "curb", cut=1.2, wear=0.45)
        surface.grime(pier, from_floor=0.32, under=0.22, amount=0.38)

        # Inner brushed `steel` jamb wear liner + `rubber` pressure seal strip facing the doorway throat.
        liner_x0 = jx_in if side > 0 else jx_in - 0.045
        liner_x1 = jx_in + 0.045 if side > 0 else jx_in
        slab(kit, box_xy(liner_x0, liner_x1, 0.04, 0.095), 0.04, DOOR_HEIGHT + 0.02, "steel", wear=0.78)
        slab(kit, box_xy(liner_x0, liner_x1, 0.21, 0.30), 0.04, DOOR_HEIGHT + 0.02, "steel", wear=0.72)
        # Brass architectural trim collar bands on the splayed pier front face.
        for bz in (0.32, 1.50, 2.76):
            slab(kit, box_xy(min(jx_in + side * 0.05, jx_out), max(jx_in + side * 0.05, jx_out), 0.00, 0.055), bz, bz + 0.055, "brass", wear=0.86)
        # Heavy cast `dark` deck anchor shoe (`Z = -0.04..0.28 m`, `local Y = 0.00..0.26`).
        slab(kit, box_xy(min(jx_in + side * 0.04, jx_out + side * 0.02), max(jx_in + side * 0.04, jx_out + side * 0.02), 0.00, 0.26), DECK_SOCKET, 0.28, "dark", wear=0.65)
        # Hex bolts along front pier face.
        bx = side * (half + 0.22)
        kit.fasteners(
            [(bx, 0.00, z) for z in (0.55, 1.15, 1.95, 2.55)],
            normal=(0, -1, 0), size=0.034, kind="hex", finish="steel", wear=0.78,
        )

    # Compact pneumatic manual override lever on the east pier (`local X = +1.60`, recessed flush at Y = 0.00..0.04).
    rx = half + 0.20
    kit.plate(rect(0.16, 0.40, 0.03), 0.036, edge=0.006, finish="dark", at=(rx, 0.03, 1.16), turn=FLAT, wear=0.5)
    kit.lathe([(0, 0), (0.038, 0), (0.038, 0.045), (0, 0.045)], sides=10, finish="brass", at=(rx, 0.02, 1.06), turn=FLAT, wear=0.88)
    kit.sweep(
        round_bar(0.018, n=8),
        [(rx, 0.02, 1.06), (rx, 0.005, 1.14), (rx, 0.005, 1.32)],
        bend=0.03, chamfer=0, finish="rubber", wear=0.3,
    )


def _airlock_threshold_sill(kit, half):
    """Grooved `steel` + `rubber` threshold sill plate (`X = 19.85..22.65, Y = -1.82..-1.08, Z = -0.03..0.05 m`)
    socketing cleanly over `floor_and_canals.py`'s `Y = -1.52` doorway notch."""
    run = [(-half + 0.005, 0, 0), (half - 0.005, 0, 0)]
    # Front ramped entry sill (`local Y = -0.32..+0.07`, world `Y = -1.82..-1.43`).
    nose = [(-0.32, -0.03), (-0.32, 0.008), (-0.21, 0.048), (0.07, 0.048), (0.07, -0.03)]
    plate = kit.sweep(outline(nose, 0.006), run, finish="steel", chamfer=0, cut=0.55, wear=0.82)
    surface.tint(plate, 0xE2E8EC, lambda p: np.clip(1.05 - np.abs(p[:, 0] - EXIT_DOOR[0]) / 1.35, 0.25, 1.0))

    # Machined anti-slip transverse groove ribs on the entry threshold.
    for gy in (-0.16, -0.10):
        path_bar(kit, box_xy(gy - 0.014, gy + 0.014, 0.044, 0.054), [(-half + 0.08, 0, 0), (half - 0.08, 0, 0)], "brass", wear=0.88)

    # Recessed `rubber` pressure bumper strip (`local Y = -0.04..+0.04`).
    path_bar(
        kit, [(-0.04, 0.036), (-0.04, 0.052), (-0.025, 0.062), (0.025, 0.062), (0.04, 0.052), (0.04, 0.036)],
        run, "rubber", wear=0.2,
    )
    # Recessed dark leaf track channel (`local Y = 0.06..0.22, Z = -0.03..0.02 m`).
    path_bar(kit, box_xy(0.06, 0.22, -0.03, 0.020), [(-half - 0.02, 0, 0), (half + 0.02, 0, 0)], "dark")
    # Rear steel sill lip (`local Y = 0.21..0.42`, world `Y = -1.29..-1.08`).
    path_bar(kit, box_xy(0.21, 0.42, -0.03, 0.050), [(-half - 0.02, 0, 0), (half + 0.02, 0, 0)], "steel", wear=0.75)


def _airlock_lintel_and_lamps(kit, half):
    """Structural lintel brow (`Z = 2.88..3.26 m`), sloped `door-lamp` at `(21.25, -1.74, 3.08)`,
    and twin cantilevered hooded threshold work-lamps (`exit-lamp`) at `(20.35/22.15, -1.92, 3.02)`."""
    x_span = half + 0.38
    brow_sec = outline([
        (0.10, 3.24),
        (0.02, 2.88),
        (-0.18, 2.88),
        (-0.30, 2.97),
        (-0.30, 3.07),
        (-0.14, 3.22),
        (-0.06, 3.26),
        (0.10, 3.26),
    ], 0.016)
    kit.sweep(brow_sec, [(-x_span, 0, 0), (x_span, 0, 0)], finish="curb", chamfer=0, wear=0.58)
    # End architectural cheek bosses & brass lintel accent strip.
    for side in (-1, 1):
        kit.sweep(
            brow_sec, [(side * (x_span - 0.06) - 0.06, 0, 0), (side * (x_span - 0.06) + 0.06, 0, 0)],
            finish="brass", chamfer=0, wear=0.85,
        )
    path_bar(kit, box_xy(-0.31, -0.26, 2.98, 3.035), [(-x_span + 0.08, 0, 0), (x_span - 0.08, 0, 0)], "brass", wear=0.85)

    # Sloped Lintel Brow Status Lens (`group="door-lamp"`, `finish="door_status"`):
    # Mounted at local (0.0, -0.24, 3.08) -> exact world (21.25, -1.74, 3.08), angled 45 deg south-and-up!
    with kit.placed(at=(0.0, -0.24, 3.08), turn=(45, 0, 0)):
        half_len = 0.54
        # Recessed dark bezel housing + brushed brass end caps (`group="static"`).
        kit.plate(slot(2 * half_len + 0.18, 0.088), 0.044, finish="dark", at=(0, 0, -0.016), wear=0.35)
        for side in (-1, 1):
            kit.plate(
                rect(0.088, 0.165, 0.010), 0.082, edge=0.010,
                finish="brass", at=(side * half_len, 0, 0.002), wear=0.88,
            )
        # Prismatic glowing `door_status` lens bar (`group="door-lamp"`).
        kit.pivot("door-lamp", (0.0, 0.0, 0.0))
        lens_sec = outline([(-0.052, 0.0), (0.052, 0.0), (0.052, 0.030), (0.028, 0.056), (-0.028, 0.056), (-0.052, 0.030)], 0)
        kit.sweep(
            lens_sec, [(-half_len, 0, 0.016), (half_len, 0, 0.016)],
            chamfer=0, finish="door_status", group="door-lamp", wear=0,
        )

    # Twin Cantilevered Hooded Threshold Work-Lamps (`group="exit-lamp"`, `finish="exit_beam"`):
    # Projecting south from lintel at local X = ±0.90 (world X = 20.35, 22.15), local Y = -0.42 (world Y = -1.92), Z = 3.02 m.
    kit.pivot("exit-lamp", (0.0, -0.42, 3.02))
    for side in (-1, 1):
        lx = side * 0.90
        # Cantilevered curb bracket arm with brass mounting collar.
        kit.sweep(
            outline(box_xy(-0.062, 0.062, -0.046, 0.046), 0.010),
            [(lx, -0.22, 3.02), (lx, -0.41, 3.02)],
            chamfer=0, finish="curb", wear=0.55,
        )
        kit.sweep(
            outline(box_xy(-0.072, 0.072, -0.054, 0.054), 0.010),
            [(lx, -0.27, 3.02), (lx, -0.32, 3.02)],
            chamfer=0, finish="brass", wear=0.85,
        )
        # Tilted downward-south (`turn=(112, 0, 0)`): local +Z points (0, -0.927, -0.375) onto north apron.
        with kit.placed(at=(lx, -0.42, 3.02), turn=(112, 0, 0)):
            cowl = [
                (0.0, -0.02), (0.058, -0.02), (0.072, 0.024), (0.128, 0.068),
                (0.140, 0.112), (0.120, 0.114), (0.110, 0.074), (0.068, 0.036), (0.0, 0.032),
            ]
            kit.lathe([(*p, 0) for p in cowl], sides=10, finish="dark", wear=0.45)

            bezel = [
                (0.110, 0.094), (0.144, 0.094), (0.144, 0.120), (0.128, 0.134),
                (0.112, 0.134), (0.108, 0.118),
            ]
            kit.lathe([(*p, 0) for p in bezel], sides=18, finish="brass", wear=0.86)

            visor_outer = [(-0.126, 0.02), (-0.105, 0.105), (-0.045, 0.146), (0.045, 0.146), (0.105, 0.105), (0.126, 0.02)]
            visor_poly = list(visor_outer) + [(x * 0.87, y * 0.87) for x, y in reversed(visor_outer)]
            kit.sweep(outline(visor_poly, 0), [(0, 0, 0.084), (0, 0, 0.152)], chamfer=0, finish="dark", wear=0.35)

            lens = [(0.0, 0.044), (0.074, 0.050), (0.108, 0.094), (0.096, 0.118), (0.052, 0.134), (0.0, 0.142)]
            kit.lathe(lens, sides=18, r=0, finish="exit_beam", group="exit-lamp", wear=0)


def _airlock_overhead_track(kit, half):
    """Overhead steel track, leadscrew, end-stops, and drive motor (`Z = 2.95..3.46 m`, `X = 18.20..24.30`)."""
    end = 3.05  # world X = 21.25 ± 3.05 = 18.20..24.30 (plenty of room for ±1.35 m travel!)
    # Heavy curb track support beam (`Z = 3.06..3.20 m`).
    kit.sweep(
        outline([(0.06, 3.06), (0.06, 3.19), (0.09, 3.21), (0.27, 3.21), (0.27, 3.06)], 0),
        [(-end, 0, 0), (end, 0, 0)], finish="curb", chamfer=0, wear=0.38,
    )
    # Machined steel running rail & horizontal leadscrew.
    path_bar(kit, box_xy(RAIL_Y - 0.036, RAIL_Y + 0.036, 3.19, RAIL_Z), [(-end + 0.03, 0, 0), (end - 0.03, 0, 0)], "steel", wear=0.75)
    kit.sweep(
        round_bar(0.022, n=8), [(-end + 0.05, SCREW_Y, SCREW_Z), (end - 0.05, SCREW_Y, SCREW_Z)],
        chamfer=0, finish="steel", wear=0.55,
    )

    # End-stop stanchions & rubber travel bumpers at `X = ±3.00`.
    for side in (-1, 1):
        kit.casting(
            rect(0.11, 0.28, 0.018), 0.26, draft=2, fillet=0.016,
            finish="curb", at=(side * (end - 0.06), 0.14, 3.18), wear=0.6,
        )
        bx, bz = side * (end - 0.13), RAIL_Z + WHEEL_R
        path_bar(
            kit, box_xy(RAIL_Y - 0.042, RAIL_Y + 0.042, bz - 0.042, bz + 0.042),
            [(bx - 0.035, 0, 0), (bx + 0.035, 0, 0)], "rubber",
        )

    # Central gearbox housing, horizontal drive motor cylinder, and brass coupling (`Z <= 3.46 m`).
    kit.casting(rect(0.30, 0.28, 0.04), 0.24, fillet=0.03, finish="curb", at=(0.0, 0.08, 3.18), wear=0.72)
    motor = [(0, 0), (0.072, 0), (0.072, 0.04), (0.088, 0.06), (0.088, 0.34), (0.062, 0.40), (0, 0.40)]
    kit.lathe(motor, sides=12, r=0, finish="dark", at=(0.14, 0.03, 3.31), turn=(0, 90, 0), wear=0.55)
    kit.drum(0.056, 0.06, flange=0, n=10, finish="brass", at=(-0.18, 0.05, 3.31), turn=(0, 90, 0), wear=0.85)


def _airlock_sliding_leaf(kit, half, group):
    """West sliding leaf (mirrored for east): recessed architectural `wall` panels, horizontal
    `brass` conservatory trim band, brushed `steel` kick-plate, and rubber pocket pull."""
    back = LEAF_Y1          # 0.20 (world Y = -1.30)
    skin = LEAF_Y1 - LEAF_Y0  # 0.12
    face = LEAF_Y0          # 0.08 (world Y = -1.42)
    low, top = 0.055, DOOR_HEIGHT + 0.02
    out = -half - 0.02      # -1.42 (world X = 19.83)
    more = dict(group=group, turn=FLAT)

    # Main architectural `wall` leaf slab with recessed upper conservatory bay & pocket pull.
    pull_recess = rect(0.17, 0.44, 0.045, -0.32, 1.14)
    upper_panel = rect(half - 0.36, 0.96, 0.045, -(half + 0.08) * 0.5, 2.16)
    leaf = kit.plate(
        outline([(out, low), (-0.065, low), (-0.065, top), (out, top)], 0.012), skin, edge=0.012,
        recesses=[(pull_recess, 0.044, 0.010), (upper_panel, 0.028, 0.014)],
        finish="wall", at=(0, back, 0), cut=0.65, wear=0.42, **more,
    )
    surface.grime(leaf, from_floor=0.36, under=0.20, amount=0.30)

    # Paired sunburst marquetry inside the moving panels, clear of the pocket skins.
    surface.tint(leaf, 0x164945, lambda p: np.full(len(p), 0.89))
    for angle in (-58, -29, 0, 29, 58):
        t = math.radians(angle)
        x, h = -0.74 + 0.47*math.sin(t), 1.78 + 0.79*math.cos(t)
        kit.plate(outline([(-0.74+.12*math.sin(t), 1.76+.12*math.cos(t)), (x+.046, h-.05), (x, h), (x-.046, h-.05)], 0),
                  0.028, edge=0, finish="brass", at=(0, 0.122, 0), **more)

    kit.plate(circle(.127,n=12),.040,edge=.008,at=(-.74,.125,1.80),
              finish="brass",**more)
    # Recessed rubber grip pocket + vertical brushed `brass` grab handle bar.
    kit.plate(
        rect(0.135, 0.40, 0.038, -0.32, 1.14), 0.024, edge=0,
        finish="rubber", at=(0, face + 0.058, 0), wear=0.2, **more,
    )
    kit.sweep(
        round_bar(0.016, n=8),
        [(-0.32, face + 0.046, 0.98), (-0.32, face + 0.008, 0.98),
         (-0.32, face + 0.008, 1.30), (-0.32, face + 0.046, 1.30)],
        bend=0.022, finish="brass", group=group, wear=0.92,
    )

    # Horizontal brushed `brass` conservatory dado trim band (`Z = 1.48..1.58 m`) + slim upper fillet.
    kit.plate(
        outline([(out + 0.06, 1.48), (-0.095, 1.48), (-0.095, 1.58), (out + 0.06, 1.58)], 0.014),
        0.028, edge=0.006, finish="brass", at=(0, face + 0.014, 0), wear=0.88, **more,
    )
    kit.plate(
        outline([(out + 0.16, 2.74), (-0.18, 2.74), (-0.18, 2.79), (out + 0.16, 2.79)], 0.010),
        0.022, edge=0.004, finish="brass", at=(0, face + 0.010, 0), wear=0.85, **more,
    )

    # Lower brushed `steel` kick-plate (`Z = 0.075..0.44 m`) with dome fasteners.
    kick = kit.plate(
        outline([(out + 0.05, low + 0.018), (-0.095, low + 0.018), (-0.095, 0.44), (out + 0.05, 0.44)], 0.022),
        0.032, edge=0.008, finish="steel", at=(0, face + 0.014, 0), wear=0.86, **more,
    )
    surface.tint(kick, 0xDFE6EA, lambda p: np.full(len(p), 0.68))
    kit.fasteners(
        [(x, face - 0.018, 0.39) for x in (-1.22, -0.84, -0.46, -0.18)],
        normal=(0, -1, 0), size=0.024, kind="dome", finish="dark", group=group, wear=0.4,
    )


def _airlock_overhead_carriage(kit, x, group):
    """Dual-wheel overhead carriage suspending each leaf from the steel track & leadscrew (`Z <= 3.46 m`)."""
    with kit.placed(at=(x, 0.0, 0.0)):
        for dx in (-0.32, 0.32):
            tread = [
                (0, -0.034), (WHEEL_R, -0.034), (WHEEL_R, 0.016), (WHEEL_R + 0.016, 0.026),
                (WHEEL_R + 0.016, 0.044), (0.046, 0.030), (0.030, 0.064), (0, 0.064),
            ]
            kit.lathe(tread, sides=14, r=0, finish="steel", at=(dx, RAIL_Y, RAIL_Z + WHEEL_R), turn=FLAT, group=group, wear=0.55)
            path_bar(
                kit, box_xy(dx - 0.062, dx + 0.062, 0.175, 0.205),
                [(0, 0, DOOR_HEIGHT - 0.02), (0, 0, RAIL_Z + WHEEL_R + 0.035)],
                "dark", up=(0, 1, 0), group=group,
            )
        kit.plate(
            rect(0.84, 0.16, 0.044), 0.040, edge=0,
            finish="curb", at=(0, 0.215, RAIL_Z + WHEEL_R), turn=FLAT, group=group, wear=0.35,
        )
        kit.casting(
            rect(0.20, 0.26, 0.02), 0.13, fillet=0.016,
            finish="curb", at=(0, 0.085, RAIL_Z + 0.010), group=group, wear=0.45,
        )


def _airlock_center_teeth(kit, side, group):
    """Interlocking `rubber` center meeting gasket teeth along `local X = 0`."""
    low, top, deep, n = 0.075, DOOR_HEIGHT + 0.01, 0.050, 4
    pitch = (top - low) / n
    edge = [(-deep, low)]
    for i in range(n):
        z = low + i * pitch
        edge += [
            (-deep, z + 0.22 * pitch), (deep, z + 0.34 * pitch),
            (deep, z + 0.72 * pitch), (-deep, z + 0.84 * pitch),
        ]
    edge.append((-deep, top))
    line = [(x + side * 0.005, z) for x, z in edge]
    kit.plate(
        outline(line + [(side * 0.095, top), (side * 0.095, low)], 0), 0.140, edge=0.008,
        finish="rubber", at=(0, LEAF_Y1 + 0.01, 0), turn=FLAT, group=group, wear=0.35,
    )


def _airlock_corridor_vestibule(kit, half):
    """Receding dark ribbed north security corridor vestibule (`Y = -1.30..+1.35, X = 19.60..22.90, Z = -0.03..3.10 m`),
    faded deep into `ABYSS` northwards via `shared.darken`."""
    near, far = 0.20, 2.85   # world Y = -1.30 .. +1.35
    w_half = 1.65            # world X = 19.60 .. 22.90
    top_z = 3.10
    with kit.collect() as made:
        # Dark corridor floor slab (`hull`) + 6 transverse `steel` security tread ribs.
        floor = path_bar(kit, box_xy(near, far, -0.04, 0.01), [(-w_half, 0, 0), (w_half, 0, 0)], "hull", cut=0.5)
        surface.tint(floor, 0xE89651, lambda p: 0.55*np.exp(-((np.abs(p[:,0]-CX)-1.22)/0.58)**2)
                     * (0.65+0.35*np.cos((p[:,1]-EXIT_DOOR[1]-0.70)*math.tau/0.82)))
        for i in range(6):
            y = near + 0.28 + i * 0.40
            kit.sweep(
                outline([(y, -0.01), (y + 0.03, 0.034), (y + 0.12, 0.034), (y + 0.15, -0.01)], 0),
                [(-half + 0.18, 0, 0), (half - 0.18, 0, 0)], finish="steel", chamfer=0, wear=0.3,
            )

        # Side security corridor walls (`hull`/`curb`) & 4 heavy structural rib frames per side.
        for side in (-1, 1):
            x_in = side * (half + 0.06)
            x_out = side * w_half
            slab(kit, box_xy(min(x_in, x_out), max(x_in, x_out), near - 0.02, far), -0.04, top_z, "hull", cut=0.8)
            for ry in (0.56, 1.16, 1.76, 2.36):
                rib_pts = [
                    (x_in + side * 0.04, -0.02),
                    (x_in - side * 0.18, -0.02),
                    (x_in - side * 0.16, 0.14),
                    (x_in - side * 0.10, 0.38),
                    (x_in - side * 0.10, top_z - 0.14),
                    (x_in + side * 0.04, top_z - 0.04),
                ]
                kit.plate(outline(rib_pts, 0), 0.15, edge=0.01, finish="curb", at=(0, ry + 0.15, 0), turn=FLAT, wear=0.35)

        # Cut away the roof along the sightline. Retain the perimeter beams.
        for side in (-1, 1):
            x = side*1.45
            slab(kit, box_xy(x-0.12, x+0.12, near, far), 3.06, 3.15, "brass")

        # Far dark checkpoint closing bulkhead (`local Y = 2.75..2.88`, world `Y = +1.25..+1.38`).
        slab(kit, box_xy(-w_half, w_half, far - 0.10, far + 0.04), -0.04, top_z, "dark", wear=0)

    # Fade vestibule surfaces smoothly northwards into `ABYSS` so open doors reveal a real dark passage!
    front_y = EXIT_DOOR[1] + 0.20  # -1.30
    darken(made, lambda p: 0.12 + 0.51 * np.clip((p[:, 1] - front_y) / 2.20, 0.0, 1.0) ** 0.58, to=ABYSS)
    # Flush amber guides and pools of reflected light along the passage.
    for side in (-1, 1):
        x = side*1.26
        for ry in (0.44, 1.26, 2.08):
            slab(kit, box_xy(x-0.055, x+0.055, ry, ry+0.52), -0.02, 0.028, "cove", group="dusk-cove")
            path_bar(kit, box_xy(ry, ry+0.065, 0.18, 2.62),
                     sorted([(side*1.32,0,0), (side*1.49,0,0)]), "cove", group="dusk-cove")
    path_bar(kit, box_xy(2.69, 2.8, 1.85, 2.15), [(-1.38,0,0), (1.38,0,0)], "cove", group="dusk-cove")



# ------------------------------------------------------------------ 3. Closed West Arrival Portal

def west_arrival_portal(kit):
    """Sealed cutaway boarding threshold on `E24` (`WEST_PORTAL = (1.625, -20.50)`), keeping all
    foreground heights strictly `Z <= 1.24 m` so spawn camera framing is 100% clear!"""
    wx, wy = WEST_PORTAL  # (1.625, -20.50)

    # 1. Stepped `steel` & `brass` boarding threshold sill plate (`X = 1.35..1.95, Y = -22.20..-18.80, Z = -0.03..0.045 m`).
    sill_sec = [
        (1.35, -0.03), (1.95, -0.03), (1.95, 0.008), (1.86, 0.042),
        (1.42, 0.042), (1.35, 0.014),
    ]
    sill = kit.plate(outline(sill_sec, 0.006), 3.40, edge=0.006, finish="steel", at=(0, -18.80, 0), turn=FLAT, wear=0.82, cut=0.6)
    surface.tint(sill, 0xDFE6EA, lambda p: np.clip(1.0 - np.abs(p[:, 1] - wy) / 1.55, 0.22, 0.92))
    # Brushed brass boarding threshold accent strip along room-side lip (`X = 1.72..1.80`).
    slab(kit, box_xy(1.72, 1.80, -22.10, -18.90), 0.036, 0.048, "brass", wear=0.88)
    slab(kit, box_xy(1.46, 1.58, -22.15, -18.85), 0.034, 0.045, "rubber", wear=0.25)

    # 2. Splayed low cutaway `curb` & `travertine` portal piers (`Z = -0.04..1.22 m`, strictly `X <= 1.625`).
    for sy_in, sy_out in ((-22.05, -22.48), (-18.95, -18.52)):
        ylo, yhi = min(sy_in, sy_out), max(sy_in, sy_out)
        # Splayed dark curb pier body (`X = 1.18..1.625`).
        pier_xy = [
            (1.18, ylo),
            (1.625, ylo + (0.00 if sy_in > sy_out else 0.06)),
            (1.625, yhi - (0.06 if sy_in > sy_out else 0.00)),
            (1.18, yhi),
        ]
        pier = slab(kit, pier_xy, DECK_SOCKET, 1.12, "curb", wear=0.45)
        surface.grime(pier, from_floor=0.30, under=0.20, amount=0.35)
        # Chamfered `travertine` cutaway cap (`Z = 1.10..1.22 m <= 1.24 m`) + brass cap plate.
        kit.plate(
            rect(0.48, yhi - ylo + 0.02, 0.02), 0.12, edge=0.012,
            finish="travertine", at=(1.40, 0.5 * (ylo + yhi), 1.10), wear=0.50,
        )
        kit.plate(
            rect(0.18, yhi - ylo - 0.10, 0.012), 0.024, edge=0.004,
            finish="brass", at=(1.40, 0.5 * (ylo + yhi), 1.205), wear=0.88,
        )

    # 3. Sealed double cutaway boarding leaves (`X = 1.44..1.58, Y = -22.05..-18.95, Z = 0.04..1.16 m`).
    for sy0, sy1 in ((-22.05, wy - 0.02), (wy + 0.02, -18.95)):
        ym = 0.5 * (sy0 + sy1)
        span_y = sy1 - sy0
        # Armoured wall leaf body (`Z = 0.04..1.12 m`).
        leaf = kit.plate(rect(0.14, span_y, 0.012), 1.08, edge=0.010, finish="wall", at=(1.51, ym, 0.04), wear=0.38, cut=0.6)
        surface.grime(leaf, from_floor=0.32, under=0.18, amount=0.28)
        # Lower brushed steel kick-plate facing east into the atrium (`X = 1.56..1.60`).
        slab(kit, box_xy(1.56, 1.60, sy0 + 0.06, sy1 - 0.06), 0.06, 0.38, "steel", wear=0.82)
        # Cutaway top travertine bevel cap (`Z = 1.10..1.16 m`).
        kit.plate(rect(0.16, span_y + 0.01, 0.010), 0.06, edge=0.008, finish="travertine", at=(1.51, ym, 1.10), wear=0.45)

    # Vertical rubber center meeting seal at Y = -20.50 (`X = 1.42..1.60`).
    slab(kit, box_xy(1.42, 1.60, wy - 0.035, wy + 0.035), 0.04, 1.16, "rubber", wear=0.25)

    # Heavy horizontal `brass` & `steel` mechanical dogging bars locking both sealed leaves (`Z = 0.58 m, 0.94 m`, `X <= 1.622`).
    for dz, fin in ((0.58, "steel"), (0.94, "brass")):
        kit.sweep(
            outline(box_xy(-0.022, 0.022, -0.028, 0.028), 0.006),
            [(1.595, -22.14, dz), (1.595, -18.86, dz)],
            chamfer=0, finish=fin, wear=0.88,
        )
        for cy in (-21.85, -21.05, -19.95, -19.15):
            kit.plate(rect(0.055, 0.095, 0.008), 0.085, edge=0.006, finish="dark", at=(1.59, cy, dz - 0.042), wear=0.55)
    # Central cast dark & brass mechanical dogging lock clamp across the seam (`X <= 1.622`).
    kit.plate(rect(0.065, 0.24, 0.016), 0.46, edge=0.010, finish="dark", at=(1.588, wy, 0.54), wear=0.6)
    kit.drum(0.11, 0.035, flange=0, n=12, finish="brass", at=(1.605, wy, 0.76), turn=(0, 90, 0), wear=0.9)

    # 4. Receding West Residential Gallery Corridor Cutaway (`X = -0.95..1.625, Y = -22.6..-18.4, Z = -0.04..1.14 m`).
    with kit.collect() as corr:
        # Dark corridor deck (`hull`) + 5 transverse steel gangway tread ribs.
        slab(kit, box_xy(-0.95, 1.48, -22.60, -18.40), DECK_SOCKET, 0.01, "hull", cut=0.7)
        for rx in (-0.65, -0.18, 0.29, 0.76, 1.20):
            slab(kit, box_xy(rx - 0.055, rx + 0.055, -22.15, -18.85), 0.00, 0.032, "steel", wear=0.35)
        # North & south cutaway corridor walls (`Z = -0.04..1.12 m`) + 3 interior structural curb ribs per side.
        for sy0, sy1, rib_side in ((-22.60, -22.24, +1), (-18.76, -18.40, -1)):
            slab(kit, box_xy(-0.95, 1.25, sy0, sy1), DECK_SOCKET, 1.06, "hull", cut=0.8)
            slab(kit, box_xy(-0.95, 1.25, sy0, sy1), 1.04, 1.14, "travertine", wear=0.35)
            y_in = sy1 if rib_side > 0 else sy0
            for rx in (-0.50, 0.15, 0.80):
                slab(
                    kit, box_xy(rx - 0.08, rx + 0.08, min(y_in, y_in + rib_side * 0.20), max(y_in, y_in + rib_side * 0.20)),
                    DECK_SOCKET, 1.08, "curb", wear=0.35,
                )
        # Closed west end-bulkhead (`X = -0.98..-0.82, Z = -0.04..1.12 m`) closing the corridor cleanly.
        slab(kit, box_xy(-0.98, -0.82, -22.60, -18.40), DECK_SOCKET, 1.12, "dark", wear=0)

    # Fade receding west corridor smoothly westward into `ABYSS`.
    darken(corr, lambda p: 0.34 + 0.64 * np.clip((1.40 - p[:, 0]) / 2.25, 0.0, 1.0) ** 0.62, to=ABYSS)


# ------------------------------------------------------------------ 4. Four Distinct Forced-Entry Enemy Hatches

def _hatch_greywater_main(kit):
    """Hatch 0 (`NW`, `E02`, `X = 8.625, Y = -8.00`, facing south `-Y`):
    pried-open wet-riser mechanical service bay (`1.90 m` wide x `1.85 m` tall) with swung/pried
    `steel` access grille, severed `brass` greywater riser pipes, ribbed `resin` arterial couplers,
    and deep dark `ember` shaft. Strictly `local Y >= 0.00`."""
    a, b, _, _, _ = _edge_geom(2)
    spec = HATCH_SPECS[2]
    cx, hw, top_z = spec["cx"], spec["half_w"], spec["top_z"]  # 1.8125, 0.95, 1.85
    x0, x1 = cx - hw, cx + hw

    with on_wall(kit, a, b):
        # 1. Heavy flanged `curb` & `steel` wet-riser mechanical service surround (`local Y = 0.00..0.44`).
        for jx0, jx1 in ((x0 - 0.02, x0 + 0.14), (x1 - 0.14, x1 + 0.02)):
            slab(kit, box_xy(jx0, jx1, 0.00, 0.44), DECK_SOCKET, top_z + 0.04, "curb", wear=0.55)
        slab(kit, box_xy(x0 - 0.02, x1 + 0.02, 0.00, 0.46), top_z - 0.10, top_z + 0.06, "curb", wear=0.60)
        # Slotted steel threshold drainage sill (`Z = -0.04..0.06 m`).
        slab(kit, box_xy(x0 + 0.08, x1 - 0.08, 0.00, 0.46), DECK_SOCKET, 0.065, "steel", wear=0.78)
        for sx in (x0 + 0.15, x1 - 0.15):
            slab(kit, box_xy(sx - 0.025, sx + 0.025, 0.01, 0.24), 0.05, top_z - 0.08, "steel", wear=0.75)
        kit.fasteners(
            [(x0 + 0.06, 0.00, z) for z in (0.35, 0.92, 1.48)]
            + [(x1 - 0.06, 0.00, z) for z in (0.35, 0.92, 1.48)],
            normal=(0, -1, 0), size=0.036, kind="hex", finish="steel", wear=0.78,
        )

        # 2. Deep enclosed blackened wet-riser shaft (`local Y = 0.36..1.48, Z = -0.04..1.92 m`).
        back_y = 1.48
        with kit.collect() as throat:
            for sx in (x0 + 0.06, x1 - 0.06):
                slab(kit, box_xy(sx - 0.08, sx + 0.08, 0.34, back_y), DECK_SOCKET, top_z + 0.06, "hull", cut=1.2)
            slab(kit, box_xy(x0 - 0.02, x1 + 0.02, 0.34, back_y), top_z - 0.04, top_z + 0.08, "hull", cut=1.2)
            slab(kit, box_xy(x0 - 0.02, x1 + 0.02, 0.34, back_y), DECK_SOCKET, 0.05, "dark", cut=1.2)
            slab(kit, box_xy(x0 - 0.04, x1 + 0.04, back_y - 0.10, back_y + 0.04), DECK_SOCKET, top_z + 0.08, "hull")
        # Fade throat steeply into `ABYSS` moving northward (+Y world, since E02 runs +X with outward +Y = world +Y!).
        y_wall = a[1]  # -8.00
        darken(throat, lambda p: np.interp(p[:, 1], [y_wall + 0.15, y_wall + 0.65, y_wall + 1.40], [0.42, 0.88, 0.995]), to=ABYSS)

        # Deep dim glowing `ember` depth panel tucked inside the wet-riser shaft.
        kit.plate(rect(0.68, 0.04, 0.012), 0.38, edge=0, finish="ember", at=(cx, 1.18, 0.24), wear=0)

        # 3. Pried-open `steel` access grille hinged on west jamb (`local_x = x0 + 0.18, local Y = 0.30`)
        # swung/buckled diagonally across the left third (staying strictly `local Y >= 0.025`!).
        with kit.placed(at=(x0 + 0.18, 0.30, 0.08), turn=(-4, 6, -24)):
            gw, gh = 0.62, 1.56
            # Outer bent steel frame stiles & rails.
            slab(kit, box_xy(0.0, 0.055, -0.025, 0.025), 0.0, gh, "steel", wear=0.78)
            slab(kit, box_xy(gw - 0.055, gw, -0.025, 0.025), 0.0, gh, "steel", wear=0.78)
            for rz in (0.02, gh * 0.5, gh - 0.05):
                slab(kit, box_xy(0.0, gw, -0.022, 0.022), rz, rz + 0.048, "steel", wear=0.72)
            # Buckled vertical steel grille slats.
            for gx in np.linspace(0.12, gw - 0.12, 5):
                bow = 0.045 * math.sin(math.pi * (gx / gw))
                pts = [(gx, 0.0, 0.04), (gx, -bow, gh * 0.45), (gx + 0.02, -bow * 0.7, gh * 0.78), (gx, 0.0, gh - 0.04)]
                kit.sweep(outline(box(0.024, 0.020), 0), shapes._catmull(pts, 2), chamfer=0, finish="dark", wear=0.65)

        # 4. Severed `brass` greywater riser pipes descending on the east side (`local_x = x1 - 0.34, x1 - 0.50`).
        for rx, ry, rad, z_cut in ((x1 - 0.30, 0.42, 0.056, 0.92), (x1 - 0.48, 0.56, 0.042, 1.18)):
            # Upper severed stub hanging from top of shaft + bolted brass flange.
            kit.sweep(round_bar(rad, n=10), [(rx, ry, top_z + 0.02), (rx, ry, z_cut)], chamfer=0, finish="brass", wear=0.85)
            kit.drum(rad + 0.034, 0.044, flange=0, n=10, finish="brass", at=(rx, ry, z_cut + 0.18), wear=0.88)
            # Lower severed stub jutting up from deck sump (`Z = -0.02..0.38 m`), canted slightly outward.
            kit.sweep(round_bar(rad, n=10), [(rx, ry, -0.02), (rx - 0.03, ry - 0.05, 0.36)], chamfer=0, finish="brass", wear=0.82)
        # Crooked brass isolation valve wheel clinging to the upper main riser stub.
        kit.drum(0.11, 0.026, flange=0, n=12, finish="brass", at=(x1 - 0.30, 0.34, 1.24), turn=(78, 12, 0), wear=0.88)

        # 5. Ribbed oxblood `resin` arterial couplers & organic branching sill tendons (`local Y >= 0.025`).
        resin_strand(kit, [(cx + 0.12, 1.12, 0.22), (cx + 0.34, 0.55, 0.52), (x1 - 0.30, 0.40, 0.94)], [0.058, 0.074, 0.064], ribs=0.24)
        resin_strand(kit, [(cx - 0.10, 1.08, 0.18), (cx - 0.28, 0.48, 0.36), (x0 + 0.22, 0.14, 0.64)], [0.050, 0.062, 0.038], ribs=0.22)
        resin_strand(kit, [(x0 + 0.16, 0.08, 1.66), (x0 + 0.24, 0.05, 1.24), (x0 + 0.18, 0.06, 0.72)], [0.026, 0.044, 0.024], ribs=0.18)
        resin_strand(kit, [(x1 - 0.16, 0.08, 1.64), (x1 - 0.26, 0.06, 1.18), (x1 - 0.20, 0.08, 0.46)], [0.028, 0.048, 0.032], ribs=0.18)
        resin_strand(kit, [(cx - 0.18, 0.72, 0.08), (cx - 0.42, 0.22, 0.10), (x0 + 0.18, 0.08, 0.08)], [0.046, 0.052, 0.034], ribs=0.20)
        resin_strand(kit, [(cx + 0.10, 0.68, 0.08), (cx + 0.38, 0.20, 0.11), (x1 - 0.20, 0.09, 0.08)], [0.046, 0.054, 0.034], ribs=0.20)


def _hatch_misting_return(kit):
    """Hatch 1 (`NE`, `E09`, facing SW into the room): conservatory misting-return air plenum
    (`2.00 m` wide x `1.75 m` tall) with 3 heavy `brass`/`dark` louver blades bent outward
    and sutured open with `resin` tendons. Strictly `local Y >= 0.00`."""
    a, b, _, _, n_out = _edge_geom(9)
    spec = HATCH_SPECS[9]
    cx, hw, top_z = spec["cx"], spec["half_w"], spec["top_z"]  # 3.4692, 1.00, 1.75
    x0, x1 = cx - hw, cx + hw

    with on_wall(kit, a, b):
        # 1. Heavy `curb` & `brass`-trimmed conservatory plenum surround (`local Y = 0.00..0.46`).
        for jx0, jx1 in ((x0 - 0.02, x0 + 0.14), (x1 - 0.14, x1 + 0.02)):
            slab(kit, box_xy(jx0, jx1, 0.00, 0.46), DECK_SOCKET, top_z + 0.04, "curb", wear=0.55)
        slab(kit, box_xy(x0 - 0.02, x1 + 0.02, 0.00, 0.46), top_z - 0.10, top_z + 0.05, "curb", wear=0.58)
        # Brushed brass outer bezel collar & sloped steel condensate drip sill.
        for jx in (x0 + 0.14, x1 - 0.14):
            slab(kit, box_xy(jx - 0.03, jx + 0.03, 0.00, 0.12), 0.04, top_z - 0.06, "brass", wear=0.86)
        slab(kit, box_xy(x0 + 0.10, x1 - 0.10, 0.00, 0.12), top_z - 0.11, top_z - 0.05, "brass", wear=0.86)
        slab(kit, box_xy(x0 + 0.08, x1 - 0.08, 0.00, 0.46), DECK_SOCKET, 0.070, "steel", wear=0.78)

        # 2. Deep enclosed dark misting-return air plenum (`local Y = 0.36..1.48, Z = -0.04..1.80 m`).
        back_y = 1.48
        with kit.collect() as throat:
            for sx in (x0 + 0.06, x1 - 0.06):
                slab(kit, box_xy(sx - 0.08, sx + 0.08, 0.34, back_y), DECK_SOCKET, top_z + 0.04, "hull", cut=1.2)
            slab(kit, box_xy(x0 - 0.02, x1 + 0.02, 0.34, back_y), top_z - 0.05, top_z + 0.06, "hull", cut=1.2)
            slab(kit, box_xy(x0 - 0.02, x1 + 0.02, 0.34, back_y), DECK_SOCKET, 0.05, "dark", cut=1.2)
            slab(kit, box_xy(x0 - 0.04, x1 + 0.04, back_y - 0.10, back_y + 0.04), DECK_SOCKET, top_z + 0.06, "hull")
            # Internal dark return plenum turning vanes.
            for vy in (0.72, 1.04):
                slab(kit, box_xy(x0 + 0.18, x1 - 0.18, vy, vy + 0.045), 0.62, 0.68, "dark")
                slab(kit, box_xy(x0 + 0.18, x1 - 0.18, vy, vy + 0.045), 1.18, 1.24, "dark")
        # Distance outward along E09 normal `n_out` from vertex `a`.
        ax, ay = a
        nx, ny = n_out
        darken(
            throat,
            lambda p, ax=ax, ay=ay, nx=nx, ny=ny: np.interp(
                (p[:, 0] - ax) * nx + (p[:, 1] - ay) * ny, [0.15, 0.65, 1.40], [0.44, 0.90, 0.995]
            ),
            to=ABYSS,
        )

        # Deep recessed dim `ember` glow plate inside the return plenum.
        kit.plate(rect(0.72, 0.04, 0.012), 0.36, edge=0, finish="ember", at=(cx, 1.18, 0.22), wear=0)

        # 3. Three heavy `brass` / `dark` plenum louver blades violently bowed forward toward the room
        # (anchored at local Y = 0.34, bowing forward to local Y >= 0.03 — never negative!).
        def _plenum_louver(z_base, pry_fwd, pry_up, skew, bow, finish):
            us = np.linspace(-1.0, 1.0, 9)
            vs = np.linspace(0.0, 1.0, 4)
            half_span = hw - 0.16
            chord = 0.17
            grid = []
            for u in us:
                lx = cx + u * half_span
                push = 0.30 + 0.70 * math.cos(0.5 * math.pi * max(-1.0, min(1.0, u + 0.08)))
                row = []
                for v in vs:
                    ly = max(0.030, 0.36 - v * (chord + pry_fwd * push))
                    lz = z_base + v * (pry_up * push + skew * u) + bow * push * math.sin(math.pi * v)
                    row.append((lx, ly, lz))
                grid.append(row)
            piece = kit.add(bent_sheet(np.array(grid)[:, ::-1], 0.026), finish=finish, detail="dark", wear=0.78)
            surface.tint(piece, 0x1E252C, lambda p: 0.35 * surface.noise(p, 4.0, 9))

        _plenum_louver(1.34, pry_fwd=0.08, pry_up=0.12, skew=0.05, bow=0.028, finish="brass")
        _plenum_louver(0.92, pry_fwd=0.20, pry_up=0.30, skew=-0.13, bow=0.065, finish="dark")
        _plenum_louver(0.44, pry_fwd=0.22, pry_up=0.32, skew=0.15, bow=0.070, finish="brass")

        # 4. Surgical `resin` tendons suturing the bent louver blades open (`local Y >= 0.025`).
        resin_strand(kit, [(x0 + 0.18, 0.09, 1.56), (x0 + 0.28, 0.06, 1.12), (x0 + 0.22, 0.09, 0.56)], [0.026, 0.046, 0.026], ribs=0.22)
        resin_strand(kit, [(x1 - 0.18, 0.09, 1.54), (x1 - 0.30, 0.06, 1.06), (x1 - 0.22, 0.09, 0.48)], [0.026, 0.048, 0.028], ribs=0.22)
        resin_strand(kit, [(cx - 0.26, 0.94, 0.24), (cx - 0.14, 0.38, 0.58), (cx + 0.06, 0.12, 1.08)], [0.054, 0.060, 0.038], ribs=0.24)
        resin_strand(kit, [(cx - 0.10, 0.78, 0.09), (cx - 0.44, 0.20, 0.11), (x0 + 0.20, 0.09, 0.09)], [0.044, 0.052, 0.034], ribs=0.20)
        resin_strand(kit, [(cx + 0.16, 0.74, 0.09), (cx + 0.46, 0.18, 0.11), (x1 - 0.20, 0.09, 0.09)], [0.044, 0.052, 0.034], ribs=0.20)


def _hatch_root_drain_sump(kit):
    """Hatch 2 (`SE`, `E16`, `X = 33.875, Y = -33.00`, facing north `+Y`, cutaway `Z <= 1.04 m`):
    low heavy sub-deck drainage sump culvert (`1.90 m` wide x `0.92 m` tall) with cracked
    `travertine` lintel, pried cast-iron `dark` sump bars, and thick `resin` root-drain arteries."""
    a, b, _, _, _ = _edge_geom(16)
    spec = HATCH_SPECS[16]
    cx, hw = spec["cx"], spec["half_w"]  # 1.8125, 0.95
    x0, x1 = cx - hw, cx + hw
    sump_bot = -0.82
    cut_top = 1.04

    with on_wall(kit, a, b):
        # 1. Cutaway open-top exterior drainage sump culvert box (`local Y = 0.02..1.38, Z = -0.82..1.04 m`).
        back_y = 1.38
        with kit.collect() as culvert:
            for sx in (x0 + 0.06, x1 - 0.06):
                slab(kit, box_xy(sx - 0.08, sx + 0.08, 0.02, back_y), sump_bot, cut_top - 0.06, "hull", cut=1.2)
            slab(kit, box_xy(x0 - 0.04, x1 + 0.04, back_y - 0.12, back_y + 0.04), sump_bot, cut_top - 0.06, "hull", cut=1.2)
            slab(kit, box_xy(x0 - 0.02, x1 + 0.02, 0.02, back_y), sump_bot, sump_bot + 0.12, "dark", cut=1.2)
            # Open-top cutaway curb collar rim around the sump well (`Z = 0.95..1.04 m`, leaving center open!).
            slab(kit, box_xy(x0 - 0.04, x0 + 0.18, 0.36, back_y + 0.04), 0.95, cut_top, "curb", wear=0.45)
            slab(kit, box_xy(x1 - 0.18, x1 + 0.04, 0.36, back_y + 0.04), 0.95, cut_top, "curb", wear=0.45)
            slab(kit, box_xy(x0 - 0.04, x1 + 0.04, back_y - 0.16, back_y + 0.04), 0.95, cut_top, "curb", wear=0.45)
            # Room-side cast curb jambs & heavy sloped drainage lip (`local Y = 0.00..0.42`).
            for jx0, jx1 in ((x0 - 0.02, x0 + 0.14), (x1 - 0.14, x1 + 0.02)):
                slab(kit, box_xy(jx0, jx1, 0.00, 0.42), DECK_SOCKET, 0.92, "curb", wear=0.55)
            slab(kit, box_xy(x0 + 0.10, x1 - 0.10, 0.00, 0.40), DECK_SOCKET, 0.065, "curb", wear=0.60)
        y_wall = a[1]  # -33.00 (outward +Y in local is world -Y!)
        darken(
            culvert,
            lambda p: np.maximum(
                np.interp(p[:, 2], [-0.75, -0.15, 0.35], [0.97, 0.72, 0.12]),
                np.interp(y_wall - p[:, 1], [0.05, 0.65, 1.32], [0.10, 0.74, 0.985]),
            ),
            to=ABYSS,
        )

        # Deep dim `ember` sump throat glow panel (`Z = -0.32..+0.12 m`).
        kit.plate(rect(0.68, 0.04, 0.012), 0.34, edge=0, finish="ember", at=(cx, 1.08, -0.26), wear=0)

        # 2. Cracked `travertine` lintel (`Z = 0.88..1.04 m`, `local Y = 0.00..0.44`):
        # split into two slightly canted left/right broken stone halves with a jagged fracture gap at center!
        with kit.placed(at=(x0 + 0.44, 0.22, 0.95), turn=(0.0, -3.5, 0.0)):
            kit.plate(rect(0.90, 0.42, 0.014), 0.11, edge=0.010, finish="travertine", at=(0, 0, -0.055), wear=0.55)
        with kit.placed(at=(x1 - 0.42, 0.22, 0.94), turn=(0.0, 4.5, 0.0)):
            kit.plate(rect(0.86, 0.42, 0.014), 0.11, edge=0.010, finish="travertine", at=(0, 0, -0.055), wear=0.55)

        # 3. Pried cast-iron `dark` sump bars across the throat (`local Y = 0.24`, bowed forward to `local Y >= 0.04`!).
        bar_xs = np.linspace(x0 + 0.26, x1 - 0.26, 5)
        for k, bx in enumerate(bar_xs):
            bow = {0: 0.02, 1: 0.15, 2: 0.19, 3: 0.14, 4: 0.02}[k]
            bend_x = {0: 0.0, 1: -0.07, 2: 0.05, 3: 0.08, 4: 0.0}[k]
            if k == 2:
                # Center cast-iron bar snapped near bottom and bent sharply upward-forward!
                pts = [(bx, 0.24, 0.88), (bx + 0.04, 0.11, 0.66), (bx + 0.07, 0.05, 0.44)]
            else:
                pts = [
                    (bx, 0.24, 0.04),
                    (bx + 0.5 * bend_x, 0.24 - 0.6 * bow, 0.32),
                    (bx + bend_x, 0.24 - bow, 0.56),
                    (bx + 0.35 * bend_x, 0.24 - 0.4 * bow, 0.76),
                    (bx, 0.24, 0.88),
                ]
            kit.sweep(outline(box(0.036, 0.032), 0), shapes._catmull(pts, 2), chamfer=0, finish="dark", wear=0.72)

        # 4. Thick `resin` root-drain arteries surging from the deep sump around the pried bars & gripping the cracked lintel (`local Y >= 0.03`).
        resin_strand(kit, [(cx - 0.12, 1.02, -0.30), (cx - 0.22, 0.48, 0.14), (cx - 0.04, 0.16, 0.96), (cx + 0.12, 0.22, 1.02)], [0.062, 0.072, 0.052, 0.034], ribs=0.24)
        resin_strand(kit, [(cx + 0.26, 0.96, -0.24), (cx + 0.38, 0.42, 0.20), (x1 - 0.24, 0.14, 0.72), (x1 - 0.14, 0.24, 1.01)], [0.056, 0.064, 0.044, 0.030], ribs=0.22)
        resin_strand(kit, [(cx - 0.36, 0.88, -0.18), (x0 + 0.30, 0.40, 0.26), (x0 + 0.24, 0.16, 0.92)], [0.048, 0.056, 0.038], ribs=0.20)
        resin_strand(kit, [(cx - 0.14, 0.62, 0.08), (cx - 0.46, 0.18, 0.11), (x0 + 0.20, 0.10, 0.08)], [0.044, 0.052, 0.034], ribs=0.18)


def _hatch_pantry_shutter(kit):
    """Hatch 3 (`SW`, `E21`, facing NE into the room, cutaway `Z <= 1.04 m`):
    buckled catering-pantry dumbwaiter / service roller-shutter bay (`1.85 m` wide x `0.92 m` tall)
    with corrugated `steel` slats pried upward from below and wedged open with `resin` sutures."""
    a, b, _, _, n_out = _edge_geom(21)
    spec = HATCH_SPECS[21]
    cx, hw = spec["cx"], spec["half_w"]  # 3.4692, 0.925
    x0, x1 = cx - hw, cx + hw
    shaft_bot = -0.72
    cut_top = 1.04

    with on_wall(kit, a, b):
        # 1. Cutaway open-top exterior catering-pantry dumbwaiter shaft (`local Y = 0.02..1.35, Z = -0.72..1.04 m`).
        back_y = 1.35
        with kit.collect() as shaft:
            for sx in (x0 + 0.06, x1 - 0.06):
                slab(kit, box_xy(sx - 0.08, sx + 0.08, 0.02, back_y), shaft_bot, cut_top - 0.06, "hull", cut=1.2)
            slab(kit, box_xy(x0 - 0.04, x1 + 0.04, back_y - 0.12, back_y + 0.04), shaft_bot, cut_top - 0.06, "hull", cut=1.2)
            slab(kit, box_xy(x0 - 0.02, x1 + 0.02, 0.02, back_y), shaft_bot, shaft_bot + 0.12, "dark", cut=1.2)
            # Open-top cutaway curb rim collar (`Z = 0.95..1.04 m`).
            slab(kit, box_xy(x0 - 0.04, x0 + 0.18, 0.32, back_y + 0.04), 0.95, cut_top, "curb", wear=0.45)
            slab(kit, box_xy(x1 - 0.18, x1 + 0.04, 0.32, back_y + 0.04), 0.95, cut_top, "curb", wear=0.45)
            slab(kit, box_xy(x0 - 0.04, x1 + 0.04, back_y - 0.16, back_y + 0.04), 0.95, cut_top, "curb", wear=0.45)
            # Vertical steel roller-shutter side guide channels + serving-pass sill plate (`local Y = 0.00..0.44`).
            for jx0, jx1 in ((x0 - 0.02, x0 + 0.14), (x1 - 0.14, x1 + 0.02)):
                slab(kit, box_xy(jx0, jx1, 0.00, 0.42), DECK_SOCKET, cut_top, "curb", wear=0.52)
            for track_x in (x0 + 0.15, x1 - 0.15):
                slab(kit, box_xy(track_x - 0.032, track_x + 0.032, 0.18, 0.34), 0.04, cut_top - 0.02, "steel", wear=0.78)
            slab(kit, box_xy(x0 + 0.08, x1 - 0.08, 0.00, 0.44), DECK_SOCKET, 0.068, "steel", wear=0.80)
            slab(kit, box_xy(x0 + 0.10, x1 - 0.10, 0.00, 0.065), 0.042, 0.072, "brass", wear=0.85)
        ax, ay = a
        nx, ny = n_out
        darken(
            shaft,
            lambda p, ax=ax, ay=ay, nx=nx, ny=ny: np.maximum(
                np.interp(p[:, 2], [-0.68, -0.10, 0.35], [0.97, 0.70, 0.12]),
                np.interp((p[:, 0] - ax) * nx + (p[:, 1] - ay) * ny, [0.05, 0.65, 1.30], [0.10, 0.72, 0.985]),
            ),
            to=ABYSS,
        )

        # Deep recessed dim `ember` panel inside the pantry shaft.
        kit.plate(rect(0.64, 0.04, 0.012), 0.32, edge=0, finish="ember", at=(cx, 1.05, -0.16), wear=0)

        # 2. Four corrugated `steel` roller-shutter slats pried upward from below (`Z = 0.54..0.98 m`),
        # bowed forward to `local Y >= 0.03` and arched up at center!
        def _shutter_slat(z_mid, arch_up, pry_fwd, tilt_z):
            us = np.linspace(-1.0, 1.0, 11)
            vs = np.linspace(0.0, 1.0, 5)
            half_span = hw - 0.15
            slat_h = 0.105
            grid = []
            for u in us:
                lx = cx + u * half_span
                push = math.cos(0.5 * math.pi * u) ** 1.25
                row = []
                for v in vs:
                    # Subtle horizontal corrugation ridge along each slat.
                    corr = 0.014 * math.sin(math.pi * v)
                    ly = max(0.030, 0.28 - pry_fwd * push * (1.0 - 0.35 * v) - corr)
                    lz = min(1.03, z_mid + (v - 0.5) * slat_h + arch_up * push + tilt_z * u)
                    row.append((lx, ly, lz))
                grid.append(row)
            kit.add(bent_sheet(np.array(grid), 0.020), finish="steel", detail="dark", wear=0.76)

        _shutter_slat(0.92, arch_up=0.04, pry_fwd=0.05, tilt_z=0.02)
        _shutter_slat(0.80, arch_up=0.08, pry_fwd=0.11, tilt_z=-0.03)
        _shutter_slat(0.68, arch_up=0.13, pry_fwd=0.18, tilt_z=0.04)
        _shutter_slat(0.55, arch_up=0.18, pry_fwd=0.22, tilt_z=-0.05)
        # Bent brushed-brass bottom shutter handle bar ripped askew along the lowest pried slat.
        kit.sweep(
            round_bar(0.018, n=8),
            [(cx - 0.44, 0.20, 0.56), (cx - 0.08, 0.06, 0.72), (cx + 0.38, 0.18, 0.54)],
            bend=0.06, chamfer=0, finish="brass", wear=0.88,
        )

        # 3. Wedging oxblood `resin` sutures bracing the pried-up roller shutter open & gripping cutaway rim (`local Y >= 0.03`).
        resin_strand(kit, [(x0 + 0.26, 0.14, 0.08), (x0 + 0.34, 0.12, 0.42), (x0 + 0.44, 0.16, 0.78), (x0 + 0.22, 0.28, 1.02)], [0.038, 0.054, 0.042, 0.028], ribs=0.22)
        resin_strand(kit, [(x1 - 0.24, 0.14, 0.08), (x1 - 0.32, 0.11, 0.42), (x1 - 0.42, 0.16, 0.76), (x1 - 0.20, 0.28, 1.02)], [0.038, 0.054, 0.042, 0.028], ribs=0.22)
        resin_strand(kit, [(cx - 0.18, 0.88, -0.18), (cx - 0.06, 0.38, 0.18), (cx + 0.08, 0.12, 0.66)], [0.054, 0.062, 0.042], ribs=0.24)
        resin_strand(kit, [(cx - 0.10, 0.58, 0.08), (cx - 0.42, 0.18, 0.10), (x0 + 0.22, 0.10, 0.08)], [0.040, 0.048, 0.032], ribs=0.18)


def hatches(kit):
    """Build all four distinct clockwise forced-entry enemy hatches."""
    _hatch_greywater_main(kit)
    _hatch_misting_return(kit)
    _hatch_root_drain_sump(kit)
    _hatch_pantry_shutter(kit)


# ------------------------------------------------------------------ 5. The AI's Eye

def ai_eye(kit):
    """The AI's Eye mounted high on the tall NW/NNW conservatory pilaster arch near
    `(17.55, -4.05, 2.86 m)`, aimed south-east toward `(CX=21.25, CY=-20.50, Z=1.0)`
    watching the empty reception party."""
    ex, ey, ez = 17.55, -4.05, 2.86
    kit.pivot("ai-eye", (ex, ey, ez))

    # Exact aim vector from (ex, ey, ez) toward (CX, CY, 1.0):
    dx, dy, dz = CX - ex, CY - ey, 1.0 - ez
    horiz = math.hypot(dx, dy)
    # In placement: turn=(tilt_x, 0, yaw_z) maps local +Z to (sin(tilt_x)*sin(yaw_z), -sin(tilt_x)*cos(yaw_z), cos(tilt_x)).
    yaw_deg = math.degrees(math.atan2(dx, -dy))              # ~+12.7 deg east of south
    tilt_deg = math.degrees(math.atan2(horiz, dz))           # ~96.5 deg (6.5 deg below horizontal)

    # 1. Cast `curb` & `brass` wall-mount bracket anchoring solidly into vertex B[5] = (17.875, -3.46875) pilaster (`Z = 2.86..3.24 m`).
    anchor = (17.86, -3.49, 3.12)
    kit.plate(
        rect(0.26, 0.26, 0.025), 0.34, edge=0.012,
        finish="curb", at=(17.85, -3.48, 2.94), turn=-22.4, wear=0.55,
    )
    # Curved cantilevered conservatory bracket arm (`curb`) with machined `brass` collars.
    arm_pts = [
        anchor,
        (17.74, -3.72, 3.10),
        (17.61, -3.94, 3.04),
        (ex, ey, ez + 0.14),
    ]
    kit.sweep(outline(box(0.088, 0.082), 0.012), shapes._catmull(arm_pts, 2), chamfer=0, finish="curb", wear=0.58)
    for mp in (arm_pts[1], arm_pts[2]):
        kit.drum(0.068, 0.045, flange=0, n=10, finish="brass", at=mp, turn=(55, 0, -28), wear=0.88)
    # Braided dark rubber sensor feed conduit tucked snugly beneath the curved bracket arm.
    kit.sweep(
        round_bar(0.017, n=8),
        [(17.85, -3.50, 3.04), (17.74, -3.72, 3.04), (17.61, -3.94, 2.98), (ex, ey, ez + 0.08)],
        bend=0.04, chamfer=0, finish="rubber", wear=0.3,
    )

    # 2. Articulated `dark` gimbal yoke & swivel turret (`group="static"`).
    with kit.placed(at=(ex, ey, ez), turn=yaw_deg):
        kit.drum(0.056, 0.075, flange=0, n=12, finish="brass", at=(0, 0, 0.125), wear=0.88)
        yoke_path = [
            (-0.110, 0.0, 0.0),
            (-0.110, 0.0, 0.115),
            (0.110, 0.0, 0.115),
            (0.110, 0.0, 0.0),
        ]
        kit.sweep(outline(box(0.028, 0.042), 0.006), yoke_path, bend=0.024, chamfer=0, finish="dark", wear=0.65)
        kit.drum(0.028, 0.25, flange=0, n=10, finish="steel", at=(0, 0, 0), turn=(0, 90, 0), wear=0.82)

    # 3. Cylindrical armoured camera housing with visor hood & single glowing `amber` optic lens (`group="ai-eye"`).
    with kit.placed(at=(ex, ey, ez), turn=(tilt_deg, 0.0, yaw_deg)):
        # Cylindrical/chamfered armoured `curb` camera housing (`local Z = -0.155..+0.115`).
        housing = [
            (0.0, -0.155), (0.064, -0.155), (0.090, -0.118),
            (0.096, 0.068), (0.084, 0.110), (0.0, 0.110),
        ]
        kit.lathe(housing, sides=12, r=0.008, finish="curb", wear=0.65)
        # Brushed brass accent band around the armoured camera barrel.
        kit.lathe([(0.092, -0.025), (0.104, -0.025), (0.104, 0.025), (0.092, 0.025)], sides=12, r=0.003, finish="brass", wear=0.88)
        # Cast `dark` recessed optic bezel ring.
        bezel = [
            (0.056, 0.084), (0.092, 0.084), (0.092, 0.136),
            (0.072, 0.148), (0.058, 0.148), (0.054, 0.125),
        ]
        kit.lathe([(*p, 0) for p in bezel], sides=10, finish="dark", wear=0.52)
        # Protective upper glare visor hood (`local +Y` is UP!).
        hood_outer = [(-0.092, 0.01), (-0.080, 0.080), (-0.032, 0.106), (0.032, 0.106), (0.080, 0.080), (0.092, 0.01)]
        hood_poly = list(hood_outer) + [(x * 0.82, y * 0.82) for x, y in reversed(hood_outer)]
        kit.sweep(outline(hood_poly, 0), [(0, 0, 0.082), (0, 0, 0.180)], chamfer=0, finish="dark", wear=0.45)

        # Single glowing `amber` optic lens (`group="ai-eye"`, boosted in-engine by `shine(model, 'ai-eye', ...)`).
        eye_lens = [
            (0.0, 0.092), (0.054, 0.098), (0.058, 0.132),
            (0.048, 0.154), (0.024, 0.166), (0.0, 0.170),
        ]
        kit.lathe(eye_lens, sides=10, r=0, finish="amber", group="ai-eye", wear=0)


# ------------------------------------------------------------------ 6. Curved Exterior Conservatory Ribs & Ship Pressure-Hull

def _ray_boundary_hit(angle_rad):
    """Find the outermost intersection of a ray from `(CX, CY)` at `angle_rad` with `BOUNDARY`.
    Returns `(hit_point, edge_index, is_tall)`."""
    dx, dy = math.cos(angle_rad), math.sin(angle_rad)
    best = None
    n = len(BOUNDARY)
    for i in range(n):
        ax, ay = BOUNDARY[i]
        bx, by = BOUNDARY[(i + 1) % n]
        ex, ey = bx - ax, by - ay
        det = dx * (-ey) - dy * (-ex)
        if abs(det) < 1e-8:
            continue
        rx, ry = ax - CX, ay - CY
        t = (rx * (-ey) - ry * (-ex)) / det
        u = (dx * ry - dy * rx) / det
        if t > 1.0 and -1e-6 <= u <= 1.0 + 1e-6:
            if best is None or t > best[0]:
                best = (t, (CX + dx * t, CY + dy * t), i, is_tall_edge(i))
    return best[1], best[2], best[3]


def _in_exterior_clear_zone(x, y):
    """True if `(x, y)` lies inside the North Airlock vestibule, West Corridor cutaway, or an open hatch bay."""
    # North Security Airlock Corridor Vestibule (`X = 19.30..23.20, Y = -1.55..+1.70`).
    if 19.30 <= x <= 23.20 and -1.55 <= y <= 1.70:
        return True
    # West Arrival Corridor Cutaway (`X = -1.25..1.65, Y = -22.85..-18.15`).
    if -1.25 <= x <= 1.65 and -22.85 <= y <= -18.15:
        return True
    # Hatch 0 (`greywater_main`, NW): X = 7.45..9.80, Y = -8.05..-6.30.
    if 7.45 <= x <= 9.80 and -8.05 <= y <= -6.30:
        return True
    # Hatch 2 (`root_drain_sump`, SE): X = 32.70..35.05, Y = -34.65..-32.95.
    if 32.70 <= x <= 35.05 and -34.65 <= y <= -32.95:
        return True
    # Hatch 1 (`misting_return`, NE) & Hatch 3 (`pantry_shutter`, SW) radial proximity check.
    for edge_idx in (9, 21):
        a, _, _, t_dir, n_out = _edge_geom(edge_idx)
        spec = HATCH_SPECS[edge_idx]
        lx = (x - a[0]) * t_dir[0] + (y - a[1]) * t_dir[1]
        ly = (x - a[0]) * n_out[0] + (y - a[1]) * n_out[1]
        if (spec["cx"] - spec["half_w"] - 0.25) <= lx <= (spec["cx"] + spec["half_w"] + 0.25) and -0.05 <= ly <= 1.65:
            return True
    return False


def exterior_hull(kit):
    """Curved exterior conservatory buttress ribs & ship pressure-hull framing (`0.45..3.45 m` outside `BOUNDARY`):
      - 20 radial curved/stepped structural `hull` & `curb` hull-rib frames (`Z = -1.10..1.02 m` along cutaway
        arcs, rising to `Z = -1.10..3.75 m` behind the tall northern rotunda arc!)
      - 2 concentric exterior dark `hull` circumferential stringer decks (`Z = -0.55 m` and `Z = -0.18 m`)
        with clean mitered convex corner wedges (zero overlapping square corners!)
      - Stepped outer roof-cap hull apron behind the tall northern conservatory wall
      - Smooth fade toward `ABYSS` past `2.4 m` outside `BOUNDARY` via `shared.darken`.
    """
    with kit.collect() as made:
        # -------------------------------------------------- 1. 20 Radial Curved/Stepped Ship Pressure-Hull Ribs
        # Evenly spaced every 18 deg (offset +9 deg so 90 deg North Airlock & 180 deg West Portal fall cleanly
        # BETWEEN ribs, giving balanced symmetry with zero clear-zone collisions!).
        base_angles = [9.0 + 18.0 * k for k in range(20)]
        for ang_deg in base_angles:
            chosen_deg = ang_deg
            for delta in (0.0, 4.5, -4.5, 8.0, -8.0):
                rad_try = math.radians(ang_deg + delta)
                hit_try, _, _ = _ray_boundary_hit(rad_try)
                test_x = hit_try[0] + math.cos(rad_try) * 1.05
                test_y = hit_try[1] + math.sin(rad_try) * 1.05
                if not _in_exterior_clear_zone(test_x, test_y):
                    chosen_deg = ang_deg + delta
                    break

            rad = math.radians(chosen_deg)
            hit, edge_idx, tall = _ray_boundary_hit(rad)
            _, _, _, _, n_out = _edge_geom(edge_idx)
            # Compute perpendicular projection so rib's inner foot stays STRICTLY outside the outer wall skin
            # (`>= WALL_THICK`) and never pokes under the walkable deck!
            cos_ray = max(0.50, math.cos(rad) * n_out[0] + math.sin(rad) * n_out[1])
            wall_t = WALL_THICK if tall else CUT_THICK
            r_in = (wall_t - 0.04) / cos_ray
            # Ensure even at Z = -1.10 m the rib foot is strictly behind the outer wall plane.
            r_foot = (wall_t + 0.06) / cos_ray
            r_out = r_in + 2.95

            with kit.placed(at=(hit[0], hit[1], 0.0), turn=chosen_deg - 90.0):
                if tall:
                    # Monumental curved/stepped conservatory buttress rib rising `Z = -1.10..3.75 m`!
                    rib_prof = [
                        (r_foot, -1.10),
                        (r_out, -1.10),
                        (r_out, -0.35),
                        (r_in + 2.45, 0.25),
                        (r_in + 1.95, 1.05),
                        (r_in + 1.45, 2.05),
                        (r_in + 0.92, 3.05),
                        (r_in + 0.46, 3.68),
                        (r_in + 0.04, 3.75),
                        (r_in, 3.45),
                        (r_foot, 0.00),
                    ]
                    silhouette(kit, rib_prof, 0.0, 0.26, "hull", edge=0, wear=0.25)
                else:
                    # Cutaway foreground ship pressure-hull rib frame (`Z = -1.10..1.02 m`), stepping down smoothly!
                    rib_prof = [
                        (r_foot, -1.10),
                        (r_out, -1.10),
                        (r_out, -0.62),
                        (r_in + 2.10, -0.58),
                        (r_in + 1.80, -0.05),
                        (r_in + 1.05, 0.12),
                        (r_in + 0.68, 0.88),
                        (r_in + 0.04, 1.02),
                        (r_in, 0.92),
                        (r_foot, 0.00),
                    ]
                    silhouette(kit, rib_prof, 0.0, 0.24, "hull", edge=0, wear=0.25)

        # -------------------------------------------------- 2. Two Concentric Exterior Dark `hull` Stringer Decks
        # & Tall-Arc Conservatory Roof-Cap Apron, using clean mitered outer rings (zero awkward corner squares!).
        n = len(BOUNDARY)
        for i in range(n):
            a, b, L, _, _ = _edge_geom(i)
            tall = is_tall_edge(i)
            with on_wall(kit, a, b):
                if i == 6:
                    inner_spans = ((0.0, 1.65), (5.10, L))
                    outer_spans = ((0.0, 1.65), (5.10, L))
                elif i == 24:
                    inner_spans = ((0.0, 1.25), (5.50, L))
                    outer_spans = ((0.0, 1.25), (5.50, L))
                elif i in HATCH_SPECS:
                    spec = HATCH_SPECS[i]
                    h0, h1 = max(0.0, spec["cx"] - spec["half_w"] - 0.10), min(L, spec["cx"] + spec["half_w"] + 0.10)
                    inner_spans = tuple((s0, s1) for s0, s1 in ((0.0, h0), (h1, L)) if s1 - s0 > 0.15)
                    outer_spans = ((0.0, L),)
                else:
                    inner_spans = ((0.0, L),)
                    outer_spans = ((0.0, L),)

                # Inner circumferential stringer deck (`Z = -0.34..-0.18 m`, `local Y = 0.44..1.88 m`).
                for s0, s1 in inner_spans:
                    path_bar(kit, box_xy(0.44, 1.88, -0.34, -0.18), [(s0, 0, 0), (s1, 0, 0)], "hull")
                    path_bar(kit, box_xy(1.64, 1.88, -0.20, -0.05), [(s0, 0, 0), (s1, 0, 0)], "curb", wear=0.25)

                # Outer lower circumferential stringer deck (`Z = -0.74..-0.55 m`, `local Y = 1.72..3.42 m`).
                for s0, s1 in outer_spans:
                    path_bar(kit, box_xy(1.72, 3.42, -0.74, -0.55), [(s0, 0, 0), (s1, 0, 0)], "hull")
                    path_bar(kit, box_xy(3.18, 3.42, -0.58, -0.42), [(s0, 0, 0), (s1, 0, 0)], "curb", wear=0.2)

                # Tall northern wall outer roof-cap hull apron (`Z = 3.22..3.46 m`, `local Y = 0.46..1.52 m`).
                if tall:
                    roof_spans = ((0.0, 1.65), (5.10, L)) if i == 6 else ((0.0, L),)
                    for s0, s1 in roof_spans:
                        path_bar(kit, box_xy(0.46, 1.52, 3.22, 3.46), [(s0, 0, 0), (s1, 0, 0)], "hull")
                        path_bar(kit, box_xy(1.34, 1.52, 3.42, 3.55), [(s0, 0, 0), (s1, 0, 0)], "curb", wear=0.3)

        # Clean pie-wedge corner fills ONLY at convex vertices (interior angle < 180 deg) so outer stringer rings
        # join smoothly with ZERO jagged overhangs at reflex alcove corners!
        for i in range(n):
            _, _, _, t0, n0 = _edge_geom((i - 1) % n)
            _, _, _, t1, n1 = _edge_geom(i)
            cross_z = t0[0] * t1[1] - t0[1] * t1[0]
            if cross_z >= -1e-4:
                continue  # skip reflex corners completely — adjacent edge decks already overlap cleanly there!
            vx, vy = BOUNDARY[i]
            # Check midpoint of wedge doesn't intrude on corridors/hatches.
            bx, by = n0[0] + n1[0], n0[1] + n1[1]
            blen = math.hypot(bx, by)
            if blen < 1e-5:
                continue
            bx, by = bx / blen, by / blen
            if _in_exterior_clear_zone(vx + bx * 1.10, vy + by * 1.10):
                continue

            # Exact convex fan quad bridging edge (i-1)'s end to edge (i)'s start at inner & outer deck tiers!
            for d_in, d_out, z_lo, z_hi in (
                (0.44, 1.88, -0.34, -0.18),
                (1.72, 3.42, -0.74, -0.55),
            ):
                p0 = (vx + n0[0] * d_in, vy + n0[1] * d_in)
                p1 = (vx + n0[0] * d_out, vy + n0[1] * d_out)
                pm = (vx + bx * d_out, vy + by * d_out)
                p2 = (vx + n1[0] * d_out, vy + n1[1] * d_out)
                p3 = (vx + n1[0] * d_in, vy + n1[1] * d_in)
                slab(kit, [p0, p1, pm, p2, p3], z_lo, z_hi, "hull", wear=0)
            # Outer roof-cap fan wedge behind convex tall northern vertices.
            if is_tall_edge((i - 1) % n) and is_tall_edge(i) and i not in (6, 7):
                p0 = (vx + n0[0] * 0.46, vy + n0[1] * 0.46)
                p1 = (vx + n0[0] * 1.52, vy + n0[1] * 1.52)
                pm = (vx + bx * 1.52, vy + by * 1.52)
                p2 = (vx + n1[0] * 1.52, vy + n1[1] * 1.52)
                p3 = (vx + n1[0] * 0.46, vy + n1[1] * 0.46)
                slab(kit, [p0, p1, pm, p2, p3], 3.22, 3.46, "hull", wear=0)

    # Smooth fade toward `ABYSS` past `2.4 m` outside `BOUNDARY` so screen corners read as grounded ship hull!
    darken(
        made,
        lambda p: np.interp(from_room(p), [0.40, 1.60, 2.40, 3.55], [0.24, 0.52, 0.80, 0.99]),
        to=ABYSS,
    )


# ------------------------------------------------------------------ entry point

def build(kit):
    perimeter_walls(kit)
    north_security_airlock(kit)
    west_arrival_portal(kit)
    hatches(kit)
    ai_eye(kit)
    exterior_hull(kit)
