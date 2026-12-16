"""The pod well: a deep shaft where the other passengers sleep on, standing in racks.

How it works: one inclined plane of guide rails lines the north wall. Four tiers of pods lie on
it, leaning back 6 degrees, so every pod can slide straight up its own pair of rails. Jaws on
the rails hold each pod by its two clamp bands. The cold comes down the west main, crosses
every tier through a manifold pipe and goes back up the east main, so the west is iciest.

Two spaces are used. World: X east, Y north, Z up, deck at 0. Rack (inside `on_rack`): X east
from the middle of the rack, Y up the rails, Z out of the pods toward the open shaft. The rack's
origin is the centre of the top tier.
"""

import copy
import math

import numpy as np

from kit import shapes, surface
from kit.shapes import arc, box_tube, outline, rect, round_bar, slot

# The line the player cannot cross, and the shaft inside the kerb.
WEST, EAST, NORTH, SOUTH = 9.50, 24.69, -9.06, -16.25
KERB = 0.45
X0, X1, Y0, Y1 = WEST + KERB, EAST - KERB, SOUTH + KERB, NORTH - KERB
FLOOR = -13.6

BAYS, PITCH, TIERS = 8, 1.75, 4
TIER = 3.22                        # distance between tiers along the rails: 3.2 m of height
LEAN = 84                          # degrees that stand a pod up, leaving 6 of lean
MIDDLE = (17.10, -10.34, -2.10)    # centre of the top tier
WALL = -0.62                       # back wall, behind the pod centres
RAIL = -0.20                       # running face of the guide rails
EMPTY = {(1, 3), (3, 5)}           # (tier, bay): the player's pod, and one that was never filled
BANDS = (0.02, -0.80)              # heights of a pod's clamp bands

ABYSS = np.array([0.0022, 0.0052, 0.0105])  # what every color becomes at the bottom


def on_rack(kit):
    return kit.placed(at=MIDDLE, turn=(LEAN, 0, 0))


def bay_x(bay):
    return (bay - (BAYS - 1) / 2) * PITCH


def bar(kit, section, a, b, finish, up=(0, 0, 1), cut=None, wear=0):
    """A plain straight member with sharp edges: cheap, for long things."""
    return kit.sweep(outline(section, 0), [a, b], chamfer=0, up=up, finish=finish, cut=cut, wear=wear)


def box(w, h):
    return [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]


def west(p):
    """1 at the cold west end, 0 from two thirds of the way east."""
    return np.clip(1 - (p[:, 0] - X0) / 10.0, 0, 1)


def depth(z):
    t = np.clip((-2.6 - z) / 8.2, 0, 1)
    return 0.975 * t ** 0.75


def sink(pieces, height=lambda c: c.p[:, 2]):
    """Let colors drown in blue-black on the way down."""
    def paint(c):
        c.color = surface._mix(c.color, ABYSS + c.color * 0.015, depth(height(c)))
    for piece in pieces:
        piece.effects.append(paint)


# ------------------------------------------------------------------------------ the shaft

def shaft(kit):
    """Walls, ribs and floor. The north wall follows the lean of the rack."""
    top, long = -0.06, 1.3
    slope = math.tan(math.radians(90 - LEAN))
    foot_y = Y1 - 0.12 + (FLOOR - 0.2) * slope
    w = (X1 - X0) / 2 + 0.1
    bar(kit, box(2 * w, 0.2), (MIDDLE[0], Y1 - 0.02, top), (MIDDLE[0], foot_y, FLOOR - 0.2), "petrol", (0, 1, 0), long)
    mid, deep = (Y0 + Y1) / 2, (Y1 - Y0) + 0.6
    for x in (X0 - 0.1, X1 + 0.1):
        bar(kit, box(0.2, deep), (x, mid, top), (x, mid, FLOOR - 0.2), "petrol", (0, 1, 0), long)
    # Set back under the kerb: the pod hoses come up in front of it. Nobody ever sees it.
    bar(kit, box(2 * w, 0.2), (MIDDLE[0], Y0 - 0.36, top), (MIDDLE[0], Y0 - 0.36, FLOOR - 0.2), "petrol", (0, 1, 0))

    # Ribs and ring beams on the two side walls.
    for side, x in ((1, X0), (-1, X1)):
        for y in (-11.95, -14.0, -15.5):
            bar(kit, box(0.2, 0.16), (x + side * 0.04, y, top), (x + side * 0.04, y, FLOOR - 0.1), "primer", (0, 1, 0), 1.6)
        for z in (-4.4, -7.6, -10.8):
            bar(kit, box(0.14, 0.22), (x + side * 0.03, Y0 - 0.3, z), (x + side * 0.03, Y1 - 0.2, z), "primer", cut=2)

    bar(kit, box(2 * w, 0.2), (MIDDLE[0], Y0 - 0.4, FLOOR - 0.16), (MIDDLE[0], Y1, FLOOR - 0.16), "dark", cut=2.4)
    for i in range(13):
        y = -15.6 + i * 0.36
        bar(kit, box(0.07, 0.09), (X0 - 0.02, y, FLOOR - 0.03), (X1 + 0.02, y, FLOOR - 0.03), "steel", cut=2.4)


def mains(kit):
    """Supply main in the west, return main in the east. Both come down from under the kerb."""
    out = []
    for x, name in ((X0 + 0.46, "west"), (X1 - 0.46, "east")):
        out.append(kit.sweep(round_bar(0.25, n=12), [(x, -13.0, -0.02), (x, -13.0, FLOOR - 0.1)], chamfer=0,
                             finish="ceramic", cut=0.9 if name == "west" else 1.5))
        for z in (-1.5, -5.6, -9.2):
            # Two flanges pulled together, with a gasket gap you can see.
            for dz in (0.0, 0.085):
                kit.lathe([(0.2, 0), (0.34, 0), (0.34, 0.055), (0.2, 0.055)], sides=14, finish="steel", at=(x, -13.0, z + dz))
            if z > -6:
                kit.fasteners(shapes.ring_points(8, 0.295, 0.14), finish="dark", size=0.05, at=(x, -13.0, z))
        wall, inward = (X0, 1) if name == "west" else (X1, -1)
        for z in (-3.1, -7.0, -11.2):  # straps that carry the main's weight to the wall
            bar(kit, box(0.5, 0.12), (wall - inward * 0.05, -13.0, z), (x, -13.0, z), "primer")
            kit.lathe([(0.2, -0.05), (0.272, -0.05), (0.272, 0.05), (0.2, 0.05)], sides=12, finish="dark", at=(x, -13.0, z))
    return out


# ------------------------------------------------------------------------------ the rack

def frames(kit):
    """Guide rails, the ledge at each tier's foot and its handline."""
    end = -(TIERS - 1) * TIER - 1.75
    tee = [(-0.065, RAIL - 0.03), (-0.02, RAIL - 0.03), (-0.02, WALL - 0.05), (0.02, WALL - 0.05),
           (0.02, RAIL - 0.03), (0.065, RAIL - 0.03), (0.065, RAIL), (-0.065, RAIL)]
    for i in range(BAYS + 1):
        bar(kit, tee, (bay_x(i - 0.5), 1.62, 0), (bay_x(i - 0.5), end, 0), "steel", cut=1.1)
    half = BAYS * PITCH / 2 + 0.06
    for t in range(TIERS):
        y = -t * TIER - 1.56
        fine = t < 2
        # Heel beam that the pods stand on, then two open slats and a folded nosing.
        bar(kit, box(0.14, 0.12), (-half, y + 0.03, -0.12), (half, y + 0.03, -0.12), "dark", cut=1.8)
        for z in (0.06, 0.18):
            bar(kit, box(0.035, 0.055), (-half, y, z), (half, y, z), "steel", cut=1.8)
        bar(kit, box(0.075, 0.04), (-half, y, 0.30), (half, y, 0.30), "steel", cut=1.8)
        for i in range(BAYS + 1):
            x = bay_x(i - 0.5)
            arm = [(y - 0.03, -0.24), (y - 0.03, 0.29), (y - 0.07, 0.29), (y - 0.26, -0.24)]
            side = kit.plate(arm, 0.04, r=0, edge=0.004, finish="primer", wear=0,
                             at=(x - 0.02, 0, 0), turn=shapes.Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0))))
            del side
        # Handline: a cord through slim posts, at shin height, so nobody's face is crossed.
        posts = range(0, BAYS + 1, 2)
        for i in posts:
            bar(kit, box(0.03, 0.03), (bay_x(i - 0.5), y, 0.31), (bay_x(i - 0.5), y + 0.5, 0.31), "steel")
        if fine:
            for a in list(posts)[:-1]:
                p, q = bay_x(a - 0.5), bay_x(a + 1.5)
                droop = [(p + (q - p) * k / 4, y + 0.48 - 0.05 * (1 - (k / 2 - 1) ** 2), 0.31) for k in range(5)]
                kit.add(shapes._tube(droop, [0.012] * 5, 4, up=(0, 0, 1)), finish="steel", wear=0)


def jaw(open_=False, side=1):
    """One jaw seen along the rail: from its pin beside the rail, round the pod's flank."""
    pts = [(0.03, -0.10), (0.11, -0.12), (0.17, -0.02), (0.185, 0.10), (0.265, 0.20), (0.245, 0.245), (0.13, 0.17), (0.04, 0.02)]
    if open_:
        a = math.radians(62)
        cx, cz = 0.06, -0.06
        pts = [(cx + (x - cx) * math.cos(a) - (z - cz) * math.sin(a), cz + (x - cx) * math.sin(a) + (z - cz) * math.cos(a)) for x, z in pts]
    return [(side * x, z) for x, z in pts]


LIE = shapes.Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))  # an (x, -z) outline pushed along the rail


def clamps(kit):
    """A cast block on each rail at each band, with a jaw for the pod on either side."""
    for t in range(TIERS):
        for band in BANDS:
            y = -t * TIER + band
            for i in range(BAYS + 1):
                x = bay_x(i - 0.5)
                kit.plate(rect(0.15, 0.26, 0.03), 0.14, finish="petrol", at=(x, y, RAIL - 0.02))
                for side, bay in ((-1, i - 1), (1, i)):
                    if not 0 <= bay < BAYS:
                        continue
                    shape = [(px, -pz) for px, pz in jaw((t, bay) in EMPTY, side)]
                    kit.plate(shape, 0.13, r=None if t < 2 else 0, edge=0.008, finish="steel" if t < 3 else "dark",
                              at=(x, y - 0.065, 0), turn=LIE)


def manifolds(kit):
    """A cold pipe along each tier, its ends running to the mains, and a hose to every pod."""
    pipes = []
    for t in range(TIERS):
        y, z = -t * TIER - 1.60, 0.40
        half = BAYS * PITCH / 2 + 0.02
        with on_rack(kit):
            m = np.array(kit.matrix)
            a, b = ((m @ [s * half, y, z, 1])[:3] for s in (-1, 1))
            for i in range(BAYS + 1):  # saddles under the pipe
                if t < 3:
                    bar(kit, box(0.05, 0.17), (bay_x(i - 0.5), y, 0.28), (bay_x(i - 0.5), y, z), "dark", (0, 1, 0))
        west_x, east_x = X0 + 0.46, X1 - 0.46
        path = [(west_x, -12.8, a[2]), (west_x, a[1], a[2]), (east_x, b[1], b[2]), (east_x, -12.8, b[2])]
        pipes.append(kit.sweep(round_bar(0.055, n=8), path, 0.16, chamfer=0, finish="ceramic", cut=0.55 if t < 2 else 1.2))
        with on_rack(kit):
            for bay in range(BAYS):
                x = bay_x(bay)
                tap = (x + 0.36, y + 0.04, z)
                if t < 3:
                    kit.lathe([(0, 0), (0.045, 0), (0.045, 0.09), (0, 0.09)], sides=6, finish="dark", at=tap, turn=(-90, 0, 0))
                start = (x + 0.36, y + 0.10, z)
                if (t, bay) in EMPTY:
                    kit.hose([start, (x + 0.16, y - 0.30, z + 0.12)], 0.028, leave=((0, 1, 0.5), (0.1, 1, 0.1)), n=6, finish="hose", detail="steel")
                else:
                    end = np.array([x + 0.17, -t * TIER - 1.24, 0.13])
                    kit.add(shapes._tube(shapes.curve([start, end], leave=((0, 1, 0.1), (0.2, -0.1, 1)), per=5 if t < 2 else 3)[0],
                                         [0.026] * (6 if t < 2 else 4), 6 if t < 2 else 4), finish="hose")
    return pipes


def to_the_kerb(kit):
    """Two lines tapped from the top manifold, up the west wall and round under the kerb to the gates."""
    for k, (x, z) in enumerate(((16.2, -1.15), (16.9, -0.95))):
        y = -11.35 - 0.2 * k
        wall_x, wall_y = X0 + 0.13, Y0 - 0.16
        kit.sweep(round_bar(0.035, n=6), [(X0 + 0.46, y, -3.68), (wall_x, y, -3.68), (wall_x, y, z), (wall_x, wall_y, z), (x - 0.55, wall_y, z)],
                  0.1, chamfer=0, finish="steel", wear=0)
        kit.hose([(x - 0.56, wall_y, z), (x, -15.9, -0.6)], 0.035, leave=((1, 0, 0), (0, -0.25, -1)), n=6, finish="hose", detail="steel")
        # Union the pod's hose screws into.
        kit.lathe([(0, 0), (0.075, 0), (0.075, 0.05), (0.055, 0.07), (0, 0.07)], sides=6, finish="steel", at=(x, -15.9, -0.64))
    # Bracket: hangs from the kerb, holds both unions.
    kit.plate(rect(1.1, 0.5, 0.03), 0.03, finish="primer", at=(16.55, Y0 - 0.235, -0.4), turn=(90, 0, 0))
    kit.plate(rect(1.0, 0.24, 0.03), 0.03, holes=[(-0.35, 0.0, 0.05), (0.35, 0.0, 0.05)], finish="primer", at=(16.55, -15.93, -0.635))
    kit.fasteners([(16.55 + s * 0.46, Y0 - 0.265, -0.25) for s in (-1, 1)], (0, 1, 0), finish="steel")


def rind(kit, tier, bay, r):
    """Frost left on the wall round the place where a pod stood: a clean hole in its shape."""
    y, n = -tier * TIER, 26
    edge = []
    for k in range(n):
        a = 2 * math.pi * k / n
        ca, sa = math.cos(a), math.sin(a)
        reach = 1 / max(abs(ca) / 0.80, abs(sa) / 1.62)
        edge.append((ca * min(reach, 1.62) * r.uniform(0.95, 1.0), sa * min(reach, 1.62) * r.uniform(0.93, 1.02)))
    body = [(0.62 * math.copysign(abs(math.cos(a)) ** 0.8, math.cos(a)), 1.4 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 22, endpoint=False)]
    return kit.plate(outline(edge, 0), 0.05, holes=[outline(body, 0)], edge=0.02, finish="frost", wear=0, at=(bay_x(bay), y, WALL - 0.02))


def sleepers(kit):
    """Copies of the closed pod. Iced ones near the cold end, darker ones further down."""
    have = kit.prototypes.get("pod-closed")

    def variant(name, change):
        if have is None:  # the pod is built after this part, so there is nothing to copy yet
            return "pod-closed"
        kit.prototypes[name] = []
        for piece in have:
            twin = copy.copy(piece)
            twin.effects, twin.extra, twin.cuts = list(piece.effects), dict(piece.extra), dict(piece.cuts)
            if kit.finishes[piece.finish][0] != "glow":
                change(twin)
            kit.prototypes[name].append(twin)
        return name
    iced = variant("pod-closed-iced", lambda p: surface.frost(p, mask=lambda q: np.clip(0.55 + 0.35 * q[:, 1], 0, 1), up_bias=0.2))
    up = math.sin(math.radians(LEAN))
    kinds = {0: "pod-closed"}
    for t in range(1, TIERS):
        centre = MIDDLE[2] - t * TIER * up
        kinds[t] = variant(f"pod-closed-tier-{t + 1}", lambda p, c0=centre: sink([p], lambda c: c0 + c.p[:, 1] * up))
    with on_rack(kit):
        for t in range(TIERS):
            for bay in range(BAYS):
                if (t, bay) not in EMPTY:
                    kit.instance(iced if t == 0 and bay in (0, 1, 3) else kinds[t], at=(bay_x(bay), -t * TIER, 0))


# ------------------------------------------------------------------------------ kerb and guard rail

LINE = 0.075           # the rail's centreline, inside the blocked line
TOP, KNEE = 1.02, 0.58
KERB_TOP = 0.14
GATE = (14.90, 18.20)
RW, RE, RN, RS = WEST + LINE, EAST - LINE, NORTH - LINE, SOUTH + LINE


def kerb(kit):
    """Folded plate round the shaft: upstand for the rail, gutter, rounded nosing. X runs inward."""
    nose = arc(0.385, 0.075, 0.065, 90, 0, 3)
    section = [(0, -0.05), (0, 0.115), (0.025, KERB_TOP), (0.145, KERB_TOP), (0.175, 0.075), (0.285, 0.075), (0.315, KERB_TOP)]
    section += nose + [(0.45, -0.17), (0.415, -0.17), (0.415, -0.05)]
    path = [(WEST, SOUTH, 0), (EAST, SOUTH, 0), (EAST, NORTH, 0), (WEST, NORTH, 0)]
    return kit.sweep(outline(section, 0), path, closed=True, finish="ceramic", cut=0.75)


def tube(kit, path, radius, bend=0.12, torn=False):
    return kit.sweep(round_bar(radius, radius * 0.3 if torn else 0, n=8 if radius > 0.02 else 6), path, bend, chamfer=0, hollow=0.1, finish="steel", wear=0)


def stanchion(kit, x, y, turn=0, lean=0):
    """A post on a bolted foot. `lean` pushes it over toward local -Y."""
    with kit.placed(at=(x, y, KERB_TOP), turn=turn):
        kit.plate(rect(0.24, 0.12, 0.02), 0.022, finish="dark", at=(0, 0, -0.004))
        kit.fasteners([(-0.085, 0, 0.016), (0.085, 0, 0.016)], finish="steel", size=0.042)
        a = math.radians(lean)
        bar(kit, box(0.05, 0.028), (0, 0, 0), (0, -math.sin(a) * 0.87, math.cos(a) * 0.87), "steel", (0, 1, 0))


def guard_rail(kit):
    with kit.collect() as pieces:
        # West run: from the gates round to the break. East run: from the break back to the gates.
        for z, r, tail_a, tail_b in (
                (TOP, 0.028, [(RE, -9.95, TOP), (RE + 0.05, -10.2, 1.01), (RE + 0.27, -10.5, 0.90), (RE + 0.34, -10.68, 0.70)],
                 [(RE + 0.36, -10.98, 1.16), (RE + 0.30, -11.22, 1.10), (RE + 0.05, -11.6, 1.03), (RE, -11.85, TOP)]),
                (KNEE, 0.018, [(RE, -9.95, KNEE), (RE + 0.04, -10.15, 0.57), (RE + 0.22, -10.36, 0.48)],
                 [(RE + 0.30, -11.16, 0.52), (RE + 0.04, -11.58, 0.58), (RE, -11.85, KNEE)])):
            stop = KERB_TOP - 0.02 if z == TOP else None
            west_end = [(GATE[0], RS, stop), (GATE[0], RS, z)] if stop else [(GATE[0], RS, z)]
            east_end = [(GATE[1], RS, z), (GATE[1], RS, stop)] if stop else [(GATE[1], RS, z)]
            corner = 0.16
            tube(kit, west_end + [(RW, RS, z), (RW, RN, z), (RE, RN, z)] + tail_a, r, corner, True)
            tube(kit, tail_b + [(RE, RS, z)] + east_end, r, corner, True)
        toe = box(0.016, 0.1)
        for a, b in (((GATE[0] - 0.05, RS), (RW, RS)), ((RW, RS), (RW, RN)), ((RW, RN), (RE, RN)), ((RE, RN), (RE, -10.0)), ((RE, -11.75), (RE, RS)), ((RE, RS), (GATE[1] + 0.05, RS))):
            bar(kit, toe, (*a, 0.225), (*b, 0.225), "primer", cut=2)
        # Toe plate torn loose and folded outward.
        kit.sweep(outline(toe, 0), [(RE, -9.98, 0.225), (RE + 0.02, -10.2, 0.225), (RE + 0.19, -10.48, 0.25), (RE + 0.23, -10.62, 0.30)], 0.1, chamfer=0, finish="primer", wear=0)

        def row(a, b, spans, turn, skip=()):
            for i in range(spans + 1):
                if i not in skip:
                    p = np.array(a) + (np.array(b) - a) * i / spans
                    stanchion(kit, p[0], p[1], turn)
        row((RW + 0.32, RS), (GATE[0] - 0.02, RS), 3, 0, (3,))
        row((GATE[1] + 0.02, RS), (RE - 0.32, RS), 3, 0, (0,))
        row((RW + 0.32, RN), (RE - 0.32, RN), 7, 180)
        row((RW, RS + 0.32), (RW, RN - 0.32), 3, -90)
        row((RE, RS + 0.32), (RE, -11.78), 2, 90, (2,))
        stanchion(kit, RE, RN - 0.62, 90)
        stanchion(kit, RE, -11.78, 90, 7)
        # The post that took the blow: snapped above its foot, two bolts gone, one sheared.
        with kit.placed(at=(RE, -10.86, KERB_TOP), turn=90):
            kit.plate(rect(0.24, 0.12, 0.02), 0.022, holes=[(-0.085, 0, 0.016)], finish="dark", at=(0.02, -0.02, 0.004), turn=(9, 0, 8))
            kit.lathe([(0, 0), (0.012, 0), (0.012, 0.05), (0, 0.05)], sides=6, finish="steel", at=(-0.085, 0, -0.01))
            kit.sweep(outline(box(0.05, 0.028), 0), [(0.02, -0.02, 0.0), (0.02, -0.04, 0.12), (0.03, -0.17, 0.27)], 0.08, chamfer=0, up=(0, 1, 0), finish="steel", wear=0)
        for x in GATE:  # feet of the two gate posts
            kit.lathe([(0, 0), (0.075, 0), (0.075, 0.025), (0.04, 0.05), (0, 0.05)], sides=10, finish="dark", at=(x, RS, KERB_TOP - 0.012))
    return pieces


def gate(kit, x, turn, side):
    """One leaf, hinged on the end post of the rail. Local +X runs from the hinge to the latch."""
    with kit.placed(at=(x, RS, 0), turn=turn):
        low, high, a, b = 0.30, 0.98, 0.09, 1.60
        tube(kit, [(a, 0, high), (b, 0, high), (b, 0, low), (a, 0, low), (a, 0, high)][:4] + [(a, 0, high + 0.0)], 0.022, 0.09)
        tube(kit, [(a, 0, 0.62), (b, 0, 0.62)], 0.015, 0)
        for z in (low + 0.1, high - 0.14):
            kit.lathe([(0, 0), (0.045, 0), (0.045, 0.09), (0, 0.09)], sides=8, finish="dark", at=(0, 0, z))
            bar(kit, box(0.02, 0.06), (0, 0, z + 0.045), (a, 0, z + 0.045), "dark")
        # Latch at the free end and the bolt that drops into the kerb.
        kit.plate(rect(0.13, 0.17, 0.02), 0.05, finish="petrol", at=(b - 0.08, 0.025, 0.80), turn=(90, 0, 0))
        tube(kit, [(b - 0.08, side * 0.045, 0.90), (b - 0.08, side * 0.045, 0.34)], 0.012, 0)


# ------------------------------------------------------------------------------ everything

def build(kit):
    r = kit.random("well")
    with kit.collect() as below:
        shaft(kit)
        main = mains(kit)
        pipes = manifolds(kit)
        to_the_kerb(kit)
        with on_rack(kit):
            frames(kit)
            clamps(kit)
            for tier, bay in sorted(EMPTY):
                rind(kit, tier, bay, r)
    edge = kerb(kit)
    guard_rail(kit)
    gate(kit, GATE[0], 81, 1)
    gate(kit, GATE[1], 97, -1)
    sleepers(kit)

    surface.frost(below, mask=lambda p: 0.15 + 0.62 * west(p), up_bias=0.55)
    surface.frost(pipes, mask=lambda p: 0.35 + 0.65 * west(p), up_bias=0.3)
    surface.frost(main[:1], mask=lambda p: 0.75 + 0 * p[:, 0], up_bias=0)
    sink(below)

    # Drips collect in the gutter; frost climbs out of the shaft over the nosing.
    inward = lambda p: np.minimum.reduce([p[:, 0] - WEST, EAST - p[:, 0], p[:, 1] - SOUTH, NORTH - p[:, 1]])
    surface.tint(edge, 0x20282B, lambda p: ((p[:, 2] < 0.1) & (inward(p) > 0.15) & (inward(p) < 0.3)) * (0.55 + 0.35 * surface.noise(p, 1.3, 5)))
    surface.frost(edge, mask=lambda p: np.clip((inward(p) - 0.2) * 4, 0, 1) * (0.55 + 0.5 * west(p)), up_bias=0.2)
