"""Shared layout coordinates and low-cost geometry helpers for Passenger vault.

Game coordinates (x, y) at 32 units/metre map to Blender (x / 32, -y / 32, z):
+X is east, +Y is north, +Z is up, and the walkable deck is Z = 0.
"""

import numpy as np

from kit import shapes, surface
from kit.shapes import MAIN, Face, outline

U = 32.0
WIDTH_M = 1120 / U     # 35.0 m
HEIGHT_M = 1350 / U    # 42.1875 m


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
    (80, 164), (164, 80),
    (430, 80), (430, 24), (690, 24), (690, 80),
    (956, 80), (1040, 164),
    (1040, 340), (1100, 340), (1100, 890), (1040, 890),
    (1040, 1226), (946, 1320),
    (690, 1320), (690, 1344), (430, 1344), (430, 1320),
    (174, 1320), (80, 1226),
    (80, 910), (20, 910), (20, 590), (80, 590),
]
BOUNDARY = [bl(x, y) for x, y in BOUNDARY_GAME]

# Chamfered chasm pits in game and Blender (X, Y).
NORTH_PIT_GAME = [
    (346, 290), (774, 290), (810, 326), (810, 580),
    (770, 620), (350, 620), (310, 580), (310, 326),
]
SOUTH_PIT_GAME = [
    (346, 830), (774, 830), (810, 866), (810, 948),
    (774, 984), (346, 984), (310, 948), (310, 866),
]
NORTH_PIT = [bl(x, y) for x, y in NORTH_PIT_GAME]
SOUTH_PIT = [bl(x, y) for x, y in SOUTH_PIT_GAME]

# Key chasm span constants in Blender metres.
CHASM_W, CHASM_E = 310 / U, 810 / U           # 9.6875 .. 25.3125 (15.625 m wide)
NORTH_CHASM_N, NORTH_CHASM_S = -290 / U, -620 / U   # -9.0625 .. -19.375
SOUTH_CHASM_N, SOUTH_CHASM_S = -830 / U, -984 / U   # -25.9375 .. -30.75
BRIDGE_N, BRIDGE_S = -620 / U, -830 / U       # -19.375 .. -25.9375 (6.5625 m wide)

# Cover & solids as (x0, x1, y_south, y_north) in Blender metres.
COVER_CART = bl_rect(222, 1124, 108, 56)      # (6.9375, 10.3125, -36.875, -35.125)
COVER_CONSOLE = bl_rect(810, 364, 62, 116)    # (25.3125, 27.25, -15.0, -11.375)
COVER_CLAMP = bl_rect(496, 230, 128, 60)      # (15.5, 19.5, -9.0625, -7.1875)

SOLID_PUMP = bl_rect(20, 600, 52, 124)        # (0.625, 2.25, -22.625, -18.75)
SOLID_TELEMETRY = bl_rect(1048, 364, 52, 136) # (32.75, 34.375, -15.625, -11.375)
SOLID_STANCHION = bl_rect(316, 80, 68, 30)    # (9.875, 12.0, -3.4375, -2.5)
SOLID_CRADLE = bl_rect(816, 1264, 128, 56)    # (25.5, 29.5, -41.25, -39.5)

SPAWN = bl(560, 1124)                         # (17.5, -35.125)
EXIT_DOOR = (560 / U, -24 / U)                # (17.5, -0.75) north airlock inner face

HATCHES = {
    "west_plenum": (20 / U, -820 / U),        # (0.625, -25.625) on west bay wall, faces east
    "stripped_rack": (560 / U, -620 / U),     # (17.5, -19.375) on bridge north lip, faces south
    "suture_cut": (1040 / U, -956 / U),       # (32.5, -29.875) on east lower wall, faces west
    "return_grille": (220 / U, -80 / U),      # (6.875, -2.5) on tall north-west wall, faces south
}

# South Chasm 9-bay rack layout (First Frame hero):
# 9 bays at 1.44 m pitch centred at X = 17.50 -> bay centres 11.74 .. 23.26.
# Bays 5 & 6 (0-indexed: centres 18.94 and 20.38, spanning X ~ 18.22 .. 21.10) are the
# stripped dark spare rack! Bay 4 (centre 17.50, dead ahead of spawn) carries the doctor's tape.
RACK_BAYS = 9
RACK_PITCH = 1.44
RACK_X0 = 17.50 - (RACK_BAYS - 1) * 0.5 * RACK_PITCH  # 11.74
STRIPPED_BAYS = (5, 6)
TAPED_BAY = 4

ABYSS = np.array([0.0018, 0.0045, 0.0095])


def bay_x(bay):
    """World X of bay 0..8 across the 9-bay chasm north wall."""
    return RACK_X0 + bay * RACK_PITCH


def box(w, h):
    return [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]


def box_xy(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def bar(kit, section, a, b, finish, up=(0, 0, 1), cut=None, wear=0, **more):
    """Straight extruded member with sharp edges: closed, outward-facing, cheap."""
    return kit.sweep(outline(section, 0), [a, b], chamfer=0, up=up, finish=finish, cut=cut, wear=wear, **more)


def darken(pieces, where, to=ABYSS):
    """Drown vertex colors toward `to` where `where(world_points) -> 0..1`."""
    for piece in (pieces if isinstance(pieces, (list, tuple)) else [pieces]):
        piece.effects.append(
            lambda c, fn=where, target=to: setattr(
                c, "color", surface._mix(c.color, target + c.color * 0.012, np.clip(fn(c.p), 0, 1))
            )
        )


def mini_capsule(length, width, height):
    """Low-poly 16-triangle sleeper pod lying on local Z = 0 (+Y head, -Y feet) for distant vault terraces."""
    w, l = width / 2, length / 2
    v = [(x, y, 0) for x, y in (
        (-0.5 * w, -l), (0.5 * w, -l), (w, 0.35 * l), (0.62 * w, 0.85 * l),
        (0, l), (-0.62 * w, 0.85 * l), (-w, 0.35 * l),
    )]
    v += [(0, -0.7 * l, 0.7 * height), (0, 0.4 * l, height)]
    f = [list(range(7))[::-1], [0, 1, 7], [1, 2, 8, 7], [2, 3, 8], [3, 4, 8], [4, 5, 8], [5, 6, 8], [6, 0, 7, 8]]
    return shapes.Shape(v, [Face([loop], MAIN, 0 if i == 0 else 1) for i, loop in enumerate(f)])


def spark(x, y, z, r=0.042):
    """5-face pinprick life-light pyramid for distant vault sleeper rows."""
    v = [(x - r, y, z), (x, y - r, z), (x + r, y, z), (x, y + r, z), (x, y, z + 0.75 * r)]
    return shapes.Shape(v, [Face([loop], MAIN, 1) for loop in ([3, 2, 1, 0], [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4])])
