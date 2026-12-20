"""Shared layout coordinates and reusable habitation/luggage helpers for Residential gallery.

Game coordinates (x, y) at 32 units/metre map to Blender (x / 32, -y / 32, z):
+X is east, +Y is north, +Z is up, and the walkable deck is Z = 0.
"""

import math
import numpy as np

from kit import shapes, surface
from kit.shapes import outline, rect, round_bar

U = 32.0
WIDTH_M = 1480 / U     # 46.25 m
HEIGHT_M = 1096 / U    # 34.25 m


def bl(gx, gy):
    """Game (x, y) -> Blender (X, Y)."""
    return (gx / U, -gy / U)


def bl_rect(gx, gy, gw, gh):
    """Game [x, y, width, height] -> (x0, x1, y_south, y_north) in Blender metres."""
    x0, x1 = gx / U, (gx + gw) / U
    yn, ys = -gy / U, -(gy + gh) / U
    return (x0, x1, ys, yn)


# Clockwise game boundary -> Blender (X, Y) vertices of inner wall faces.
BOUNDARY_GAME = [
    (80, 676), (140, 616), (620, 616),
    (620, 120), (680, 60), (1360, 60), (1420, 120),
    (1420, 430), (1464, 430), (1464, 670), (1420, 670),
    (1420, 760), (1340, 820), (900, 820),
    (760, 1040), (550, 1040),
    (550, 1072), (290, 1072), (290, 1040),
    (140, 1040), (80, 980), (80, 890), (28, 890), (28, 730), (80, 730),
]
BOUNDARY = [bl(x, y) for x, y in BOUNDARY_GAME]

# Key spatial planes in Blender metres.
ARRIVAL_WALL_Y = -616 / U     # -19.25 m (Sealed Arrival Bulkhead wall)
CABIN_NORTH_Y = -60 / U       # -1.875 m (Rear north wall of Cabins 1-3)
CABIN_FRONT_N = -332 / U      # -10.375 m (North face of cutaway street-front cabin walls)
CABIN_FRONT_S = -360 / U      # -11.25 m (South face of cutaway street-front cabin walls)
CABIN_WEST_X = 620 / U        # 19.375 m
CABIN_EAST_X = 1420 / U       # 44.375 m

# Cover carts (x0, x1, y_south, y_north) in Blender metres.
COVER_QUEUE_CART = bl_rect(176, 740, 152, 54)   # (5.50, 10.25, -24.8125, -23.125)
COVER_BEND_CART = bl_rect(756, 588, 108, 58)    # (23.625, 27.00, -20.1875, -18.375)
COVER_EAST_CART = bl_rect(1200, 620, 96, 56)    # (37.50, 40.50, -21.125, -19.375)

# Solids 0..12 (x0, x1, y_south, y_north) in Blender metres.
SOLID_MANIFEST = bl_rect(504, 616, 108, 50)     # 0: (15.75, 19.125, -20.8125, -19.25)
SOLID_WALL_W = bl_rect(780, 332, 180, 28)       # 1: (24.375, 30.00, -11.25, -10.375)
SOLID_WALL_E = bl_rect(1120, 332, 140, 28)      # 2: (35.00, 39.375, -11.25, -10.375)
SOLID_PART12_N = bl_rect(872, 60, 28, 56)       # 3: (27.25, 28.125, -3.625, -1.875)
SOLID_PART12_S = bl_rect(872, 284, 28, 48)      # 4: (27.25, 28.125, -10.375, -8.875)
SOLID_PART23_N = bl_rect(1152, 60, 28, 56)      # 5: (36.00, 36.875, -3.625, -1.875)
SOLID_PART23_S = bl_rect(1152, 284, 28, 48)      # 6: (36.00, 36.875, -10.375, -8.875)
SOLID_CABIN1_BERTH = bl_rect(620, 60, 116, 52)  # 7: (19.375, 23.00, -3.50, -1.875)
SOLID_CABIN2_DESK = bl_rect(920, 60, 208, 52)   # 8: (28.75, 35.25, -3.50, -1.875)
SOLID_CABIN3_BERTH = bl_rect(1292, 60, 68, 52)  # 9: (40.375, 42.50, -3.50, -1.875)
SOLID_PORTER_RACK = bl_rect(80, 900, 48, 76)    # 10: (2.50, 4.00, -30.50, -28.125)
SOLID_WEST_CART = bl_rect(188, 616, 104, 48)    # 11: (5.875, 9.125, -20.75, -19.25)
SOLID_GATE_CURB = bl_rect(292, 616, 212, 18)    # 12: (9.125, 15.75, -19.8125, -19.25)

SPAWN = bl(420, 860)                            # (13.125, -26.875)
EXIT_DOOR = (1464 / U, -550 / U)                # (45.75, -17.1875) inner face of east exit recess

# Sealed Arrival Bulkhead span between SOLID_WEST_CART (x1=9.125) and SOLID_MANIFEST (x0=15.75):
ARRIVAL_GATE_X0 = 9.20
ARRIVAL_GATE_X1 = 15.68
ARRIVAL_GATE_CX = 0.5 * (ARRIVAL_GATE_X0 + ARRIVAL_GATE_X1)  # 12.44 m
ARRIVAL_GATE_TOP = 1.84

HATCHES = {
    "cabin_1_breach": (796 / U, -60 / U),       # (24.875, -1.875) on Cabin 1 north wall, faces south
    "cabin_3_suture": (1236 / U, -60 / U),      # (38.625, -1.875) on Cabin 3 north wall, faces south
    "baggage_hoist": (28 / U, -810 / U),        # (0.875, -25.3125) on west alcove wall, faces east
    "steward_duct": (996 / U, -820 / U),        # (31.125, -25.625) on south street wall, faces north
}

ABYSS = np.array([0.002, 0.004, 0.008])


def box(w, h):
    return [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]


def box_xy(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def bar(kit, section, a, b, finish, up=(0, 0, 1), cut=None, wear=0, **more):
    """Straight extruded closed member with sharp edges."""
    return kit.sweep(outline(section, 0), [a, b], chamfer=0, up=up, finish=finish, cut=cut, wear=wear, **more)


def on_wall(kit, a, b):
    """Local frame along a clockwise wall segment: +X from a->b, +Y outward, +Z up."""
    return kit.placed(at=(*a, 0), turn=math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])))


def darken(pieces, where, to=ABYSS):
    """Fade vertex colors toward `to` where `where(world_points) -> 0..1`."""
    for piece in (pieces if isinstance(pieces, (list, tuple)) else [pieces]):
        piece.effects.append(
            lambda c, fn=where, target=to: setattr(
                c, "color", surface._mix(c.color, target + c.color * 0.015, np.clip(fn(c.p), 0, 1))
            )
        )


def build_bellhop_cart(kit, w, d, rail_h=1.06):
    """Reusable wheeled brass-rail baggage trolley centred at local (0, 0, 0) on Z = 0.

    Fits cleanly inside a (w x d) collision rectangle with 4 swivel casters, rubber bumper
    skirt, ribbed steel deck, and curved tubular brass bellhop arches + keeper bars.
    """
    deck_w, deck_d = w - 0.08, d - 0.08
    # Rubber perimeter bumper skirt (Z = 0.17..0.27) & inset steel flatbed (Z = 0.27..0.31, socketed 1.5 cm).
    kit.plate(rect(w, d, 0.09), 0.10, edge=0.02, finish="rubber", at=(0, 0, 0.17), wear=0.4)
    kit.plate(rect(deck_w, deck_d, 0.06), 0.055, edge=0.012, finish="steel", at=(0, 0, 0.255), wear=0.75)
    # Under-frame steel chassis beams & 4 swivel caster wheels touching Z = 0.
    beam_x, beam_y = deck_w * 0.38, deck_d * 0.34
    for sy in (-1, 1):
        bar(kit, box(0.07, 0.06), (-beam_x - 0.12, sy * beam_y, 0.145), (beam_x + 0.12, sy * beam_y, 0.145), "dark")
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = sx * beam_x, sy * beam_y
            # The forged forks tuck under the bumper. The hubs are hidden at play height.
            kit.plate(rect(.13,.12,0), .13, edge=0, finish="dark", at=(cx,cy,.06))
            kit.drum(.078,.08,flange=0,n=8,finish="rubber",at=(cx,cy,.078),turn=(90,0,0))

    # Tubular brass bellhop end-arches (at X = ±(deck_w/2 - 0.10)) + mid push-bars & top ridge rail.
    end_x = deck_w * 0.5 - 0.10
    post_y = deck_d * 0.5 - 0.13
    for sx in (-1, 1):
        ex = sx * end_x
        for sy in (-1, 1):
            kit.lathe(
                [(0, 0), (0.055, 0), (0.055, 0.03), (0.042, 0.055), (0, 0.055)],
                sides=7, r=0, finish="brass", at=(ex, sy * post_y, 0.295), wear=0.8,
            )
        arch_path = [
            (ex, -post_y, 0.28),
            (ex, -post_y, rail_h - 0.16),
            (ex, -post_y * 0.55, rail_h),
            (ex, post_y * 0.55, rail_h),
            (ex, post_y, rail_h - 0.16),
            (ex, post_y, 0.28),
        ]
        kit.sweep(round_bar(0.034, n=7), arch_path, bend=0.14, finish="brass", wear=0.85)
        # Horizontal brass push/retainer crossbar at waist height.
        kit.sweep(round_bar(0.020, n=8), [(ex, -post_y - 0.005, 0.66), (ex, post_y + 0.005, 0.66)], finish="brass", wear=0.8)
    # Longitudinal north-side brass keeper rail & top tie bar with cast finials.
    kit.sweep(round_bar(0.022, n=10), [(-end_x - 0.005, 0.0, rail_h + 0.002), (end_x + 0.005, 0.0, rail_h + 0.002)], finish="brass", wear=0.85)
    kit.sweep(round_bar(0.018, n=8), [(-end_x - 0.005, post_y, 0.54), (end_x + 0.005, post_y, 0.54)], finish="brass", wear=0.7)


def build_colony_trunk(kit, length, depth, height, body_finish="trunk", lid_finish="cream_case", straps=2):
    """Hard-sided colony steamer trunk on local Z = 0 with raised lid cap, leather straps & brass clasps."""
    seam = height * 0.69
    kit.plate(rect(length, depth, 0.07), seam + 0.016, edge=0.024, finish=body_finish, wear=0.88)
    kit.plate(rect(length + 0.024, depth + 0.024, 0.08), height - seam,
              edge=0.032, finish=lid_finish, at=(0, 0, seam), wear=0.82)
    # Broad rubbed caps on the exposed leading corners.
    for side in (-1, 1):
        kit.plate(rect(0.134, 0.114, 0.036), 0.108, edge=0.015, finish="brass",
                  at=(side * (length / 2 - 0.046), -depth / 2 + 0.036, height - 0.098), wear=0.96)
    offsets = (-0.28, 0.28) if straps >= 2 else ((0,) if straps else ())
    for offset in offsets:
        x = offset * length
        kit.plate(rect(0.086, depth + 0.052, 0.016), height + 0.016, edge=0.009,
                  finish="rubber", at=(x, 0, -0.004), wear=0.6)
        kit.plate(rect(0.116, 0.046, 0.009), 0.126, edge=0.008, finish="brass",
                  at=(x, -depth / 2 - 0.025, seam - 0.06), wear=0.92)


def build_suitcase(kit, length, depth, height, finish="cream_case", trim="wood"):
    """Moulded hard-shell personal suitcase or child's small case on local Z = 0 with south handle."""
    kit.plate(rect(length, depth, 0.05), height, edge=0.022, finish=finish, at=(0, 0, 0.0), wear=0.65)
    # Equatorial seam band & brass latches.
    kit.plate(rect(length + 0.014, depth + 0.014, 0.052), 0.036, edge=0.006, finish=trim, at=(0, 0, height * 0.52), wear=0.6)
    for sx in (-0.28 * length, 0.28 * length):
        kit.plate(rect(0.06, 0.03, 0.006), 0.055, edge=0.005, finish="brass", at=(sx, -depth * 0.5 - 0.006, height * 0.50), wear=0.9)
    # Carry handle on south face (-Y).
    hw = min(0.18, length * 0.30)
    kit.sweep(
        round_bar(0.014, n=8),
        [(-hw * 0.5, -depth * 0.5 + 0.01, height * 0.54), (-hw * 0.5, -depth * 0.5 - 0.045, height * 0.54),
         (hw * 0.5, -depth * 0.5 - 0.045, height * 0.54), (hw * 0.5, -depth * 0.5 + 0.01, height * 0.54)],
        bend=0.025, finish="rubber", wear=0.4,
    )


def build_duffel(kit, length, radius, finish="blanket"):
    """Compressed travel roll with flared ends and two cinched webbing bands."""
    half = length / 2

    def ring(x, scale):
        return [(x, radius * scale * math.cos(a),
                 radius * (0.72 + scale * max(-0.74, math.sin(a))))
                for a in (i * math.pi / 6 for i in range(12))]

    profile = [(-1, 0.76), (-0.91, 1), (-0.56, 0.88), (0, 1.04),
               (0.56, 0.88), (0.91, 1), (1, 0.76)]
    kit.loft([ring(x * half, scale) for x, scale in profile],
             closed_ends=True, smooth=1, chamfer=0, finish=finish, wear=0.48)
    for side in (-1, 1):
        x = side * half * 0.56
        kit.loft([ring(x - 0.04, 0.99), ring(x + 0.04, 0.99)],
                 closed_ends=True, smooth=0, chamfer=0, finish="rubber", wear=0.55)
        kit.plate(rect(0.096, 0.084, 0.012), 0.036, edge=0.006, finish="brass",
                  at=(x, -0.026, radius * 1.71 - 0.024), wear=0.92)
