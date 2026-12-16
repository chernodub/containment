"""The cryo pod: one hangs open over the well, the closed ones sleep in the racks.

Pod space: origin at the centre of the body, +Y toward the sleeper's head, +Z out of the
opening, X across. The body is 2.9 long and 1.36 wide. Its back is at Z -0.45 and the rim
of the opening at Z +0.22.

Nearly everything is made of rings: the pod's outline as seen from the front, drawn again and
again at different heights and distances from the edge, then skinned. So shell, seal, liner and
lid always fit each other.

How it works: two clamp bands go round the pod at waist and knees. On the left they are hinged,
so the lid swings out on two bent arms and clears the lifting pins. On the right they latch.
"""

import math

import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

from kit import shapes, surface
from kit.shapes import EDGE, MAIN, Face, along, circle, fasteners, lathe, outline, rect, round_bar

CENTRE, TILT = (16.56, -14.60, 1.55), 36
OPEN = 115                       # degrees the lid has swung
HINGE = (-0.77, 0.02)            # x, z of the hinge line
BANDS = (-0.04, -0.74)           # y of the clamp bands, and of the hinges
BAND_W = 0.11
PIN_Y, PIN_Z = 0.55, -0.05
COUPLINGS = [(-.27, -1.22), (.13, -1.30)]  # x, y of the hose couplings at the foot
HOSE_OUT = (-.45, -.88, -.1)

# Right half of the outline from the crown of the head down to the foot, and the hollow the
# body lies in. Point n of one faces point n of the other.
SHELL = [(0, 1.45), (.26, 1.40), (.48, 1.25), (.63, 1.03), (.68, .77), (.665, .50), (.615, .22),
         (.575, -.08), (.57, -.38), (.575, -.65), (.545, -.93), (.44, -1.19), (.25, -1.38), (0, -1.45)]
BODY = [(0, 1.21), (.12, 1.175), (.19, 1.07), (.19, .93), (.155, .80), (.37, .65), (.445, .42), (.415, .12),
        (.36, -.18), (.335, -.48), (.295, -.78), (.245, -1.0), (.14, -1.14), (0, -1.18)]


# ------------------------------------------------------------------ rings and skins

def _loop(half):
    """Smooth closed curve from its right half, as dense points with a steady parameter."""
    h = np.array(half, float)
    p = np.concatenate([h[::-1], (h * [-1, 1])[1:-1]])  # foot, up the right side, over the head, down the left
    out = []
    for i in range(len(p)):
        a, b, c, d = p[i - 1], p[i], p[(i + 1) % len(p)], p[(i + 2) % len(p)]
        for t in np.arange(12) / 12:
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)


class Outlines:
    """The pod's outline and the sleeper's hollow, with `n` matching points on each."""

    def __init__(self, n):
        a, b = _loop(SHELL), _loop(BODY)
        step = np.linalg.norm(np.roll(a, -1, 0) - a, axis=1) + 0.5 * np.linalg.norm(np.roll(b, -1, 0) - b, axis=1)
        s = np.concatenate([[0], np.cumsum(step)])
        at = np.linspace(0, s[-1], n, endpoint=False)
        pick = lambda p: np.stack([np.interp(at, s, np.append(p[:, k], p[0, k])) for k in (0, 1)], 1)
        self.n, self.outer, self.body = n, pick(a), pick(b)

    @staticmethod
    def _inward(p, d):
        t = np.roll(p, -1, 0) - np.roll(p, 1, 0)
        t /= np.linalg.norm(t, axis=1)[:, None]
        return p + np.stack([-t[:, 1], t[:, 0]], 1) * d

    def ring(self, z, inset=0.0, toward=0.0):
        """The outline at height z, `inset` metres in, then drawn `toward` (0..1) the spine."""
        p = self._inward(self.outer, inset)
        spine = np.column_stack([np.zeros(self.n), np.clip(p[:, 1], -0.93, 0.77)])
        p = p + (spine - p) * toward
        return np.column_stack([p, np.full(self.n, z)])

    def hollow(self, z, inset=0.0):
        return np.column_stack([self._inward(self.body, inset), np.full(self.n, z)])


def skin(rings, kinds=None, groups=None, loop=False, soft_caps=False):
    """Closed body through matching rings, from its underside outward and up to its top.

    `groups` numbers each band; neighbours with the same number are shaded as one curve.
    `loop` joins the last ring to the first, for seals.
    """
    b = shapes._Builder()
    ids = [b.ring(r) for r in rings]
    count = len(rings) - (0 if loop else 1)
    kinds, groups = kinds or [MAIN] * count, groups or [1] * count
    tags = [(MAIN, 1)] * len(rings[0])
    for i in range(count):
        b.band(ids[i], ids[(i + 1) % len(ids)], tags, kinds[i], groups[i])
    if not loop:
        smooth = (groups[0] * 10000 + 1, groups[-1] * 10000 + 1) if soft_caps else (0, 0)
        b.faces.append(Face([ids[0][::-1]], MAIN, smooth[0]))
        b.faces.append(Face([list(ids[-1])], MAIN, smooth[1]))
    return b.shape()


class Surface:
    """Asks a shape how high it is at a point, so other things can be laid on it."""

    def __init__(self, shape, side=1):
        t = shape.triangles()
        self.tree, self.side = BVHTree.FromPolygons(t["verts"].tolist(), t["tris"].tolist()), side

    def z(self, xy, off=0.0):
        out = []
        for x, y in np.asarray(xy, float):
            hit = self.tree.ray_cast(Vector((x, y, 3.0 * self.side)), Vector((0, 0, -self.side)))[0]
            if hit is None:
                raise ValueError(f"Nothing under {x:.2f}, {y:.2f}")
            out.append(hit.z + off * self.side)
        return np.array(out)


def cushion(base, o, height, crown=0.02, soft=0.035):
    """Upholstered pad lying on a `Surface`: round shoulders and a slightly full middle."""
    o = outline(o)
    mid = o.pts.mean(0)
    pull = lambda k: mid + (o.pts - mid) * k
    rings = []
    for p, h in ((o.pts, -0.03), (o.pts, height * 0.55), (o.inset(soft * 0.35).pts, height * 0.88),
                 (o.inset(soft).pts, height), (mid + (o.inset(soft).pts - mid) * 0.5, height + crown)):
        rings.append(np.column_stack([p, base.z(p, h)]))
    if base.side < 0:
        rings = [r[::-1] for r in rings]
    return skin(rings, soft_caps=True)


def ribbon(points, width=0.085, thickness=0.016, up=(0, 0, 1), per=3):
    """Webbing laid along a smooth curve. `up` is the side it shows, one for all or one per point."""
    p = np.array(points, float)
    ups = np.array(up, float)
    ups = np.tile(ups, (len(p), 1)) if ups.ndim == 1 else ups
    both = shapes._catmull(np.column_stack([p, ups]), per)
    p, ups = both[:, :3], both[:, 3:]
    d = np.gradient(p, axis=0)
    rings = []
    for q, t, u in zip(p, d, ups):
        t = shapes._unit(t)
        u = shapes._unit(u - t * (u @ t))
        x = np.cross(u, t)
        w, h = width / 2, thickness / 2
        rings.append([q - x * w - u * h, q + x * w - u * h, q + x * w + u * h, q - x * w + u * h])
    b = shapes._Builder()
    b.stack(rings, [MAIN] * (len(rings) - 1), [(MAIN, i + 1) for i in range(4)])
    for f in b.faces[:-2]:
        f.smooth = f.smooth % 10000 + 10000  # shade along the strap, not across its edges
    return b.shape()


def strap_over(line, y, width, height):
    """Clamp band: a raised strip that follows `line`, (x, z) points at one y. Runs clockwise seen from the foot."""
    p = np.array(line, float)
    d = np.gradient(p, axis=0)
    out = np.stack([-d[:, 1], d[:, 0]], 1)
    out /= np.linalg.norm(out, axis=1)[:, None]
    w, c = width / 2, 0.012
    profile = [(-w, -0.035), (-w, height - c), (-w + c, height), (w - c, height), (w, height - c), (w, -0.035)]
    rings = [np.array([[q[0] + n[0] * h, y + s, q[1] + n[1] * h] for s, h in profile]) for q, n in zip(p, out)]
    tags = [(MAIN, 1), (EDGE, 0), (MAIN, 2), (EDGE, 0), (MAIN, 3), (MAIN, 4)]
    b = shapes._Builder()
    b.stack(rings, [MAIN] * (len(rings) - 1), tags)
    for f in b.faces[:-2]:
        if f.kind == MAIN:
            f.smooth = f.smooth % 10000 + 10000
    s = b.shape()
    if signed_volume(s) < 0:
        s.faces = [Face([l[::-1] for l in f.loops], f.kind, f.smooth, f.label) for f in s.faces]
    return s


def signed_volume(shape):
    t = shape.triangles()
    a, b, c = (t["verts"][t["tris"][:, i]] for i in range(3))
    return float(np.einsum("ij,ij->i", a, np.cross(b, c)).sum())


def across(rings, y):
    """Where a stack of rings crosses the plane at `y`: (x, z) up the right side, ring by ring."""
    out = []
    for r in rings:
        right = r[r[:, 0] >= -1e-6]
        order = np.argsort(right[:, 1])
        if right[:, 1].min() < y < right[:, 1].max():
            out.append((float(np.interp(y, right[order, 1], right[order, 0])), float(r[0, 2])))
    return out


# ------------------------------------------------------------------ what both pods share

def shell_rings(o, fine=True):
    """Outside of the pressure shell, from the middle of the back up to the rim's collar."""
    low = [(-.45, 0, .68), (-.435, 0, .42), (-.375, 0, .21), (-.26, 0, .07), (-.10, 0, .004), (.03, .004, 0), (.12, .03, 0)]
    if not fine:
        low = [low[i] for i in (1, 3, 4, 6)]
    return [o.ring(z, d, t) for z, d, t in low]


def lid_rings(o, fine=True):
    """Outside of the lid, from its lip over the dome to the middle."""
    high = [(.295, .05, 0), (.345, .058, .035), (.405, .058, .15), (.445, .058, .33), (.462, .058, .62)]
    if not fine:
        high = [high[i] for i in (0, 2, 4)]
    return [o.ring(z, d, t) for z, d, t in high]


def band_line(rings, y, lid=False):
    right = across(rings, y)
    left = [(-x, z) for x, z in right]
    return left + right[::-1] if lid else left[::-1] + right


def window_outline(grow=0.0, n=None):
    """Egg-shaped: wide at the shoulders, round over the head."""
    pts = [(0, .37), (.17, .385), (.265, .47), (.285, .62), (.265, .82), (.205, 1.0), (.11, 1.10), (0, 1.13)]
    half = np.array(pts)
    loop = _loop(half[::-1])
    k = np.linspace(0, len(loop), n or 28, endpoint=False).astype(int)
    p = loop[k]
    return Outlines._inward(p, -grow)


def life_light(kit, lit):
    """Lamp on the crown: a short turned housing leaning forward, with a round lens."""
    turn = along((0, 1.335, .02), (0, 1.335 + .62, .02 + .78))
    n = 14 if not lit else 10
    kit.lathe([(0, 0), (.095, 0), (.082, .135), (.058, .135), (.052, .12), (0, .12)] if not lit else [(0, 0), (.092, 0), (.08, .14), (0, .14)],
              n, finish="petrol", turn=turn)
    lens = [(0, .10), (.05, .10), (.05, .145), (.03, .16), (0, .165)]
    kit.lathe(lens, n, r=0.0, finish="life" if lit else "dark", turn=turn)


def local(kit, mask):
    """A frost mask written in pod space, usable wherever the pod is placed."""
    inv = np.linalg.inv(np.array(kit.matrix))
    return lambda p: mask(p @ inv[:3, :3].T + inv[:3, 3])


# ------------------------------------------------------------------ the closed pod

def closed_pod(kit):
    o = Outlines(26)
    low, high = shell_rings(o, False), lid_rings(o, False)
    body = skin(low + [o.ring(.135, .075), o.ring(.215, .075)] + high,
                groups=[1, 1, 1, 2, 3, 4, 5, 5], soft_caps=True)
    with kit.collect() as pieces:
        kit.add(body, "ceramic")
        for y in BANDS:
            kit.add(strap_over(band_line(low, y), y, BAND_W, .03), "petrol")
            kit.add(strap_over(band_line(high, y, True), y, BAND_W, .03), "petrol")
            for s in (-1, 1):  # hinge on the left, latch on the right, both bridging the seam
                kit.plate(rect(.13, .15), .24, finish="petrol", at=(s * .575, y, .06))
        for s in (-1, 1):  # sockets for the lifting pins
            kit.lathe([(0, 0), (.13, 0), (.10, .19), (0, .19)], 10, finish="petrol",
                      at=(s * .55, PIN_Y, PIN_Z), turn=(0, s * 90, 0))
        # Window: a raised frame, the sleeper's outline, frosted glass over both.
        top = Surface(body)
        lay = lambda p, h: np.column_stack([p, top.z(p, h)])
        n = 18
        frame = skin([lay(window_outline(.045, n), -.02), lay(window_outline(.04, n), .035),
                      lay(window_outline(-.012, n), .04), lay(window_outline(-.02, n), .008)], groups=[1, 2, 3])
        kit.add(frame, "petrol")
        sleeper(kit, top)
        pane = window_outline(-.008, n)
        mid = pane.mean(0)
        kit.add(skin([lay(pane, .014), lay(pane, .03), lay(mid + (pane - mid) * .6, .062)], soft_caps=True), "ice")
    life_light(kit, True)
    cold = lambda p: np.clip(np.where(p[:, 1] > .2, (p[:, 1] - .2) * 1.0, 0) * (np.abs(p[:, 0]) * 1.5 + .15), 0, 1)
    surface.frost(pieces[:1], mask=local(kit, cold), amount=.7)


def sleeper(kit, top):
    """Head and shoulders, low relief: calm and asleep."""
    head = np.array([[.115 * math.cos(a), .87 + .145 * math.sin(a)] for a in np.linspace(0, 2 * math.pi, 12, endpoint=False)])
    right = [(.0, .40), (.20, .42), (.235, .52), (.205, .64), (.07, .70), (.06, .76)]
    chest = np.array(right + [(-x, y) for x, y in right[:0:-1]])
    for p, h in ((chest, .022), (head, .034)):
        mid = p.mean(0)
        rings = [np.column_stack([q, top.z(q, z)]) for q, z in ((p, -.01), (p, h * .6), (mid + (p - mid) * .62, h))]
        kit.add(skin(rings, soft_caps=True), "petrol")


# ------------------------------------------------------------------ the open pod

def open_shell(kit, o):
    rings = shell_rings(o)
    # Over the steel-hard collar, down into the groove, then down the inside behind the liner.
    profile = [(.135, .035), (.145, .020), (.205, .020), (.22, .034), (.22, .068), (.165, .076), (.165, .175), (-.20, .178)]
    inner = [o.ring(z, d) for z, d in profile] + [o.ring(-.33, .18, .06)]
    groups = list(range(1, 20))
    groups[:6] = [1] * 6
    kinds = [MAIN] * len(groups)
    kinds[9] = EDGE
    body = skin(rings + inner, kinds[:len(rings) + len(inner) - 1], groups[:len(rings) + len(inner) - 1], soft_caps=False)
    kit.add(body, "ceramic", wear=.75)
    # The lid lands on this seal: a fat lip standing in its groove.
    kit.add(skin([o.ring(.15, .080), o.ring(.232, .084), o.ring(.248, .104), o.ring(.232, .124), o.ring(.15, .128)],
                 loop=True, groups=[1, 1, 1, 1, 2]), "rubber")
    # Between seal and liner the wall is cut open: the insulation shows as a band of pale foam.
    kit.add(skin([o.ring(.15, .120), o.ring(.200, .122), o.ring(.200, .168), o.ring(.15, .170)], loop=True, groups=[1, 2, 3, 4]), "cloth")
    return rings, body


def liner(kit, o):
    """Moulded inner tub with a hollow shaped like a person, and the pads that line it."""
    h = o.hollow
    rim, hollow = o.ring(.222, .185), h(.10, -.025)
    middle = rim * .5 + hollow * .5 + [0, 0, .018]
    tub = skin([o.ring(-.345, .165, .05), o.ring(.15, .160), o.ring(.212, .162), rim, middle, hollow, h(.04, .006), h(-.22, .022), h(-.285, .06)],
               groups=[1, 2, 3, 3, 3, 3, 3, 3], soft_caps=False)
    kit.add(tub, "primer")
    base = Surface(tub)
    with kit.collect() as pads:
        # Head rest: a ring of foam with a dip for the skull.
        a = np.linspace(0, 2 * math.pi, 18, endpoint=False)
        ring = lambda r, z: np.column_stack([r * .95 * np.cos(a), .99 + r * 1.1 * np.sin(a), np.full(18, z)])
        kit.add(skin([ring(.15, -.31), ring(.16, -.22), ring(.135, -.165), ring(.095, -.17), ring(.05, -.225)], soft_caps=True), "pad")
        back = [(-.10, .715, .04), (.10, .715, .04), (.27, .60, .06), (.245, .30, .05), (-.245, .30, .05), (-.27, .60, .06)]
        waist = [(-.24, .265, .05), (.24, .265, .05), (.20, -.06, .06), (-.20, -.06, .06)]
        seat = [(-.20, -.095, .05), (.20, -.095, .05), (.245, -.25, .06), (.225, -.40, .05), (-.225, -.40, .05), (-.245, -.25, .06)]
        for shape, high in ((back, .075), (waist, .085), (seat, .06)):
            kit.add(cushion(base, shape, high), "pad")
        for s in (-1, 1):
            arm = [(s * .31, .545, .035), (s * .385, .50, .04), (s * .375, .10, .04), (s * .315, -.20, .03), (s * .245, -.10, .03), (s * .285, .30, .03)]
            calf = [(s * .022, -.435, .03), (s * .25, -.435, .05), (s * .215, -.80, .05), (s * .022, -.80, .03)]
            foot = [(s * .022, -.835, .03), (s * .205, -.835, .04), (s * .15, -1.06, .06), (s * .022, -1.08, .03)]
            kit.add(cushion(base, arm, .10, .01, .025), "pad")
            kit.add(cushion(base, calf, .08, .015), "pad")
            kit.add(cushion(base, foot, .05, .01), "pad")
    return tub, pads


def hardware(kit, rings):
    """Bands, lifting pins, chain lugs, couplings and the service spine on the back."""
    for y in BANDS:
        line = band_line(rings, y)
        kit.add(strap_over(line, y, BAND_W, .035), "petrol")
        x = line[-1][0]
        # Latch on the right: a steel hook plate on a cast block.
        kit.casting(rect(.10, .17, .025), .15, draft=8, fillet=.02, finish="petrol", at=(x + .02, y, .07))
        kit.sweep(round_bar(.016, n=6), [(x + .045, y - .055, .2), (x + .045, y - .055, .255), (x + .045, y + .055, .255), (x + .045, y + .055, .2)],
                  .02, finish="steel")
        # Hinge bracket on the left: two cheeks that carry the pin.
        for s in (-1, 1):
            cheek = outline([(-.50, -.10), (-.50, .10), (HINGE[0] + .02, HINGE[1] + .055, .04), (HINGE[0] - .055, HINGE[1] + .03, .04),
                             (HINGE[0] - .05, HINGE[1] - .05, .04), (-.60, -.14)])
            kit.plate(cheek, .03, finish="petrol", at=(0, y + s * .06 + .015, 0), turn=(90, 0, 0))
        kit.drum(.028, .19, finish="steel", at=(HINGE[0], y, HINGE[1]), turn=(90, 0, 0), n=10)
    for s in (-1, 1):
        side = (0, s * 90, 0)
        kit.lathe([(0, 0), (.185, 0), (.165, .07), (.115, .115), (.115, .185), (0, .185)], 20, finish="petrol",
                  at=(s * .555, PIN_Y, PIN_Z), turn=side)
        kit.lathe([(0, 0), (.07, 0), (.07, .34), (0, .34)], 16, finish="steel", at=(s * .58, PIN_Y, PIN_Z), turn=side, wear=1)
        # Chain lug: an eye plate running back into the shell.
        eye = outline([(-.92, -.06), (-.92, -.34), (-1.22, -.385, .05), (-1.375, -.36, .06), (-1.375, -.24, .06), (-1.25, -.20, .05)])
        stand = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
        kit.plate(eye, .045, holes=[(-1.30, -.30, .034)], finish="steel", at=(s * .45 - .0225, 0, 0), turn=stand, wear=.9)
    # Coolant and air couplings at the foot, both turned the way the hoses have to go.
    for x, y in COUPLINGS:
        kit.lathe([(0, 0), (.12, 0), (.11, .13), (.08, .145), (.08, .20), (0, .20)], 14, finish="petrol",
                  at=(x, y, -.12), turn=along((0, 0, 0), HOSE_OUT))
    # Spine: one duct from the lamp, over the crown and down the whole back.
    up = [r[np.argmax(r[:, 1])] for r in rings]
    down = [r[np.argmin(r[:, 1])] for r in rings]
    path = [p + [0, 0, 0] for p in up[::-1][1:]] + [p for p in down[:4]]
    kit.sweep(rect(.17, .07, .02), [tuple(p) for p in path], up=(0, 1, 0), finish="petrol")


def lid_matrix():
    move = Matrix.Translation((HINGE[0], 0, HINGE[1]))
    return move @ Matrix.Rotation(-math.radians(OPEN), 4, "Y") @ move.inverted()


def lid(kit, o):
    """The lid in its closed position. The caller swings it open."""
    high = lid_rings(o)
    inner = [o.ring(.395, .16, .62), o.ring(.385, .16, .33), o.ring(.35, .16, .10), o.ring(.28, .155), o.ring(.247, .148), o.ring(.247, .062), o.ring(.262, .05)]
    body = skin(inner + high, [MAIN] * 5 + [EDGE] + [MAIN] * 5, [1, 1, 1, 2, 3, 4, 5, 6, 6, 6, 6], soft_caps=True)
    kit.add(body, "ceramic", wear=.8)
    kit.add(skin([o.ring(.262, .094), o.ring(.232, .098), o.ring(.232, .124), o.ring(.262, .128)][::-1], loop=True, groups=[1, 1, 1, 2]), "rubber")
    under, top = Surface(body, -1), Surface(body)
    # Padding inside: chest, then one pad for each leg.
    chest = [(-.30, .25, .07), (.30, .25, .07), (.30, -.02, .06), (.265, -.26, .08), (-.265, -.26, .08), (-.30, -.02, .06)]
    kit.add(cushion(under, chest, .06, .02, .05), "pad")
    for s in (-1, 1):
        leg = [(s * .025, -.31, .05), (s * .27, -.31, .07), (s * .265, -.72, .08), (s * .17, -1.02, .10), (s * .025, -1.10, .05)]
        kit.add(cushion(under, leg, .055, .015, .04), "pad")
    # Window over the face, framed on both sides.
    for base, flip in ((under, True), (top, False)):
        lay = lambda p, h: np.column_stack([p, base.z(p, h)])[::-1 if flip else 1]
        kit.add(skin([lay(window_outline(.04), -.03), lay(window_outline(.036), .03), lay(window_outline(.022), .042),
                      lay(window_outline(-.012), .042), lay(window_outline(-.022), .004)], [MAIN, EDGE, MAIN, MAIN], [1, 2, 3, 4]), "petrol")
        pane = window_outline(-.01)
        mid = pane.mean(0)
        kit.add(skin([lay(pane, -.01), lay(pane, .022), lay(mid + (pane - mid) * .6, .04)], groups=[1, 2], soft_caps=True), "frost")
    # Bands over the dome, and the bent arms that carry the lid on the hinge.
    for y in BANDS:
        line = band_line(high, y, True)
        kit.add(strap_over(line, y, BAND_W, .03), "petrol")
        edge = line[0][0]
        kit.sweep(shapes.box_tube(.075, .065), [(HINGE[0], y, HINGE[1]), (HINGE[0], y, .315), (edge + .06, y, .335)], .06, up=(1, 0, 0), finish="steel")
        kit.drum(.055, .085, finish="steel", at=(HINGE[0], y, HINGE[1]), turn=(90, 0, 0), n=14)


def strut(kit):
    """Gas strut that holds the lid: a fat cylinder on the pod, a bright rod to the lid."""
    a = np.array([-.60, -.46, .11])
    b = np.array(lid_matrix() @ Vector((-.40, -1.10, .235)))
    d = shapes._unit(b - a)
    size = float(np.linalg.norm(b - a))
    kit.lathe([(0, .02), (.034, .02), (.034, size * .58), (.022, size * .60), (0, size * .60)], 10, finish="dark", turn=along(a, b))
    kit.lathe([(0, 0), (.015, 0), (.015, size * .48), (0, size * .48)], 8, finish="steel", at=a + d * size * .52, turn=along((0, 0, 0), d))
    for p in (a, b):
        kit.drum(.036, .06, finish="steel", at=p, turn=along((0, 0, 0), np.cross(d, [0, 0, 1])), n=8)
    kit.plate(rect(.12, .09, .02), .05, finish="petrol", at=(-.555, -.46, .07))


def buckle(kit, at, direction, up, width=.145):
    """Steel buckle: a frame with a centre bar, at the end of a strap."""
    z, y = shapes._unit(np.array(up, float)), shapes._unit(np.array(direction, float))
    y = shapes._unit(y - z * (y @ z))
    x = np.cross(y, z)
    m = Matrix([[*row, 0] for row in np.column_stack([x, y, z])] + [[0, 0, 0, 1]])
    kit.plate(rect(width, .115, .022), .022, holes=[rect(width * .62, .042, y=.016)], finish="steel", at=np.array(at) - z * .006, turn=m, wear=.9)


DOWN = np.array([0, -math.sin(math.radians(TILT)), -math.cos(math.radians(TILT))])  # gravity, in pod space


def harness(kit):
    """Webbing as it fell when the soldier threw it off and climbed out."""
    def strap(points, ups, width=.085, end=True):
        kit.add(ribbon(points, width, up=ups), "webbing")
        if end:
            p = np.array(points, float)
            buckle(kit, p[-1], p[-1] - p[-2], ups[-1])
    z, right, left = (0, 0, 1), (1, 0, .15), (-1, 0, .15)
    # Right shoulder: flung over the rim, hanging outside.
    strap([(.10, .70, -.16), (.17, .62, -.10), (.30, .47, .04), (.42, .35, .20), (.53, .28, .262), (.645, .22, .20), (.70, .13, .03),
           (.705, .00, -.15), (.70, -.13, -.33)], [z, z, (-.5, 0, 1), (-.5, 0, 1), z, (.7, 0, .7), right, right, right])
    # Left shoulder: slid down inside and folded on the back pad.
    strap([(-.10, .70, -.16), (-.14, .58, -.145), (-.10, .42, -.135), (.0, .29, -.13), (.06, .16, -.12)], [z] * 5)
    # Waist: one half out over each side.
    strap([(.28, -.12, -.17), (.345, -.13, -.02), (.39, -.15, .16), (.46, -.18, .262), (.565, -.21, .20), (.63, -.28, .02), (.635, -.39, -.14)],
          [(-.8, 0, .6), (-1, 0, .3), (-.8, 0, .6), z, (.7, 0, .7), right, right], .10)
    strap([(-.28, -.12, -.17), (-.345, -.14, -.02), (-.39, -.17, .16), (-.46, -.21, .262), (-.565, -.25, .20), (-.625, -.34, .0), (-.63, -.47, -.18), (-.625, -.58, -.33)],
          [(.8, 0, .6), (1, 0, .3), (.8, 0, .6), z, (-.7, 0, .7), left, left, left], .10)
    # Knees: lies loose across the calves, its end out over the rim.
    strap([(-.24, -.60, -.15), (-.12, -.57, -.165), (.06, -.60, -.16), (.22, -.56, -.13), (.33, -.53, .06), (.42, -.53, .24), (.52, -.55, .245), (.60, -.62, .08), (.61, -.70, -.08)],
          [(.5, 0, 1), z, z, (-.5, 0, 1), (-1, 0, .5), (-.4, 0, 1), (.5, 0, 1), right, right])


def breathing_line(kit):
    """Thin air line from beside the head, out over the left rim, its mask hanging free."""
    pts = [(-.185, 1.02, -.02), (-.25, .78, .16), (-.43, .52, .27), (-.60, .34, .25), (-.70, .22, .05), (-.715, .05, -.20), (-.70, -.09, -.40)]
    kit.hose(pts, .019, leave=((.6, -.1, .8), None), ends=False, n=7, finish="hose")
    kit.lathe([(0, 0), (.035, 0), (.035, .05), (0, .05)], 10, finish="steel", at=(-.205, 1.03, -.04), turn=along((0, 0, 0), (.6, -.1, .8)))
    # The mask: a soft cup with a hard shell.
    d = along((0, 0, 0), DOWN)
    kit.lathe([(0, -.02), (.03, -.02), (.04, .02), (.075, .05), (.08, .11), (.06, .115), (.05, .06), (0, .05)], 12, finish="rubber", at=pts[-1], turn=d)


def tape(kit, rings, o):
    """One strip of cloth tape, stuck slantwise from the collar down the shoulder of the shell."""
    side = [o.ring(.222, .062), o.ring(.222, .032), o.ring(.205, .018), o.ring(.14, .018)] + rings[:2:-1]
    heights = [float(r[0, 2]) for r in side]
    def spot(step, y):
        k = min(int(step), len(side) - 2)
        a, b = (np.array([across([r], y)[0][0], y, z]) for r, z in zip(side[k:k + 2], heights[k:k + 2]))
        return a + (b - a) * (step - k)
    path = [(0, .97), (.6, .91), (1.5, .86), (2.5, .81), (4.2, .745), (5.0, .70)]
    ups = [(0, 0, 1), (.15, 0, 1), (.6, 0, .8), (.9, 0, .5), (1, 0, .2), (1, 0, 0), (.9, -.5, .2)]
    line = [spot(k, y) + shapes._unit(u) * .011 for (k, y), u in zip(path, ups)]
    line.append(line[-1] + np.array([.06, -.055, -.01]))  # the end that has let go
    kit.add(ribbon(line, .075, .01, ups, 2), "tape")


def icicles(kit, rings):
    """A few, where meltwater ran down the cold foot. They hang straight down in the world."""
    for x, y, z, size in ((-.30, -1.31, -.16, .20), (-.05, -1.42, -.14, .27), (.06, -1.41, -.15, .15), (.33, -1.29, -.16, .17)):
        kit.lathe([(0, -.03), (.03, -.03), (.024, size * .35), (.011, size * .75), (0, size)], 7, r=0, finish="frost", at=(x, y, z), turn=along((0, 0, 0), DOWN))


def open_pod(kit):
    o = Outlines(60)
    with kit.placed(at=CENTRE, turn=(TILT, 0, 0)):
        with kit.collect() as body:
            rings, shell = open_shell(kit, o)
            hardware(kit, rings)
        with kit.collect() as inside:
            liner(kit, o)
        with kit.collect() as loose:
            harness(kit)
            breathing_line(kit)
        strut(kit)
        life_light(kit, False)
        tape(kit, rings, o)
        icicles(kit, rings)
        with kit.placed(lid_matrix()):
            with kit.collect() as cover:
                lid(kit, o)
        # Cold air pools in the foot and spills over the rim there; the dome keeps only a breath of it.
        foot = lambda p: np.clip((-.72 - p[:, 1]) / .5, 0, 1)
        rim = lambda p: np.clip(1 - np.abs(p[:, 2] - .2) / .09, 0, 1) * np.clip(.50 - .28 * p[:, 1], 0, .8)
        surface.frost(body, mask=local(kit, lambda p: np.maximum(np.maximum(foot(p) * .85, rim(p)), np.clip((p[:, 1] - 1.15) * 1.2, 0, .42))), amount=.8)
        surface.frost(inside, mask=local(kit, lambda p: foot(p) * .8), up_bias=.25, amount=.75)
    # Two insulated hoses from the foot couplings down to where the well's own pipes end.
    m = Matrix.Translation(CENTRE) @ Matrix.Rotation(math.radians(TILT), 4, "X")
    out = shapes._unit(HOSE_OUT)
    lead = m.to_3x3() @ Vector(out)
    for (x, y), belly, end in zip(COUPLINGS, ((15.74, -15.93, .10), (16.42, -16.02, .0)), ((16.2, -15.9, -.6), (16.9, -15.9, -.6))):
        start = m @ Vector(np.array([x, y, -.12]) + out * .19)
        with kit.collect() as hoses:
            kit.hose([start, belly, end], .066, leave=(tuple(lead), (-.35, 0, 1)), finish="hose", detail="steel", n=10)
        surface.frost(hoses, mask=lambda p, q=np.array(start): np.clip(1.1 - np.linalg.norm(p - q, axis=1) / .42, 0, .8), up_bias=.5)


def build(kit):
    with kit.prototype("pod-closed"):
        closed_pod(kit)
    open_pod(kit)

    import os
    if os.environ.get("POD_TEST"):  # TEMPORARY
        for i in range(3):
            kit.instance("pod-closed", at=(18.6 + 1.75 * i, -14.6, 1.5), turn=(96, 0, 0))
