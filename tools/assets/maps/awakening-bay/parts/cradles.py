"""Five empty cradles: the docks where the crane sets a pod down to be thawed.

Cradle space: origin on the deck in the middle of the footprint, +Y toward the sleeper's head.
A docked pod would lie with its middle at (0, POD_Y, POD_Z), in the pod's own directions.

How it works: the pod comes down between the horns until its flanks rest on two rubber-lined
saddles. Its two clamp bands drop snugly between the saddles and stop it from sliding, and
an open fork on each side takes the sockets of the lifting pins. Then the jaws swing in over the lid's
edge. Meltwater runs down the tray to the drain at the foot.

The bare cradle is one model placed five times. What sets the five apart was done by hand by the
people who got them ready, and is built separately.
"""

import math

import numpy as np
from mathutils import Matrix

from kit import shapes, surface
from kit.shapes import MAIN, Face, along, arc, box_tube, outline, rect, round_bar

ROW_Y = -24.53
CRADLES = (10.30, 12.25, 14.20, 21.30, 23.75)
POSTS = (11.275, 13.225, 22.525)  # one between each pair of neighbours in a bank

POD_Y, POD_Z = .20, .80
# Each saddle: where it stands, and half the pod's width there. The pod's flank turns under its
# back in a curve of radius FLANK, which starts DROP below the pod's middle.
HEAD, FOOT = (.375, .607), (-.765, .541)
FLANK, DROP = .33, .12
DEEP, LINING = .28, .045         # a saddle along the pod, and its rubber
HORN = .15                       # thickness of a horn, seen from the foot
PIN_Z = .93                      # hinge of the jaws
OPEN = 60                        # degrees the jaws are swung back

# The frame is a narrow spine, so the saddles stand out over it and deck shows on both sides.
RAIL_X, RAIL_Z = .27, .19
SHELF_Z, SHELF_Y, SHELF_W = .40, -1.465, 1.12
BLANKET_X, SLIPPERS_X = -.17, .39


def across(kit, shape, y, depth, finish, chamfer=.016, **more):
    """Push an outline drawn in (x, z) along Y, `depth` deep and centred on `y`."""
    return kit.sweep(shape, [(0, y + depth / 2, 0), (0, y - depth / 2, 0)], chamfer=chamfer, finish=finish, **more)


def strip(rings):
    """Closed bar through rings of points, shaded smooth along its length and hard across its edges."""
    b = shapes._Builder()
    b.stack(rings, [MAIN] * (len(rings) - 1), [(MAIN, i + 1) for i in range(len(rings[0]))])
    for f in b.faces[:-2]:
        f.smooth = f.smooth % 10000 + 10000
    return b.shape()


def soft(shape_, levels):
    """Cushion from an outline: (inset, height) from its underside to its top, shaded as one curve."""
    o = outline(shape_)
    tags = [(MAIN, 1)] * len(o.pts)
    b = shapes._Builder()
    ids = [b.ring(shapes._lift(o.inset(d), z)) for d, z in levels]
    for low, high in zip(ids, ids[1:]):
        b.band(low, high, tags, MAIN, 1)
    b.cap([ids[0]], True)
    b.faces.append(Face([list(ids[-1])], MAIN, 10001))
    return b.shape()


def hose(points, per=3):
    """Thaw hose laid along a smooth curve."""
    p = shapes._catmull(np.array(points, float), per)
    return shapes._tube(p, [HOSE_R] * len(p), 6)


# ------------------------------------------------------------------ the cradle

def saddle(kit, y, w):
    """Cast U with a rubber lining, and two lugs on each horn for the jaw's hinge."""
    i, o, low = w + LINING - .010, w + LINING + HORN, POD_Z - DROP
    right = [(.35, .19, .02), (.36, .25)] + [(o - .16, .33), (o - .05, .46), (o, .62), (o - .005, .85, .02), (i, .85, .02)]
    right += arc(w - FLANK, low, FLANK + LINING - .010, 0, -90, 4)
    across(kit, outline(right + [(-x, *r) for x, *r in right[::-1]]), y, DEEP, "ceramic", .022, wear=.35)
    inner, outer = ([(w + d, .90)] + arc(w - FLANK, low, FLANK + d, 0, -90, 5) for d in (0, LINING))
    rings = []
    for a, b in zip(inner + [(-x, z) for x, z in inner[::-1]], outer + [(-x, z) for x, z in outer[::-1]]):
        south, north = y - .085, y + .13  # the far rim would only show as a broken hairline
        rings.append(np.array([(a[0], south, a[1]), (a[0], north, a[1]), (b[0], north, b[1]), (b[0], south, b[1])]))
    kit.add(strip(rings), "rubber", wear=0)
    x = w + LINING + HORN / 2
    lug = [(x - .072, .81), (x + .070, .81)] + arc(x, PIN_Z, .066, 10, 170, 4)
    for s in (-1, 1):
        for end in (-1, 1):
            across(kit, outline([(s * a, b) for a, b in lug], 0), y + end * .105, .05, "ceramic", .010, wear=.3)
        kit.lathe([(0, -.145), (.032, -.145), (.032, .145), (0, .145)], 8, r=0, finish="steel", at=(s * x, y, PIN_Z), turn=(90, 0, 0))


def jaws(kit, y, w, swing):
    """A pair of clamp jaws on one saddle, swung back by `swing` degrees from the pod."""
    claw = [(-.060, -.02), (-.03, -.055), (.03, -.055), (.075, 0), (.092, .10), (.066, .20), (-.02, .283), (-.155, .318),
            (-.21, .295, .02), (-.20, .215, .02), (-.10, .195), (-.045, .145), (-.035, .08)]
    x = w + LINING + HORN / 2
    for s in (1, -1):
        a = math.radians(-swing)
        turned = [(s * (x + p[0] * math.cos(a) - p[1] * math.sin(a)), PIN_Z + p[0] * math.sin(a) + p[1] * math.cos(a), *p[2:]) for p in claw]
        piece = across(kit, outline(turned), y, .145, "primer", .020, wear=.5)
        # A replaceable warm pad wraps the nose and swings with the jaw.
        pad = [(-.218, .237), (-.114, .219), (-.081, .173), (-.194, .157), (-.226, .18)]
        across(kit, outline([(s * (x + u * math.cos(a) - v * math.sin(a)),
                              PIN_Z + u * math.sin(a) + v * math.cos(a)) for u, v in pad]),
               y, .185, "leather", .012, wear=0)
        # Colored like bare steel but not shiny: there is nothing bright here for steel to mirror, and it turns black.
        surface.tint(piece, 0x929BA1, lambda p: np.ones(len(p)), .8)


def fork(kit, s):
    """Open slot beside the pod's shoulder that takes the socket of its lifting pin."""
    y, z, r = POD_Y + .55, POD_Z - .05, .125
    half = [(.09, .10), (.12, .36), (.195, z - .06), (.195, z + .11, .03), (r + .01, z + .11, .02)]
    cup = arc(0, z, r, 0, -180, 6)
    shape = outline(half + cup + [(-a, *b) for a, *b in half[::-1]])
    kit.sweep(shape, [(s * .685, y, 0), (s * .755, y, 0)], chamfer=.014, finish="ceramic", wear=.4)


def base(kit):
    n, s = 1.50, -1.50
    ring = [(RAIL_X, s, RAIL_Z), (RAIL_X, n, RAIL_Z), (-RAIL_X, n, RAIL_Z), (-RAIL_X, s, RAIL_Z)]
    kit.sweep(box_tube(.13, .13, 0), ring, .14, closed=True, finish="enamel", wear=.4)
    y = POD_Y + .55
    kit.sweep(box_tube(.16, .11, .02), [(-.72, y, .125), (.72, y, .125)], finish="petrol", chamfer=0)
    for y in (-1.17, 1.28):  # beams across the spine, a screw foot on each end
        kit.sweep(box_tube(.15, .10, .02), [(-.64, y, RAIL_Z - .010), (.64, y, RAIL_Z - .010)], finish="enamel", wear=.4)
        for x in (-.55, .55):
            kit.lathe([(0, 0), (.10, 0), (.085, .035), (.03, .05), (.03, .27), (0, .27)], 8, r=0, finish="steel", at=(x, y, 0))
            kit.lathe([(0, 0), (.055, 0), (.055, .035), (0, .035)], 6, r=0, finish="steel", at=(x, y, .222))
    for s in (-1, 1):
        fork(kit, s)
    # The tray hangs in the spine, its low end at the foot, where a pipe takes the water to the deck.
    b = shapes._Builder()
    rings = [[(x, y, z + .021 * y) for x, z in ((-.24, .16), (.24, .16), (.24, .215), (0, .172), (-.24, .215))] for y in (1.17, -1.44)]
    b.stack([np.array(r) for r in rings], [shapes.MAIN], [(shapes.MAIN, i + 1) for i in range(5)])
    kit.add(b.shape(), "primer", wear=0)
    kit.sweep(round_bar(.04, n=8), [(0, -1.36, .16), (0, -1.36, .078), (0, -1.655, .078), (0, -1.655, 0)], .05, finish="steel", chamfer=0)


def shelf(kit):
    """Pressed tray on two brackets over the foot of the spine."""
    outer = rect(SHELF_W, .37, .07)
    b = shapes._Builder()
    b.stack([shapes._lift(outer.inset(d), z) for d, z in ((.03, -.03), (0, 0), (0, .045), (.022, .045), (.034, .012))],
            [shapes.MAIN] * 4, outer.tags)
    kit.add(b.shape(), "primer", at=(0, SHELF_Y, SHELF_Z - .012), wear=.5)  # darker than what lies on it
    for s in (-1, 1):
        kit.sweep(box_tube(.07, .12, 0), [(s * RAIL_X, -1.52, .21), (s * RAIL_X, -1.48, SHELF_Z - .025)], up=(0, 1, 0), finish="enamel", chamfer=0)


def care_frame(kit):
    """Split bolster on a rocking yoke. The centre stays open for the pod keel."""
    for side in (-1, 1):
        x = side * .43
        # The link folds down about the axle on the rear crossmember.
        link = [(1.15, .16), (1.39, .16), (1.39, .31), (1.23, .49),
                (1.19, .64), (1.01, .64), (1.01, .46), (1.15, .31)]
        kit.sweep(outline(link), [(x - .066, 0, 0), (x + .066, 0, 0)],
                  chamfer=.018, finish="petrol")
        for y, z in ((1.28, .245), (1.105, .55)):
            kit.lathe([(0, -.085), (.098, -.085), (.098, .08), (.067, .105), (0, .105)],
                      10, r=0, finish="enamel", at=(x, y, z), turn=(0, side * 90, 0))
        with kit.placed(at=(side * .312, 1.15, .535), turn=(12, -side * 22, 0)):
            kit.plate(rect(.40, .49, .085), .08, edge=.018, finish="ceramic")
            kit.add(soft(rect(.35, .45, .095), [(.025, .06), (0, .095), (.012, .175), (.06, .204)]),
                    "leather", wear=0)

        # Telescoping assist between horns, with a supply loop back to the spine.
        a = (side * .652, -.69, .58)
        b = (side * .708, .30, .769)
        kit.sweep(round_bar(.045, n=8), [a, b], finish="steel", chamfer=0)
        kit.lathe([(0, 0), (.092, 0), (.092, .49), (.078, .54), (0, .54)],
                  10, r=0, finish="petrol", at=a, turn=along((0, 0, 0), np.subtract(b, a)))
        kit.lathe([(0, .40), (.105, .40), (.105, .48), (0, .48)],
                  10, r=0, finish="cream", at=a, turn=along((0, 0, 0), np.subtract(b, a)))
        kit.add(hose([(side * .29, -.51, .19), (side * .56, -.55, .245),
                      (side * .704, -.434, .354), (side * .67, -.40, .61)]), "hose", wear=0)


def cradle(kit):
    base(kit)
    care_frame(kit)
    for y, w in (HEAD, FOOT):
        saddle(kit, y, w)
    jaws(kit, *HEAD, OPEN)
    shelf(kit)


# ------------------------------------------------------------------ the service post

LOW, HIGH = np.array([0, -.22, .22]), np.array([0, .12, .88])  # the post's leaning front, foot to top
UP = shapes._unit(HIGH - LOW)
OUT = np.array([0, -UP[2], UP[1]])
COIL, COIL_R, HOSE_R = .34, .172, .036  # how far up the front the hose hangs, how wide, how thick


def face(x=0.0, up=0.0, out=0.0):
    """Matrix on the post's front: X across, Y up the slope, Z off it."""
    o = LOW + UP * up + OUT * out
    return Matrix(((1, UP[0], OUT[0], x), (0, UP[1], OUT[1], o[1]), (0, UP[2], OUT[2], o[2]), (0, 0, 0, 1)))


def post(kit):
    """Stands between two cradles at their feet: thaw water in the hose, its pressure on the dial."""
    side = [(-.22, 0), (-.22, .22, .04), (.12, .88, .05), (.27, .88, .05), (.30, 0)]
    half = .21
    kit.add(shapes.sweep(outline(side), [(-half, 0, 0), (half, 0, 0)], chamfer=.02), "enamel", wear=.5)
    with kit.placed(face(-.075, .645)):  # one round dial, leaning to whoever walks up
        kit.lathe([(0, -.02), (.098, -.02), (.098, .035), (.078, .05), (.072, .028), (0, .028)], 14, r=0, finish="steel", wear=.5)
        kit.lathe([(0, .01), (.071, .01), (.071, .033), (0, .033)], 12, r=0, finish="tape", wear=0)
        kit.sweep(rect(.018, .010, 0), [(.022, -.030, .036), (-.034, .046, .036)], finish="rubber", chamfer=0, wear=0)
    kit.lathe([(0, -.02), (.080, -.02), (.070, .06), (.05, .075), (0, .075)], 10, r=0, finish="primer",
              at=face(0, COIL).translation, turn=face().to_3x3(), wear=.3)
    with kit.placed(face(.125, .60)):  # hand nozzle, its muzzle down in the holster
        kit.lathe([(0, -.12), (.048, -.12), (.058, .02), (0, .02)], 8, r=0, finish="rubber", at=(0, 0, .035), turn=(-90, 0, 0), wear=0)
        kit.add(shapes._tube([(0, -.02, .035), (0, .10, .038), (0, .165, .070), (0, .200, .125)], [.028, .034, .036, .054], 8), "steel")


def coupling(kit, at, way):
    """Hose end: a collar, and a cap screwed over it."""
    kit.lathe([(0, -.03), (.047, -.03), (.047, .045), (.056, .045), (.056, .095), (0, .095)], 8, r=0, finish="ceramic", at=at,
              turn=along((0, 0, 0), way), wear=0)


def coil(kit):
    """The hose hung up in two turns round its hub, capped end down, a strap round the turns."""
    with kit.placed(face(0, COIL)):
        turns, step = 1.5, 12
        pts = [(COIL_R - .012, -.235, .045), (COIL_R - .002, -.12, .042)]
        for k in range(int(turns * step) + 1):
            a, t = 2 * math.pi * k / step, k / step
            pts.append(((COIL_R - .052 * t) * math.cos(a), (COIL_R - .052 * t) * math.sin(a), .042 + .052 * t))
        pts += [(-.072, -.048, .126), (-.022, -.064, .112), (.022, -.036, .070), (.022, 0, .020)]  # and into the hub
        kit.add(shapes._tube(pts, [HOSE_R] * len(pts), 6), "pad", wear=0)
        coupling(kit, pts[0], (0, -1, 0))
        line = [(.085, 0), (.078, .135), (.105, .158), (.15, .128), (.205, .095), (.222, .060), (.215, 0)]
        kit.sweep(rect(.06, .014, 0), [(-.707 * a, .707 * a, z) for a, z in line], up=(1, -1, 0), finish="cloth", chamfer=0, wear=0)


def supply(kit, half):
    """What feeds a post: a duct along the deck behind it, with a pipe to the cradle on each side."""
    wide = .17 if half < 1 else .27
    # Upright sides: a sloping one catches the light as a hard white line.
    shape = outline([(-wide, -.02), (-wide, .20), (wide, .20), (wide, -.02)], 0)
    across(kit, shape, .20, 2.45, "petrol", .03, wear=0)
    if wide > .2:  # the broad one has a lift-off cover, held down by two straps
        kit.plate(rect(.36, 1.25, .05), .03, edge=.012, finish="enamel", at=(0, .33, .186), wear=.5)
        for y in (.02, .64):
            path = [(x, y, z) for x, z in ((-wide - .006, .01), (-wide - .006, .222), (wide + .006, .222), (wide + .006, .01))]
            kit.sweep(rect(.09, .02, 0), path, up=(-1, 0, 0), finish="petrol", chamfer=0, wear=0)
    y = -.42
    for s in (-1, 1):
        end = half - RAIL_X - .05
        kit.sweep(round_bar(.04, n=8), [(s * (wide - .02), y, .11), (s * end, y, .15)], finish="primer", chamfer=0, wear=0)
        kit.lathe([(0, 0), (.075, 0), (.075, .05), (0, .05)], 8, r=0, finish="primer", at=(s * (end - .045), y, .146), turn=(0, s * 90, 0), wear=0)


# ------------------------------------------------------------------ what people left ready

def blanket(kit, finish="linen", turn=0):
    """Folded in three, one soft layer on the other."""
    with kit.placed(at=(BLANKET_X, SHELF_Y - .005, SHELF_Z), turn=turn):
        # Follow a continuous S in section, including the two deep return folds.
        section = [(-.14, -.012), (.133, -.012), (.164, .017), (.167, .099),
                   (.14, .126), (-.103, .126), (-.106, .143), (.115, .143),
                   (.147, .163), (.143, .19), (.11, .215), (-.13, .215),
                   (-.164, .184), (-.167, .098), (-.135, .068), (.105, .068),
                   (.109, .051), (-.137, .051), (-.166, .027)]
        rings = []
        for x, lift, skew in [(-.327, -.019, .01), (-.296, .005, .006), (-.19, .018, 0),
                              (-.135, -.013, -.01), (-.045, .012, -.012), (.125, .018, 0),
                              (.18, -.018, .006), (.245, .009, .008), (.32, -.018, -.008)]:
            rings.append(np.array([(x + z * skew, y + skew, z * (1 + lift * 4) + lift * y)
                                   for y, z in section]))
        kit.add(strip(rings), finish, wear=0)


def wrapped(kit):
    """The same blanket as it came from the store: in clear film, its ends sealed flat, a paper band round it."""
    with kit.placed(at=(BLANKET_X, SHELF_Y - .005, SHELF_Z), turn=-4):
        kit.add(soft(rect(.60, .33, .07), [(.03, 0), (0, .05), (.012, .145), (.065, .175)]), "frost", wear=0)
        for s in (-1, 1):
            kit.add(soft([(s * .27, -.11), (s * .37, -.155), (s * .385, .155), (s * .27, .11)], [(0, .05), (0, .085)]), "frost", wear=0)
        h = .181
        kit.sweep(rect(.15, .012, 0), [(0, -.166, .02), (0, -.166, .12), (0, -.105, h), (0, .105, h), (0, .166, .12), (0, .166, .02)],
                  up=(0, -1, 0), finish="cloth", chamfer=0, wear=0)


def slippers(kit):
    sole = [(-.036, .125), (-.044, .05), (-.048, -.09), (-.028, -.130), (.012, -.134), (.046, -.10), (.042, .05), (.030, .125)]
    toe = [(-.043, -.005), (-.054, -.09), (-.032, -.137), (.012, -.143), (.050, -.104), (.052, -.005)]
    for s in (-1, 1):
        flip = [(s * x, y) for x, y in sole], [(s * x, y) for x, y in toe]
        with kit.placed(at=(SLIPPERS_X + s * .062, SHELF_Y, SHELF_Z - .004), turn=s * 3):
            kit.add(soft(flip[0], [(0, 0), (0, .028)]), "cloth", wear=0)
            kit.add(soft(flip[1], [(0, .012), (.016, .068)]), "linen", wear=0)


def laid_out(kit):
    """The last post's hose, taken down and drawn across the cradle to its west, ready for the next pod.

    Drawn in that post's space. It lies over both tubes of the spine, between the saddles.
    """
    half = (CRADLES[4] - CRADLES[3]) / 2
    top = RAIL_Z + .065 + HOSE_R - .004
    start = face(-.10, .16, .05).translation
    way = [tuple(start), (-.19, -.33, .19), (-.40, -.34, HOSE_R), (-.50, -.12, HOSE_R), (-.47, .45, HOSE_R), (-.56, .95, .13),
           (-half + RAIL_X + .05, 1.18, top + .01), (-half, 1.22, top - .03), (-half - RAIL_X, 1.16, top), (-half - RAIL_X - .20, 1.10, top - .01)]
    kit.add(hose(way), "pad", wear=0)
    kit.lathe([(0, -.03), (.06, -.03), (.06, .03), (.045, .07), (0, .07)], 8, r=0, finish="steel", at=face(-.10, .16, .0).translation,
              turn=face().to_3x3(), wear=0)
    coupling(kit, way[-1], np.subtract(way[-1], way[-2]))


def sling(kit, half_open):
    """Dry transfer sling. One was unfolded between the horns. Another
    is still bundled over the outer horn, clear of the empty channel."""
    rows = []
    # X, height and fold amplitude across the two saddles.
    anchors = ([(-.82, .64, .02), (-.75, .91, .017), (-.67, .944, .033), (-.566, .914, .041),
                (-.54, .77, .048), (-.573, .646, .03), (-.502, .485, .021), (-.392, .39, .012)]
               if half_open else
               [(-.837, .70, .024), (-.745, .944, .019), (-.638, .93, .052),
                (-.495, .695, .039), (-.26, .536, .014), (.03, .481, .008),
                (.29, .519, .022), (.56, .762, .048), (.68, .939, .027), (.778, .89, .016), (.80, .72, .01)])
    for i, (x, z, amplitude) in enumerate(anchors):
        line = []
        dx, dz = np.subtract(anchors[min(i + 1, len(anchors)-1)][:2], anchors[max(i - 1, 0)][:2])
        normal = shapes._unit(np.array([-dz, 0, dx]))
        for y in np.linspace(-.75, .35, 14):
            ripple = math.sin(y * 19 + x * 3) + .43 * math.sin(35 * y - 4 * x)
            line.append(np.array([x, y + x * .027, z]) + normal * (amplitude * ripple + .023))
        rows.append(np.array(line + [q - .036 * normal for q in line[::-1]]))
    # The rippled hems need one closing quad per pleat. A single cap
    # would fold over itself on the tight return around the horn.
    b = shapes._Builder()
    ids = [b.ring(row) for row in reversed(rows)]
    n = len(rows[0])
    tags = [(MAIN, 1 if k < n // 2 - 1 else 2 if n // 2 <= k < n - 1 else 0) for k in range(n)]
    for left, right in zip(ids, ids[1:]):
        b.band(left, right, tags, MAIN, 1)
    for end, flip in ((ids[0], True), (ids[-1], False)):
        for i in range(n // 2 - 1):
            quad = [end[i], end[i + 1], end[-i - 2], end[-i - 1]]
            b.faces.append(Face([quad[::-1] if flip else quad], MAIN, 0))
    piece = kit.add(b.shape(), "linen" if half_open else "cloth", wear=0)
    surface.tint(piece, 0x57727B, lambda p: np.clip((.65 - p[:, 2]) * 2.4, 0, 1))


def swivel(kit, raised):
    """A foldaway examination rest hinged to one saddle, in two positions."""
    with kit.placed(at=(.70, .43, .73)):
        arm = [(0, 0, 0), (0, .28, .355), (-.126, .504, .588)] if raised else [
            (0, 0, 0), (.036, .416, .01), (.0, .746, .044)]
        kit.sweep(round_bar(.055, n=8), arm, .075, finish="enamel", chamfer=0)
        kit.drum(.10, .161, at=arm[1], turn=(0, 90, 0), finish="petrol", n=10)
        with kit.placed(at=arm[2], turn=(29 if raised else 6, 0, -19 if raised else 0)):
            kit.plate(rect(.334, .52, .072), .094, at=(0, 0, -.025), finish="primer")
            kit.add(soft(rect(.31, .49, .067), [(.04, .052), (0, .088), (.015, .14), (.055, .155)]),
                    "linen", wear=0)


def build(kit):
    with kit.prototype("cradle"):
        cradle(kit)
    with kit.prototype("cradle-jaws"):
        jaws(kit, *FOOT, OPEN)
    with kit.prototype("cradle-post"):
        post(kit)
    with kit.prototype("cradle-hose"):
        coil(kit)
    with kit.prototype("cradle-slippers"):
        slippers(kit)
    with kit.prototype("cradle-blanket"):
        blanket(kit)
    for i, x in enumerate(CRADLES):
        kit.instance("cradle", at=(x, ROW_Y, 0))
        kit.instance("cradle-slippers", at=(x, ROW_Y, 0))
        with kit.placed(at=(x, ROW_Y, 0)):
            if i in (0, 3):
                sling(kit, i == 3)
            if i in (1, 2, 4):
                swivel(kit, i == 1)
            if i == 2:
                jaws(kit, *FOOT, 0)  # somebody tried the clamp and left it shut
            else:
                kit.instance("cradle-jaws")
            if i == 0:
                wrapped(kit)
            elif i != 4:  # the fifth blanket went with the one person who did wake up
                if i == 2:
                    blanket(kit, finish="cloth", turn=5)
                else:
                    kit.instance("cradle-blanket", at=(0, 0, 0) if i == 1 else (.077, -.011, 0), turn=0 if i == 1 else -3)
    for k, x in enumerate(POSTS):
        with kit.placed(at=(x, ROW_Y, 0)):
            supply(kit, (CRADLES[k + (k == 2) + 1] - CRADLES[k + (k == 2)]) / 2)
            with kit.placed(at=(0, -1.33, 0)):
                kit.instance("cradle-post")
                if k < 2:
                    kit.instance("cradle-hose")
                else:
                    laid_out(kit)
