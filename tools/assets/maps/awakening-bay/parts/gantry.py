"""The gantry crane that stopped halfway through a lift.

Two leg frames roll north to south on flush floor rails. Twin girders join them, and a trolley
with a winch rolls east to west along the girders. Four rope falls carry a yoke that grips a
pod by two pins; two chains hold the pod's foot and so set how far it is tipped.

All coordinates are the map's own metres: X east, Y north, Z up, deck at 0.
"""

import math

import numpy as np
from mathutils import Vector

from kit import surface
from kit.shapes import Matrix, arc, box_tube, outline, rect, round_bar

# ---- where things are
RAILS = (8.90, 25.31)                       # floor rails, along Y
RAIL_NORTH, RAIL_SOUTH = -9.4, -27.2
GIRDER_N, GIRDER_S = -13.55, -14.50         # girders, along X
GIRDER_W, GIRDER_E = 8.3, 25.9
UNDER, TOP = 3.60, 4.20
TROLLEY = (16.56, -14.025)                  # middle of the trolley, halfway between the girders
TRACK = 4.265                               # top of the rail the trolley rolls on
DRUM_Z, DRUM_R = 4.60, 0.265
YOKE_Y, YOKE_Z = -13.88, 2.77
PIN_Y, PIN_Z = -14.126, 1.833               # the pod's steel pins
LUG = (0.45, -15.475, 0.543)                # the pod's foot lugs

# ---- ways to stand a flat shape up
SOUTH = (90, 0, 0)                                                              # its top faces south
EAST = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))         # drawn in (y, z), top faces east
WEST = Matrix(((0, 0, -1, 0), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))       # drawn in (-y, z), top faces west


def bar(kit, a, b, width, height, finish, up=(0, 0, 1), r=None, **more):
    """Straight box section from a to b."""
    return kit.sweep(box_tube(width, height, r), [a, b], finish=finish, up=up, **more)


def links(kit, path, pitch, width, thick, finish):
    """Chain along a path of points: every other link is turned a quarter."""
    walk = [Vector(p) for p in path]
    far = [0.0]
    for a, b in zip(walk, walk[1:]):
        far.append(far[-1] + (b - a).length)
    count = max(2, round(far[-1] / pitch / 2) * 2)  # even, so an endless chain closes
    step = far[-1] / count
    half, w = step * 0.5 + thick * 0.9, width / 2 - thick

    def at(s):
        k = next((i for i in range(1, len(far)) if far[i] >= s - 1e-9), len(far) - 1)
        return walk[k - 1].lerp(walk[k], (s - far[k - 1]) / (far[k] - far[k - 1]))
    loop = [(half, 0, 0), (half * 0.55, w, 0), (-half * 0.55, w, 0), (-half, 0, 0), (-half * 0.55, -w, 0), (half * 0.55, -w, 0)]
    flat = [loop[0], (0, w, 0), loop[3], (0, -w, 0)]  # the links seen edge on need no more
    for i in range(count):
        a, b = at(i * step), at((i + 1) * step)
        x = (b - a).normalized()
        side = x.cross(Vector((0, 1, 0)))
        side = side.normalized() if side.length > 0.1 else x.orthogonal().normalized()
        if i % 2:
            side = x.cross(side)
        z, mid = x.cross(side), (a + b) / 2
        turn = Matrix([[x[k], side[k], z[k], 0] for k in range(3)] + [[0, 0, 0, 1]])
        kit.sweep(round_bar(thick, n=3), flat if i % 2 else loop, closed=True, finish=finish, at=mid, turn=turn, wear=0)


def rope(kit, a, b, radius=0.02):
    return kit.sweep(round_bar(radius, n=6), [a, b], finish="steel", chamfer=0, wear=0)


def roller(kit, radius, width, n, plain=False, **place):
    """Rail wheel with a flange each side, a dished face and a hub. `plain` leaves the dish out, where nobody looks closely."""
    h, R = width / 2, radius + 0.03
    face = [(0, h)] if plain else [(radius * 0.78, h), (radius * 0.66, h * 0.6), (radius * 0.4, h * 0.6), (radius * 0.34, h + 0.015), (0, h + 0.015)]
    return kit.lathe([(0, -h), (R, -h), (R, -h * 0.6), (radius, -h * 0.45), (radius, h * 0.45), (R, h * 0.6), (R, h)] + face, n, r=0, **place)


# -------------------------------------------------------------------- floor

def floor_rails(kit):
    """Rail heads 1 cm below the deck in a steel-edged slot, with a rounded stop at the south end."""
    length = RAIL_NORTH - RAIL_SOUTH
    for x in RAILS:
        head = outline([(-0.04, -0.09, 0), (0.04, -0.09, 0), (0.04, -0.01, 0), (-0.04, -0.01, 0)])
        kit.sweep(head, [(x, RAIL_SOUTH, 0), (x, RAIL_NORTH, 0)], finish="steel", wear=0)
        for s in (-1, 1):  # slot edging, a hair proud of the deck so the two never share a plane
            edge = outline([(s * 0.095, -0.06, 0), (s * 0.12, -0.06, 0), (s * 0.12, 0.006, 0), (s * 0.095, 0.006, 0)])
            kit.sweep(edge, [(x, RAIL_SOUTH - 0.1, 0), (x, RAIL_NORTH, 0)], finish="dark", wear=0)
        stop = outline([(-0.3, -0.02, 0), (0.2, -0.02, 0), (0.2, 0.1, .03), (0.1, 0.2, .07), (-0.08, 0.2, .07), (-0.3, 0.03, .02)])
        kit.plate(stop, 0.24, edge=0.02, finish="petrol", at=(x - 0.12, RAIL_SOUTH + 0.12, 0), turn=EAST, wear=0.9)
        kit.casting(rect(0.17, 0.1, 0.03), 0.06, finish="rubber", at=(x, RAIL_SOUTH + 0.31, 0.125), turn=(-90, 0, 0))


# -------------------------------------------------------------------- leg frames

WHEEL_R, WHEELS = 0.215, (-15.83, -12.87)
AXLE = WHEEL_R - 0.012


def bogie(kit):
    """Low carriage on the rail. Local +X looks toward the middle of the map."""
    middle = -14.35
    for y in WHEELS:
        roller(kit, WHEEL_R, 0.15, 20 if y == WHEELS[0] else 12, plain=y != WHEELS[0], finish="steel", at=(0, y, AXLE), turn=EAST)
        kit.lathe([(0, -0.25), (0.04, -0.25), (0.04, 0.25), (0, 0.25)], 8, r=0, finish="dark", at=(0, y, AXLE), turn=EAST)
    # Side frames: shallow over the wheels, deep in the middle, clear of the deck.
    half = [(0.0, 0.16, 0), (0.95, 0.16, .1), (1.28, 0.09, .08), (1.66, 0.09, .1), (1.7, 0.3, .12), (1.5, 0.4, .1), (1.2, 0.56, .15), (0.0, 0.56, 0)]
    frame = outline([(middle + a, z, r) for a, z, r in half[1:-1]] + [(middle - a, z, r) for a, z, r in half[1:-1][::-1]], steps=2)
    for s in (-1, 1):
        kit.plate(frame, 0.07, edge=0.016, finish="petrol", at=(s * 0.16 - 0.035, 0, 0), turn=EAST)
        for y in WHEELS:
            if s > 0 and y == WHEELS[0]:
                continue  # the drive sits here
            kit.lathe([(0, 0), (0.115, 0), (0.115, 0.045), (0.07, 0.085), (0, 0.085)], 12, r=0, finish="petrol",
                      at=(s * 0.185, y, AXLE), turn=EAST if s > 0 else WEST, wear=0.9)
    # Saddle: the beam the legs stand on.
    bar(kit, (0, -15.58, 0.6), (0, -12.98, 0.6), 0.42, 0.2, "petrol", r=0.02)
    # Rail sweeps push whatever lies on the track aside.
    for s, end in ((-1, -16.15), (1, -12.55)):
        blade = outline([(-0.27, 0.02), (0.27, 0.02), (0.27, 0.17, .03), (0.12, 0.27, .04), (-0.12, 0.27, .04), (-0.27, 0.17, .03)])
        turn = SOUTH if s < 0 else (90, 0, 180)
        kit.plate(blade, 0.035, finish="dark", at=(0, end, 0), turn=turn, wear=1)
        for x in (-0.16, 0.16):
            bar(kit, (x, end - s * 0.01, 0.17), (x, end - s * 0.2, 0.2), 0.05, 0.07, "petrol", r=0)


def drive(kit):
    """Geared motor on the south wheel, lying along the side frame."""
    y = WHEELS[0]
    kit.plate(rect(0.3, 0.28, 0.07), 0.2, edge=0.03, finish="petrol", at=(0.19, y, 0.25), turn=EAST)
    motor(kit, (0.315, y + 0.13, 0.28), (0, 1, 0), 0.095, 0.5, rings=3)
    # Feed from the junction box on the saddle.
    kit.plate(rect(0.2, 0.16, 0), 0.1, finish="dark", at=(0.2, -14.78, 0.6), turn=EAST)
    kit.sweep(round_bar(0.026, n=6), [(0.27, -14.80, 0.6), (0.33, -14.98, 0.6), (0.32, y + 0.45, 0.365)], 0.08, finish="hose", wear=0)


def motor(kit, start, direction, radius, length, rings=3):
    """Electric motor: end bell, cooling fins, and a fan cowl at the far end."""
    r, L = radius, length
    a, b = 0.14 * L, 0.74 * L
    step = (b - a) / rings
    prof = [(0, 0), (r * 0.9, 0), (r * 0.9, a, 0)]
    for i in range(rings):
        z = a + i * step
        prof += [(r * 1.12, z, 0), (r * 1.12, z + step * 0.5, 0), (r * 0.86, z + step * 0.5, 0), (r * 0.86, z + step, 0)]
    prof += [(r * 1.05, b, 0), (r * 1.05, L * 0.93), (r * 0.8, L), (0, L)]
    d = Matrix.Translation(direction).translation
    turn = d.to_track_quat("Z", "Y").to_matrix().to_4x4()
    kit.lathe(prof, 12, r=0.006, finish="petrol", at=start, turn=turn, wear=0.5)


def rail_clamp(kit):
    """Spring clamp on the outer side: it bit the rail when the power went."""
    y = -14.35
    kit.plate(rect(0.34, 0.2, 0.05), 0.13, edge=0.02, finish="dark", at=(-0.18, y, 0.38), turn=WEST)
    kit.lathe([(0, 0), (0.075, 0), (0.075, 0.2), (0.05, 0.25), (0, 0.25)], 14, r=0.008, finish="petrol", at=(-0.335, y, 0.45), wear=0.8)
    kit.lathe([(0, 0), (0.028, 0), (0.028, 0.3), (0, 0.3)], 8, finish="steel", at=(-0.335, y, 0.17))
    kit.plate(outline([(-0.39, 0.015), (-0.07, 0.015), (-0.07, 0.06), (-0.27, 0.2), (-0.39, 0.2)]), 0.2,
              finish="steel", at=(0, y + 0.1, 0), turn=SOUTH, wear=1)


def leg_y(z, side="south"):
    """Outer face of the sloping legs at height z."""
    return -15.55 + (z - 0.69) / 2.71 * 0.93 if side == "south" else -13.0 - (z - 0.69) / 2.71 * 0.43


def leg_frame(kit):
    """Welded A: wide feet, narrow head, one tie across."""
    outer = outline([(-15.55, 0.69), (-15.07, 0.69), (-14.737, 1.75, .14), (-13.557, 1.75, .14), (-13.42, 0.69), (-13.0, 0.69),
                     (-13.43, 3.4), (-14.62, 3.4)], steps=2)
    eye = outline([(-14.66, 1.96, .1), (-13.6, 1.96, .1), (-13.73, 2.98, .12), (-14.32, 2.98, .12)], steps=2)
    kit.plate(outer, 0.26, holes=[eye], edge=0.014, finish="petrol", at=(-0.13, 0, 0), turn=EAST)
    # Cover plate welded over the south face, wider than the box: the edge you see from above.
    bar(kit, (0, leg_y(0.74) - 0.012, 0.74), (0, leg_y(3.36) - 0.012, 3.36), 0.35, 0.045, "petrol", up=(0, -1, 0.3), r=0.012)
    # Feet: base plates bolted through the saddle.
    for y0, y1 in ((-15.57, -14.97), (-13.52, -12.99)):
        kit.plate(rect(0.48, y1 - y0, 0), 0.045, finish="petrol", at=(0, (y0 + y1) / 2, 0.69))
    kit.fasteners([(x, y, 0.735) for x in (-0.195, 0.195) for y in (-15.48, -15.06)], finish="steel", size=0.07)
    # Head beam, and the bolted seats of both girders.
    bar(kit, (0, -14.92, 3.485), (0, -13.15, 3.485), 0.38, 0.21, "petrol", r=0.02)
    for y in (GIRDER_N, GIRDER_S):
        kit.plate(rect(0.62, 0.40, 0), 0.04, finish="steel", at=(0, y, 3.572), wear=0.8)
    # Knee brace from the south leg out to its girder.
    for y in (GIRDER_S, ):
        bar(kit, (0.1, y, 2.72), (0.98, y, 3.62), 0.13, 0.13, "petrol", up=(0, 1, 0))
        kit.plate(rect(0.42, 0.28, 0), 0.035, finish="petrol", at=(0.93, y, 3.572))


def ladder(kit):
    """Rungs up the south leg of the east frame, for whoever services the girders."""
    z0, z1, off = 0.98, 3.2, 0.13
    for x in (-0.17, 0.17):
        a, b = (x, leg_y(z0) - off, z0), (x, leg_y(z1) - off, z1)
        bar(kit, a, b, 0.035, 0.05, "petrol", up=(0, -1, 0.3), r=0.006)
        for z in (z0 + 0.12, z1 - 0.12):
            bar(kit, (x, leg_y(z) + 0.01, z), (x, leg_y(z) - off, z), 0.035, 0.05, "petrol", r=0.006)
    for i in range(8):
        z = z0 + 0.14 + i * 0.277
        kit.sweep(round_bar(0.018, n=6), [(-0.175, leg_y(z) - off, z), (0.175, leg_y(z) - off, z)], chamfer=0, finish="steel", wear=0)


# -------------------------------------------------------------------- girders

def girders(kit):
    """Two plain box girders. The bottom flange sticks out: its worn edge is the crane's long bright line."""
    h, web, flange, thick = TOP - UNDER, 0.10, 0.175, 0.055
    for y in (GIRDER_N, GIRDER_S):
        section = outline([(-web, 0.03, 0), (web, 0.03, 0), (web, h - 0.03, 0), (-web, h - 0.03, 0)])
        box = kit.sweep(section, [(GIRDER_W, y, UNDER), (GIRDER_E, y, UNDER)], finish="petrol", wear=0, cut=2.2)
        surface.tint(box, 0x0C161D, shaded, 0.8)
        edge = outline([(-flange, 0, 0), (flange, 0, 0), (flange, thick, 0), (-flange, thick, 0 if y == GIRDER_N else .016)])
        low = kit.sweep(edge, [(GIRDER_W, y, UNDER), (GIRDER_E, y, UNDER)], finish="petrol", wear=1)
        top = kit.sweep(box_tube(0.30, 0.04, 0), [(GIRDER_W, y, TOP - 0.02), (GIRDER_E, y, TOP - 0.02)], finish="petrol", wear=0, cut=2.2)
        surface.tint(top, 0x0C161D, lambda p: 0.3 + 0.7 * shaded(p), 0.85)
        if y == GIRDER_S:
            cold(kit, low, y - flange)
        for x in (GIRDER_W, GIRDER_E):  # end plate
            kit.plate(rect(0.35, h + 0.03, 0.02), 0.03, finish="petrol", at=(x - 0.015, y, UNDER + h / 2), turn=EAST)
        # Rail for the trolley, and a buffer at each end of its run.
        bar(kit, (GIRDER_W + 0.35, y, TRACK - 0.04), (GIRDER_E - 0.35, y, TRACK - 0.04), 0.055, 0.08, "dark", r=0, wear=0)
        for x, s in ((GIRDER_W + 0.42, 1), (GIRDER_E - 0.42, -1)):
            kit.plate([(-0.11, 0), (0.07, 0), (0.07, 0.24), (0, 0.24)] if s > 0 else [(0.11, 0), (-0.07, 0), (-0.07, 0.24), (0, 0.24)],
                      0.16, finish="petrol", at=(x, y + 0.08, TOP - 0.01), turn=SOUTH)
            kit.lathe([(0, 0), (0.06, 0), (0.05, 0.1), (0, 0.1)], 10, finish="rubber", at=(x + s * 0.06, y, TOP + 0.16),
                      turn=EAST if s > 0 else WEST)
    # Cross ties between the girders, outside the trolley's run.
    for x in (GIRDER_W + 0.16, GIRDER_E - 0.16):
        bar(kit, (x, GIRDER_S, 3.98), (x, GIRDER_N, 3.98), 0.14, 0.2, "petrol")


def shaded(p):
    """1 over the open pod, 0 from about five metres away: where the lamp would make the crane too bright."""
    return np.exp(-((p[:, 0] - TROLLEY[0]) / 2.8) ** 2)


def cold(kit, flange, y):
    """The open pod breathes frost onto the flange above it."""
    surface.frost(flange, [(x, y, UNDER + 0.03) for x in (15.5, 15.9, 16.3, 16.7, 17.1, 17.5)], radius=0.42, detail=0.2)
    chance = kit.random("icicles")
    for x in (15.42, 15.60, 15.71, 16.02, 16.13, 16.45, 16.62, 16.71, 17.03, 17.31, 17.42, 17.66):
        length, r = chance.uniform(0.10, 0.24), chance.uniform(0.020, 0.030)
        kit.lathe([(0, -length), (r, 0.0), (0, 0.012)], 5, r=0, finish="frost", at=(x, y + 0.03, UNDER + 0.002), wear=0)


TRAY_Y, TRAY_Z = -14.74, 4.06


def power_feed(kit):
    """Flat cable chain to the trolley: it lies in a shallow tray on the south girder and folds over once."""
    west, east, arm = 10.4, 15.95, TROLLEY[0] - 0.80
    section = outline([(-0.10, 0, 0), (0.10, 0, 0), (0.10, 0.05, 0), (0.08, 0.05, 0), (0.08, 0.016, 0), (-0.08, 0.016, 0), (-0.08, 0.05, 0), (-0.10, 0.05, 0)])
    kit.sweep(section, [(west, TRAY_Y, TRAY_Z), (east, TRAY_Y, TRAY_Z)], finish="petrol", wear=0)
    for x in (10.9, 12.5, 14.1, 15.6):
        bar(kit, (x, GIRDER_S - 0.09, TRAY_Z - 0.03), (x, TRAY_Y - 0.08, TRAY_Z - 0.03), 0.09, 0.08, "petrol", wear=0)
    # Large flat links, from the trolley's arm west to the fold.
    fold, z, pitch = 13.50, TRAY_Z + 0.17, 0.284
    for i in range(8):
        kit.plate(rect(pitch - 0.035, 0.14, 0), 0.045, edge=0.01, finish="dark", at=(fold + (i + 0.5) * pitch, TRAY_Y, z), wear=0)
    bar(kit, (fold, TRAY_Y, z + 0.02), (arm, TRAY_Y, z + 0.02), 0.09, 0.025, "rubber")  # the cable band the links ride on
    kit.drum(0.085, 0.14, finish="dark", at=(fold, TRAY_Y, TRAY_Z + 0.115), turn=SOUTH, n=12)
    # Conduit from the tray down the west leg to the junction box on its saddle.
    x = RAILS[0]
    kit.pipe([(west + 0.05, TRAY_Y, TRAY_Z + 0.05), (x + 0.28, TRAY_Y, TRAY_Z + 0.05), (x + 0.21, leg_y(3.2) + 0.12, 3.2),
              (x + 0.21, leg_y(1.0) + 0.16, 1.0), (x + 0.24, -14.78, 0.66)], 0.03, 0.12, ends=(None, "swage"), finish="dark", n=6)


# -------------------------------------------------------------------- trolley

def trolley(kit):
    """Built around (0, 0) halfway between the girders, heights as in the map."""
    side = 0.36
    for s in (-1, 1):
        bar(kit, (-1.14, s * side, 4.39), (1.14, s * side, 4.39), 0.1, 0.15, "primer")
        for x in (-1.0, 1.0):
            y = s * 0.475
            roller(kit, 0.12, 0.085, 12, plain=True, finish="dark", at=(x, y, TRACK + 0.119), turn=SOUTH)
            kit.lathe([(0, -0.085), (0.032, -0.085), (0.032, 0.085), (0, 0.085)], 6, r=0, finish="dark", at=(x, s * 0.45, TRACK + 0.119), turn=SOUTH)
    for x in (-0.71, 0.71):
        bar(kit, (x, -side, 4.385), (x, side, 4.385), 0.15, 0.13, "primer")

    # The drum. One rope winds from each end toward the middle; the middle is bare groove.
    half, R, pitch = 0.55, DRUM_R, 0.155
    prof = [(0, -half), (R + 0.065, -half), (R + 0.065, -half + 0.035)]
    turns = int((2 * half - 0.07) / pitch)
    for i in range(turns):
        z = -half + 0.035 + (i + 0.5) * (2 * half - 0.07) / turns
        prof += [(R - 0.022, z - pitch * 0.38, 0), (R, z - pitch * 0.1, 0), (R, z + pitch * 0.1, 0), (R - 0.022, z + pitch * 0.38, 0)]
    prof += [(R + 0.065, half - 0.035), (R + 0.065, half), (0, half)]
    kit.lathe(prof, 14, r=0, finish="steel", at=(0, 0, DRUM_Z), turn=EAST, wear=0)
    kit.drum(0.05, 0.5, finish="dark", at=(-0.72, 0, DRUM_Z), turn=EAST, n=12)

    # West end: split bearing on a foot, then the brake disc with its caliper.
    foot = outline([(-0.2, 4.44), (0.2, 4.44), (0.2, 4.5, .02), (0.12, 4.6, .03), (0.1, 4.72, .05), (-0.1, 4.72, .05), (-0.12, 4.6, .03), (-0.2, 4.5, .02)])
    kit.plate(foot, 0.11, edge=0.015, finish="petrol", at=(-0.765, 0, 0), turn=EAST)
    kit.lathe([(0, 0), (0.235, 0), (0.235, 0.035), (0.11, 0.035), (0.09, 0.07), (0, 0.07)], 24, finish="steel", at=(-0.86, 0, DRUM_Z), turn=WEST, wear=0.9)
    kit.casting(rect(0.17, 0.19, 0.04), 0.15, draft=3, finish="petrol", at=(-0.81, -0.0, 4.775), turn=Matrix.Rotation(-math.pi / 2, 4, "Y"))
    bar(kit, (-0.88, 0.0, 4.80), (-0.72, 0.0, 4.80), 0.16, 0.05, "petrol")

    # East end: one gear case holds the big wheel on the drum and the pinion on the motor.
    my, mz = -0.56, 4.62
    case = outline(arc(0, DRUM_Z, 0.285, 100, -70, 10) + arc(my, mz, 0.165, -100, -265, 8))
    kit.plate(case, 0.2, edge=0.025, finish="petrol", at=(0.6, 0, 0), turn=EAST, wear=0.8)
    kit.plate(outline(arc(0, DRUM_Z, 0.315, 100, -70, 10) + arc(my, mz, 0.195, -100, -265, 8)), 0.035, finish="petrol", at=(0.675, 0, 0), turn=EAST, wear=0.8)
    kit.lathe([(0, 0), (0.12, 0), (0.12, 0.03), (0.08, 0.06), (0, 0.06)], 16, finish="steel", at=(0.79, 0, DRUM_Z), turn=EAST)
    # Motor on its shelf over the south girder.
    motor(kit, (0.61, my, mz), (-1, 0, 0), 0.125, 0.66, rings=4)
    kit.plate(rect(0.5, 0.34, 0.03), 0.035, finish="primer", at=(0.31, -0.5, 4.445))
    for x in (0.2, 0.43):
        kit.plate(outline([(-0.09, 4.47), (0.09, 4.47), (0.07, 4.55), (-0.07, 4.55)]), 0.05, finish="petrol", at=(x, my, 0), turn=EAST)

    # Under the drum: the bar that holds the dead ends of both ropes.
    kit.sweep(box_tube(0.1, 0.1), [(-0.71, 0.025, 4.34), (-0.71, 0.025, 4.16), (0.71, 0.025, 4.16), (0.71, 0.025, 4.34)], finish="petrol", up=(0, 1, 0))

    # Arm that tows the cable chain, and the box its wires go to.
    end = TRAY_Y - TROLLEY[1]
    bar(kit, (-0.80, -0.34, 4.50), (-0.80, end - 0.09, 4.50), 0.09, 0.09, "petrol")
    bar(kit, (-0.80, end, 4.50), (-0.80, end, 4.21), 0.12, 0.14, "petrol", up=(0, 1, 0))
    kit.casting(rect(0.42, 0.2, 0.03), 0.2, draft=3, fillet=0.025, finish="petrol", at=(-0.32, -0.44, 4.45))


SHAFT_Y, SHAFT_Z = -14.79, 3.76             # line shaft along the south girder
HAND_X, HAND_Y, HAND_R = 20.50, -15.03, 0.25


def hand_drive(kit):
    """The way to lift a pod with no power.

    Pulling the endless chain turns a wheel and, through a square shaft along the girder, the
    winch. The shaft is square so the trolley's gear can slide along it. Map coordinates.
    """
    # Drop gear: from the winch's gear case over the girder's edge and down to the shaft.
    top, knee = (-14.60, 4.62), (-14.81, 4.34)
    case = outline([(top[0] + 0.10, top[1] - 0.06, .04), (top[0] + 0.10, top[1] + 0.12, .08), (top[0] - 0.10, top[1] + 0.12, .08), (knee[0] - 0.11, knee[1], .06),
                    (SHAFT_Y - 0.11, SHAFT_Z - 0.11, .06), (SHAFT_Y + 0.10, SHAFT_Z - 0.10, .05), (SHAFT_Y + 0.10, knee[1] - 0.03, .04)])
    kit.plate(case, 0.17, edge=0.022, finish="petrol", at=(17.72, 0, 0), turn=EAST, wear=0.8)
    kit.sweep(round_bar(0.035, n=6), [(17.34, top[0], top[1]), (17.75, top[0], top[1])], finish="steel", wear=0)
    bar(kit, (17.78, SHAFT_Y, SHAFT_Z), (HAND_X, SHAFT_Y, SHAFT_Z), 0.06, 0.06, "steel", r=0.008, wear=1)
    for x in (18.22, 18.82, 19.42, 20.02):  # hangers
        bar(kit, (x, GIRDER_S - 0.08, SHAFT_Z + 0.03), (x, SHAFT_Y - 0.08, SHAFT_Z + 0.03), 0.10, 0.17, "petrol", r=0.02, wear=0.8)
    # Corner gear, so the wheel faces whoever pulls.
    kit.casting(rect(0.26, 0.26, 0.05), 0.24, draft=4, finish="petrol", at=(HAND_X, SHAFT_Y + 0.11, SHAFT_Z), turn=SOUTH, wear=0.8)
    with kit.collect() as handled, kit.placed(at=(HAND_X, HAND_Y, SHAFT_Z), turn=SOUTH):  # wheel lies in x, y; z faces south
        R = HAND_R
        kit.lathe([(0, -0.15), (0.035, -0.15), (0.035, -0.04), (0.06, -0.04), (0.06, 0.055), (0, 0.055)], 10, r=0.006, finish="primer")
        kit.lathe([(R - 0.05, -0.04), (R, -0.04), (R - 0.022, 0), (R, 0.04), (R - 0.05, 0.04)], 22, r=0, finish="primer")
        for k in range(5):
            a = math.radians(90 + 72 * k)
            kit.sweep(box_tube(0.04, 0.03, 0), [(0.04 * math.cos(a), 0.04 * math.sin(a), 0), ((R - 0.04) * math.cos(a), (R - 0.04) * math.sin(a), 0)], finish="primer", chamfer=0, wear=0)
        # Chain guide: a bar behind the wheel with an eye round each fall.
        bar(kit, (0, -0.06, -0.10), (0, -R - 0.12, -0.10), 0.06, 0.035, "petrol", wear=0)
        bar(kit, (-R - 0.03, -R - 0.10, -0.085), (R + 0.03, -R - 0.10, -0.085), 0.035, 0.04, "petrol", wear=0)
        for s in (-1, 1):
            kit.lathe([(0.055, -0.02), (0.08, -0.02), (0.08, 0.02), (0.055, 0.02)], 8, r=0, finish="petrol", at=(s * R, -R - 0.10, 0), turn=(90, 0, 0), wear=0.8)
    low = 1.5 + HAND_R
    loop = [(HAND_X + HAND_R * math.cos(math.radians(a)), HAND_Y, SHAFT_Z + HAND_R * math.sin(math.radians(a))) for a in range(0, 181, 30)]
    loop += [(HAND_X - HAND_R * math.cos(math.radians(a)), HAND_Y, low - HAND_R * math.sin(math.radians(a))) for a in range(0, 181, 30)]
    with kit.collect() as chain:
        links(kit, loop + loop[:1], 0.12, 0.10, 0.017, "primer")
    # Hands keep it polished, and it has to stand out from the sleepers behind it.
    surface.tint([p for p in handled if p.finish == "primer"] + chain, 0x98A2A8, lambda p: np.ones(len(p)), 0.6)


# -------------------------------------------------------------------- what hangs below

def falls(kit):
    """Two ropes, four falls: off the drum, round a sheave on the yoke, up to the bar under the drum."""
    cx = TROLLEY[0]
    for s in (-1, 1):
        x = cx + s * 0.40
        rope(kit, (x, TROLLEY[1] + DRUM_R - 0.004, DRUM_Z), (x, YOKE_Y + 0.12, YOKE_Z + 0.2))
        rope(kit, (x, YOKE_Y - 0.12, YOKE_Z + 0.2), (x, YOKE_Y - 0.12, 4.15))
        kit.lathe([(0, 0), (0.028, 0), (0.045, 0.16), (0, 0.16)], 10, finish="steel", at=(x, YOKE_Y - 0.12, 3.97))


def yoke(kit):
    """One spreader beam behind the pod's head, and a solid cranked arm down each side to the pins."""
    with kit.collect() as steelwork, kit.placed(at=(TROLLEY[0], 0, 0)):
        z = YOKE_Z
        beam = outline([(0.95, z - 0.13, .03), (0.95, z + 0.06, .04), (0.58, z + 0.11, .06), (-0.58, z + 0.11, .06), (-0.95, z + 0.06, .04), (-0.95, z - 0.13, .03)])
        kit.plate(beam, 0.17, edge=0.02, finish="petrol", at=(0, YOKE_Y + 0.085, 0), turn=SOUTH, wear=0.7)
        for s in (-1, 1):
            x = s * 0.40
            kit.lathe([(0, -0.03), (0.15, -0.03), (0.12, 0), (0.15, 0.03), (0, 0.03)], 14, r=0, finish="dark", at=(x, YOKE_Y, z + 0.2), turn=EAST)
            cheek = outline([(-0.075, z), (0.075, z), (0.075, z + 0.24, .05), (-0.075, z + 0.24, .05)])
            for side in (-1, 1):
                kit.plate(cheek, 0.035, finish="petrol", at=(x + side * 0.06 - 0.0175, YOKE_Y, 0), turn=EAST, wear=0.5)
        for s in (1, -1):
            with kit.mirrored() if s < 0 else kit.placed():
                # The arm leans north past the open lid, carries the pin at its elbow and the foot chain at its tip.
                low = (-14.06, 1.50)
                arm = outline([(low[0] - 0.09, low[1] - 0.07, .07), (low[0] + 0.09, low[1] - 0.07, .07), (PIN_Y + 0.19, PIN_Z - 0.03, .08),
                               (-13.62, 2.36, .12), (YOKE_Y + 0.12, z + 0.10, .04), (YOKE_Y - 0.12, z + 0.10, .04), (YOKE_Y - 0.12, z - 0.08, .08),
                               (-13.86, 2.40, .1), (PIN_Y - 0.17, PIN_Z + 0.08, .08), (PIN_Y - 0.16, PIN_Z - 0.10, .06)])
                kit.plate(arm, 0.12, edge=0.02, finish="petrol", at=(0.80, 0, 0), turn=EAST, wear=0.8)
                # Bearing block round the pin, with the cap over the pin's end.
                kit.plate(rect(0.36, 0.25, 0.05), 0.16, edge=0.025, finish="dark", at=(0.785, PIN_Y, PIN_Z),
                            turn=EAST @ Matrix.Rotation(math.radians(36), 4, "Z"), wear=0.9)
                kit.lathe([(0, 0), (0.085, 0), (0.085, 0.04), (0.05, 0.06), (0, 0.06)], 14, finish="steel", at=(0.935, PIN_Y, PIN_Z), turn=EAST, wear=1)
                # Chain to the pod's foot, drawn tight.
                links(kit, [(0.83, low[0] - 0.05, low[1] - 0.04), LUG], 0.135, 0.11, 0.019, "primer")
    # Darker paint than the crane's: it sits in the brightest light and must not rival the pod.
    surface.tint([p for p in steelwork if p.finish == "petrol"], 0x0C161D, lambda p: np.ones(len(p)), 0.78)


def watcher(kit):
    """The ship's eye under the south girder. It belongs to the AI, not to the crane."""
    with kit.placed(at=(14.2, GIRDER_S - 0.16, UNDER)):
        kit.plate(rect(0.22, 0.18, 0.03), 0.04, finish="dark", at=(0, 0.04, -0.035), wear=0)
        kit.sweep(round_bar(0.032, n=8), [(0, 0, 0), (0, 0, -0.22)], finish="dark", wear=0)
        aim = Vector((2.36, -0.85, -2.3))  # the open pod, from here
        with kit.placed(at=(0, 0, -0.29), turn=aim.to_track_quat("Z", "Y").to_matrix().to_4x4()):
            r = 0.14
            kit.lathe([(0, -r)] + arc(0, 0, r, -75, 6, 6) + [(0.122, 0.016), (0, 0.016)], 20, r=0, finish="ceramic", wear=0)
            kit.lathe([(0, 0.0), (0.126, 0.0)] + arc(0, 0, 0.128, 6, 90, 6), 20, r=0, finish="rubber", wear=0)
        # One light, on the side that faces the room.
        out = Vector((-0.35, -0.60, 0.72)).normalized()
        with kit.placed(at=out * 0.132 + Vector((0, 0, -0.29)), turn=out.to_track_quat("Z", "Y").to_matrix().to_4x4()):
            kit.lathe([(0, -0.02), (0.058, -0.02), (0.052, 0.012), (0, 0.012)], 12, r=0, finish="rubber", wear=0)
            kit.lathe([(0, 0), (0.034, 0), (0.028, 0.024), (0, 0.028)], 10, r=0, finish="amber", wear=0)


def build(kit):
    floor_rails(kit)
    with kit.collect() as legs:
        for x in RAILS:
            with kit.placed(at=(x, 0, 0)), (kit.mirrored() if x > 17 else kit.placed()):
                bogie(kit)
                drive(kit)
                rail_clamp(kit)
                leg_frame(kit)
                if x > 17:
                    ladder(kit)
    girders(kit)
    power_feed(kit)
    with kit.collect() as winch:
        with kit.placed(at=(*TROLLEY, 0)):
            trolley(kit)
        hand_drive(kit)
    surface.tint([p for p in winch if p.finish in ("petrol", "primer", "steel")], 0x0C161D, shaded, 0.78)
    falls(kit)
    yoke(kit)
    watcher(kit)
    surface.grime(legs, from_floor=0.75, amount=0.7)
