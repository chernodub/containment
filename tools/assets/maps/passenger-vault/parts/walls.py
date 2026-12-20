"""Interior walls, glazed north observation bays, and ship-wide exterior sleeper vault galleries.

Space: Blender metres, Z up, deck at Z = 0, +X east, +Y north.
Wall cross-sections are drawn as (out, up): distance behind the inner room face, and height Z.
Walking clockwise around `shared.BOUNDARY`, local +X runs along the wall and +Y points outward.

Openings left clear for sibling parts:
- Return grille hatch (`hatches.py`): North wall `X = 6.18 .. 7.57, Z = 0.0 .. 1.48`
  (plus room-side vertical trunk clearance at `X = 6.875, Y = -2.84, Z = 0 .. 2.85`).
- North exit doorway (`door.py`): Airlock wall `Y = -0.75`, `X = 16.025 .. 18.975, Z = 0.0 .. 3.00`,
  and exterior vestibule clearance `X = 15.4 .. 19.6, Y = -0.75 .. +2.2`.
- West plenum hatch (`hatches.py`): West bay cutaway wall `X = 0.625, Y = -26.45 .. -24.80`,
  plus clear outer gallery rib bay `Y = -26.6 .. -24.6`.
- Suture cut hatch (`hatches.py`): East lower cutaway wall `X = 32.5, Y = -30.75 .. -29.00`,
  plus clear outer gallery rib bay `Y = -30.9 .. -28.8`.
"""

import math
import sys
from pathlib import Path

import numpy as np

_PARTS = str(Path(__file__).resolve().parent)
if _PARTS not in sys.path:
    sys.path.insert(0, _PARTS)

from kit import shapes, surface  # noqa: E402
from kit.shapes import MAIN, arc, outline, rect, round_bar  # noqa: E402
from shared import (  # noqa: E402
    ABYSS,
    BOUNDARY,
    EXIT_DOOR,
    SOLID_PUMP,
    SOLID_TELEMETRY,
    box_xy,
    darken,
    mini_capsule,
    spark,
)

# ------------------------------------------------------------------ layout constants

NORTH = -2.50                    # inner face of north observation wall runs
AIRLOCK_Y = EXIT_DOOR[1]         # -0.75, inner face of north exit doorway wall
THICK = 0.40
TALL = 3.60
CUT = 1.04                       # waist-high cutaway wall height
FRAME = 1.75                     # structural frame spacing along cutaway walls

# Observation windows (SILL..HEAD), cast primer frames with rounded glazed bays.
SILL, HEAD = 0.85, 3.25
MULLION = 0.30

WIN_W = (7.95, 13.05)            # West observation window: 3 bays (east of return-grille trunk)
PANES_W = 3
PANE_W = (WIN_W[1] - WIN_W[0] - (PANES_W - 1) * MULLION) / PANES_W   # 1.50 m
MIDDLES_W = [WIN_W[0] + PANE_W / 2 + i * (PANE_W + MULLION) for i in range(PANES_W)]

WIN_E = (21.95, 29.45)           # East observation window: 4 bays
PANES_E = 4
PANE_E = (WIN_E[1] - WIN_E[0] - (PANES_E - 1) * MULLION) / PANES_E   # 1.65 m
MIDDLES_E = [WIN_E[0] + PANE_E / 2 + i * (PANE_E + MULLION) for i in range(PANES_E)]

# Mandatory openings
RET_X0, RET_X1, RET_Z1 = 6.18, 7.57, 1.48
DOOR_X0, DOOR_X1, DOOR_TOP = 16.025, 18.975, 3.00
VEST_X0, VEST_X1 = 15.40, 19.60
WEST_HATCH_Y = (-26.45, -24.80)  # 'west plenum' on X = 0.625
EAST_HATCH_Y = (-30.75, -29.00)  # 'suture cut' on X = 32.50

STAND = shapes.Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0)))  # extrude (out, up) along wall +X
_ROOM = np.array(BOUNDARY, float)


# ------------------------------------------------------------------ low-level helpers

def path_bar(kit, section, path, finish, cut=None, wear=0, **more):
    """Plain sharp-edged profile swept along a 3D path."""
    return kit.sweep(outline(section, 0), path, chamfer=0, finish=finish, cut=cut, wear=wear, **more)


def slab(kit, points, low, high, finish, at=(0, 0), cut=None):
    """Flat sharp-edged horizontal slab drawn in (X, Y) from Z=`low` to `high`."""
    return kit.sweep(
        outline(points, 0), [(*at, low), (*at, high)],
        chamfer=0, up=(0, 1, 0), finish=finish, cut=cut, wear=0,
    )


def on_wall(kit, a, b):
    """Local frame along a clockwise wall segment: +X from a->b, +Y outward, +Z up."""
    return kit.placed(at=(*a, 0), turn=math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])))


def silhouette(kit, points, at, width, finish, edge=0.02, **more):
    """Cut-out drawn in wall (out, up) space, `width` thick along the wall, centred at `at`."""
    if not edge:
        return path_bar(kit, points, [(at - width / 2, 0, 0), (at + width / 2, 0, 0)], finish, **more)
    return kit.plate(outline(points, 0), width, edge=edge, finish=finish, at=(at - width / 2, 0, 0), turn=STAND, **more)


def rolled(foot, top, face=0.0, sheet=0.05, roll=0.14, over=0.08):
    """Upright wall panel that rolls smoothly back over the top of the wall."""
    front = arc(face + roll, top - roll, roll, 180, 90, 4)
    back = arc(face + roll, top - roll, roll - sheet, 90, 180, 2)
    pts = [(face, foot)] + front + [(face + roll + over, top), (face + roll + over, top - sheet)] + back + [(face + sheet, foot)]
    return outline(pts, 0)


def flat(foot, top, face=0.0, sheet=0.05):
    """Straight inner wall panel with a crisp top bevel."""
    return outline([(face, foot), (face + sheet, foot), (face + sheet, top), (face + 0.02, top), (face, top - 0.02)], 0)


def rib(kit, at, top=TALL + 0.04, deep=0.11, width=0.20, finish="petrol"):
    """Full-height ship structural frame: deck foot, upright web, rolled crown."""
    points = [(0.08, 0.0), (-0.20, 0.0), (-0.20, 0.07), (-0.15, 0.14), (-deep, 0.34)]
    points += arc(-deep + 0.26, top - 0.26, 0.26, 180, 90, 4) + [(0.42, top), (0.42, top - 0.20), (0.08, top - 0.34)]
    silhouette(kit, points, at, width, finish, 0.03, wear=0)


def stations(a, b, spacing=FRAME):
    """Evenly spaced frame stations along a straight wall segment."""
    length = math.dist(a, b)
    n = max(1, round(length / spacing))
    return [length * (i + 0.5) / n for i in range(n)]


def offset(path, out):
    """Offset a clockwise 2D polyline outward (left of travel) by `out` metres."""
    p = np.array(path, float)
    d = np.diff(p, axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None]
    n = np.column_stack([-d[:, 1], d[:, 0]])
    moved = [p[0] + n[0] * out]
    for i in range(len(n) - 1):
        moved.append(p[i + 1] + (n[i] + n[i + 1]) * out / (1.0 + float(n[i] @ n[i + 1])))
    moved.append(p[-1] + n[-1] * out)
    return [tuple(q) for q in moved]


def from_room(p):
    """Horizontal distance of world points outside `BOUNDARY` (0 inside)."""
    xy = p[:, :2]
    return np.where(shapes._inside(_ROOM, xy), 0.0, shapes._gap(_ROOM, xy))


# ------------------------------------------------------------------ north sleeper vault (beyond windows)

# 6 receding terraces behind the West & East observation windows: (dist north of wall back, Z, pod scale)
NORTH_TERRACES = [(2.40 + 1.05 * i, -1.60 - 0.55 * i, 1.0 - 0.035 * i) for i in range(6)]
NORTH_LEAN = 48


def north_vault(kit):
    """Two wide stepped sleeper vault wings behind the north observation windows (~320 sleepers).

    Strictly keeps X = 15.4..19.6 clear behind the north airlock doorway for `door.py`'s vestibule.
    """
    rng = kit.random("north-vault")
    wings = [
        ("west", 5.20, 14.80, -0.22, 0.08),  # expands slightly with depth; east edge stays <= 15.22 < 15.4
        ("east", 20.10, 30.60, -0.06, 0.22), # west edge stays >= 19.78 > 19.6; stays inside NE silhouette
    ]
    with kit.collect() as made:
        for _, base_x0, base_x1, grow_l, grow_r in wings:
            for i, (d, z, size) in enumerate(NORTH_TERRACES):
                pitch = 0.45 * size
                x0 = base_x0 + grow_l * (d - 2.40)
                x1 = base_x1 + grow_r * (d - 2.40)
                pods, lights, dividers = [], [], []
                count = int((x1 - x0) / pitch)
                for k in range(count):
                    x = x0 + (k + 0.5) * pitch
                    if k % 9 == 8:
                        # Vertical slate rack divider framing each 8-sleeper bay.
                        dividers.append(x)
                        continue
                    pods.append(mini_capsule(0.66 * size, 0.38 * size, 0.16 * size).moved((x, 0.0, 0.0)))
                    lights.append(spark(x, -0.02 * size, 0.150 * size, r=rng.uniform(.040, .059)))
                with kit.placed(at=(0, NORTH + THICK + d, z), turn=(NORTH_LEAN, 0, 0)):
                    if pods:
                        kit.add(shapes.join(pods), finish="ceramic", wear=0)
                    if lights:
                        kit.add(shapes.join(lights), finish="life", group="life-lights", wear=0)
                    # Continuous petrol rack shelf beam under the row.
                    path_bar(kit, box_xy(-0.34, 0.32, -0.12, 0.01), [(x0 - 0.12, 0, 0), (x1 + 0.12, 0, 0)], "petrol")
                    for dx in dividers:
                        path_bar(
                            kit, box_xy(-0.32, 0.30, -0.10, 0.22 * size),
                            [(dx - 0.045, 0, 0), (dx + 0.045, 0, 0)], "slate",
                        )

        # Flanking structural ship hull ribs framing the outer edges of the north vault wings
        # (kept clear of the central pod rows and strictly outside X = 15.4..19.6).
        for rx in (4.55, 15.10, 19.90, 31.10):
            rib_prof = [(-0.14, 0.0), (0.14, 0.0), (0.14, 0.28), (-0.14, 0.28)]
            pts = [
                (rx, NORTH + THICK + 1.8, -1.25),
                (rx, NORTH + THICK + 4.8, -2.85),
                (rx, NORTH + THICK + 8.0, -4.65),
            ]
            path_bar(kit, rib_prof, pts, "slate")

        # Longitudinal cryo coolant mains under the first and third north terraces (split around airlock).
        for x0, x1 in ((4.5, 15.1), (19.9, 31.2)):
            for d, z, r, fin in ((2.0, -2.05, 0.11, "primer"), (4.2, -3.20, 0.09, "petrol")):
                kit.sweep(
                    round_bar(r, n=8), [(x0, NORTH + THICK + d, z), (x1, NORTH + THICK + d, z)],
                    chamfer=0, finish=fin, wear=0,
                )

    away = lambda p, a, b: np.interp(p[:, 1] - NORTH, [2.5, 8.5], [a, b])
    darken([p for p in made if p.finish == "ceramic"], lambda p: away(p, 0.55, 0.985))
    darken([p for p in made if p.finish in ("petrol", "slate", "primer")], lambda p: away(p, 0.68, 0.985))
    darken([p for p in made if p.finish == "life"], lambda p: away(p, 0.0, 0.34))


# ------------------------------------------------------------------ glazed north observation windows

# Upper profile of corner frost climbing from the pane corner inward (normalised to 0..1 half-pane width).
FROST_NORM = [
    (0.00, 0.86), (0.05, 0.70), (0.13, 0.56), (0.19, 0.42),
    (0.30, 0.32), (0.40, 0.23), (0.55, 0.16), (0.70, 0.09), (0.86, 0.05),
]


def _opening(cx, pane_w, corner, grow=0.0):
    """Rounded-corner outline of one glazed bay in (X, Z) plane."""
    w, z0, z1 = pane_w / 2 + grow, SILL - grow, HEAD + grow
    return outline([(cx - w, z0), (cx + w, z0), (cx + w, z1), (cx - w, z1)], corner + grow, steps=4)


def _ice(kit, cx, pane_w, middles):
    """Angled corner frost sheet on a glazed bay, matching Map 1's window language."""
    rng = kit.random(f"ice-{cx:.2f}")
    w = pane_w / 2 + 0.02
    tall = {side: rng.uniform(0.75, 1.12) for side in (-1, 1)}
    up = [
        (cx + side * (w - u * w), h * tall[side] + 0.02)
        for side in (-1, 1)
        for u, h in (FROST_NORM if side < 0 else FROST_NORM[::-1])
    ]
    sheet = kit.sweep(
        outline([(cx + w, -0.03), *up[::-1], (cx - w, -0.03)], 0),
        [(0, 0, 0), (0, 0, 0.012)],
        chamfer=0, up=(0, 1, 0), finish="frost", wear=0,
        at=(0, NORTH + 0.10, SILL), turn=(68, 0, 0),
    )
    arr = np.array(middles)
    rim = lambda p: np.clip((pane_w / 2 - np.min(np.abs(p[:, None, 0] - arr), axis=1)) / (0.55 * pane_w), 0, 1)
    darken(
        [sheet],
        lambda p: 0.15 + 0.55 * rim(p) + 0.75 * np.clip((p[:, 2] - SILL) / 0.8, 0, 1),
        np.array([0.015, 0.045, 0.08]),
    )


def _window_bay(kit, x_start, x_end, middles, pane_w, corner):
    """Cast primer window wall, petrol clamp rings, rubber gaskets, and corner frost."""
    body = shapes.plate(
        [(x_start, SILL - 0.10), (x_end, SILL - 0.10), (x_end, TALL), (x_start, TALL)],
        THICK,
        holes=[_opening(x, pane_w, corner) for x in middles],
        edge=0.03,
    )
    for f in body.faces:
        f.kind = MAIN
    frame = kit.add(body, finish="primer", wear=0, at=(0, NORTH + THICK, 0), turn=(90, 0, 0))
    for x in middles:
        def ring(off, y):
            return [(q[0], y, q[1]) for q in _opening(x, pane_w, corner, off).pts]
        kit.sweep(
            outline([(-0.048, -0.028), (0.048, -0.028), (0.034, 0.034), (-0.034, 0.034)], 0),
            ring(0.072, NORTH), closed=True, up=(0, -1, 0), finish="petrol", wear=0,
        )
        kit.sweep(
            outline([(-0.032, -0.028), (0.032, -0.028), (0.0, 0.028)], 0),
            ring(0.0, NORTH + 0.20), closed=True, up=(0, -1, 0), finish="rubber", wear=0, chamfer=0,
        )
        _ice(kit, x, pane_w, middles)
    surface.tint(
        frame, 0xC6DCE8,
        lambda p: 0.72 * np.clip(1.1 - (p[:, 2] - SILL) / 0.5, 0, 1) * (p[:, 1] > NORTH + 0.035) * (p[:, 2] > SILL - 0.02),
    )


def _window_parapet(kit, x_start, x_end, middles, pane_w):
    """Parapet wall, leaning ceramic sill, short frames, and mullion roof ribs under a window run."""
    stops = [x_start + 0.10]
    for i, x in enumerate(middles):
        stops.append(x)
        if i < len(middles) - 1:
            stops.append(x + (pane_w + MULLION) / 2)
    stops.append(x_end - 0.10)
    with kit.placed(at=(0, NORTH, 0)):
        for a, b in zip(stops, stops[1:]):
            if b - a > 0.24:
                kit.sweep(flat(0.17, 0.70, 0.02), [(a + 0.10, 0, 0), (b - 0.10, 0, 0)], finish="primer", chamfer=0, wear=0)
        for x in stops:
            pts = [(0.08, 0.0), (-0.18, 0.0), (-0.18, 0.07), (-0.13, 0.14), (-0.09, 0.30), (-0.09, 0.60), (-0.04, 0.735), (0.08, 0.735)]
            silhouette(kit, pts, x, 0.18, "petrol", 0)
        path_bar(kit, box_xy(0.06, 0.38, 0.0, 0.74), [(x_start, 0, 0), (x_end, 0, 0)], "dark")
        path_bar(kit, box_xy(-0.03, 0.08, 0.0, 0.13), [(x_start, 0, 0), (x_end, 0, 0)], "dark")
        # Ceramic leaning sill under all panes.
        nose = [(0.06, 0.70)] + arc(-0.09, 0.745, 0.045, 270, 90, 4) + [(0.06, 0.79)]
        kit.sweep(outline(nose, 0), [(x_start + 0.06, 0, 0), (x_end - 0.06, 0, 0)], finish="ceramic", chamfer=0, cut=2, wear=0)
        # Petrol roof-carrying frame over each interior mullion.
        for m, n in zip(middles, middles[1:]):
            mx = (m + n) / 2
            pts = (
                [(0.05, SILL - 0.04), (-0.05, SILL - 0.04), (-0.085, SILL + 0.12)]
                + arc(0.16, TALL - 0.21, 0.25, 180, 90, 4)
                + [(0.42, TALL + 0.04), (0.42, TALL - 0.10), (0.05, TALL - 0.10)]
            )
            silhouette(kit, pts, mx, 0.16, "petrol", 0.03, wear=0)


def windows(kit):
    """West (3-bay) and East (4-bay) glazed north observation windows + parapets."""
    _window_bay(kit, 7.75, 13.38, MIDDLES_W, PANE_W, corner=0.34)
    _window_parapet(kit, 7.75, 13.38, MIDDLES_W, PANE_W)

    _window_bay(kit, 21.62, 29.875, MIDDLES_E, PANE_E, corner=0.36)
    _window_parapet(kit, 21.62, 29.875, MIDDLES_E, PANE_E)


# ------------------------------------------------------------------ full-height north & chamfer walls

def _chamfer_wall(kit, a, b):
    """Full-height 45 deg NW or NE chamfer bulkhead with ship frames, overhead cryo pipes & cable tray."""
    length = math.dist(a, b)
    n = 2
    stops = [0.16 + (length - 0.32) * i / n for i in range(n + 1)]
    with on_wall(kit, a, b):
        for s, e in zip(stops, stops[1:]):
            run = [(s + 0.11, 0, 0), (e - 0.11, 0, 0)]
            kit.sweep(flat(0.17, 1.22, 0.02), run, finish="petrol", chamfer=0, wear=0)
            kit.sweep(rolled(1.28, TALL, 0.10), run, finish="primer", chamfer=0, wear=0)
        for s in stops:
            rib(kit, s)
        path_bar(kit, box_xy(0.06, 0.20, 0.0, 1.30), [(-0.04, 0, 0), (length + 0.04, 0, 0)], "dark")
        path_bar(kit, box_xy(0.14, 0.40, 0.0, TALL - 0.06), [(-0.04, 0, 0), (length + 0.04, 0, 0)], "dark")
        path_bar(kit, box_xy(-0.03, 0.08, 0.0, 0.13), [(0.0, 0, 0), (length, 0, 0)], "dark")
        # Overhead cryo pipe pair returning into wall ends.
        for z, r in ((3.02, 0.06), (3.20, 0.045)):
            kit.sweep(
                round_bar(r, n=8),
                [(0.38, 0.28, z), (0.38, -0.18, z), (length - 0.38, -0.18, z), (length - 0.38, 0.28, z)],
                0.13, chamfer=0, finish="primer", wear=0,
            )
        # Overhead cable tray + dark hose bundle.
        tray = [(-0.34, 3.36), (-0.34, 3.50), (-0.29, 3.50), (-0.29, 3.42), (-0.07, 3.42), (-0.07, 3.50), (-0.02, 3.50), (-0.02, 3.36)]
        path_bar(kit, tray, [(0.12, 0, 0), (length - 0.12, 0, 0)], "dark")
        kit.sweep(
            outline([(-0.27, 3.40), (-0.26, 3.46), (-0.21, 3.485), (-0.15, 3.485), (-0.10, 3.46), (-0.09, 3.40)], 0),
            [(0.14, 0, 0), (length - 0.14, 0, 0)],
            chamfer=0, finish="hose", wear=0,
        )


def _return_grille_wall(kit):
    """North-west solid bulkhead (`X = 5.125 .. 7.75`) framing the return-grille hatch opening.

    Leaves `X = 6.18 .. 7.57, Z = 0.0 .. 1.48` completely open (no panel, skirting or backing)
    and keeps `Y < -2.5` clear above it for `hatches.py`'s vertical air-trunk pipe at X = 6.875.
    """
    with kit.placed(at=(0, NORTH, 0)):
        # West pier (X = 5.125 .. 6.18): solid bulkhead between NW chamfer and hatch opening.
        path_bar(kit, box_xy(0.06, 0.20, 0.0, 1.30), [(5.125, 0, 0), (RET_X0, 0, 0)], "dark")
        path_bar(kit, box_xy(0.14, 0.40, 0.0, TALL - 0.06), [(5.125, 0, 0), (RET_X0, 0, 0)], "dark")
        path_bar(kit, box_xy(-0.03, 0.08, 0.0, 0.13), [(5.125, 0, 0), (RET_X0, 0, 0)], "dark")
        kit.sweep(flat(0.17, 1.22, 0.02), [(5.34, 0, 0), (5.97, 0, 0)], finish="slate", chamfer=0, wear=0)
        kit.sweep(rolled(1.28, TALL, 0.10), [(5.34, 0, 0), (5.97, 0, 0)], finish="primer", chamfer=0, wear=0)
        rib(kit, 5.24, width=0.18)
        rib(kit, 6.08, width=0.18)  # right edge 6.17 < RET_X0 (6.18)

        # Header & upper wall strictly above Z = 1.48 across X = 6.18 .. 7.57 (0..1.48 completely open!).
        path_bar(kit, box_xy(0.02, 0.40, RET_Z1, 1.66), [(RET_X0 - 0.04, 0, 0), (RET_X1 + 0.04, 0, 0)], "dark")
        path_bar(kit, box_xy(0.14, 0.40, 1.62, TALL - 0.06), [(RET_X0 - 0.04, 0, 0), (RET_X1 + 0.04, 0, 0)], "dark")
        # Recessed primer upper panel so the vertical trunk pipe at Y = -2.84 sits cleanly in front.
        kit.sweep(rolled(1.66, TALL, face=0.08), [(RET_X0 + 0.02, 0, 0), (RET_X1 - 0.02, 0, 0)], finish="primer", chamfer=0, wear=0)

        # Narrow east jamb pier (X = 7.57 .. 7.75) bridging cleanly into the West observation window frame.
        path_bar(kit, box_xy(0.06, 0.40, 0.0, TALL - 0.06), [(RET_X1, 0, 0), (7.78, 0, 0)], "dark")
        path_bar(kit, box_xy(-0.03, 0.08, 0.0, 0.13), [(RET_X1, 0, 0), (7.76, 0, 0)], "dark")
        rib(kit, 7.67, width=0.18)  # left edge 7.58 > RET_X1 (7.57)


def _airlock_recess(kit):
    """North Airlock Recess (`BOUNDARY[2..5]`): slate/primer bulkheads + warm ivory console upper fascia.

    Leaves `X = 16.025 .. 18.975, Z = 0.0 .. 3.00` completely open on `Y = -0.75` for `door.py`.
    """
    b2, b3, b4, b5 = BOUNDARY[2], BOUNDARY[3], BOUNDARY[4], BOUNDARY[5]
    west_run = [(*b2, 0), (*b3, 0), (DOOR_X0 - 0.02, AIRLOCK_Y, 0)]
    east_run = [(DOOR_X1 + 0.02, AIRLOCK_Y, 0), (*b4, 0), (*b5, 0)]

    for path in (west_run, east_run):
        # Slate lower wainscot, primer mid-panel, warm ivory (`console`) rolled upper fascia band.
        # Keep rolled `roll + over = 0.14 + 0.02 = 0.16 < bend (0.20)` so 90 deg bends stay manifold.
        kit.sweep(flat(0.16, 0.96, 0.0), path, 0.20, finish="slate", chamfer=0, wear=0)
        kit.sweep(flat(1.04, 2.50, 0.0), path, 0.20, finish="primer", chamfer=0, wear=0)
        kit.sweep(rolled(2.56, TALL, face=0.0, roll=0.14, over=0.02), path, 0.20, finish="console", chamfer=0, wear=0)
        # Horizontal dark bumper/reveal strip between wainscot and mid-panel, plus dark skirting & backing.
        path_bar(kit, box_xy(-0.02, 0.06, 0.95, 1.05), path, "dark", bend=0.20)
        path_bar(kit, box_xy(-0.02, 0.06, 0.0, 0.15), path, "rubber", bend=0.20)
        path_bar(kit, box_xy(0.055, 0.14, 0.0, 3.38), path, "dark", bend=0.20)
        path_bar(kit, box_xy(0.13, 0.40, 0.0, TALL - 0.06), path, "dark", bend=0.20)

    # Petrol ship framing ribs at the airlock recess entrance corners & cheeks.
    for a, b, ats in (
        (b2, b3, (0.20, 1.48)),
        (b4, b5, (0.27, 1.55)),
    ):
        with on_wall(kit, a, b):
            for at in ats:
                rib(kit, at, deep=0.08, width=0.16)

    # Rolled warm ivory header panel strictly above the 3.00 m doorway (clears `door.py` lintel & track).
    kit.sweep(
        rolled(DOOR_TOP + 0.04, TALL, face=0.0, roll=0.14, over=0.02),
        [(DOOR_X0 + 0.03, AIRLOCK_Y, 0), (DOOR_X1 - 0.03, AIRLOCK_Y, 0)],
        finish="console", chamfer=0, wear=0,
    )
    path_bar(
        kit, box_xy(0.055, 0.12, DOOR_TOP + 0.10, 3.42),
        [(DOOR_X0 - 0.08, AIRLOCK_Y, 0), (DOOR_X1 + 0.08, AIRLOCK_Y, 0)], "dark",
    )
    path_bar(
        kit, box_xy(0.13, 0.40, 3.16, TALL - 0.06),
        [(DOOR_X0 - 0.08, AIRLOCK_Y, 0), (DOOR_X1 + 0.08, AIRLOCK_Y, 0)], "dark",
    )


def north_walls(kit):
    """All full-height north walls (`BOUNDARY[0..7]`): NW/NE chamfers, return grille pier, airlock recess."""
    _chamfer_wall(kit, BOUNDARY[0], BOUNDARY[1])
    _return_grille_wall(kit)
    _airlock_recess(kit)
    _chamfer_wall(kit, BOUNDARY[6], BOUNDARY[7])


# ------------------------------------------------------------------ waist-high layered cutaway walls

def _arrival_bulkhead(kit):
    """Subtle closed pressure-door threshold & lower bulkhead relief in the South arrival recess (`Y = -42.0`)."""
    y = BOUNDARY[15][1]  # -42.0
    cx = EXIT_DOOR[0]    # 17.50
    half = 1.475         # matches 2.95 m north airlock door width
    with kit.collect() as made:
        # Recessed lower pressure-door leaves (console warm ivory), cut cleanly at Z = CUT - 0.04.
        for side in (-1, 1):
            xa = cx + side * 0.045
            xb = cx + side * (half - 0.03)
            x0, x1 = min(xa, xb), max(xa, xb)
            path_bar(kit, box_xy(-0.045, 0.05, 0.05, CUT - 0.04), [(x1, y, 0), (x0, y, 0)], "console")
            # Low steel kickplate on each closed arrival leaf.
            path_bar(kit, box_xy(-0.06, -0.025, 0.05, 0.36), [(x1 - 0.05, y, 0), (x0 + 0.05, y, 0)], "steel")
        # Rubber center seal between the closed leaves.
        path_bar(kit, box_xy(-0.055, 0.05, 0.05, CUT - 0.04), [(cx + 0.048, y, 0), (cx - 0.048, y, 0)], "rubber")
        # Worn steel arrival sill plate extending 0.28 m into the arrival recess deck (readable from 54 deg camera).
        path_bar(kit, box_xy(-0.28, 0.06, 0.0, 0.046), [(cx + half + 0.14, y, 0), (cx - half - 0.14, y, 0)], "steel")
        # Dark rubber threshold tread strip inset along the arrival sill.
        path_bar(kit, box_xy(-0.20, -0.10, 0.035, 0.058), [(cx + half - 0.04, y, 0), (cx - half + 0.04, y, 0)], "rubber")
        # Flanking petrol pressure-frame jamb shoes.
        for side in (-1, 1):
            jx = cx + side * (half + 0.13)
            path_bar(kit, box_xy(-0.18, 0.06, 0.0, CUT - 0.02), [(jx + 0.14, y, 0), (jx - 0.14, y, 0)], "petrol")
    darken([p for p in made if p.finish in ("console", "petrol")], lambda p: 0.78 * np.clip((p[:, 2] - 0.78) / 0.18, 0, 1))


def low_walls(kit):
    """Layered waist-high (`CUT = 1.04 m`) cutaway walls around East, South and West perimeters.

    Split cleanly into three runs leaving `'suture cut'` (`Y = -30.75 .. -29.00` on East) and
    `'west plenum'` (`Y = -26.45 .. -24.80` on West) 100% open for `hatches.py`.
    """
    run_east_upper = [(*p, 0) for p in BOUNDARY[7:12]] + [(32.5, EAST_HATCH_Y[1], 0)]
    run_south_loop = [(32.5, EAST_HATCH_Y[0], 0)] + [(*p, 0) for p in BOUNDARY[12:22]] + [(0.625, WEST_HATCH_Y[0], 0)]
    run_west_upper = [(0.625, WEST_HATCH_Y[1], 0)] + [(*p, 0) for p in BOUNDARY[22:24]] + [(*BOUNDARY[0], 0)]
    runs = (run_east_upper, run_south_loop, run_west_upper)

    inner_sec = box_xy(0.0, 0.06, 0.0, CUT)
    pad_sec = [(0.05, 0.01), (0.27, 0.01), (0.27, 0.83), (0.22, 0.90), (0.12, 0.90), (0.05, 0.85)]
    hull_sec = box_xy(0.25, 0.36, -0.02, 0.72)
    flange_sec = box_xy(0.34, 0.41, -1.25, CUT - 0.01)
    skirt_sec = box_xy(-0.025, 0.02, 0.0, 0.13)

    with kit.collect() as made:
        for i, p in enumerate(runs):
            path_bar(kit, inner_sec, p, "primer" if i != 1 else "slate")
            path_bar(kit, pad_sec, p, "pad")
            path_bar(kit, hull_sec, p, "hull")
            path_bar(kit, flange_sec, p, "dark")
            path_bar(kit, skirt_sec, p, "rubber")

        # Structural cutaway frame ribs every ~1.75 m + subtle petrol inner pilasters on East/West walls.
        low_pts = BOUNDARY[7:] + [BOUNDARY[0]]
        for idx, (a, b) in enumerate(zip(low_pts, low_pts[1:])):
            is_east_hatch_seg = (idx == 4)   # (32.5, -27.8125) -> (32.5, -38.3125)
            is_west_hatch_seg = (idx == 14)  # (0.625, -28.4375) -> (0.625, -18.4375)
            is_south_door_seg = (idx == 8)   # (21.5625, -42.0) -> (13.4375, -42.0)
            is_side_wall = (abs(a[0] - b[0]) < 1e-4) and (a[0] < 3.0 or a[0] > 32.0)
            with on_wall(kit, a, b):
                for at in stations(a, b, FRAME):
                    t = at / max(math.dist(a, b), 1e-6)
                    wx = a[0] + (b[0] - a[0]) * t
                    wy = a[1] + (b[1] - a[1]) * t
                    if is_east_hatch_seg and (EAST_HATCH_Y[0] - 0.14 < wy < EAST_HATCH_Y[1] + 0.14):
                        continue
                    if is_west_hatch_seg and (WEST_HATCH_Y[0] - 0.14 < wy < WEST_HATCH_Y[1] + 0.14):
                        continue
                    if is_south_door_seg and (15.75 < wx < 19.25):
                        continue
                    # Internal frame rib crossing the quilted insulation layer.
                    path_bar(kit, box_xy(0.04, 0.35, 0.48, 0.96), [(at - 0.07, 0, 0), (at + 0.07, 0, 0)], "dark")
                    # Inner petrol pilasters on side walls, skipping props in SOLID_PUMP and SOLID_TELEMETRY.
                    if is_side_wall:
                        in_pump = (wx < 1.0) and (SOLID_PUMP[2] - 0.15 < wy < SOLID_PUMP[3] + 0.15)
                        in_tele = (wx > 34.0) and (SOLID_TELEMETRY[2] - 0.15 < wy < SOLID_TELEMETRY[3] + 0.15)
                        if not (in_pump or in_tele):
                            silhouette(kit, [(0.02, 0.0), (-0.045, 0.0), (-0.045, 0.95), (0.02, 0.97)], at, 0.16, "petrol", 0)

    # Darken the cut top cleanly so the player's eye reads the room silhouette without bright fill noise.
    darken(
        [p for p in made if p.finish in ("pad", "primer", "slate", "petrol")],
        lambda p: 0.82 * np.clip((p[:, 2] - 0.78) / 0.14, 0, 1),
    )
    _arrival_bulkhead(kit)


# ------------------------------------------------------------------ east & west outer sleeper vault galleries

def _gallery_rib_profile(out_start, out_end):
    """Stepped horizontal/vertical hull rib cross-section (no steep bright west-facing slopes)."""
    steps = [
        (out_start, -0.32),
        (out_start + 0.95, -0.32),
        (out_start + 0.95, -1.05),
        (out_start + 1.95, -1.05),
        (out_start + 1.95, -2.00),
        (out_start + 2.95, -2.00),
        (out_start + 2.95, -3.00),
        (out_end, -3.00),
        (out_end, -4.65),
        (out_end - 0.55, -4.65),
        (out_start + 2.55, -3.55),
        (out_start + 1.55, -2.55),
        (out_start + 0.55, -1.55),
        (out_start, -1.25),
    ]
    return [(min(x, out_end), z) for x, z in steps]


def _side_gallery(kit, side):
    """Deep ship-wide sleeper vault gallery flanking West (`side=-1`) or East (`side=+1`) cutaway walls.

    Adds ~245 sleepers per side (~490 combined), stepped ship hull ribs every ~3.5 m, cryo header
    pipes, and dark stepped hull curtains sinking smoothly into `ABYSS`.
    Terminates cleanly at Y = -5.20 (NW/NE chamfer) and Y = -38.10 (SW/SE chamfer) with zero corner clash.
    """
    rng = kit.random(f"side-gallery-{'W' if side < 0 else 'E'}")
    y_north, y_south = -5.20, -38.10

    # Outer wall X coordinates on this flank:
    # Inner (recessed) flank vs outer (overlook/manifold bay) flank.
    if side < 0:
        x_inner_wall = 2.09          # outer face of X = 2.5 wall
        x_outer_wall = 0.215         # outer face of X = 0.625 manifold bay
        bay_y = (-28.4375, -18.4375)
        hatch_clear = (-26.70, -24.45)
        recess_skip_y = (-28.60, -18.25)
        rib_ys = [-5.20, -8.70, -12.10, -15.50, -18.45, -21.65, -24.45, -26.75, -28.65, -31.85, -35.00, -38.10]
        yaw = 90.0                   # local +X -> +Y, local +Z leans +X (inward) & +Z (up)
        lean = 34.0
    else:
        x_inner_wall = 32.91         # outer face of X = 32.5 wall
        x_outer_wall = 34.785        # outer face of X = 34.375 overlook bay
        bay_y = (-27.8125, -10.625)
        hatch_clear = (-31.05, -28.60)
        # Keep recess-fill terraces clear across both the Overlook bay AND the tight slot down to 'suture cut'.
        recess_skip_y = (-31.10, -10.45)
        rib_ys = [-5.20, -8.25, -10.65, -14.10, -17.55, -21.00, -24.45, -27.95, -31.10, -34.60, -38.10]
        yaw = -90.0                  # local +X -> -Y, local +Z leans -X (inward) & +Z (up)
        lean = 28.0                  # gentler tilt on east side so faces stay calm under rim light

    # Continuous outer terraces (outside the protruding bay) + recess-fill terraces (outside the recessed wall).
    outer_terraces = [
        (x_outer_wall + side * (0.76 + 0.96 * i), -1.10 - 0.96 * i, 1.0 - 0.04 * i, False, i)
        for i in range(4)
    ]
    recess_terraces = [
        (x_inner_wall + side * (0.66 + 0.92 * i), -0.95 - 0.84 * i, 0.98 - 0.03 * i, True, i)
        for i in range(2)
    ]

    with kit.collect() as made:
        # 1. Stepped sleeper terraces with joined mini_capsule + life spark rows placed cleanly inside rib bays.
        for tx, tz, size, recess_only, tier_idx in recess_terraces + outer_terraces:
            pods, lights = [], []
            for ry_n, ry_s in zip(rib_ys, rib_ys[1:]):
                span = ry_n - ry_s
                usable = span - 0.56  # >= 0.28 m clearance from each rib centerline (zero pod-rib overlap)
                n_pods = int(usable / 0.47)
                if n_pods <= 0:
                    continue
                mid_y = 0.5 * (ry_n + ry_s)
                if recess_only and (recess_skip_y[0] < mid_y < recess_skip_y[1]):
                    continue
                if (recess_only or tier_idx < 2) and (hatch_clear[0] < mid_y < hatch_clear[1]):
                    continue
                step = usable / n_pods
                for k in range(n_pods):
                    py = (ry_n - 0.28) - (k + 0.5) * step
                    if recess_only and (recess_skip_y[0] < py < recess_skip_y[1]):
                        continue
                    if (recess_only or tier_idx < 2) and (hatch_clear[0] < py < hatch_clear[1]):
                        continue
                    lx = py if side < 0 else -py
                    pods.append(mini_capsule(0.68 * size, 0.39 * size, 0.16 * size).moved((lx, 0.0, 0.0)))
                    lights.append(spark(lx, -0.02 * size, 0.152 * size, r=rng.uniform(.042, .061)))

            with kit.placed(at=(tx, 0.0, tz), turn=(lean, 0, yaw)):
                if pods:
                    kit.add(shapes.join(pods), finish="ceramic", wear=0)
                if lights:
                    kit.add(shapes.join(lights), finish="life", group="life-lights", wear=0)
                # Dark structural rack shelf beam carrying the pods.
                if not recess_only:
                    a_lx = (y_south if side < 0 else -y_north)
                    b_lx = (y_north if side < 0 else -y_south)
                    path_bar(kit, box_xy(-0.36, 0.34, -0.14, 0.01), [(a_lx, 0, 0), (b_lx, 0, 0)], "petrol")
                else:
                    spans = [
                        (recess_skip_y[1], y_north),
                        (y_south, recess_skip_y[0]),
                    ]
                    for sy0, sy1 in spans:
                        if sy1 - sy0 < 0.8:
                            continue
                        a_lx = sy0 if side < 0 else -sy1
                        b_lx = sy1 if side < 0 else -sy0
                        path_bar(kit, box_xy(-0.34, 0.32, -0.13, 0.01), [(a_lx, 0, 0), (b_lx, 0, 0)], "petrol")

        # 2. Stepped dark outer hull curtain backing the gallery so no void cracks open to the sky.
        curtain_path = [(x_outer_wall, y_south, 0.0), (x_outer_wall, y_north, 0.0)] if side < 0 else [(x_outer_wall, y_north, 0.0), (x_outer_wall, y_south, 0.0)]
        curtain_sec = [
            (0.0, -1.65), (1.15, -1.65), (1.15, -2.55), (2.20, -2.55),
            (2.20, -3.55), (3.30, -3.55), (3.30, -4.60), (4.60, -4.60),
            (4.60, -4.85), (3.10, -4.85), (3.10, -3.80), (2.00, -3.80),
            (2.00, -2.80), (0.95, -2.80), (0.95, -1.90), (0.0, -1.90),
        ]
        sheet = shapes.sweep(outline(curtain_sec, 0), curtain_path, chamfer=0)
        for f in sheet.faces:
            f.smooth = 0
        kit.add(sheet, finish="hull", cut=3, wear=0)

        # Recessed floor shelf closing the narrow gap between recessed wall (x_inner_wall) and x_outer_wall.
        for sy0, sy1 in ((bay_y[1] + 0.05, y_north), (y_south, bay_y[0] - 0.05)):
            x0, x1 = sorted((x_inner_wall - side * 0.08, x_outer_wall + side * 0.12))
            slab(kit, [(x0, sy0), (x1, sy0), (x1, sy1), (x0, sy1)], -1.92, -1.66, "hull", cut=2)

        # 3. Stepped ship hull ribs framing the sleeper bays & hatch backs cleanly.
        for ry in rib_ys:
            in_bay = bay_y[0] - 0.10 <= ry <= bay_y[1] + 0.10
            x_start = x_outer_wall if in_bay else x_inner_wall
            out_span = 4.45 if in_bay else (4.45 + abs(x_outer_wall - x_inner_wall))
            prof_hull = _gallery_rib_profile(-0.06, out_span)
            with kit.placed(at=(x_start, ry, 0.0), turn=90.0 if side < 0 else -90.0):
                silhouette(kit, prof_hull, 0.0, 0.22, "hull", 0)
                cap = [(0.0, -0.30), (0.95, -0.30), (0.95, -0.42), (0.0, -0.42)]
                silhouette(kit, cap, 0.0, 0.14, "slate", 0)
                cap2 = [(0.92, -1.03), (1.95, -1.03), (1.95, -1.16), (0.92, -1.16)]
                silhouette(kit, cap2, 0.0, 0.14, "slate", 0)

        # 4. Longitudinal primer & petrol cryo header pipes running along the flank below deck level.
        for out_off, pz, pr, fin in (
            (0.32, -0.68, 0.11, "primer"),
            (1.26, -1.52, 0.09, "petrol"),
            (2.28, -2.50, 0.08, "petrol"),
        ):
            px = x_outer_wall + side * out_off
            kit.sweep(round_bar(pr, n=8), [(px, y_south, pz), (px, y_north, pz)], chamfer=0, finish=fin, wear=0)

    # Smooth distance fade into ABYSS: structural hull/rack fades fast, life sparks glow gently in periphery.
    darken(
        [p for p in made if p.finish in ("hull", "slate", "primer", "petrol")],
        lambda p: np.interp(from_room(p), [0.35, 1.8, 4.6], [0.40, 0.72, 0.985]),
    )
    darken(
        [p for p in made if p.finish == "ceramic"],
        lambda p: np.interp(from_room(p), [0.40, 2.0, 4.8], [0.50, 0.78, 0.985]),
    )
    darken(
        [p for p in made if p.finish == "life"],
        lambda p: np.interp(from_room(p), [0.40, 2.4, 5.2], [0.0, 0.18, 0.38]),
    )


def side_vault_galleries(kit):
    """Both West and East outer ship-wide sleeper vault galleries."""
    _side_gallery(kit, -1)
    _side_gallery(kit, +1)


# ------------------------------------------------------------------ south outer hull & north roof caps

def outside_hull(kit):
    """Stepped South outer hull ribs/pipes + North tall-wall roof caps (keeping airlock vestibule clear)."""
    with kit.collect() as made:
        # 1. South outer hull along SE chamfer, South bulkhead (including arrival recess), and SW chamfer.
        south_shore = [BOUNDARY[12], BOUNDARY[13], BOUNDARY[14], BOUNDARY[15], BOUNDARY[16], BOUNDARY[17], BOUNDARY[18], BOUNDARY[19]]
        skin = [
            (0.36, -0.95), (1.15, -0.95), (1.15, -1.85), (2.05, -1.85),
            (2.05, -2.95), (3.15, -2.95), (3.15, -3.20), (1.85, -3.20),
            (1.85, -2.05), (0.95, -2.05), (0.95, -1.15), (0.36, -1.15),
        ]
        sheet = shapes.sweep(outline(skin, 0), [(*p, 0) for p in south_shore], chamfer=0)
        for f in sheet.faces:
            f.smooth = 0
        kit.add(sheet, finish="hull", cut=3, wear=0)

        # Stepped structural deck ribs along the long South runs & SE/SW chamfers.
        rib_south = [
            (0.36, -0.10), (1.12, -0.10), (1.12, -0.98), (2.02, -0.98),
            (2.02, -1.90), (3.05, -1.90), (3.05, -2.95), (2.05, -2.95),
            (1.15, -1.85), (0.36, -1.00),
        ]
        for a, b in zip(south_shore, south_shore[1:]):
            if math.dist(a, b) < 2.2:
                continue
            with on_wall(kit, a, b):
                for at in stations(a, b, 2.20):
                    silhouette(kit, rib_south, at, 0.16, "primer", 0)

        # Twin longitudinal petrol/primer cryo pipes along the South hull.
        for out, z, r, fin in ((0.78, -0.35, 0.11, "primer"), (1.42, -1.25, 0.09, "petrol")):
            kit.sweep(
                round_bar(r, n=8), [(*p, z) for p in offset(south_shore, out)],
                0.28, chamfer=0, finish=fin, wear=0,
            )
        path_bar(kit, box_xy(1.65, 1.98, -1.55, -1.42), [(*p, 0) for p in south_shore], "dark")

        # 2. North tall-wall roof caps behind NW chamfer, West window, airlock cheeks, East window, NE chamfer.
        # Split strictly into West & East wings so `X = 15.4 .. 19.6, Y = -0.75 .. +2.2` stays 100% open for `door.py`!
        west_tall = [BOUNDARY[0], BOUNDARY[1], BOUNDARY[2], BOUNDARY[3], (VEST_X0 - 0.05, AIRLOCK_Y)]
        east_tall = [(VEST_X1 + 0.05, AIRLOCK_Y), BOUNDARY[4], BOUNDARY[5], BOUNDARY[6], BOUNDARY[7]]

        w_back = offset(west_tall, 0.30)
        w_edge = [(VEST_X0 - 0.05, 1.25), (4.40, 1.25), (0.75, -3.40)]
        slab(kit, w_back + w_edge, TALL - 0.24, TALL - 0.12, "hull", cut=2)

        e_back = offset(east_tall, 0.30)
        e_edge = [(34.25, -3.40), (30.60, 1.25), (VEST_X1 + 0.05, 1.25)]
        slab(kit, e_back + e_edge, TALL - 0.24, TALL - 0.12, "hull", cut=2)

        # Structural roof ribs running north over both tall roof caps.
        for seg_a, seg_b, reach in (
            (BOUNDARY[0], BOUNDARY[1], 1.55),
            (BOUNDARY[1], BOUNDARY[2], 1.55),
            (BOUNDARY[5], BOUNDARY[6], 1.55),
            (BOUNDARY[6], BOUNDARY[7], 1.55),
        ):
            with on_wall(kit, seg_a, seg_b):
                for at in stations(seg_a, seg_b, 2.0):
                    path_bar(kit, box_xy(-0.07, 0.07, 0.0, 0.16), [(at, 0.34, TALL - 0.16), (at, 0.34 + reach, TALL - 0.16)], "primer")
        # Longitudinal petrol roof header beams over the window wings (clear of vestibule).
        path_bar(kit, box_xy(-0.10, 0.10, 0.0, 0.22), [(5.2, NORTH + 1.35, TALL - 0.16), (13.6, NORTH + 1.35, TALL - 0.16)], "petrol")
        path_bar(kit, box_xy(-0.10, 0.10, 0.0, 0.22), [(21.4, NORTH + 1.35, TALL - 0.16), (29.8, NORTH + 1.35, TALL - 0.16)], "petrol")

    darken(made, lambda p: np.interp(from_room(p), [0.30, 1.30, 3.20], [0.34, 0.68, 0.985]))


# ------------------------------------------------------------------ entry point

def pressure_regulators(kit):
    """Two balancing rams at the jambs. Each tees into the door header."""
    for side in (-1, 1):
        with kit.placed(at=(17.50 + side * 2.92, AIRLOCK_Y, 0)):
            kit.plate(rect(1.50, 1.99, .13), .13, finish="dark",
                      at=(0, .04, 1.58), turn=(90, 0, 0))
            kit.plate(rect(1.32, 1.80, .11), .065, finish="petrol",
                      at=(0, -.07, 1.58), turn=(90, 0, 0))
            for x in (-.32, .32):
                feed_z = 2.83 - x * side * .56
                kit.sweep(round_bar(.067, n=8),
                          [(x, -.158, .65), (x, -.158, feed_z), (-side * 1.18, -.158, feed_z)],
                          .13, chamfer=0, finish="steel")
                kit.lathe([(0, 0), (.17, 0), (.17, .85), (.13, .94), (0, .94)], 10, r=0,
                          finish="enamel", at=(x, -.158, .93))
                for z in (.90, 1.74, 2.31):
                    kit.lathe([(0, 0), (.19, 0), (.19, .103), (0, .103)], 10, r=0,
                              finish="primer", at=(x, -.158, z))
            kit.plate(rect(.99, .21, 0), .25, finish="slate", at=(0, -.10, 1.29), turn=(90, 0, 0))
            kit.plate(rect(.54, .085, 0), .05, edge=0, finish="life", at=(0, -.33, 1.29), turn=(90, 0, 0))


def gallery_feeds(kit):
    """Paired rails in the cut wall return through blocks to the terraces below."""
    for x, y, length, yaw in ((34.375, -16.04, 10.97, -90), (2.50, -17.87, 8.44, 90),
                              (32.50, -31.24, 6.21, -90), (2.50, -36.92, 7.68, 90)):
        with kit.placed(at=(x, y, 0), turn=yaw):
            for d, r, finish in ((.12, .071, "enamel"), (.272, .059, "brass")):
                kit.sweep(round_bar(r, n=7), [(0, d, .72), (0, d, 1.035),
                                             (length, d, 1.035), (length, d, .72)],
                          .13, chamfer=0, finish=finish)
            for u in (.53, length * .5, length - .53):
                kit.plate(rect(.56, .46, .02), .31, finish="slate", at=(u, .20, .83))
                kit.plate(rect(.39, .33, .02), .062, finish="petrol", at=(u, .20, 1.119))
                kit.plate(rect(.21, .091, 0), .035, edge=0, finish="screen", at=(u, .20, 1.162))
                kit.sweep(round_bar(.085, n=7),
                          [(u, .35, 1), (u, .63, 1), (u, .63, -1.78)], .13, chamfer=0, finish="primer")


def build(kit):
    pressure_regulators(kit)
    gallery_feeds(kit)
    north_vault(kit)
    windows(kit)
    north_walls(kit)
    low_walls(kit)
    side_vault_galleries(kit)
    outside_hull(kit)
