"""The recovery hall: where people who slept for years learn to see, sit and walk again.

Four things stand along its edges. A litter waits between them.

* The morning lamp on the north wall. A wide, dim paper moon that imitates a slow sunrise for eyes
  that have been shut for decades. It hangs in a yoke on two pivots and is tipped up a little, the
  way the nurses leave it for someone's first minutes. Two people can sit under it.
* The nurses' counter beside the exit, with the desk lamp the doctor left burning.
* Four recliners in the east recess. Seen from the south they show their side: one long bent line
  from the raised feet to the headrest.
* Parallel bars on a low platform with cork to walk on, and a wheeled frame for whoever gets that far.

Padded things are built as rings of points carried along a curve, so a cushion always fits the
shell below it and a blanket always fits the cushion.
"""

import math

import numpy as np
from mathutils import Matrix

from kit import shapes, surface
from kit.shapes import EDGE, MAIN, ROUND, Face, along, arc, circle, outline, rect, round_bar

LAMP = (37.4, -1.25, 1.95)       # centre of the round lamp, on the wall's face
LAMP_R, LAMP_OFF, LAMP_TIP = 1.15, .34, 6  # radius, pivots this far off the wall, degrees tipped up

CHAIR_X = 40.57
CHAIRS = [-12.60, -14.58, -16.56, -18.54]
# Side view of a recliner, feet to the west: the line its cushions lie on, as (x, z).
SEAT = [(-.86, .45), (-.58, .50), (-.28, .53), (-.05, .43), (.17, .385), (.36, .46), (.54, .70), (.70, .94)]
HEAD = (.70, .94)                # the headrest turns round this line

RAIL_X = 39.28                   # middle of the walking platform
RAILS = (-28.02, -33.62)         # north and south end of the bars
DECK = .14                       # height of the platform


# ------------------------------------------------------------------ rings, skins, cushions

def skin(rings, tags=None, round_ends=False, groups=None, sheet=False):
    """Closed body through matching rings. `tags` gives each side of the ring (kind, smoothing group),
    `groups` each step from ring to ring. `sheet` is for cloth: rings run along the top and back below."""
    b = shapes._Builder()
    tags = tags or [(MAIN, 1)] * len(rings[0])
    ids = [b.ring(r) for r in rings]
    for i, (p, q) in enumerate(zip(ids, ids[1:])):
        b.band(p, q, tags, MAIN, groups[i] if groups else 0)
    smooth = 1 if round_ends else 0
    if sheet:  # a thin bent end is closed piece by piece, its middle may lie outside of it
        n = len(rings[0])
        for r, flip in ((ids[0], True), (ids[-1], False)):
            for i in range(n // 2 - 1):
                q = [r[i], r[i + 1], r[n - i - 2], r[n - i - 1]]
                b.faces.append(Face([q[::-1] if flip else q], MAIN, 0))
    else:
        b.faces += [Face([ids[0][::-1]], MAIN, smooth), Face([list(ids[-1])], MAIN, smooth)]
    s = b.shape()
    t = s.triangles()
    p, q, r = (t["verts"][t["tris"][:, i]] for i in range(3))
    if float(np.einsum("ij,ij->i", p, np.cross(q, r)).sum()) < 0:  # drawn the other way round
        s = shapes.Shape(s.verts, [Face([l[::-1] for l in f.loops], f.kind, f.smooth, f.label) for f in s.faces])
    return s


class Line:
    """A bent line in the XZ plane. `ring` stands a cross-section on it: (y, height above the line)."""

    def __init__(self, points):
        self.p = shapes._catmull(np.array(points, float), 6)
        self.s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(self.p, axis=0), axis=1))])
        self.length = self.s[-1]

    def at(self, s):
        f = lambda v: np.array([np.interp(v, self.s, self.p[:, k]) for k in (0, 1)])
        on = min(max(s, 0), self.length)
        t = shapes._unit(f(min(self.length, on + .03)) - f(max(0, on - .03)))
        o = f(s) + t * (min(s, 0) + max(0, s - self.length))  # straight on past its ends
        return o, t

    def ring(self, s, section):
        o, t = self.at(s)
        return np.array([(o[0] - t[1] * h, y, o[1] + t[0] * h) for y, h in section])

    def frame(self, s, h=0.0):
        """Matrix of something lying on the line: X along it, Z off it."""
        o, t = self.at(s)
        return Matrix(((t[0], 0, -t[1], o[0] - t[1] * h), (0, 1, 0, 0), (t[1], 0, t[0], o[1] + t[0] * h), (0, 0, 0, 1)))


def cushion(line, a, b, width, thick, lift=.01, inset=(.03, .03), steps=4):
    """Upholstered pad along a line from a to b. Its sides stand a little higher, to hold whoever lies in it."""
    w = width / 2

    def section(narrow, flat):
        k = w - narrow
        half = [(k * .94, 0), (k, thick * .3), (k, thick * .78), (k * .87, thick * 1.1), (k * .55, thick * .96)]
        pts = half + [(0, thick * .9)] + [(-y, h) for y, h in half[::-1]]
        return [(y, lift + thick * .45 + (h - thick * .45) * flat) for y, h in pts]
    ends = [(0, 1, .35), (.022, .35, .78), (.06, 0, 1)]
    rows = [(a + d, inset[0] * k, f) for d, k, f in ends]
    rows += [(s, 0, 1) for s in np.linspace(a + .06, b - .06, steps + 1)[1:-1]]
    rows += [(b - d, inset[1] * k, f) for d, k, f in ends[::-1]]
    return skin([line.ring(s, section(n, f)) for s, n, f in rows], round_ends=True)


def folded(kit, width, depth, layers, finish, seed, thick=.045):
    """Folded cloth, standing on Z = 0: soft slabs that don't quite line up."""
    rnd = kit.random(seed)
    for i in range(layers):
        o = rect(width - rnd.uniform(0, .03), depth - rnd.uniform(0, .03), .05)
        p = kit.casting(o, thick + .012, draft=-3 if i < layers - 1 else 4, fillet=.022, finish=finish,
                        at=(rnd.uniform(-.008, .008), rnd.uniform(-.008, .008), i * thick - .008), turn=rnd.uniform(-2.5, 2.5), wear=0)
        if i % 2:
            surface.tint(p, 0xB7AE9E, lambda q: np.ones(len(q)), .45)


# ------------------------------------------------------------------ the morning lamp

def morning_lamp(kit):
    x, y, z = LAMP
    out = Matrix.Rotation(math.radians(90), 4, "X")  # local +Z now points south, out of the wall
    with kit.placed(at=(x, y - LAMP_OFF, z)):
        with kit.placed(Matrix.Rotation(math.radians(-LAMP_TIP), 4, "X") @ out):
            # One spun dish with its rim rolled over. Z = 0 is the plane of the pivots.
            rim = [(LAMP_R - .045 + .045 * math.cos(math.radians(a)), .0 + .045 * math.sin(math.radians(a))) for a in (-40, 30, 110)]
            dish = [(0, -.22), (.70, -.22), (1.04, -.10)] + rim + [(LAMP_R - .10, -.03), (0, -.03)]
            body = kit.lathe([(*p, 0) for p in dish], 40, finish="cream", wear=0)
            # Its rolled rim catches the light of the lamp, so the glow fades out instead of stopping at a hard ring.
            into = np.linalg.inv(np.array(kit.matrix))
            front = lambda p, z=-.025: (p @ into[:3, :3].T + into[:3, 3])[:, 2] > z
            surface.tint(body, 0x74402A, lambda p: np.ones(len(p)) * front(p, -.05))
            surface.glow(body, front)
            # The paper moon. It bulges out of the dish like a lantern and hides the rim's lower half
            # from above: a flat face in a ring would look like a mirror.
            wide = LAMP_R - .052
            dome = lambda r: -.01 + .25 * math.sqrt(max(0, 1 - (r / wide) ** 2)) ** 1.15
            radii = [wide * k for k in (1, .97, .88, .72, .48, .22)]
            moon = kit.lathe([(0, -.04), (wide, -.04)] + [(r, dome(r)) for r in radii] + [(0, dome(0))], 40, r=0, finish="dawn", wear=0)
            middle = np.array(kit.matrix @ Matrix.Translation((0, -.12, .1)))[:3, 3]
            stops = np.array([surface.linear(c) for c in (0xFFE0AE, 0xFFCC8C, 0xF0A765, 0xC97B42, 0x97502A)])

            def sunrise(c):
                """Honey in the middle, ember at the rim, and no spot brighter than its surroundings."""
                d = np.linalg.norm((c.p - middle) * [1, .6, 1], axis=1) / 1.2
                c.color = np.stack([np.interp(d, (0, .35, .65, .88, 1.02), stops[:, k]) for k in range(3)], 1)
            moon.effects.append(sunrise)
            # The diffuser slides out of the ring on four spring clips.
            # Three curved, downward-facing shutters shade the seated patient's
            # eyes. Their ends turn back into the side of the rolled dish.
            kit.lathe([(1.076, -.083), (1.186, -.075), (1.216, .025), (1.18, .083),
                       (1.097, .083), (1.076, .041)], 44, r=0, finish="petrol")
            for angle in (42, 138, 222, 318):
                with kit.placed(turn=angle):
                    kit.plate(rect(.26, .17, .03), .125, finish="cream", at=(1.105, 0, .027))
                    kit.drum(.049, .08, n=10, finish="steel", at=(1.143, 0, .144))
            for v in (.18, .47, .73):
                reach = math.sqrt(1.135 ** 2 - v ** 2)
                curve = [(u, v, dome(math.hypot(u, v)) + .074) for u in np.linspace(-reach, reach, 15)]
                kit.sweep(outline([(-.042, -.116), (.013, -.108), (.038, .074), (.002, .092)], 0),
                          curve, up=(0, 0, 1), chamfer=0, finish="cream")
            for side in (-1, 1):
                # Blunt hinge blocks either side of the light, with an insulated feed through the axle.
                kit.plate(rect(.26, .43, .06), .25, finish="primer", at=(side * 1.24, 0, -.10))
            for s in (-1, 1):  # trunnions, growing out of the dish
                kit.lathe([(0, 0), (.10, 0), (.085, .08), (.055, .12), (.055, .22), (0, .22)], 12, finish="steel", at=(s * 1.06, 0, -.04), turn=(0, s * 90, 0))
        # Yoke: a bar across the wall behind the dish, and at each end a broad arm reaching out to a pivot.
        reach = LAMP_R + .13
        kit.plate(rect(2 * reach + .02, .20, .03), .06, finish="cream", at=(0, LAMP_OFF + .01, 0), turn=(90, 0, 0), wear=.3)
        arm = outline([(.0, -.15), (.0, .15), (-.20, .12), (-LAMP_OFF - .02, .105, .10), (-LAMP_OFF - .12, 0, .06), (-LAMP_OFF - .02, -.105, .10), (-.20, -.12)])
        stand = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # plate x -> y, y -> z, z -> x
        for s in (-1, 1):
            kit.plate(arm, .09, finish="cream", at=(s * reach - .045, LAMP_OFF + .005, 0), turn=stand, wear=.6)
            kit.lathe([(0, 0), (.04, 0), (.04, .03), (.08, .04), (.07, .10), (0, .10)], 12, finish="steel", at=(s * (reach + .04), 0, 0), turn=(0, s * 90, 0), wear=.8)
    # Dimmer with a physical rotary control and a return cable entering the yoke.
    with kit.placed(at=(x - 1.82, y, z - .36), turn=(90, 0, 0)):
        kit.plate(rect(.54, 1.08, .095), .198, finish="petrol", at=(0, 0, -.035))
        kit.plate(rect(.43, .82, .06), .055, finish="enamel", at=(0, .044, .146))
        kit.lathe([(0, .17), (.171, .17), (.161, .24), (.126, .29), (0, .29)], 14, finish="rubber")
        kit.plate(rect(.058, .226, .016), .066, at=(0, 0, .264), turn=24, finish="cream")
        kit.plate(rect(.21, .061, .016), .06, at=(0, .289, .171), finish="warm")
        kit.sweep(round_bar(.041, n=8), [(0, .48, .06), (0, .88, .065), (.432, .88, .076),
                  (.432, .36, .29), (.57, .36, .32)], .11, chamfer=0, finish="hose")
    bench(kit, x, y)


def bench(kit, x, y):
    """Room for two under the lamp: a bowed base and two cushions that share one curve."""
    def bow(w0, w1, front, back, r):
        """Outline between two x, its front edge on a shallow curve."""
        f = lambda u: -(front - .10 * (u / .86) ** 2)
        us = np.linspace(w1, w0, 5)
        return outline([(w0, -back, r), (w1, -back, r)] + [(u, f(u), r) if i in (0, 4) else (u, f(u)) for i, u in enumerate(us)])
    with kit.placed(at=(x, y, 0)):
        kit.plate(bow(-.70, .70, .38, .02, .05), .07, finish="rubber", at=(0, 0, -.01), wear=0)
        base = kit.casting(bow(-.82, .82, .47, .005, .10), .25, draft=-4, fillet=.02, finish="cream", at=(0, 0, .05))
        surface.grime(base, .18, 0, .4)
        for a, b in ((-.84, -.006), (.006, .84)):
            pad = kit.casting(bow(a, b, .495, .01, .07), .14, draft=3, fillet=.035, finish="leather", at=(0, 0, .285), wear=.3)
            mid = kit.matrix @ Matrix.Translation(((a + b) / 2, -.27, .42))
            worn(pad, np.array(mid)[:3, 3], .34)


def worn(piece, spot, radius, amount=.55, cut=.22):
    """Leather gone paler and softer where people sit."""
    inv = np.linalg.inv(np.array(piece.kit.matrix))
    surface.subdivide(piece, cut, near=[inv[:3, :3] @ spot + inv[:3, 3]], radius=radius)
    surface.tint(piece, 0xB98A63, lambda p: np.clip(1.25 - np.linalg.norm((p - spot) * [1, 1, .5], axis=1) / radius, 0, 1), amount)


# ------------------------------------------------------------------ the nurses' counter

def counter(kit):
    """Standing counter on the door side, a lower desk to sit at on the other."""
    with kit.placed(at=(27.0, -1.25, 0)):  # x to the east, y 0 at the wall, the front at about -0.6
        corner = lambda x0, x1, front, r: outline([(x0, -.01, 0), (x1, -.01, 0), (x1, -front, r), (x0, -front, 0)])
        kit.plate(corner(1.0, 1.86, .50, .24), .10, finish="rubber", at=(0, 0, -.01), wear=0)
        body = kit.plate(corner(.96, 1.92, .57, .30), .82, finish="cream", at=(0, 0, .08), wear=.4)
        surface.grime(body, .28, 0, .4)
        kit.plate(corner(.93, 1.95, .61, .33), .055, finish="cork", at=(0, 0, .895), wear=.5)
        # Desk: a top on a side panel, tied into the counter.
        kit.plate([(.0, -.01, 0), (.97, -.01, 0), (.97, -.56, 0), (.0, -.56, .10)], .05, finish="cork", at=(0, 0, .69), wear=.5)
        kit.plate([(.03, -.02, 0), (.10, -.02, 0), (.10, -.50, .03), (.03, -.50, .03)], .70, finish="cream", at=(0, 0, 0), wear=.4)
        kit.plate([(.09, -.02, 0), (.97, -.02, 0), (.97, -.05, 0), (.09, -.05, 0)], .70, finish="cream", at=(0, 0, 0), wear=0)
        drawers(kit)
        stool(kit, .50, -.60)
        # On the desk: clean linen.
        with kit.placed(at=(.30, -.27, .74), turn=4):
            folded(kit, .40, .32, 4, "linen", "towels", .05)
        # A kidney dish and two beakers stand ready beside it.
        def bean(h, z):
            """Kidney-shaped ring: everything within `h` of a short arc."""
            end = lambda a: (.10 * math.cos(math.radians(a)), .10 * math.sin(math.radians(a)))
            pts = (arc(0, 0, .10 + h, 215, 325, 5) + arc(*end(325), h, 325, 505, 4)[1:-1]
                   + arc(0, 0, .10 - h, 325, 215, 5) + arc(*end(215), h, 35, 215, 4)[1:-1])
            return np.column_stack([pts, np.full(len(pts), z)])
        dish = skin([bean(.045, 0), bean(.066, .055), bean(.056, .055), bean(.036, .018)], groups=[1, 2, 3])
        kit.add(dish, "ceramic", at=(.72, -.30, .735), turn=12, wear=0)
        for bx, by in ((.66, -.17), (.80, -.15)):
            kit.lathe([(0, 0), (.04, 0), (.05, .12), (.038, .12), (.032, .03), (0, .03)], 10, r=0, finish="tape", at=(bx, by, .735), wear=0)
        glove(kit, (1.66, -.47, .952), 24)
        doctors_lamp(kit)
        # One abandoned auscultation set. The bell hangs just clear of the
        # pulled drawer and the two earpieces still lie under the work light.
        line = [(1.394, -.23, .966), (1.454, -.32, .973), (1.45, -.50, .973),
                (1.54, -.623, .942), (1.553, -.642, .761),
                (1.62, -.635, .626), (1.70, -.579, .608)]
        points = shapes._catmull(np.array(line), 4)
        kit.add(shapes._tube(points, [.018] * len(points), 7), "rubber", wear=0)
        kit.lathe([(0, -.06), (.079, -.06), (.084, -.02), (.068, .013), (0, .018)],
                  12, finish="steel", at=line[-1], turn=(90, 0, 0))
        for sign in (-1, 1):
            tip = (1.61, -.205 + sign * .07, .966)
            kit.sweep(round_bar(.014, n=6), [line[0], (1.511, -.212 + sign * .109, .968),
                      (1.61, -.206 + sign * .117, .967), tip], .045, finish="dark")
            kit.drum(.028, .06, at=tip, turn=(90, 0, 0), n=7, finish="rubber")
        # A wall-mounted charging dock feeds the articulated arm.
        kit.plate(rect(.44, .46, .06), .14, at=(1.00, .023, 1.68), turn=(90, 0, 0), finish="petrol")
        kit.sweep(round_bar(.022, n=7), [(1.01, -.08, 1.64), (.76, -.18, 1.49),
                  (.82, -.18, 1.09), (1.12, -.205, 1.0)], .12, finish="hose", chamfer=0)
        kit.plate(rect(.215, .105, .02), .044, at=(1.0, -.09, 1.764), turn=(90, 0, 0), finish="amber")
        kit.plate(rect(.73, .41, .072), .134, finish="petrol", at=(.371, .018, 1.56), turn=(90, 0, 0))
        kit.plate(rect(.62, .314, .046), .092, finish="cream", at=(.372, -.088, 1.56), turn=(90, 0, 0))
        kit.plate(rect(.402, .062, .021), .044, finish="rubber", at=(.375, -.154, 1.48), turn=(90, 0, 0))
        kit.add(ribbon_towel(), "linen", at=(.375, -.20, 1.48), wear=0)


def ribbon_towel():
    """The exposed edge of the sterile roll in the dispenser."""
    rows = []
    for z, d in ((0, .034), (-.044, -.032), (-.16, -.043), (-.23, -.015)):
        top = [(x, d + .013 * math.sin(x * 42), z + x * .088) for x in np.linspace(-.163, .163, 9)]
        rows.append(np.array(top + [(x, y + .022, h) for x, y, h in top[::-1]]))
    return skin(rows, sheet=True)


def drawers(kit):
    front = .575
    for z, pulled in ((.69, 0), (.465, .20), (.24, 0)):
        with kit.placed(at=(1.28, -front - pulled, z)):
            kit.plate(rect(.54, .195, .03), .035, finish="cream", at=(0, .012, 0), turn=(90, 0, 0), wear=.6)
            kit.sweep(round_bar(.018, n=7), [(-.11, -.01, .02), (-.11, -.065, .02), (.11, -.065, .02), (.11, -.01, .02)], .03, finish="steel", wear=1)
            if pulled:  # a box you can look into, with a roll of gauze nobody put back
                kit.plate(rect(.50, pulled + .12, 0), .15, recesses=[(rect(.42, pulled + .04, 0), .12, 0)], finish="linen", at=(0, (pulled + .10) / 2 + .0, -.085), wear=0)
                kit.lathe([(.02, 0), (.055, 0), (.055, .07), (.02, .07)], 10, r=0, finish="tape", at=(.10, .12, -.06), wear=0)


def stool(kit, x, y):
    with kit.placed(at=(x, y, 0), turn=10):
        kit.lathe([(0, 0), (.17, 0), (.165, .03), (.05, .06), (.03, .09), (.03, .43), (0, .43)], 16, finish="steel")
        kit.lathe([(0, .42), (.15, .42), (.175, .45), (.18, .48), (.165, .515), (.12, .53), (0, .522)], 18, r=0, finish="leather", wear=0)


def glove(kit, at, turn):
    """Pulled off in a hurry and left palm down."""
    hand = [(-.055, -.14), (.05, -.14), (.055, -.03), (.115, .01), (.10, .045), (.055, .035), (.062, .12), (.03, .125), (.018, .05),
            (.014, .145), (-.018, .148), (-.022, .05), (-.04, .13), (-.07, .12), (-.058, .0)]
    kit.plate([(*p, .012) for p in hand], .026, edge=.009, finish="tape", at=(at[0], at[1], at[2] - .006), turn=turn, wear=0)
    kit.sweep(round_bar(.013, n=6), [(-.056, -.135, .022), (.052, -.135, .022)], finish="tape", at=at, turn=turn, wear=0)


def doctors_lamp(kit):
    """Jointed desk lamp, swung round so that it lights the way to the door."""
    foot, knee, neck = np.array([1.13, -.22, .95]), np.array([1.00, -.27, 1.46]), np.array([1.36, -.30, 1.80])
    kit.lathe([(0, 0), (.13, 0), (.12, .035), (.045, .055), (.035, .10), (0, .10)], 16, finish="petrol", at=foot - [0, 0, .01])
    for a, b in ((foot + [0, 0, .07], knee), (knee, neck)):
        kit.sweep(round_bar(.02, n=8), [tuple(a), tuple(b)], finish="steel")
        kit.sweep(round_bar(.018, n=7), [tuple(a + [.065, 0, 0]), tuple(b + [.065, 0, 0])], finish="petrol")
    for p in (knee, neck):
        kit.drum(.073, .099, finish="petrol", at=p, turn=(90, 0, 0), n=10)
    aim = shapes._unit(np.array([.48, -.86, -.06]))
    with kit.placed(along(neck, neck + aim)):
        shade = [(0, -.02), (.05, -.02), (.06, .05), (.14, .09), (.21, .18), (.222, .215), (.206, .218), (.192, .18), (.125, .10), (0, .09)]
        kit.lathe([(*p, 0) for p in shade], 20, finish="petrol", wear=0)
        # One smooth lens: a bulb with edges of its own would be lost in ink lines at this size.
        kit.pivot("doctor-lamp", at=(0, 0, 0))
        kit.lathe([(0, .10), (.12, .12), (.188, .178), (.15, .205), (0, .222)], 20, r=0, finish="beam", group="doctor-lamp", wear=0)


# ------------------------------------------------------------------ recliners

def recliner(kit):
    """Origin on the floor below the hips, feet toward -X."""
    line = Line(SEAT)
    n = line.length
    # One moulded tub from foot to shoulder. Its sides rise to hold the back.
    rows = [(-.02, .28, .02), (.0, .33, .045), (.05, .385, .06), (.22, .40, .065), (.45, .405, .07), (.65, .41, .09), (.85, .41, .12),
            (1.05, .41, .14), (1.25, .41, .145), (n - .12, .405, .13), (n - .03, .38, .10), (n + .01, .33, .06)]
    tub = []
    for s, w, h in rows:
        t = .05
        tub.append(line.ring(s, [(-w, h - .02), (-w, -.02), (-w + .10, -.10), (w - .10, -.10), (w, -.02), (w, h - .02), (w - .02, h), (w - t, h - .01), (w - t, .0), (-w + t, .0), (-w + t, h - .01), (-w + .02, h)]))
    tags = [(MAIN, 1)] * 5 + [(ROUND, 0)] * 2 + [(MAIN, 2), (MAIN, 3), (MAIN, 4)] + [(ROUND, 0)] * 2
    shell = kit.add(skin(tub, tags), "cream", wear=.3)
    # Legs, seat, back.
    legs = kit.add(cushion(line, .03, .60, .70, .10, inset=(.09, .03)), "leather", wear=0)
    seat = kit.add(cushion(line, .60, 1.03, .70, .125), "leather", wear=0)
    back = kit.add(cushion(line, 1.03, n - .01, .70, .12, inset=(.03, .05), steps=3), "leather", wear=0)
    for piece, s, r in ((legs, .25, .34), (seat, .82, .32), (back, 1.35, .34)):
        o, _ = line.at(s)
        spot = np.array([o[0], 0, o[1] + .1])
        surface.tint(piece, 0xB98A63, lambda p, q=spot, r=r: np.clip(1.1 - np.linalg.norm((p - q) * [.8, 1, .4], axis=1) / r, 0, 1), .5)
    # Arms: a bent loop on each side of the tub with a long pad on top.
    for s in (-1, 1):
        loop = [(.37, -s * .16, .37), (.39, 0, .40), (.43, 0, .665), (-.25, 0, .665), (-.13, 0, .37), (-.12, -s * .16, .36)]
        with kit.placed(at=(0, s * .452, 0)):
            kit.sweep(rect(.06, .075, .02), loop, [0, .06, .12, .14, .06, 0], up=(0, 1, 0), finish="cream", wear=.5)
            top = Line([(-.30, .655), (-.10, .675), (.15, .675), (.42, .665)])
            pad = kit.add(cushion(top, 0, top.length, .13, .075, inset=(.02, .02), steps=2), "leather", wear=0)
            surface.tint(pad, 0xC29A76, lambda p: np.clip((p[:, 2] - .70) / .04, 0, 1) * np.clip(1 - np.abs(p[:, 0] + .12) / .24, 0, 1), .8)
    # It stands on one column: a cast foot, a skirt over the lift, and the pedal that works it.
    oval = lambda a, b: np.array([(a * math.cos(t), b * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 20, endpoint=False)])
    foot = [np.column_stack([oval(a, b) + [.10, 0], np.full(20, z)]) for a, b, z in ((.42, .30, 0), (.42, .30, .03), (.39, .27, .06), (.22, .17, .10), (.19, .15, .20), (.24, .20, .34))]
    surface.grime(kit.add(skin(foot), "cream", wear=.3), .12, 0, .4)
    kit.sweep(rect(.09, .035, .012), [(-.20, -.12, .05), (-.46, -.22, .07)], finish="steel", wear=1)
    # Lever that lets the back down.
    kit.sweep(round_bar(.018, n=7), [(.30, -.40, .40), (.30, -.50, .40), (.16, -.50, .46)], .03, finish="steel", wear=.8)
    kit.lathe([(0, -.04), (.03, -.04), (.034, .03), (0, .04)], 8, finish="leather", at=(.16, -.50, .46), turn=along((0, 0, 0), (-.14, 0, .06)), wear=0)
    return shell


def headrest(kit):
    """Origin on its hinge line, standing along +X, padded side up."""
    line = Line([(0, 0), (.12, .0), (.25, .012)])
    tub = [line.ring(s, [(-w, .02), (-w + .03, -.055), (w - .03, -.055), (w, .02)]) for s, w in ((.0, .17), (.04, .215), (.15, .225), (.22, .20), (.25, .14))]
    kit.add(skin(tub, [(MAIN, 1)] * 3 + [(MAIN, 2)]), "cream", wear=.3)
    kit.add(cushion(line, .0, .265, .50, .125, inset=(.04, .07), steps=2), "linen", wear=0)
    kit.drum(.035, .42, finish="steel", at=(-.015, 0, -.02), turn=(90, 0, 0), n=8)


def drip_stand(kit):
    """Pole on a weighted foot, two hooks, one bag."""
    kit.lathe([(0, 0), (.17, 0), (.165, .035), (.05, .065), (.03, .10), (0, .10)], 16, finish="cream")
    # The pole passes through the hook bar and ends 10 mm above its crown.
    kit.lathe([(0, .05), (.024, .05), (.024, 1.513), (0, 1.513)], 8, finish="cream", wear=0)
    kit.lathe([(0, .86), (.042, .86), (.042, .95), (0, .95)], 8, finish="steel", wear=0)
    kit.sweep(round_bar(.015, n=6), [(-.17, 0, 1.545), (-.17, 0, 1.49), (.17, 0, 1.49), (.17, 0, 1.545)], .03, finish="steel")
    bag = [(.03, .025, 1.50), (.075, .03, 1.46), (.09, .05, 1.38), (.09, .06, 1.27), (.06, .045, 1.20), (.02, .02, 1.16)]
    rings = [np.column_stack([np.array([(-.17 + a * math.cos(t), b * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 10, endpoint=False)]), np.full(10, z)]) for a, b, z in bag]
    kit.add(skin(rings), "tape", wear=0)


def side_table(kit):
    kit.lathe([(0, 0), (.17, 0), (.165, .025), (.04, .05), (.028, .09), (.028, .54), (0, .54)], 16, finish="steel")
    kit.lathe([(0, .52), (.20, .52), (.235, .54), (.24, .575), (.225, .58), (.215, .56), (0, .56)], 22, r=0, finish="cream", wear=0)
    kit.lathe([(0, .55), (.04, .55), (.048, .67), (.036, .67), (.03, .58), (0, .58)], 10, r=0, finish="tape", at=(.07, .05, 0), wear=0)


def open_blanket(kit):
    """Turned back over the footrest, ready for someone to slip under. Lies on a recliner's cushions."""
    line = Line(SEAT)
    rnd = kit.random("blanket")

    def sheet(rows, thick, finish):
        rings = []
        for s, w, drop, lift in rows:
            waves = [rnd.uniform(-.006, .006) for _ in range(9)]
            side = [(w + .022, -drop), (w + .016, (.10 + lift - drop) / 2), (w - .03, .112 + lift), (w * .55, .112 + lift)]
            top = side + [(0, .105 + lift)] + [(-y, h) for y, h in side[::-1]]
            top = np.array(top) + np.column_stack([waves, np.abs(waves)])
            t = np.gradient(top, axis=0)
            t /= np.linalg.norm(t, axis=1)[:, None]
            under = top - np.column_stack([t[:, 1], -t[:, 0]]) * thick  # towards the cushion
            rings.append(line.ring(s, [tuple(p) for p in top] + [tuple(p) for p in under[::-1]]))
        tags = [(MAIN, 1)] * 8 + [(MAIN, 2)] + [(MAIN, 3)] * 8 + [(MAIN, 4)]
        return kit.add(skin(rings, tags, sheet=True), finish, wear=0)
    body = sheet([(-.06, .375, .17, .012), (-.02, .40, .17, .03), (.13, .412, .09, .035), (.27, .412, .16, .038), (.40, .41, .10, .04), (.53, .405, .15, .045), (.63, .36, -.06, .05), (.76, .345, -.06, .05)], .022, "linen")
    surface.tint(body, 0xB7AE9E, lambda p: np.clip((.42 - p[:, 2]) / .25, 0, 1), .6)
    lining = sheet([(.46, .420, .07, .058), (.50, .424, .12, .085), (.60, .378, -.07, .09), (.74, .350, -.07, .088), (.79, .345, -.07, .066)], .024, "cloth")
    surface.tint(lining, 0xC58F66, lambda p: np.ones(len(p)), .8)


def recliners(kit):
    with kit.prototype("recliner"):
        recliner(kit)
    with kit.prototype("recliner-head"):
        headrest(kit)
    with kit.prototype("drip-stand"):
        drip_stand(kit)
    with kit.prototype("folded-blanket"):
        folded(kit, .30, .52, 3, "linen", "blanket-fold", .048)
    line = Line(SEAT)
    turns = [0, 0, -9, 0]
    for i, (y, turn) in enumerate(zip(CHAIRS, turns)):
        with kit.placed(at=(CHAIR_X - (.03 if turn else 0), y, 0), turn=turn):
            kit.instance("recliner")
            tip = 14 if i == 1 else 58  # one headrest is let down
            kit.instance("recliner-head", Matrix.Translation((HEAD[0] + .01, 0, HEAD[1] + .01)) @ Matrix.Rotation(-math.radians(tip), 4, "Y"))
            if i == 2:
                open_blanket(kit)
            else:
                kit.instance("folded-blanket", line.frame(.25, .10) @ Matrix.Rotation(math.radians((4, -7, 0, 11)[i]), 4, "Z"))
    for x, y, turn in ((40.98, -13.62, 8), (40.98, -15.60, -14), (41.0, -17.58, 22)):
        kit.instance("drip-stand", at=(x, y, 0), turn=turn)
    with kit.placed(at=(40.35, -15.62, 0)):
        side_table(kit)


# ------------------------------------------------------------------ parallel bars

def rail_post(kit):
    """Telescoping post: a fixed sleeve, a steel tube sliding in it, a collar with a clamp screw toward -X."""
    kit.lathe([(0, -.02), (.085, -.02), (.08, .02), (.045, .04), (.045, .07), (.045, .47), (0, .47)], 12, finish="cream", wear=.4)
    # Seat the inner tube deeper than the collar so their underside caps
    # never share a plane, including after vertex quantization.
    kit.lathe([(0, .414), (.03, .414), (.03, .80), (0, .80)], 10, finish="cream", wear=.8)
    kit.lathe([(0, .432), (.056, .432), (.056, .53), (.04, .545), (0, .545)], 12, finish="steel")
    kit.lathe([(0, .03), (.02, .03), (.02, .075), (.045, .08), (.04, .12), (0, .12)], 8, finish="leather", at=(0, 0, .485), turn=(0, -90, 0))
    # The saddle covers the full diameter of the tube below the wooden grip.
    kit.plate(rect(.074, .146, .02), .036, finish="steel", at=(0, 0, .773))


def grip(kit, x):
    """Oval wooden bar with round ends, pale where every hand took hold."""
    y0, y1 = RAILS
    oval = [(.05 * math.cos(t), .034 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 10, endpoint=False)]
    rows = [(0, .45), (.015, .8), (.045, 1)] + [(d, 1) for d in np.linspace(.35, y0 - y1 - .35, 14)] + [(y0 - y1 - .045, 1), (y0 - y1 - .015, .8), (y0 - y1, .45)]
    rings = [np.array([(x + a * k, y0 - d, DECK + .82 + b * k) for a, b in oval]) for d, k in rows]
    bar = kit.add(skin(rings, round_ends=True), "leather", wear=0)

    def hands(p):
        """Most at both ends, where people gather courage, then less with every step."""
        d = np.minimum(np.abs(p[:, 1] - y1 - .5), np.abs(p[:, 1] - y0 + .6))
        return np.clip(.40 + .9 * np.exp(-(d / .75) ** 2) * (.7 + .5 * surface.noise(p, 2.2, 5)), 0, 1) * np.clip((p[:, 2] - DECK - .82) / .03, 0, 1)
    surface.tint(bar, 0xE6C8A0, hands, .95)


def walking_rails(kit):
    north, south = RAILS
    ramp = .52
    a, b = north + .12, south  # tips of the two ramps
    with kit.placed(at=(RAIL_X, 0, 0)):
        # Platform and both ramps are one pressed body, so feet meet no step.
        def slab(w, up, low, ends):
            rows = [(a - ends, .012 + up), (a - ramp, DECK + up), (b + ramp, DECK + up), (b + ends, .012 + up)]
            e = .018
            return skin([np.array([(-w, y, low), (w, y, low), (w, y, max(low + .004, z - e)), (w - e, y, z), (-w + e, y, z), (-w, y, max(low + .004, z - e))]) for y, z in rows],
                        [(MAIN, 1), (MAIN, 2), (EDGE, 0), (MAIN, 3), (EDGE, 0), (MAIN, 4)])
        base = kit.add(slab(.55, 0, -.02, 0), "cream", wear=.5)
        surface.grime(base, .09, 0, .35)
        mat = [kit.add(slab(.25, .014, .0, .10), "cork", wear=0)]
        for tip, top in ((a, a - ramp), (b, b + ramp)):  # on the ramps it runs the full width, so they read as ramps
            at = lambda t: tip + (top - tip) * t
            lift = lambda t: .012 + (DECK - .012) * t
            ends = [np.array([(-.49, at(t), lift(t) - .03), (.49, at(t), lift(t) - .03), (.49, at(t), lift(t) + .026), (-.49, at(t), lift(t) + .026)]) for t in (.10, .94)]
            mat.append(kit.add(skin(ends, [(MAIN, i + 1) for i in range(4)]), "cork", wear=0))
        surface.subdivide(mat, .19)
        # Two lanes walked pale, strongest where everyone starts.
        surface.tint(mat, 0xB0977A, lambda p: np.clip(1 - np.abs(np.abs(p[:, 0] - RAIL_X) - .11) / .15, 0, 1) * (.55 + .5 * surface.noise(p, 1.6, 9)), .8)
        for s in (-1, 1):
            grip(kit, s * .35)
            for y in np.linspace(north - .62, south + .62, 4):
                kit.instance("rail-post", at=(s * .35, y, DECK), turn=180 if s > 0 else 0)


def walking_frame(kit):
    """Wheeled frame, heading toward +Y: two bent sides, big front wheels, rubber feet behind, and a sling to rest on."""
    tube = round_bar(.03, n=8)
    for s in (-1, 1):
        with kit.placed(at=(s * .27, 0, 0)):
            kit.sweep(tube, [(0, -.27, .05), (0, -.20, .86), (0, .04, .86), (0, .28, .11)], [0, .07, .12, 0], finish="cream", wear=.4)
            kit.sweep(tube, [(0, -.235, .48), (0, .155, .48)], finish="cream", wear=.3)
            hold = [np.array([(.045 * k * math.cos(t), y, .868 + .042 * k * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 8, endpoint=False)])
                    for y, k in ((-.265, .7), (-.245, 1), (-.02, 1), (.0, .7))]
            kit.add(skin(hold, round_ends=True), "leather", wear=0)
            kit.lathe([(0, 0), (.045, 0), (.036, .08), (0, .08)], 8, finish="rubber", at=(0, -.27, 0), wear=0)
            kit.lathe([(0, -.03), (.10, -.03), (.115, 0), (.10, .03), (0, .03)], 12, r=0, finish="rubber", at=(s * .055, .28, .115), turn=(0, 90, 0), wear=0)
            kit.drum(.055, .10, finish="cream", at=(s * .05, .28, .115), turn=(0, 90, 0), n=8)
    kit.sweep(tube, [(-.27, .07, .80), (.27, .07, .80)], finish="cream", wear=.3)
    sling = [np.array([(x, -.20, z), (x, .12, z), (x, .12, z + .03), (x, -.20, z + .03)]) for x, z in ((-.27, .50), (-.15, .455), (.0, .44), (.15, .455), (.27, .50))]
    kit.add(skin(sling, [(MAIN, i + 1) for i in range(4)]), "leather", wear=0)


def build(kit):
    morning_lamp(kit)
    counter(kit)
    recliners(kit)
    with kit.prototype("rail-post"):
        rail_post(kit)
    walking_rails(kit)
    with kit.placed(at=(38.32, -33.28, 0), turn=74):
        walking_frame(kit)
