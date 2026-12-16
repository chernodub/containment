"""The gantry crane that stopped halfway through a lift.

Two leg frames roll north to south on flush floor rails. Twin girders join them, and a trolley
with a winch rolls east to west along the girders. Four rope falls carry a yoke that grips a
pod by two pins; two chains hold the pod's foot and so set how far it is tipped.

All coordinates are the map's own metres: X east, Y north, Z up, deck at 0.
"""

import math

from kit import surface
from kit.shapes import Matrix, arc, box_tube, circle, outline, rect, round_bar, sheave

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


def links(kit, path, pitch, width, thick, finish, corners=6):
    """Chain along a path of points: every other link is turned a quarter."""
    walk = [Matrix.Translation(p).translation for p in path]
    far = [0.0]
    for a, b in zip(walk, walk[1:]):
        far.append(far[-1] + (b - a).length)
    count = max(2, round(far[-1] / pitch))
    step, half, w = far[-1] / count, (far[-1] / count) * 0.5 + thick * 0.9, width / 2 - thick

    def at(s):
        k = next((i for i in range(1, len(far)) if far[i] >= s - 1e-9), len(far) - 1)
        return walk[k - 1].lerp(walk[k], (s - far[k - 1]) / (far[k] - far[k - 1]))
    if corners == 6:
        loop = [(half, 0, 0), (half * 0.6, w, 0), (-half * 0.6, w, 0), (-half, 0, 0), (-half * 0.6, -w, 0), (half * 0.6, -w, 0)]
    else:
        loop = [(half, w * .45, 0), (half * .68, w, 0), (-half * .68, w, 0), (-half, w * .45, 0),
                (-half, -w * .45, 0), (-half * .68, -w, 0), (half * .68, -w, 0), (half, -w * .45, 0)]
    for i in range(count):
        a, b = at(i * step), at((i + 1) * step)
        x = (b - a).normalized()
        side = x.cross(Matrix.Translation((0, 1, 0)).translation)
        side = side.normalized() if side.length > 0.1 else x.orthogonal().normalized()
        if i % 2:
            side = x.cross(side)
        z, mid = x.cross(side), (a + b) / 2
        turn = Matrix([[x[k], side[k], z[k], 0] for k in range(3)] + [[0, 0, 0, 1]])
        kit.sweep(round_bar(thick, n=4 if corners > 6 else 3), loop, closed=True, finish=finish, at=mid, turn=turn, wear=0)


def rope(kit, a, b, radius=0.02):
    return kit.sweep(round_bar(radius, n=6), [a, b], finish="steel", chamfer=0, wear=0)


# -------------------------------------------------------------------- floor

def floor_rails(kit):
    """Rail heads 1 cm below the deck in a steel-edged slot, with a rounded stop at the south end."""
    length = RAIL_NORTH - RAIL_SOUTH
    for x in RAILS:
        head = outline([(-0.04, -0.09, 0), (0.04, -0.09, 0), (0.04, -0.01, 0.008), (-0.04, -0.01, 0.008)])
        kit.sweep(head, [(x, RAIL_SOUTH, 0), (x, RAIL_NORTH, 0)], finish="steel", wear=0.9)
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
        kit.wheel(WHEEL_R, 0.15, 0.03, finish="steel", at=(0, y, AXLE), turn=EAST, wear=1, n=26)
        kit.drum(0.04, 0.5, finish="dark", at=(0, y, AXLE), turn=EAST, n=10)
    # Side frames: shallow over the wheels, deep in the middle, clear of the deck.
    half = [(0.0, 0.16, 0), (0.95, 0.16, .1), (1.28, 0.09, .08), (1.66, 0.09, .1), (1.7, 0.3, .12), (1.5, 0.4, .1), (1.2, 0.56, .15), (0.0, 0.56, 0)]
    frame = outline([(middle + a, z, r) for a, z, r in half[1:-1]] + [(middle - a, z, r) for a, z, r in half[1:-1][::-1]])
    for s in (-1, 1):
        kit.plate(frame, 0.07, edge=0.016, finish="petrol", at=(s * 0.16 - 0.035, 0, 0), turn=EAST)
        for y in WHEELS:
            if s > 0 and y == WHEELS[0]:
                continue  # the drive sits here
            kit.lathe([(0, 0), (0.115, 0), (0.115, 0.045), (0.07, 0.085), (0, 0.085)], 14, finish="petrol", detail="steel",
                      at=(s * 0.185, y, AXLE), turn=EAST if s > 0 else WEST, wear=0.9)
    # Saddle: the beam the legs stand on.
    bar(kit, (0, -15.58, 0.6), (0, -12.98, 0.6), 0.42, 0.2, "ceramic", r=0.02)
    # Rail sweeps push whatever lies on the track aside.
    for s, end in ((-1, -16.15), (1, -12.55)):
        blade = outline([(-0.27, 0.02), (0.27, 0.02), (0.27, 0.17, .03), (0.12, 0.27, .04), (-0.12, 0.27, .04), (-0.27, 0.17, .03)])
        turn = SOUTH if s < 0 else (90, 0, 180)
        kit.plate(blade, 0.035, finish="dark", at=(0, end, 0), turn=turn, wear=1)
        for x in (-0.16, 0.16):
            bar(kit, (x, end - s * 0.01, 0.17), (x, end - s * 0.2, 0.2), 0.05, 0.07, "petrol")


def drive(kit):
    """Geared motor on the south wheel, lying along the side frame."""
    y = WHEELS[0]
    kit.casting(rect(0.3, 0.28, 0.07), 0.2, draft=5, fillet=0.04, finish="petrol", at=(0.19, y, 0.25), turn=EAST)
    motor(kit, (0.315, y + 0.13, 0.28), (0, 1, 0), 0.095, 0.5, rings=5)
    # Feed from the junction box on the saddle.
    kit.casting(rect(0.2, 0.16, 0.03), 0.1, finish="dark", at=(0.2, -14.78, 0.6), turn=EAST)
    kit.hose([(0.28, -14.86, 0.6), (0.32, y + 0.45, 0.365)], 0.022, leave=((0.3, -1, 0), (0, 0.2, 1)), finish="hose", detail="steel")


def motor(kit, start, direction, radius, length, rings=5):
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
    kit.lathe(prof, 14, finish="petrol", at=start, turn=turn, wear=0.5)


def rail_clamp(kit):
    """Spring clamp on the outer side: it bit the rail when the power went."""
    y = -14.35
    kit.casting(rect(0.34, 0.2, 0.05), 0.13, finish="dark", at=(-0.18, y, 0.38), turn=WEST @ Matrix.Translation((2 * y - y * 2, 0, 0)))
    kit.lathe([(0, 0), (0.075, 0), (0.075, 0.2), (0.05, 0.25), (0, 0.25)], 14, finish="petrol", at=(-0.335, y, 0.45), wear=0.8)
    kit.lathe([(0, 0), (0.028, 0), (0.028, 0.3), (0, 0.3)], 8, finish="steel", at=(-0.335, y, 0.17))
    kit.plate(outline([(-0.39, 0.015), (-0.07, 0.015), (-0.07, 0.06), (-0.27, 0.2), (-0.39, 0.2)]), 0.2,
              finish="steel", at=(0, y + 0.1, 0), turn=SOUTH, wear=1)


def leg_y(z, side="south"):
    """Outer face of the sloping legs at height z."""
    return -15.55 + (z - 0.69) / 2.71 * 0.93 if side == "south" else -13.0 - (z - 0.69) / 2.71 * 0.43


def leg_frame(kit):
    """Welded A: wide feet, narrow head, one tie across."""
    outer = outline([(-15.55, 0.69), (-15.07, 0.69), (-14.737, 1.75, .14), (-13.557, 1.75, .14), (-13.42, 0.69), (-13.0, 0.69),
                     (-13.43, 3.4), (-14.62, 3.4)])
    eye = outline([(-14.66, 1.96, .1), (-13.6, 1.96, .1), (-13.73, 2.98, .12), (-14.32, 2.98, .12)])
    kit.plate(outer, 0.26, holes=[eye], edge=0.014, finish="ceramic", at=(-0.13, 0, 0), turn=EAST)
    # Cover plate welded over the south face, wider than the box: the edge you see from above.
    bar(kit, (0, leg_y(0.74) - 0.012, 0.74), (0, leg_y(3.36) - 0.012, 3.36), 0.35, 0.045, "ceramic", up=(0, -1, 0.3), r=0.012)
    # Feet: base plates bolted through the saddle.
    for y0, y1 in ((-15.57, -14.97), (-13.52, -12.99)):
        kit.plate(rect(0.48, y1 - y0, 0.03), 0.045, finish="ceramic", at=(0, (y0 + y1) / 2, 0.69))
        kit.fasteners([(x, y, 0.735) for x in (-0.195, 0.195) for y in (y0 + 0.09, y1 - 0.09)], finish="steel", size=0.055)
    # Head beam, and the bolted seats of both girders.
    bar(kit, (0, -14.92, 3.485), (0, -13.15, 3.485), 0.38, 0.21, "ceramic", r=0.02)
    for y in (GIRDER_N, GIRDER_S):
        kit.plate(rect(0.62, 0.40, 0.03), 0.04, finish="steel", at=(0, y, 3.572), wear=0.8)
    # Knee brace from the south leg out to its girder.
    for y in (GIRDER_S, ):
        bar(kit, (0.1, y, 2.72), (0.98, y, 3.62), 0.13, 0.13, "ceramic", up=(0, 1, 0))
        kit.plate(rect(0.42, 0.28, 0.03), 0.035, finish="ceramic", at=(0.93, y, 3.572))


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
        kit.sweep(round_bar(0.018, n=6), [(-0.175, leg_y(z) - off, z), (0.175, leg_y(z) - off, z)], finish="steel", wear=1)


# -------------------------------------------------------------------- girders

def girders(kit):
    joints = (12.95, 21.25)  # each girder came in three lengths
    for y in (GIRDER_N, GIRDER_S):
        h, w, f, t = TOP - UNDER, 0.15, 0.036, 0.018
        # Only the corners that catch light are chamfered; the rest are plain.
        half = [(-w, 0, .012), (w, 0, .012), (w, f, .008), (t, f, 0), (t, h - f, 0), (w, h - f, 0), (w, h, .012),
                (-w, h, .012), (-w, h - f, 0), (-t, h - f, 0), (-t, f, 0), (-w, f, .008)]
        kit.sweep(outline(half), [(GIRDER_W, y, UNDER), (GIRDER_E, y, UNDER)], finish="ceramic", wear=0.5)
        for x in (GIRDER_W, GIRDER_E):  # end plate
            kit.plate(rect(0.31, h + 0.03, 0.02), 0.03, finish="ceramic", at=(x - 0.015, y, UNDER + h / 2), turn=EAST)
        # Stiffeners on the side people see, closer together where the legs push up.
        stiff = [8.62, 9.18, 10.4, 11.65, 14.3, 15.6, 16.9, 18.2, 19.5, 22.6, 23.8, 25.03, 25.59]
        for x in stiff:
            kit.plate([(0, 0), (0.125, 0), (0.125, h - 2 * f + 0.02), (0, h - 2 * f + 0.02)], 0.026, edge=0.005, r=0, finish="ceramic",
                      at=(x + 0.013, y - 0.008, UNDER + f - 0.01), turn=Matrix(((0, 0, -1, 0), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
        for x in joints:
            kit.plate(rect(0.62, 0.36, 0.02), 0.03, finish="primer", at=(x, y - 0.012, UNDER + h / 2), turn=SOUTH)
            kit.fasteners([(x + dx, y - 0.042, UNDER + h / 2 + dz) for dx in (-0.22, -0.09, 0.09, 0.22) for dz in (-0.1, 0.1)],
                          (0, -1, 0), 0.05, finish="steel")
            for s in (-1, 1):
                kit.plate(rect(0.62, 0.085, 0.01), 0.022, finish="primer", at=(x, y + s * 0.092, TOP - 0.006))
        kit.fasteners([(x + dx, y - 0.1, UNDER + f) for x in RAILS for dx in (-0.2, 0.2)], size=0.055, finish="steel")
        # Rail for the trolley, and a buffer at each end of its run.
        bar(kit, (GIRDER_W + 0.35, y, TRACK - 0.04), (GIRDER_E - 0.35, y, TRACK - 0.04), 0.055, 0.08, "steel", r=0.008, wear=1)
        for x, s in ((GIRDER_W + 0.42, 1), (GIRDER_E - 0.42, -1)):
            kit.plate([(-0.11, 0), (0.07, 0), (0.07, 0.24), (0, 0.24)] if s > 0 else [(0.11, 0), (-0.07, 0), (-0.07, 0.24), (0, 0.24)],
                      0.16, finish="petrol", at=(x, y + 0.08, TOP - 0.01), turn=SOUTH)
            kit.lathe([(0, 0), (0.06, 0), (0.05, 0.1), (0, 0.1)], 12, finish="rubber", at=(x + s * 0.06, y, TOP + 0.16),
                      turn=EAST if s > 0 else WEST)
    # Cross ties between the girders, outside the trolley's run.
    for x in (GIRDER_W + 0.16, GIRDER_E - 0.16):
        bar(kit, (x, GIRDER_S, 3.98), (x, GIRDER_N, 3.98), 0.14, 0.2, "ceramic")


TRAY_Y, TRAY_Z = -14.77, 4.04


def power_feed(kit):
    """Cable chain to the trolley: it lies in a tray on the south girder, rolls over and follows the trolley."""
    west, fixed, arm = 10.4, 17.0, TROLLEY[0] - 0.80
    section = outline([(-0.115, 0, 0), (0.115, 0, 0), (0.115, 0.07, 0), (0.097, 0.07, 0), (0.097, 0.016, 0), (-0.097, 0.016, 0), (-0.097, 0.07, 0), (-0.115, 0.07, 0)])
    kit.sweep(section, [(west, TRAY_Y, TRAY_Z), (fixed + 0.1, TRAY_Y, TRAY_Z)], finish="primer")
    for x in (10.9, 12.2, 13.7, 15.1, 16.6):
        kit.plate([(0, 0), (0.3, 0), (0.3, -0.035), (0.0, -0.17)], 0.03, edge=0.005, r=0, finish="primer",
                  at=(x, GIRDER_S - 0.01, TRAY_Z + 0.006), turn=WEST)
    # Links along a track: fixed end, west, round the bend, back east to the trolley's arm.
    low, high, turn_x = TRAY_Z + 0.055, TRAY_Z + 0.315, 13.85
    r = (high - low) / 2
    path = [(fixed, low), (turn_x, low)] + [(turn_x + r * math.cos(math.radians(a)), low + r + r * math.sin(math.radians(a))) for a in range(-110, -271, -32)] + [(arm, high)]
    far = [0]
    for a, b in zip(path, path[1:]):
        far.append(far[-1] + math.dist(a, b))
    count = round(far[-1] / 0.125)
    for i in range(count):
        s = (i + 0.5) / count * far[-1]
        k = next(j for j in range(1, len(far)) if far[j] >= s)
        (x0, z0), (x1, z1) = path[k - 1], path[k]
        f = (s - far[k - 1]) / (far[k] - far[k - 1])
        tilt = -math.degrees(math.atan2(z1 - z0, x1 - x0))
        w = 0.165 if i % 2 else 0.135
        kit.plate(rect(0.135 if i % 2 else 0.12, w, 0), 0.072, edge=0.012, finish="rubber", at=(x0 + (x1 - x0) * f, TRAY_Y, z0 + (z1 - z0) * f),
                  turn=Matrix.Rotation(math.radians(tilt), 4, "Y") @ Matrix.Translation((0, 0, -0.036)), wear=0.3)
    # Conduit from the tray down the west leg to the junction box on its saddle.
    x = RAILS[0]
    kit.pipe([(west + 0.05, TRAY_Y, TRAY_Z + 0.05), (x + 0.28, TRAY_Y, TRAY_Z + 0.05), (x + 0.21, leg_y(3.2) + 0.12, 3.2),
              (x + 0.21, leg_y(1.0) + 0.16, 1.0), (x + 0.24, -14.78, 0.66)], 0.026, 0.12, ends=("swage", "swage"), finish="steel", detail="dark", n=8)
    for z in (1.5, 2.6):
        bar(kit, (x + 0.11, leg_y(z) + 0.14, z), (x + 0.25, leg_y(z) + 0.14, z), 0.05, 0.1, "dark")


# -------------------------------------------------------------------- trolley

def trolley(kit):
    """Built around (0, 0) halfway between the girders, heights as in the map."""
    side = 0.36
    for s in (-1, 1):
        bar(kit, (-1.14, s * side, 4.39), (1.66, s * side, 4.39), 0.1, 0.15, "ceramic")
        for x in (-1.0, 1.0):
            y = s * 0.475
            kit.wheel(0.12, 0.085, 0.026, finish="steel", at=(x, y, TRACK + 0.119), turn=SOUTH, wear=1, n=20)
            kit.drum(0.032, 0.17, finish="dark", at=(x, s * 0.45, TRACK + 0.119), turn=SOUTH, n=8)
    for x in (-0.71, 0.71):
        bar(kit, (x, -side, 4.385), (x, side, 4.385), 0.15, 0.13, "ceramic")

    # The drum. One rope winds from each end toward the middle; the middle is bare groove.
    half, R, pitch = 0.55, DRUM_R, 0.058
    prof = [(0, -half), (R + 0.065, -half), (R + 0.065, -half + 0.035)]
    turns = int((2 * half - 0.07) / pitch)
    for i in range(turns):
        z = -half + 0.035 + (i + 0.5) * (2 * half - 0.07) / turns
        prof += [(R - 0.022, z - pitch * 0.42, 0), (R, z - pitch * 0.12, 0), (R, z + pitch * 0.12, 0), (R - 0.022, z + pitch * 0.42, 0)]
    prof += [(R + 0.065, half - 0.035), (R + 0.065, half), (0, half)]
    kit.lathe(prof, 24, finish="steel", at=(0, 0, DRUM_Z), turn=EAST, wear=0.4)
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
    kit.casting(case, 0.2, draft=4, fillet=0.035, finish="petrol", at=(0.6, 0, 0), turn=EAST, wear=0.8)
    kit.plate(outline(arc(0, DRUM_Z, 0.315, 100, -70, 10) + arc(my, mz, 0.195, -100, -265, 8)), 0.035, finish="petrol", at=(0.675, 0, 0), turn=EAST, wear=0.8)
    kit.lathe([(0, 0), (0.12, 0), (0.12, 0.03), (0.08, 0.06), (0, 0.06)], 16, finish="steel", at=(0.79, 0, DRUM_Z), turn=EAST)
    # Motor on its shelf over the south girder.
    motor(kit, (0.61, my, mz), (-1, 0, 0), 0.125, 0.66, rings=6)
    kit.plate(rect(0.5, 0.34, 0.03), 0.035, finish="ceramic", at=(0.31, -0.5, 4.445))
    for x in (0.2, 0.43):
        kit.plate(outline([(-0.09, 4.47), (0.09, 4.47), (0.07, 4.55), (-0.07, 4.55)]), 0.05, finish="petrol", at=(x, my, 0), turn=EAST)
    kit.casting(rect(0.15, 0.12, 0.02), 0.1, finish="dark", at=(0.33, my, mz + 0.1))

    # Under the drum: the bar that holds the dead ends of both ropes.
    kit.sweep(box_tube(0.1, 0.1), [(-0.71, 0.025, 4.34), (-0.71, 0.025, 4.16), (0.71, 0.025, 4.16), (0.71, 0.025, 4.34)], finish="petrol", up=(0, 1, 0))

    # Arm that tows the cable chain, and the box its wires go to.
    end = TRAY_Y - TROLLEY[1]
    bar(kit, (-0.80, -0.34, 4.50), (-0.80, end - 0.09, 4.50), 0.09, 0.09, "petrol")
    bar(kit, (-0.80, end, 4.50), (-0.80, end, 4.33), 0.12, 0.14, "petrol", up=(0, 1, 0))
    kit.casting(rect(0.42, 0.2, 0.03), 0.2, draft=3, fillet=0.025, finish="petrol", at=(-0.32, -0.44, 4.45), recesses=[(rect(0.3, 0.1, 0.02), 0.012, 0.004)])
    kit.hose([(-0.72, -0.40, 4.53), (-0.52, -0.44, 4.55)], 0.02, finish="hose", detail="steel")


def hand_drive(kit):
    """The way to lift a pod with no power: a chain wheel on an arm, reaching out to the well's rail."""
    x, wheel_y, z = 18.10 - TROLLEY[0], -15.90 - TROLLEY[1], 4.665
    # Arm across both side beams, so it cannot tip.
    bar(kit, (x, 0.42, 4.505), (x, wheel_y + 0.1, 4.505), 0.11, 0.1, "ceramic")
    kit.fasteners([(x + dx, s * 0.36, 4.465) for dx in (-0.09,) for s in (-1, 1)], size=0.05, finish="steel")
    # From the gear case: cross shaft, right-angle box, long shaft, wheel.
    kit.sweep(round_bar(0.027, n=8), [(0.78, -0.56, z - 0.03), (x, -0.56, z - 0.03)], finish="steel")
    kit.casting(rect(0.22, 0.24, 0.05), 0.22, draft=4, finish="petrol", at=(x, -0.56, 4.545))
    kit.sweep(round_bar(0.027, n=8), [(x, -0.6, z), (x, wheel_y - 0.07, z)], finish="steel")
    kit.casting(rect(0.12, 0.11, 0.03), 0.16, draft=4, finish="petrol", at=(x, wheel_y + 0.18, 4.545))
    R = 0.17
    kit.add(sheave(R + 0.03, 0.07, 0.03, 20), finish="steel", at=(x, wheel_y, z), turn=SOUTH, wear=1)
    low = 0.9 + R
    loop = [(x + R * math.cos(math.radians(a)), wheel_y, z + R * math.sin(math.radians(a))) for a in range(0, 181, 30)]
    loop += [(x - R * math.cos(math.radians(a)) * 0.8, wheel_y, low - R * math.sin(math.radians(a))) for a in range(0, 181, 45)]
    links(kit, loop + loop[:1], 0.115, 0.062, 0.011, "steel")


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
    """Spreader beam over the pod's head, with a cranked arm down each side."""
    with kit.placed(at=(TROLLEY[0], 0, 0)):
        # Beam: deepest under the ropes.
        z = YOKE_Z
        top = [(0.86, z - 0.07), (0.86, z + 0.05, .02), (0.56, z + 0.09, .05), (-0.56, z + 0.09, .05), (-0.86, z + 0.05, .02), (-0.86, z - 0.07)]
        kit.plate(outline(top), 0.13, edge=0.014, finish="petrol", at=(0, YOKE_Y + 0.065, 0), turn=SOUTH, wear=0.9)
        for s in (-1, 1):
            x = s * 0.40
            kit.add(sheave(0.15, 0.06, 0.03, 20), finish="steel", at=(x, YOKE_Y, z + 0.2), turn=EAST, wear=0.8)
            cheek = outline([(-0.065, z), (0.065, z), (0.065, z + 0.22, .05), (-0.065, z + 0.22, .05)])
            for side in (-1, 1):
                kit.plate(cheek, 0.028, finish="petrol", at=(x + side * 0.055 - 0.014, YOKE_Y, 0), turn=EAST)
            kit.drum(0.028, 0.18, finish="steel", at=(x, YOKE_Y, z + 0.2), turn=EAST, n=8)
        for s in (1, -1):
            with kit.mirrored() if s < 0 else kit.placed():
                # Arm: pin at the elbow, beam above, chain lug below. It leans north past the open lid.
                low = (-14.04, 1.50)
                arm = outline([(low[0] - 0.07, low[1] - 0.06, .06), (low[0] + 0.08, low[1] - 0.06, .06), (PIN_Y + 0.15, PIN_Z - 0.03, .08),
                               (-13.60, 2.33, .12), (YOKE_Y + 0.11, z + 0.10, .04), (YOKE_Y - 0.11, z + 0.10, .04), (YOKE_Y - 0.10, z - 0.08, .08),
                               (-13.76, 2.36, .1), (PIN_Y - 0.14, PIN_Z + 0.05, .08), (PIN_Y - 0.13, PIN_Z - 0.09, .06)])
                kit.plate(arm, 0.05, holes=[circle(0.085, PIN_Y, PIN_Z, 14)], edge=0.012, finish="petrol", at=(0.835, 0, 0), turn=EAST, wear=1)
                kit.fasteners([(0.885, YOKE_Y + dy, z + dz) for dy, dz in ((-0.06, -0.035), (0.06, -0.035), (-0.06, 0.05), (0.06, 0.05))],
                              (1, 0, 0), 0.045, finish="steel")
                # Split bearing round the pin: a shoe below, a cap above, two bolts through the ears.
                shell = outline([(-0.135, -0.05), (0.135, -0.05), (0.135, 0.0), (0.1, 0.10, .04), (-0.1, 0.10, .04), (-0.135, 0.0)])
                body = outline([(-0.17, -0.035), (-0.12, -0.035)] + arc(0, 0, 0.125, 200, 340, 6) + [(0.12, -0.035), (0.17, -0.035), (0.17, 0.035), (0.12, 0.035)]
                               + arc(0, 0, 0.125, 20, 160, 6) + [(-0.12, 0.035), (-0.17, 0.035)], r=0)
                kit.plate(body, 0.05, holes=[circle(0.073, n=14)], edge=0.01, finish="steel", at=(0.872, PIN_Y, PIN_Z),
                          turn=EAST @ Matrix.Rotation(math.radians(36), 4, "Z"), wear=1)
                c, n = math.cos(math.radians(36)), math.sin(math.radians(36))
                kit.fasteners([(0.897, PIN_Y + e * 0.145 * c - 0.035 * n, PIN_Z + e * 0.145 * n + 0.035 * c) for e in (-1, 1)], (0, -n, c), 0.045, finish="dark")
                # Chain to the pod's foot: a tensioner on the arm's lug, then links.
                a, b = (0.90, low[0], low[1]), LUG
                kit.lathe([(0, 0), (0.055, 0), (0.055, 0.05), (0, 0.05)], 12, finish="steel", at=(0.875, *low), turn=EAST)
                links(kit, [a, b], 0.105, 0.085, 0.016, "steel", corners=8)


def watcher(kit):
    """The ship's eye under the south girder. It belongs to the AI, not to the crane."""
    with kit.placed(at=(14.2, GIRDER_S - 0.03, UNDER)):
        kit.plate(rect(0.16, 0.16, 0.03), 0.03, finish="ceramic", at=(0, 0, -0.025))
        kit.sweep(round_bar(0.02, n=8), [(0, 0, 0), (0, 0, -0.18), (0, -0.07, -0.25)], 0.06, finish="ceramic", wear=0)
        aim = (Matrix.Translation((2.36, -0.75, -1.25)).translation).to_track_quat("Z", "Y").to_matrix().to_4x4()
        with kit.placed(at=(0, -0.08, -0.29), turn=aim):
            r = 0.095
            kit.lathe([(0, -r)] + arc(0, 0, r, -80, 40, 8)[:] + [(0.05, 0.072), (0, 0.072)], 18, r=0, finish="ceramic", wear=0)
            kit.lathe([(0, 0.05), (0.068, 0.05), (0.068, 0.085), (0.054, 0.085), (0.03, 0.078), (0, 0.078)], 18, finish="rubber", wear=0)
            kit.lathe([(0, 0.06), (0.04, 0.06), (0.028, 0.088), (0, 0.093)], 14, r=0, finish="dark", wear=0)
        kit.lathe([(0, 0), (0.02, 0), (0.016, 0.016), (0, 0.02)], 10, r=0, finish="amber", at=(0.0, -0.162, -0.235), turn=(50, 0, 0), wear=0)


def build(kit):
    with kit.collect() as floor:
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
    with kit.collect() as beams:
        girders(kit)
    with kit.collect() as feed:
        power_feed(kit)
    with kit.collect() as winch, kit.placed(at=(*TROLLEY, 0)):
        trolley(kit)
        hand_drive(kit)
    with kit.collect() as hung:
        falls(kit)
        yoke(kit)
    watcher(kit)
    surface.grime(legs, from_floor=0.75, amount=0.7)
