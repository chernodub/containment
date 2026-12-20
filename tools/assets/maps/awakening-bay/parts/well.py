"""The pod well: a deep shaft where the other passengers sleep on, standing in racks.

How it works: one inclined plane of guide rails lines the north wall. Four tiers of pods lie on
it, leaning back 6 degrees, so every pod can slide straight up its own pair of rails. Jaws on
the rails hold each pod by its two clamp bands. The cold comes down the west main, crosses
every tier through a manifold pipe and goes back up the east main, so the west is iciest.

The well is a dark backdrop. The open pod hangs in front of it and has to be the brightest thing
in the picture, so colors sink to blue-black on the way down, and soonest right behind that pod.

One thing is broken. Creatures climbed the east wall, tore the guard rail open and left over the
kerb. Their trail of scrapes and resin passes the sleepers without touching them.

Two spaces are used. World: X east, Y north, Z up, deck at 0. Rack (inside `on_rack`): X east
from the middle of the rack, Y up the rails, Z out of the pods toward the open shaft. The rack's
origin is the centre of the top tier.
"""

import math

import numpy as np

from kit import shapes, surface
from kit.shapes import arc, outline, rect, round_bar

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
NEAR_POD, FAR_POD = "pod-closed", "pod-closed-far"  # prototypes for tiers 1-2 and for tiers 3-4
MAIN_Y, MAIN_IN = -13.65, 0.52     # the coolant mains: where they stand, and how far from the wall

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


def behind_pod(p):
    """1 on the part of the rack the open pod is seen against, 0 a metre to either side."""
    t = np.clip((2.4 - np.abs(p[:, 0] - 16.6)) / 1.0, 0, 1)
    return t * t * (3 - 2 * t) * (p[:, 1] > -12.5)


def trail(p):
    """1 on the stretch of east wall the creatures climbed."""
    return (p[:, 0] > X1 - 0.4) * np.clip((12.6 + p[:, 1]) / 0.7, 0, 1) * np.clip((-9.6 - p[:, 1]) / 0.5, 0, 1)


def sink(pieces, amount=1.0):
    """Let colors drown in blue-black on the way down."""
    def paint(c):
        dark = np.interp(c.p[:, 2], [-9.2, -6, -3, -0.5], [0.985, 0.84, 0.56, 0.16])
        dark = dark * (1 - 0.6 * trail(c.p)) * amount
        dark = 1 - (1 - dark) * (1 - 0.72 * behind_pod(c.p))
        c.color = surface._mix(c.color, ABYSS + c.color * 0.015, dark)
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

    # Two ribs and two ring beams on each side wall.
    for side, x in ((1, X0), (-1, X1)):
        for y in (-12.75, -14.95):
            bar(kit, box(0.2, 0.2), (x + side * 0.04, y, top), (x + side * 0.04, y, FLOOR - 0.1), "petrol", (0, 1, 0), 1.6)
        for z in (-5.2, -9.4):
            bar(kit, box(0.14, 0.26), (x + side * 0.03, Y0 - 0.3, z), (x + side * 0.03, Y1 - 0.2, z), "petrol", cut=2)
    bar(kit, box(2 * w, 0.2), (MIDDLE[0], Y0 - 0.4, FLOOR - 0.16), (MIDDLE[0], Y1, FLOOR - 0.16), "dark")


def mains(kit):
    """Supply main in the west, return main in the east. Each turns into its side wall under the kerb."""
    for wall, inward in ((X0, 1), (X1, -1)):
        x, z, face = wall + inward * MAIN_IN, -0.66, (0, inward * 90, 0)
        kit.sweep(round_bar(0.22, n=12), [(wall - inward * 0.05, MAIN_Y, z), (x, MAIN_Y, z), (x, MAIN_Y, FLOOR - 0.1)],
                  0.25, chamfer=0, finish="primer", cut=2.8, wear=0)
        kit.plate(rect(0.82, 0.92, 0.05), 0.05, finish="petrol", at=(wall - inward * 0.015, MAIN_Y, z), turn=face)
        kit.lathe([(0, 0), (0.31, 0), (0.31, 0.06), (0, 0.06)], sides=14, finish="primer", at=(wall + inward * 0.03, MAIN_Y, z), turn=face)
        kit.fasteners([(wall + inward * 0.035, MAIN_Y + a * 0.31, z + b * 0.36) for a in (-1, 1) for b in (-1, 1)],
                      (inward, 0, 0), size=0.08, finish="steel")
        kit.lathe([(0, 0), (0.31, 0), (0.31, 0.12), (0, 0.12)], sides=14, finish="dark", at=(x, MAIN_Y, -2.3))
        for z in (-3.6, -7.4):  # straps that carry the main's weight to the wall
            bar(kit, box(0.5, 0.14), (wall - inward * 0.05, MAIN_Y, z), (x, MAIN_Y, z), "petrol")


# ------------------------------------------------------------------------------ the rack

def frames(kit):
    """Guide rails, and one folded ledge at each tier's foot that the pods stand on."""
    end = -(TIERS - 1) * TIER - 1.75
    tee = [(-0.065, RAIL - 0.03), (-0.02, RAIL - 0.03), (-0.02, WALL - 0.05), (0.02, WALL - 0.05),
           (0.02, RAIL - 0.03), (0.065, RAIL - 0.03), (0.065, RAIL), (-0.065, RAIL)]
    for i in range(BAYS + 1):
        bar(kit, tee, (bay_x(i - 0.5), 1.62, 0), (bay_x(i - 0.5), end, 0), "dark", cut=1.6)
    half = BAYS * PITCH / 2 + 0.06
    # Seen from the end: X is the height up the rails, Y the way out of the wall.
    ledge = [(0.06, -0.24), (0.06, 0.22), (0.03, 0.27), (-0.17, 0.27), (-0.17, 0.21), (-0.02, 0.21), (-0.02, -0.24)]
    for t in range(TIERS):
        y = -t * TIER - 1.56
        bar(kit, ledge, (-half, y, 0), (half, y, 0), "petrol", cut=0.9)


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
    """A cast block on each rail at each band, with a jaw for the pod on either side.

    The lowest tier has none: it is too deep to see.
    """
    for t in range(TIERS - 1):
        for band in BANDS:
            y = -t * TIER + band
            for i in range(BAYS + 1):
                x = bay_x(i - 0.5)
                bar(kit, box(0.15, 0.26), (x, y, RAIL - 0.02), (x, y, RAIL + 0.12), "petrol", (0, 1, 0))
                for side, bay in ((-1, i - 1), (1, i)):
                    if 0 <= bay < BAYS:
                        shape = [(px, -pz) for px, pz in jaw((t, bay) in EMPTY, side)]
                        kit.sweep(outline(shape, 0), [(0, 0, 0), (0, 0, 0.13)], chamfer=0, up=(0, 1, 0), finish="petrol", wear=0,
                                  at=(x, y - 0.065, 0), turn=LIE)


def manifolds(kit):
    """A cold pipe below each ledge, its ends running to the mains, and a hose to every pod."""
    pipes = []
    for t in range(TIERS):
        y, z = -t * TIER - 1.85, 0.30
        half = BAYS * PITCH / 2 + 0.02
        with on_rack(kit):
            m = np.array(kit.matrix)
            a, b = ((m @ [s * half, y, z, 1])[:3] for s in (-1, 1))
        west_x, east_x = X0 + MAIN_IN, X1 - MAIN_IN
        path = [(west_x, MAIN_Y, a[2]), (west_x, a[1], a[2]), (east_x, b[1], b[2]), (east_x, MAIN_Y, b[2])]
        pipes.append(kit.sweep(round_bar(0.075, n=8), path, 0.2, chamfer=0, finish="primer", cut=1.8, wear=0))
        if t > 1:
            continue
        with on_rack(kit):
            for bay in range(BAYS):
                if (t, bay) not in EMPTY:
                    # Up past the nosing to the pod's foot.
                    x, foot = bay_x(bay), -t * TIER
                    way = [(x + 0.30, y, z), (x + 0.28, foot - 1.60, 0.37), (x + 0.20, foot - 1.30, 0.20)]
                    kit.add(shapes._tube(shapes.curve(way, per=2)[0], [0.036] * 5, 6), finish="hose", wear=0)
    return pipes


def to_the_kerb(kit):
    """Two lines tapped from the top manifold, up the west wall and round under the kerb to the gates."""
    for k, (x, z) in enumerate(((16.2, -1.15), (16.9, -0.95))):
        y = -11.35 - 0.2 * k
        wall_x, wall_y = X0 + 0.13, Y0 - 0.16
        kit.sweep(round_bar(0.035, n=6), [(X0 + MAIN_IN, y, -3.86), (wall_x, y, -3.86), (wall_x, y, z), (wall_x, wall_y, z), (x - 0.55, wall_y, z)],
                  0.1, chamfer=0, finish="steel", wear=0)
        kit.hose([(x - 0.56, wall_y, z), (x, -15.9, -0.6)], 0.035, leave=((1, 0, 0), (0, -0.25, -1)), n=6, finish="hose", detail="steel")
        # Union the pod's hose screws into.
        kit.lathe([(0, 0), (0.075, 0), (0.075, 0.05), (0.055, 0.07), (0, 0.07)], sides=6, finish="steel", at=(x, -15.9, -0.64))
    # Bracket: hangs from the kerb, holds both unions.
    kit.plate(rect(1.1, 0.5, 0.03), 0.03, finish="primer", at=(16.55, Y0 - 0.235, -0.4), turn=(90, 0, 0))
    kit.plate(rect(1.0, 0.24, 0.03), 0.03, holes=[(-0.35, 0.0, 0.05), (0.35, 0.0, 0.05)], finish="primer", at=(16.55, -15.93, -0.635))


def supply_tap(kit, bay, tier):
    """A clipped oxygen return from the jacket to the header. Each regulator
    has a dark guard and a short column of charged sight glasses."""
    side = -1 if bay < BAYS // 2 else 1
    with kit.placed(at=(bay_x(bay), -tier * TIER, 0)):
        x = side * .736
        kit.plate(rect(.235, .62, .05), .52, finish="petrol", at=(x, -.43, -.23))
        kit.plate(rect(.205, .49, .04), .07, finish="rubber", at=(x, -.426, .28))
        # Stepped, recessed neck on the foot of the pod.
        kit.lathe([(0, -.05), (.138, -.05), (.143, .024), (.093, .05), (.09, .122), (0, .122)],
                  10, r=0, finish="enamel", at=(side * .19, -1.013, .405))
        line = [(side * .19, -1.013, .48), (side * .25, -1.19, .62),
                (side * .48, -1.243 - .047 * (bay % 3), .60),
                (x, -1.09, .49), (x, -.86, .38), (x, -.655, .229)]
        kit.add(shapes._tube(shapes._catmull(np.array(line), 2), [.048] * 11, 6), "primer", wear=0)
        kit.lathe([(0, -.07), (.088, -.07), (.085, .064), (0, .064)],
                  8, r=0, finish="cream", at=(x, -.718, .302), turn=(51, 0, 0))
        for i in range(3):
            kit.plate(rect(.112, .065, .012), .043, edge=0, at=(x, -.317 - .115 * i, .33),
                      finish="life" if i <= (bay * 5 + tier) % 3 else "hose", wear=0)


def sleepers(kit):
    """Copies of the closed pod. The game darkens each one by how deep it stands."""
    with on_rack(kit):
        for t in range(TIERS):
            for bay in range(BAYS):
                if (t, bay) not in EMPTY:
                    if t < 2:
                        supply_tap(kit, bay, t)
                    kit.instance(NEAR_POD if t < 2 else FAR_POD, at=(bay_x(bay), -t * TIER, 0))


# ------------------------------------------------------------------------------ kerb and guard rail

LINE = 0.075           # the rail's centreline, inside the blocked line
TOP, KNEE = 1.17, 0.64  # high enough to pass above the life lights of the second tier in the first view
KERB_TOP = 0.14
GATE = (14.90, 18.20)
BREAK = (-9.98, -11.80)  # where the east run of the rail is torn open
RW, RE, RN, RS = WEST + LINE, EAST - LINE, NORTH - LINE, SOUTH + LINE


def kerb(kit):
    """Folded plate round the shaft: upstand for the rail, gutter, rounded nosing. X runs inward."""
    nose = arc(0.385, 0.075, 0.065, 90, 0, 3)
    section = [(0, -0.05), (0, 0.115), (0.025, KERB_TOP), (0.145, KERB_TOP), (0.175, 0.075), (0.285, 0.075), (0.315, KERB_TOP)]
    section += nose + [(0.45, -0.17), (0.415, -0.17), (0.415, -0.05)]
    path = [(WEST, SOUTH, 0), (EAST, SOUTH, 0), (EAST, NORTH, 0), (WEST, NORTH, 0)]
    return kit.sweep(outline(section, 0), path, closed=True, finish="ceramic", cut=1.1)


def tube(kit, path, radius, bend=0.12, torn=False, finish="steel"):
    return kit.sweep(round_bar(radius, radius * 0.3 if torn else 0, n=8), path, bend, chamfer=0, hollow=0.1, finish=finish, wear=0)


def stanchion(kit, x, y, turn=0, lean=0):
    """A post on a foot plate. `lean` pushes it over toward local -Y."""
    with kit.placed(at=(x, y, KERB_TOP), turn=turn):
        bar(kit, box(0.24, 0.12), (0, 0, -0.01), (0, 0, 0.02), "dark", (0, 1, 0))
        a, tall = math.radians(lean), TOP - KERB_TOP - 0.01
        bar(kit, box(0.05, 0.03), (0, 0, 0), (0, -math.sin(a) * tall, math.cos(a) * tall), "steel", (0, 1, 0))


def guard_rail(kit):
    """One run from the gates round to the break, one from the break back to the gates."""
    north, south = BREAK
    thick = 0.036
    for z, r, stop in ((TOP, 0.028, KERB_TOP - 0.02), (KNEE, 0.018, None)):
        west_end = [(GATE[0], RS, stop), (GATE[0], RS, z)] if stop else [(GATE[0], RS, z)]
        east_end = [(GATE[1], RS, z), (GATE[1], RS, stop)] if stop else [(GATE[1], RS, z)]
        tube(kit, west_end + [(RW, RS, z), (RW, RN, z), (RE, RN, z), (RE, north + 0.1, z)], r, 0.16)
        tube(kit, [(RE, south - 0.1, z), (RE, RS, z)] + east_end, r, 0.16)
    # Heavier tube either side of the break, pale where the dark coat has cracked off. The south end took the push: one long bend, out and down.
    tube(kit, [(RE, south - 1.0, TOP), (RE, south - 0.35, TOP), (RE + 0.42, south + 0.10, TOP - 0.10), (RE + 0.72, south + 0.52, TOP - 0.62)], thick, 0.5, True, "ceramic")
    tube(kit, [(RE, RN - 0.3, TOP), (RE, north + 0.06, TOP), (RE + 0.10, north - 0.14, TOP + 0.02)], thick, 0.3, True, "ceramic")
    toe = box(0.016, 0.1)
    for a, b in (((GATE[0] - 0.05, RS), (RW, RS)), ((RW, RS), (RW, RN)), ((RW, RN), (RE, RN)), ((RE, RN), (RE, north)), ((RE, south), (RE, RS)), ((RE, RS), (GATE[1] + 0.05, RS))):
        bar(kit, toe, (*a, 0.205), (*b, 0.205), "primer", cut=2)

    def row(a, b, spans, turn, skip=()):
        for i in range(spans + 1):
            if i not in skip:
                p = np.array(a) + (np.array(b) - a) * i / spans
                stanchion(kit, p[0], p[1], turn)
    row((RW + 0.32, RS), (GATE[0] - 0.02, RS), 3, 0, (3,))
    row((GATE[1] + 0.02, RS), (RE - 0.32, RS), 3, 0, (0,))
    row((RW + 0.32, RN), (RE - 0.32, RN), 7, 180)
    row((RW, RS + 0.32), (RW, RN - 0.32), 3, -90)
    row((RE, RS + 0.32), (RE, south - 0.45), 2, 90)
    stanchion(kit, RE, RN - 0.62, 90)
    # The post in the gap: bent over at knee height and snapped off below the rail.
    y = south + 0.62
    bar(kit, box(0.12, 0.26), (RE, y, KERB_TOP - 0.01), (RE, y, KERB_TOP + 0.03), "dark", (0, 1, 0))
    kit.sweep(outline(box(0.075, 0.05), 0), [(RE, y, KERB_TOP), (RE + 0.05, y, KERB_TOP + 0.20), (RE + 0.46, y + 0.05, KERB_TOP + 0.42)], 0.12,
              chamfer=0, up=(0, 1, 0), finish="ceramic", wear=0)
    for x in GATE:  # feet of the two gate posts
        kit.lathe([(0, 0), (0.075, 0), (0.075, 0.04), (0, 0.04)], sides=10, finish="dark", at=(x, RS, KERB_TOP - 0.012))


def gate(kit, x, out):
    """One leaf, swung right back against the guard rail. `out` is -1 to the west, 1 to the east.

    Its bars sit a little lower than the rail's, so from the south they hide behind them.
    """
    y, a, b, high, low = RS + 0.085, x + out * 0.10, x + out * 1.58, TOP - 0.12, 0.30
    tube(kit, [(a, y, low), (a, y, high), (b, y, high), (b, y, low)], 0.022, 0.09)
    tube(kit, [(a, y, low + 0.03), (b, y, low + 0.03)], 0.018, 0)
    for z in (low + 0.12, high - 0.16):
        bar(kit, box(0.05, 0.09), (x, RS, z), (a, y, z), "dark")
    bar(kit, box(0.05, 0.14), (b - out * 0.09, y, high - 0.02), (b - out * 0.09, y, high - 0.24), "petrol", (0, 1, 0))


# ------------------------------------------------------------------------------ where they climbed out

# The way up and out, as (distance, X, Z, direction the surface faces in X and Z). Distance 0 is
# the rounded edge of the kerb, negative is down the east wall, positive is out over the deck.
# Claws dip into the kerb's gutter; resin fills it.
CLAWS = np.array([(-6.0, X1, -5.95, -1, 0), (-0.20, X1, -0.15, -1, 0), (-0.02, X1, 0.075, -1, 0), (0.06, X1 + 0.065, KERB_TOP, -0.3, 1),
                  (0.13, X1 + 0.135, KERB_TOP, 0.3, 1), (0.21, X1 + 0.165, 0.075, 0.3, 1), (0.32, X1 + 0.275, 0.075, -0.3, 1),
                  (0.40, X1 + 0.305, KERB_TOP, -0.3, 1), (0.52, X1 + 0.425, KERB_TOP, 0.3, 1)])
RESIN = np.array([(-6.0, X1, -5.95, -1, 0), (-0.20, X1, -0.15, -1, 0), (-0.04, X1, 0.06, -1, 0.3), (0.06, X1 + 0.065, KERB_TOP, -0.5, 1),
                  (0.20, X1 + 0.20, KERB_TOP, 0, 1), (0.42, X1 + 0.42, KERB_TOP + 0.012, 0.5, 1), (0.47, EAST + 0.01, KERB_TOP - 0.01, 1, 0.8), (0.52, EAST + 0.03, 0.07, 1, 0.8), (0.60, EAST + 0.08, 0.015, 0.45, 1),
                  (0.75, EAST + 0.20, 0.0, 0, 1), (2.0, EAST + 1.45, 0.0, 0, 1)])


def on_way(way, d):
    """Points on the surface at these distances, and the directions it faces there."""
    x, z, nx, nz = (np.interp(d, way[:, 0], way[:, i]) for i in range(1, 5))
    n = np.stack([nx, 0 * nx, nz], -1)
    return np.stack([x, 0 * x, z], -1), n / np.linalg.norm(n, axis=-1, keepdims=True)


def scrape(kit, line):
    """A flat sliver where the paint is gone, pointed at both ends. `line` is (distance, Y) from below.

    It is wider on the wall, which the camera sees almost edge on.
    """
    line = shapes._catmull(line, 3)
    bends = CLAWS[(CLAWS[:, 0] > line[0, 0]) & (CLAWS[:, 0] < line[-1, 0]), 0]
    d = np.unique(np.round(np.concatenate([line[:, 0], bends]), 3))
    d = d[np.concatenate([[True], np.diff(d) > 0.03])]
    y = np.interp(d, line[:, 0], line[:, 1])
    half = np.interp(d, [-0.5, 0.0], [0.055, 0.026]) * np.clip(np.minimum((d - d[0]) / 0.35, (d[-1] - d) / 0.12), 0.12, 1)
    p, n = on_way(CLAWS, d)
    p[:, 1] = y
    side = np.array([0, 1.0, 0])
    b = shapes._Builder()
    rings = [[q + side * h - m * 0.02, q + side * h + m * 0.007, q - side * h + m * 0.007, q - side * h - m * 0.02] for q, m, h in zip(p, n, half)]
    b.stack(rings, [shapes.MAIN] * (len(rings) - 1), [(shapes.MAIN, i + 1) for i in range(4)])
    return kit.add(b.shape(), finish="ceramic", wear=0)


# Tongues of resin as (distance, Y, half width), from below. They melt into one another.
TONGUES = [
    [(-4.6, -11.30, 0.05), (-3.6, -11.22, 0.13), (-2.5, -11.32, 0.12), (-1.4, -11.36, 0.19), (-0.4, -11.40, 0.23), (0.4, -11.36, 0.21), (0.95, -11.16, 0.19)],
    [(-2.8, -11.72, 0.05), (-2.0, -11.66, 0.12), (-1.1, -11.68, 0.14), (-0.2, -11.70, 0.18), (0.36, -11.71, 0.16)],
    [(-2.0, -11.34, 0.10), (-1.2, -11.12, 0.09), (-0.4, -11.08, 0.12), (0.10, -11.00, 0.11), (0.30, -10.94, 0.13)],
    [(0.2, -11.4, 0.12), (0.74, -11.52, 0.13)],
]


def flesh(d, y):
    """How deep inside the resin a point is, in metres. Negative outside."""
    total = 0
    for line in TONGUES:
        for (d0, y0, r0), (d1, y1, r1) in zip(line, line[1:]):
            t = np.clip(((d - d0) * (d1 - d0) + (y - y0) * (y1 - y0)) / ((d1 - d0) ** 2 + (y1 - y0) ** 2), 0, 1)
            gap = np.hypot(d - d0 - t * (d1 - d0), y - y0 - t * (y1 - y0)) - (r0 + t * (r1 - r0))
            total = total + np.exp(-gap / 0.035)
    return 0.035 * np.log(np.maximum(total, 1e-30))


def resin(kit):
    """The tongues as one low skin with a thick rounded edge: a net of points over the surface."""
    rows = np.concatenate([np.arange(-4.75, -0.3, 0.19), [-0.2, -0.12, -0.04, 0.01, 0.06, 0.13, 0.20, 0.28, 0.35, 0.42, 0.47, 0.52, 0.60, 0.67], np.arange(0.75, 1.3, 0.07)])
    cols = np.arange(-12.10, -10.60, 0.078)
    d, y = np.meshgrid(rows, cols, indexing="ij")
    inside = flesh(d, y) > 0
    cells = inside[:-1, :-1] | inside[1:, :-1] | inside[:-1, 1:] | inside[1:, 1:]
    while True:  # two cells may not meet at a corner only
        a, b, c, e = cells[:-1, :-1], cells[1:, 1:], cells[1:, :-1], cells[:-1, 1:]
        touch = np.argwhere((a & b & ~c & ~e) | (c & e & ~a & ~b))
        if not len(touch):
            break
        for i, j in touch:
            cells[i:i + 2, j:j + 2] = True
    # Pull the outermost points in to the edge, so it runs smooth instead of in steps.
    d0, y0 = d, y
    for _ in range(4):
        f, h = flesh(d, y), 1e-3
        gd, gy = (flesh(d + h, y) - f) / h, (flesh(d, y + h) - f) / h
        step = np.where(inside, 0, f + 0.004) / np.maximum(gd ** 2 + gy ** 2, 0.3)
        d, y = d - np.clip(step * gd, -0.06, 0.06), y - np.clip(step * gy, -0.05, 0.05)
    # A point pulled so far that it folds its cell goes part of the way back.
    for _ in range(12):
        at = np.stack([d, y], -1)
        a, b, c, e = at[:-1, :-1], at[1:, :-1], at[1:, 1:], at[:-1, 1:]
        turn = lambda p, q, w: (q - p)[..., 0] * (w - p)[..., 1] - (q - p)[..., 1] * (w - p)[..., 0]
        small = 0.12 * turn(*(np.stack([d0, y0], -1)[k] for k in (np.s_[:-1, :-1], np.s_[1:, :-1], np.s_[1:, 1:])))
        back = np.zeros(d.shape, bool)
        for i, j in np.argwhere(cells & ((turn(a, b, c) < small) | (turn(a, c, e) < small))):
            back[i:i + 2, j:j + 2] = True
        back &= ~inside
        d, y = np.where(back, d + 0.3 * (d0 - d), d), np.where(back, y + 0.3 * (y0 - y), y)
    deep = np.clip(flesh(d, y), 0, None)
    round_ = np.sqrt(1 - (1 - np.clip(deep / 0.09, 0, 1)) ** 2)
    height = np.where(inside, 0.012 + 0.062 * round_ + 0.30 * np.clip(deep - 0.05, 0, 0.2), -0.012)
    p, n = on_way(RESIN, d)
    p[..., 1] = y
    top, low = p + n * height[..., None], p - n * 0.04

    used = np.zeros(d.shape, bool)
    for i, j in np.argwhere(cells):
        used[i:i + 2, j:j + 2] = True
    index = np.full(d.shape, -1)
    index[used] = np.arange(used.sum())
    count = int(used.sum())
    faces, walk = [], set()
    for i, j in np.argwhere(cells):
        quad = [int(index[i, j]), int(index[i, j + 1]), int(index[i + 1, j + 1]), int(index[i + 1, j])]
        for k in ((0, 1, 2), (0, 2, 3)):
            tri = [quad[m] for m in k]
            faces.append(shapes.Face([tri[::-1]], shapes.MAIN, 1))
            faces.append(shapes.Face([[m + count for m in tri]], shapes.MAIN, 2))
        walk.update(zip(quad[::-1], quad[::-1][1:] + quad[::-1][:1]))
    for a, b in sorted(walk):
        if (b, a) not in walk:
            faces.append(shapes.Face([[b, a, a + count, b + count]]))
    skin = kit.add(shapes.Shape(np.concatenate([top[used], low[used]]), faces), finish="resin", wear=0)
    # Cloudy, like old varnish.
    surface.tint(skin, 0x6E4A40, lambda p: 0.35 + 0.5 * surface.noise(p, 3, 7))
    return skin


def climbed_out(kit):
    """Claw scrapes up the wall and over the kerb, and the resin the creatures left to hold on by."""
    scrapes = []
    # Each group is one foot with three claws: the middle claw's way, as (distance, Y) from below.
    for way in ([(-4.4, -10.62), (-3.8, -10.94), (-3.2, -11.14)], [(-3.3, -10.36), (-2.7, -10.64), (-2.1, -10.80)],
                [(-2.0, -10.46), (-1.4, -10.72), (-0.8, -10.84)], [(-1.3, -12.02), (-0.8, -12.18), (-0.35, -12.24)],
                [(-0.50, -10.36), (-0.02, -10.52), (0.50, -10.72)], [(-0.25, -12.02), (0.06, -12.10), (0.46, -12.26)]):
        for claw in (-1, 0, 1):
            late = 0.16 * abs(claw) * (way[1][0] - way[0][0])
            scrapes.append(scrape(kit, [(way[0][0] + late, way[0][1] + 0.17 * claw), (way[1][0], way[1][1] + 0.17 * claw), (way[2][0] - late, way[2][1] + 0.15 * claw)]))
    resin(kit)
    return scrapes


# ------------------------------------------------------------------------------ everything

def build(kit):
    with kit.collect() as below:
        shaft(kit)
        mains(kit)
        pipes = manifolds(kit)
        to_the_kerb(kit)
        with on_rack(kit):
            frames(kit)
            clamps(kit)
    edge = kerb(kit)
    guard_rail(kit)
    gate(kit, GATE[0], -1)
    gate(kit, GATE[1], 1)
    scrapes = climbed_out(kit)
    sleepers(kit)

    surface.frost(below, mask=lambda p: 0.10 + 0.50 * west(p), up_bias=0.7, amount=0.6)
    surface.frost(pipes, mask=lambda p: 0.25 + 0.6 * west(p), up_bias=0.5, amount=0.7)
    sink(below)
    sink(scrapes, 0.45)
    surface.tint(scrapes, 0x22292D, lambda p: p[:, 2] > 0.0)  # dark bare steel where they cross the pale kerb

    # Drips collect in the gutter; frost climbs out of the shaft over the nosing, most of all
    # where the open pod pours its cold air over the edge.
    inward = lambda p: np.minimum.reduce([p[:, 0] - WEST, EAST - p[:, 0], p[:, 1] - SOUTH, NORTH - p[:, 1]])
    pour = lambda p: np.clip((1.45 - np.abs(p[:, 0] - 16.55)) / 0.5, 0, 1) * (p[:, 1] < Y0 + 0.2)
    surface.subdivide(edge, 0.28, near=[(x, SOUTH + 0.25, 0.1) for x in (15.5, 16.0, 16.5, 17.0, 17.5)], radius=0.5)
    surface.tint(edge, 0x20282B, lambda p: ((p[:, 2] < 0.1) & (inward(p) > 0.15) & (inward(p) < 0.3)) * (0.55 + 0.35 * surface.noise(p, 1.3, 5)))
    surface.frost(edge, mask=lambda p: np.clip(np.clip((inward(p) - 0.2) * 4, 0, 1) * (0.25 + 0.3 * west(p)) + 0.9 * pour(p), 0, 1), up_bias=0.2)
