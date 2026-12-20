"""The machine recess in the west: two thaw pumps, and the cabinet that feeds the crane.

How the pumps work: warm coolant goes out to the pods through one main and comes back cold through
the other. The cold main rises from the deck and splits to the front of both pumps. Each pump
pushes the coolant up, over its side and down into the pressure header, which dives into the deck
next to the cold main. The ball at the header's north end is an accumulator: it evens out the pulse.

The pumps face each other, with their motors at the outer ends. The north one ran until a moment
ago and is iced over. The south one was being serviced: its coupling guard lies on the deck and the
shaft is bare.

The cabinet has a sloped front, so a person standing at it looks down on the copper bars. One bar
feeds one breaker. The middle breaker blew, which is why the crane stopped. Somebody took the hand
crank from its hooks on the cabinet's south end and left a tool roll open on the deck.

World space: X east, Y north, Z up, deck at 0. The wall is behind, at X 0.31.
"""

import math

import numpy as np
from mathutils import Matrix

from kit import shapes, surface
from kit.shapes import arc, circle, outline, rect, round_bar

AXIS_X, AXIS_Z = 0.86, 0.60      # centre line of both pumps
MIDDLE = -13.70                  # the mains dive into the deck here
BARREL = 0.40                    # radius
COLD_X, WARM_X = 1.36, 1.79      # where the two mains go down
HEADER_Z = 0.42
COPPER = 0xFF8F55                 # pale, because the light here is blue and eats red


def everywhere(p):
    return np.ones(len(p))


def tube(kit, path, radius, finish, bend, **more):
    return kit.sweep(round_bar(radius), path, bend, chamfer=0, finish=finish, wear=0, **more)


def ferrule(kit, at, axis, radius, finish="dark", width=0.07):
    """A clamp ring round a pipe. `axis` is the way the pipe runs."""
    turn = {"x": (0, 90, 0), "y": (90, 0, 0), "z": 0}[axis]
    return kit.lathe([(0, -width / 2), (radius, -width / 2), (radius, width / 2), (0, width / 2)], 14, r=0, finish=finish, at=at, turn=turn, wear=0.3)


def block(kit, w, d, low, high, finish, at=(0, 0), **more):
    """A plain sharp block, for things that are mostly hidden."""
    return kit.sweep(rect(w, d, 0), [(*at, low), (*at, high)], chamfer=0, up=(0, 1, 0), finish=finish, wear=0, **more)


# ------------------------------------------------------------------------------ pumps

def pump(kit, cold):
    """One pump. Origin on the deck below the front of its barrel, +Y toward its motor."""
    along_y = (-90, 0, 0)          # turned parts: their height runs along +Y
    with kit.placed(at=(0, 0, AXIS_Z)):
        # Barrel: rounded front cover with the suction neck, a bolted joint, then the long fat body.
        r = BARREL
        body = [(0, 0), (0.21, 0), (0.21, 0.07)] + arc(r - 0.17, 0.24, 0.17, -75, 0, 3)
        body += [(r + 0.045, 0.25), (r + 0.045, 0.35), (r, 0.35), (r, 0.64)] + arc(r - 0.14, 0.64, 0.14, 22, 80, 3) + [(0.16, 0.80), (0.16, 0.87), (0, 0.87)]
        barrel = kit.lathe(body, 22, r=0, finish="petrol", turn=along_y, wear=0)
        # Motor: cast body with cooling fins along it, and a smooth cowl over the fan.
        a, b, teeth = 1.22, 1.60, 12
        fins = []
        for i in range(teeth):
            for d, rad in ((-0.30, 0.235), (-0.20, 0.285), (0.20, 0.285), (0.30, 0.235)):
                q = 2 * math.pi * (i + 0.5 + d) / teeth
                fins.append((rad * math.cos(q), rad * math.sin(q)))
        motor = [kit.sweep(outline(fins, 0), [(0, a, 0), (0, b, 0)], chamfer=0, finish="primer", wear=0)]
        kit.lathe([(0, 0), (0.13, 0), (0.13, 0.05), (0.27, 0.09), (0.29, 0.15), (0, 0.15)], 18, r=0, finish="petrol", at=(0, a - 0.12, 0), turn=along_y)
        motor += [kit.lathe([(0, 0), (0.305, 0)] + arc(0.205, 0.09, 0.10, 0, 80, 3) + [(0, 0.19)], 18, r=0, finish="petrol", at=(0, b - 0.01, 0), turn=along_y)]
        surface.tint(motor, 0x8FA0AA, everywhere, 0.7)
        # Box for the motor's cable, tilted toward the room.
        with kit.placed(turn=(0, 38, 0)):
            kit.plate(rect(0.22, 0.26, 0.04), 0.13, edge=0.025, finish="petrol", at=(0, (a + b) / 2, 0.24))
        # Shaft and coupling.
        kit.lathe([(0, 0.85), (0.06, 0.85), (0.06, 1.12), (0, 1.12)], 8, r=0, finish="steel", turn=along_y)
        if cold:
            hood = [(-0.20, -0.36)] + [(0.20 * math.cos(math.radians(q)), 0.20 * math.sin(math.radians(q))) for q in range(180, -1, -30)] + [(0.20, -0.36)]
            kit.sweep(outline(hood, 0), [(0, 1.11, 0), (0, 0.82, 0)], chamfer=0, finish="dark", wear=0)
        else:
            kit.lathe([(0, 0.90), (0.17, 0.90), (0.17, 0.955), (0.06, 0.955), (0.06, 1.0), (0.17, 1.0), (0.17, 1.055), (0, 1.055)], 16, r=0, finish="ceramic", turn=along_y)
    # The bed, and saddles that carry barrel and motor.
    kit.plate(rect(0.84, 1.70, 0.10, 0, 0.93), 0.15, edge=0.03, finish="primer")
    for y, w, deep, top in ((0.30, 0.62, 0.13, 0.36), (0.62, 0.62, 0.13, 0.36), (1.41, 0.44, 0.30, 0.40)):
        block(kit, w, deep, 0.13, top, "primer", (0, y))
    kit.fasteners([(x, y, 0.148) for x in (0.33 if cold else -0.33,) for y in (0.17, 1.69)], size=0.07, finish="steel")
    return barrel


def pumps(kit):
    gap = 0.52                     # from the middle to the front of each barrel
    with kit.collect() as north:
        with kit.placed(at=(AXIS_X, MIDDLE + gap, 0)):
            cold_barrel = pump(kit, True)
    with kit.placed(at=(AXIS_X, MIDDLE - gap, 0), turn=180):
        warm_barrel = pump(kit, False)
    surface.tint(warm_barrel, 0x86654F, everywhere, 0.85)

    # Cold main: up out of the deck, over to the pumps, one branch to each.
    lag = 0.155
    with kit.collect() as cold:
        tube(kit, [(COLD_X, MIDDLE, -0.04), (COLD_X, MIDDLE, AXIS_Z), (AXIS_X, MIDDLE, AXIS_Z)], lag, "ceramic", 0.26)
        tube(kit, [(AXIS_X, MIDDLE + gap + 0.03, AXIS_Z), (AXIS_X, MIDDLE - gap - 0.03, AXIS_Z)], lag, "ceramic", 0, cut=0.2)
    with kit.collect() as rings:
        for s in (-1, 1):
            ferrule(kit, (AXIS_X, MIDDLE + s * (gap - 0.06), AXIS_Z), "y", 0.235, "steel")
            ferrule(kit, (AXIS_X, MIDDLE + s * 0.20, AXIS_Z), "y", lag + 0.02)
    ferrule(kit, (COLD_X, MIDDLE, 0.03), "z", lag + 0.09, width=0.10)

    # Pressure side: over the shoulder of each pump and down into the header.
    r = 0.105
    up, north_y, south_y = 1.20, MIDDLE + gap + 0.54, MIDDLE - gap - 0.54
    ball_y = MIDDLE + 1.93
    with kit.collect() as warm:
        for y in (north_y, south_y):
            tube(kit, [(AXIS_X, y, AXIS_Z + BARREL - 0.05), (AXIS_X, y, up), (WARM_X, y, up), (WARM_X, y, HEADER_Z)] + ([(WARM_X, y + 0.4, HEADER_Z)] if y == south_y else []),
                 r, "pad", 0.22)
            ferrule(kit, (AXIS_X, y, AXIS_Z + BARREL + 0.03), "z", r + 0.065, "steel", 0.08)
            ferrule(kit, (WARM_X, y, 0.72), "z", r + 0.018)
        tube(kit, [(WARM_X, ball_y, HEADER_Z), (WARM_X, south_y + 0.38, HEADER_Z)], r, "pad", 0)
        tube(kit, [(WARM_X, MIDDLE, HEADER_Z), (WARM_X, MIDDLE, -0.04)], r, "pad", 0)
    surface.tint([p for p in warm if p.finish == "pad"], 0xB9B2A6, everywhere, 0.85)
    for y in (MIDDLE + 0.22, MIDDLE - 0.22, north_y + 0.20):
        ferrule(kit, (WARM_X, y, HEADER_Z), "y", r + 0.018)
    ferrule(kit, (WARM_X, MIDDLE, 0.03), "z", r + 0.09, width=0.10)

    # Accumulator: a ball in a cast ring, held down by one hoop.
    x, z, R = 1.66, 0.50, 0.31
    kit.lathe([(0, -R)] + arc(0, 0, R, -50, 72, 7) + [(0, R)], 20, r=0, finish="ceramic", at=(x, ball_y, z), wear=0)
    kit.lathe([(0, 0), (0.27, 0), (0.27, 0.07), (0.22, 0.10), (0.22, 0.30), (0, 0.30)], 18, r=0, finish="primer", at=(x, ball_y, 0))
    hoop = [(R + 0.02, -0.045), (R + 0.02, 0.045), (R - 0.03, 0.045), (R - 0.03, -0.045)]
    kit.lathe(hoop, 22, r=0, finish="dark", at=(x, ball_y, z), turn=(90, 0, 0))
    kit.lathe([(0, 0), (0.075, 0), (0.075, 0.09), (0, 0.09)], 8, r=0, finish="steel", at=(x, ball_y, z + R - 0.02))

    # Ice: thick round the cold branch to the north pump, thinning out along its barrel.
    surface.frost(cold + rings + [cold_barrel], mask=lambda p: np.clip((p[:, 1] - MIDDLE + 0.35) / 0.3, 0, 1) * np.clip((MIDDLE + 1.25 - p[:, 1]) / 0.55, 0, 1))

    # The guard from the south pump, lying on its side on the deck.
    half = [(0.20 * math.cos(math.radians(q)), 0.20 * math.sin(math.radians(q))) for q in range(0, 181, 30)]
    inner = [(0.165 * math.cos(math.radians(q)), 0.165 * math.sin(math.radians(q))) for q in range(180, -1, -30)]
    kit.sweep(outline(half + inner, 0), [(0, -0.15, 0), (0, 0.15, 0)], chamfer=0, finish="steel", at=(1.60, -15.00, -0.004), turn=24)


# ------------------------------------------------------------------------------ the winch cabinet

NORTH, SOUTH = -16.52, -18.48
SILL, ROOF = (1.50, 0.42), (0.64, 1.02)       # x, z of the lower and upper edge of the sloped opening
BLOWN = 0.07                     # where the blown breaker sits, north of the middle


def cabinet(kit):
    length, mid = NORTH - SOUTH, (NORTH + SOUTH) / 2
    # One folded sheet makes front, floor, back and roof. Two thicker cheeks close the ends.
    fold = [(SILL[0], SILL[1], 0.03), (SILL[0], 0.10, 0.05), (0.44, 0.10), (0.44, ROOF[1], 0.07), (*ROOF, 0.02),
            (ROOF[0], ROOF[1] - 0.06, 0.02), (0.49, ROOF[1] - 0.06), (0.49, 0.15), (SILL[0] - 0.06, 0.15), (SILL[0] - 0.06, SILL[1], 0.02)]
    sheet = kit.sweep(outline(fold), [(0, NORTH, 0), (0, SOUTH, 0)], chamfer=0, finish="petrol", cut=0.5, wear=0)
    cheek = [(0.41, 0.08, 0.04), (SILL[0] + 0.03, 0.08, 0.05), (SILL[0] + 0.03, SILL[1] + 0.02, 0.07), (ROOF[0] + 0.02, ROOF[1] + 0.03, 0.10), (0.41, ROOF[1] + 0.03, 0.06)]
    for y in (NORTH + 0.04, SOUTH + 0.02):
        kit.plate(outline(cheek), 0.06, finish="petrol", at=(0, y, 0), turn=(90, 0, 0), wear=0.8)
    block(kit, 0.90, length - 0.16, 0, 0.12, "dark", (0.94, mid))     # plinth, set back for toes

    # Everything inside lies on a plate that leans like the opening: X north, Y up the slope, Z out.
    sx, sz = ROOF[0] - SILL[0], ROOF[1] - SILL[1]
    n = math.hypot(sx, sz)
    c, s = -sx / n, sz / n
    lean = Matrix(((0, -c, s, (SILL[0] + ROOF[0]) / 2), (1, 0, 0, mid), (0, s, c, (SILL[1] + ROOF[1]) / 2), (0, 0, 0, 1)))
    with kit.placed(lean):
        inside(kit, length, n)
        for side in (1, -1):
            doors(kit, side, length / 2 - 0.02, n)
    # Ventilated crown over the bus bars. Rubbed edges catch light above the soot.
    block(kit, .19, 1.68, .99, 1.065, "dark", (.535, mid))
    with kit.collect() as louvers:
        for i in range(9):
            block(kit, .16, .093, 1.05, 1.105, "steel", (.535, mid + (i - 4) * .18))
    surface.tint(louvers, 0x2E3539, lambda p: np.clip(1 - abs(p[:, 1] - mid - BLOWN) * 2, 0, 1), .91)
    return sheet


def inside(kit, length, wide):
    deep = -0.20
    with kit.collect() as sooty:
        kit.plate(rect(length + 0.04, wide + 0.02, 0), 0.03, finish="ceramic", at=(0, 0, deep - 0.03), cut=0.24, wear=0)
        rails = [0.42, 0.26, 0.10]
        bars = []
        for y in rails:
            bars.append(kit.sweep(rect(0.115, 0.06, 0), [(-length / 2 + 0.12, y, deep + 0.10), (length / 2 - 0.12, y, deep + 0.10)], up=(0, 0, 1), chamfer=0, finish="cream", cut=0.2, wear=0))
        for x in (-0.80, 0.80):               # insulators that hold the bars off the plate
            block(kit, 0.09, 0.46, deep - 0.01, deep + 0.085, "rubber", (x, 0.26))
        for k, x in enumerate((-0.45, BLOWN, 0.59)):
            # A copper strap from this breaker's own bar, over the others.
            y = rails[k]
            bars.append(kit.sweep(rect(0.10, 0.03, 0), [(x, y + 0.04, deep + 0.135), (x, -0.10, deep + 0.135)], chamfer=0, up=(0, 0, 1), finish="cloth", cut=0.2, wear=0))
            breaker(kit, x, -0.23, deep, thrown=x == BLOWN)
            kit.fasteners([(x, y, deep + 0.15)], size=0.075, finish="ceramic")
    for b in bars:
        surface.tint(b, COPPER, everywhere, 1.0)
    at = np.array(kit.matrix @ Matrix.Translation((BLOWN, -0.10, deep + 0.1)))[:3, 3]

    def soot(p):
        d = np.linalg.norm((p - at) * [1, 1.15, 1], axis=1)
        rag = surface.noise(p, 7, 5) - 0.5
        return np.clip((0.46 - d + 0.16 * rag) / 0.20, 0, 1)
    surface.tint(sooty, 0x050607, soot, 0.96)


def breaker(kit, x, y, deep, thrown):
    """A moulded block with a big lever. Up the slope is on."""
    with kit.placed(at=(x, y, deep)):
        kit.plate(rect(0.37, 0.38, 0.03), 0.17, edge=0.03, finish="petrol", at=(0, 0, -0.01), wear=0)
        kit.plate(rect(0.17, 0.30, 0), 0.03, edge=0, finish="rubber", at=(0, 0, 0.15), wear=0)
        tip = -0.21 if thrown else 0.15
        root = (0, -0.02 if thrown else 0.02, 0.08)
        kit.sweep(rect(0.08, 0.05, 0), [root, (0, tip, 0.25)], up=(0, 0, 1), chamfer=0, finish="ceramic", wear=0)
        kit.sweep(round_bar(0.042, n=6), [(-0.13, tip, 0.25), (0.13, tip, 0.25)], chamfer=0, finish="ceramic", wear=0)


def doors(kit, side, reach, wide):
    """Two narrow leaves on each end, folded back on themselves like a screen."""
    leaf = 0.47

    def panel(at, angle):
        a = math.radians(angle)
        out = np.array([side * math.cos(a), 0, math.sin(a)])
        face = np.cross(out, [0, 1.0, 0])
        m = Matrix(((out[0], 0, face[0], at[0]), (out[1], 1, face[1], 0), (out[2], 0, face[2], at[1]), (0, 0, 0, 1)))
        body = rect(leaf, wide - 0.04, 0, leaf / 2, 0)
        sunk = rect(leaf - 0.14, wide - 0.20, 0, leaf / 2, 0)
        kit.plate(body, 0.035, finish="petrol", at=(0, 0, 0), turn=m @ Matrix.Translation((0, 0, -0.0175)), recesses=[(sunk, 0.02, 0.0)], edge=0.006, wear=0.4)
        return at[0] + out[0] * leaf, at[1] + out[2] * leaf
    fold = 0.045 if side > 0 else -0.045       # the south pair folds inward, clear of the crank hooks
    tip = panel((side * reach, 0.0), 86)
    panel((tip[0] + fold, tip[1] - 0.005), -86)
    kit.sweep(round_bar(0.022, n=8), [(side * reach, -wide / 2 + 0.06, 0), (side * reach, wide / 2 - 0.06, 0)], chamfer=0, finish="steel", wear=0)
    kit.sweep(round_bar(0.026, n=8), [(tip[0] + fold / 2, -wide / 2 + 0.05, tip[1]), (tip[0] + fold / 2, wide / 2 - 0.05, tip[1])], chamfer=0, finish="steel", wear=0)


def crank_hooks(kit):
    """Two hooks on the south end, empty. The paint behind them stayed clean where the crank hung."""
    face = SOUTH - 0.04
    with kit.placed(at=(0, face, 0), turn=(90, 0, 0)):     # X east, Y up, Z out to the south
        ghost = [(0.47, 0.90), (0.69, 0.90), (0.69, 0.60), (1.04, 0.60), (1.04, 0.50), (0.58, 0.50), (0.58, 0.80), (0.47, 0.80)]
        g = kit.plate(outline(ghost, 0), 0.016, edge=0, finish="ceramic", at=(0, 0, -0.006), wear=0)
        surface.tint(g, 0x8FA9B7, everywhere, 0.7)
        for x, y in ((0.635, 0.72), (0.92, 0.55)):
            kit.sweep(rect(0.07, 0.03, 0), [(x, y - 0.02, -0.01), (x, y - 0.02, 0.11), (x, y + 0.08, 0.11)], 0, up=(1, 0, 0), chamfer=0, finish="steel", wear=0)


def cable(kit):
    """The crane's feed: out of the cabinet's north end, along the recess, down into the floor duct."""
    end = (1.72, -15.55)
    kit.plate(rect(0.46, 0.42, 0.04), 0.06, finish="steel", at=(*end, 0))
    kit.lathe([(0, 0), (0.135, 0), (0.135, 0.07), (0.10, 0.10), (0, 0.10)], 12, r=0, finish="dark", at=(*end, 0.06))
    way = [(1.12, NORTH + 0.02, 0.30), (1.16, NORTH + 0.22, 0.20), (1.40, -16.05, 0.075), (1.66, -15.90, 0.16), (*end, 0.30), (*end, 0.12)]
    kit.add(shapes._tube(shapes.curve(way, per=3)[0], [0.07] * 16, 8), finish="rubber", wear=0)
    kit.lathe([(0, 0), (0.13, 0), (0.13, 0.05), (0.095, 0.09), (0, 0.09)], 12, r=0, finish="steel", at=(1.12, NORTH + 0.03, 0.30), turn=(-90, 0, 0))


def tool_roll(kit):
    """A canvas roll, laid open on the deck with one end still curled. One pocket is empty."""
    with kit.placed(at=(1.80, -17.55, 0), turn=-4):
        kit.plate(rect(0.36, 0.96, 0.03), 0.018, finish="cloth", wear=0)
        kit.plate(rect(0.15, 0.80, 0.02, -0.095, 0.0), 0.016, finish="leather", at=(0, 0, 0.014), wear=0)
        kit.sweep(round_bar(0.06, n=10), [(-0.185, 0.50, 0.056), (0.185, 0.50, 0.056)], finish="cloth", wear=0)
        # Open spanner, hammer, screwdriver. The gap is the fourth pocket.
        lay = dict(edge=0, finish="steel", wear=0)
        jaw = [(-0.13, -0.025), (0.04, -0.025), (0.08, -0.065), (0.15, -0.065), (0.15, -0.03), (0.10, 0), (0.15, 0.03), (0.15, 0.065), (0.08, 0.065), (0.04, 0.025), (-0.13, 0.025)]
        kit.plate(outline(jaw, 0), 0.03, at=(0, 0.30, 0.02), **lay)
        kit.plate(rect(0.22, 0.04, 0, -0.02), 0.03, at=(0, 0.10, 0.02), edge=0, finish="leather", wear=0)
        kit.plate(rect(0.07, 0.17, 0, 0.11), 0.06, at=(0, 0.10, 0.02), **lay)
        kit.plate(rect(0.12, 0.07, 0.02, 0.09), 0.055, at=(0, -0.34, 0.02), edge=0, finish="rubber", wear=0)
        kit.plate(rect(0.17, 0.03, 0, -0.05), 0.03, at=(0, -0.34, 0.02), **lay)


def build(kit):
    pumps(kit)
    service_manifold(kit)
    cabinet(kit)
    crank_hooks(kit)
    cable(kit)
    tool_roll(kit)


def service_manifold(kit):
    """Isolate the pressure main at the deck union. The bonnet carries a rising spindle."""
    x, y = WARM_X, MIDDLE
    kit.lathe([(0, .26), (.15, .26), (.18, .38), (.18, .50), (.115, .62),
               (.16, .64), (.16, .72), (.09, .76), (.09, .84), (0, .84)],
              12, r=0, finish="steel", at=(x, y, 0))
    ferrule(kit, (x, y, .94), "z", .048, "dark", .26)
    # Dished handwheel with a polished grip and a deep socket at its centre.
    with kit.placed(at=(x, y, 1.08)):
        with kit.collect() as wheel:
            kit.lathe([(.18, -.05), (.215, -.05), (.235, -.02), (.235, .03),
                       (.21, .06), (.18, .04)], 20, r=0, finish="primer")
            for angle in (0, 120, 240):
                with kit.placed(turn=angle):
                    kit.sweep(rect(.075, .055, 0), [(0, 0, -.07), (.205, 0, 0)],
                              up=(0, 0, 1), chamfer=0, finish="primer")
        surface.tint(wheel, 0xEB8841, everywhere, .95)
        surface.tint(wheel, 0xDACAB1, lambda p: (p[:, 2] - 1.11) * 32, .68)
        ferrule(kit, (0, 0, -.04), "z", .098, "steel", .16)
        ferrule(kit, (0, 0, .045), "z", .056, "dark", .055)

    # Drip trough beneath the header. Bridge the sump with removable grating
    # either side of the pipe penetrations, leaving the loose guard on bare deck.
    block(kit, .69, 2.59, -.025, .04, "dark", (1.625, y + .24))
    for edge in (1.32, 1.93):
        for start, stop in ((-1.055, -.27), (.27, 1.535)):
            block(kit, .08, stop - start, .022, .115, "primer", (edge, y + (start + stop) * .5))
    for offset in (-.96, -.8, -.64, -.48, -.32, .32, .48, .64, .8, .96, 1.12, 1.28, 1.44):
        block(kit, .60, .076, .056, .098, "steel", (1.625, y + offset))

    # Insulated jackets terminate at exposed bronze unions over each barrel.
    for sign in (-1, 1):
        branch = y + sign * 1.06
        with kit.collect() as unions:
            ferrule(kit, (1.32, branch, 1.20), "x", .143, "steel", .32)
        surface.tint(unions, COPPER, lambda p: .8 + .35 * surface.noise(p, 8, 2), .91)
        for end in (1.15, 1.49):
            ferrule(kit, (end, branch, 1.20), "x", .165, "dark", .066)

        # Power enters each terminal box from the wall through flexible conduit.
        motor = y + sign * 1.93
        ferrule(kit, (.38, motor, 1.11), "x", .139, "steel", .18)
        tube(kit, [(.41, motor, 1.11), (.86 + sign * .19, motor, 1.11),
                   (.86 + sign * .19, motor, .82)], .052, "rubber", .14)
        ferrule(kit, (.86 + sign * .19, motor, .91), "z", .076, "steel", .103)
