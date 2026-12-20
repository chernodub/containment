"""The cryo pod: one hangs open over the well, the closed ones sleep in the racks.

Pod space: origin at the centre of the body, +Y toward the sleeper's head, +Z out of the
opening, X across. The body is 2.9 long and 1.36 wide. Its back is at Z -0.45 and the rim
of the opening at Z +0.22.

The open pod has to be the first thing the eye finds: a pale flange, inside it an unbroken ring of
light, inside that a dark hollow the shape of the person who just left. So the hollow only ever
curves away from the viewer, and next to nothing crosses the ring.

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
OPEN = 112                       # degrees the lid has swung
HINGE = (-0.77, 0.02)            # x, z of the hinge line
BANDS = (-0.04, -0.74)           # y of the clamp bands, and of the hinges
BAND_W = 0.11
PIN_Y, PIN_Z = 0.55, -0.05
LAMP_Y = 0.24
COUPLINGS = [(-.22, -1.24, -.25), (.17, -1.27, -.23)]  # where the hoses screw into the foot
HOSE_OUT = [(-.50, -.74, -.50), (-.36, -.78, -.54)]     # the way each coupling points
HOSE_ENDS = [(16.2, -15.9, -.6), (16.9, -15.9, -.6)]   # in the map: where the well's own pipes end

# Right half of the outline from the crown of the head down to the foot, and the hollow the
# body lies in. Point n of one faces point n of the other.
SHELL = [(0, 1.45), (.26, 1.40), (.48, 1.25), (.63, 1.03), (.68, .77), (.665, .50), (.615, .22),
         (.575, -.08), (.57, -.38), (.575, -.65), (.545, -.93), (.44, -1.19), (.25, -1.38), (0, -1.45)]
BODY = [(0, 1.17), (.125, 1.135), (.195, 1.03), (.20, .90), (.175, .775), (.315, .64), (.375, .42), (.335, .12),
        (.285, -.18), (.265, -.48), (.235, -.78), (.20, -.97), (.12, -1.10), (0, -1.14)]
# How deep that hollow is along the body: (y, z). Shallow under the neck, so the head has its own cup.
DEPTH = [(-1.14, -.22), (-.95, -.26), (-.60, -.23), (-.28, -.27), (.05, -.21), (.42, -.25), (.62, -.20), (.78, -.07), (.95, -.23), (1.17, -.20)]
CREASES = (.20, -.42)            # y where the upholstery folds when someone sits up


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


def skin(rings, kinds=None, groups=None, loop=False, soft_caps=False, zipped=False):
    """Closed body through matching rings, from its underside outward and up to its top.

    `groups` numbers each band; neighbours with the same number are shaded as one curve.
    `loop` joins the last ring to the first, for seals. `zipped` closes the top by joining left to
    right across the middle, for a top that isn't flat.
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
        if zipped:
            r, n = ids[-1], len(ids[-1])
            cells = [[r[i], r[i + 1], r[n - i - 1], r[(n - i) % n]] for i in range(n // 2)]
            for c in cells:
                b.faces.append(Face([list(dict.fromkeys(c))], MAIN, groups[-1] * 10000 + 1))
        else:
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
    return outward(b.shape())


def outward(shape):
    """The same body with its faces turned outward, whichever way its line was drawn."""
    t = shape.triangles()
    a, b, c = (t["verts"][t["tris"][:, i]] for i in range(3))
    if float(np.einsum("ij,ij->i", a, np.cross(b, c)).sum()) > 0:
        return shape
    return shapes.Shape(shape.verts, [Face([l[::-1] for l in f.loops], f.kind, f.smooth, f.label) for f in shape.faces])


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
        low = [low[i] for i in (1, 3, 6)]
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
    return left + right[::-1] if lid else right[::-1] + left


def window_outline(grow=0.0, n=None):
    """Egg-shaped: wide at the shoulders, round over the head."""
    pts = [(0, .37), (.17, .385), (.265, .47), (.285, .62), (.265, .82), (.205, 1.0), (.11, 1.10), (0, 1.13)]
    half = np.array(pts)
    loop = _loop(half[::-1])
    k = np.linspace(0, len(loop), n or 28, endpoint=False).astype(int)
    p = loop[k]
    return Outlines._inward(p, -grow)


def life_light(kit, top, lit, n=10):
    """Lamp on the front of the lid below the window: a round lens in a dark ring, leaning to the head
    so that it faces a viewer who looks down on a standing pod."""
    at = (0, LAMP_Y, float(top.z([(0, LAMP_Y)])[0]))
    turn = along((0, 0, 0), (0, .34, 1))
    kit.lathe([(0, -.05), (.085, -.05), (.078, .035), (0, .035)], n, r=0, finish="rubber", at=at, turn=turn, wear=0)
    kit.lathe([(0, .02), (.056, .02), (.052, .052), (0, .064)], n, r=0, finish="life" if lit else "dark", at=at, turn=turn, wear=0)


def local(kit, mask):
    """A frost mask written in pod space, usable wherever the pod is placed."""
    inv = np.linalg.inv(np.array(kit.matrix))
    return lambda p: mask(p @ inv[:3, :3].T + inv[:3, 3])


# ------------------------------------------------------------------ the closed pod

def closed_pod(kit):
    o = Outlines(38)  # fine outline, few rings: the edge against the dark is what people see
    low, high = shell_rings(o, False), lid_rings(o, False)
    body = skin(low + [o.ring(.135, .075), o.ring(.215, .075)] + high,
                groups=[1, 1, 2, 3, 4, 5, 5], soft_caps=True)
    with kit.collect() as pieces:
        kit.add(body, "ceramic")
        for y in BANDS:
            kit.add(strap_over(band_line(low, y), y, BAND_W, .03), "petrol")
            kit.add(strap_over(band_line(high, y, True), y, BAND_W, .03), "petrol")
            for s in (-1, 1):  # hinge on the left, latch on the right, both bridging the seam
                kit.plate(rect(.13, .15, 0), .24, edge=.012, finish="petrol", at=(s * .575, y, .06))
        for s in (-1, 1):  # sockets for the lifting pins
            kit.lathe([(0, 0), (.13, 0), (.10, .19), (0, .19)], 10, r=0, finish="petrol",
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
    # Ribbed vacuum jacket between the two bands. A dark service panel
    # follows the curvature of the shell, with a bright rolled lower lip.
    for y in (-.22, -.39, -.56):
        line = [(x, float(top.z([(x, y)])[0])) for x in np.linspace(-.405, .405, 9)]
        kit.add(strap_over(line, y, .085, .029), "enamel", wear=.7)
    for x in (-.37, .37):
        kit.sweep(round_bar(.033, n=7), [(x, .36, .34), (x, .36, .494),
                  (x, .81, .494), (x, .81, .33)], .067, finish="enamel", chamfer=0)
    life_light(kit, top, True)
    cold = lambda p: np.clip((p[:, 1] - .45) * 1.3, 0, 1) * np.clip(np.abs(p[:, 0]) * 2.2 - .35, 0, 1)
    surface.frost(pieces[:1], mask=local(kit, cold), amount=.6)


def closed_pod_far(kit):
    """The same pod for the bottom of the well: outline, window and lamp, hardly anything else."""
    o = Outlines(26)
    rings = [o.ring(-.40, 0, .25), o.ring(-.10, .004), o.ring(.15, .03), o.ring(.345, .058, .035), o.ring(.462, .058, .62)]
    body = skin(rings, groups=[1, 1, 2, 2], soft_caps=True)
    kit.add(body, "ceramic")
    top = Surface(body)
    lay = lambda p, h: np.column_stack([p, top.z(p, h)])
    pane, dark = window_outline(.03, 14), window_outline(-.06, 10)
    kit.add(skin([lay(pane, -.02), lay(pane, .05)], soft_caps=True), "petrol")
    kit.add(skin([lay(dark, .02), lay(dark, .065)], soft_caps=True), "rubber")
    for y in BANDS:
        p = np.array(band_line(rings[2:], y, True))
        box = [[(x, y + a * BAND_W / 2, z + h) for a, h in ((1, -.06), (1, .035), (-1, .035), (-1, -.06))] for x, z in p]
        b = shapes._Builder()
        b.stack([np.array(r) for r in box], [MAIN] * (len(box) - 1), [(MAIN, i + 1) for i in range(4)])
        kit.add(outward(b.shape()), "petrol")
    life_light(kit, top, True, 8)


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
    """Pressure shell, the broad flange round its mouth, the seal, and the light under the inner lip."""
    rings = shell_rings(o)[:-1] + [o.ring(.10, .014)]
    # Out over the flange, then down the inside behind the liner.
    profile = [(.135, .024), (.165, .004), (.208, .004), (.222, .016), (.222, .100), (.08, .106), (-.20, .150)]
    inner = [o.ring(z, d) for z, d in profile] + [o.ring(-.345, .17, .06)]
    groups = [1] * (len(rings) - 1) + list(range(2, len(inner) + 2))
    body = kit.add(skin(rings + inner, groups=groups), "ceramic", wear=.3)
    # A shade darker than the lamp inside it, or ring and flange melt into one white band.
    surface.tint(body, 0x667780, local(kit, lambda p: np.clip((p[:, 2] - .12) / .05, 0, 1)), .85)
    kit.add(skin([o.ring(.10, .094), o.ring(.272, .062), o.ring(.265, .134), o.ring(.10, .134)], loop=True, groups=[1, 2, 3, 4]), "rubber", wear=0)
    # Faces the opening and a little inward, so it lights the padding right below it.
    light = skin([o.ring(.08, .124), o.ring(.204, .126), o.ring(.156, .202), o.ring(.08, .206)], loop=True, groups=[1, 2, 3, 4])
    kit.add(light, "rim", wear=0)
    # The pressure lip traps a black bulb seal between two steel lands.
    kit.add(skin([o.ring(.18, -.014), o.ring(.236, -.012), o.ring(.248, .017),
                  o.ring(.232, .05), o.ring(.18, .046)], loop=True), "steel")
    return rings, body


def liner(kit):
    """One moulded, upholstered piece: rounded bolsters, and a body pressed into it."""
    o = Outlines(70)
    depth = np.array(DEPTH)
    edge, lip = o.ring(0, .194), o.hollow(0)

    def at(p, z):
        return np.column_stack([p[:, :2], np.broadcast_to(z, len(p))])

    def pressed(toward, part):
        """Ring of the hollow, `toward` the spine and `part` of the way down to its floor."""
        spine = np.column_stack([np.zeros(o.n), np.clip(lip[:, 1], -.98, 1.0)])
        p = lip[:, :2] + (spine - lip[:, :2]) * toward
        floor = np.interp(p[:, 1], depth[:, 0], depth[:, 1])
        for y in CREASES:
            floor = floor - .035 * np.exp(-((p[:, 1] - y - .25 * p[:, 0] ** 2) / .045) ** 2)
        return at(p, .105 + (floor - .105) * part)

    between = lambda k: edge + (lip - edge) * k
    rings = [o.ring(-.33, .195, .05), o.ring(.06, .180), at(edge, .130), at(between(.32), .156), at(between(.70), .146), pressed(0, 0),
             pressed(.07, .30), pressed(.18, .58), pressed(.34, .80), pressed(.56, .94), pressed(.80, 1)]
    shape = skin(rings, groups=[1, 2] + [3] * 8, zipped=True)
    piece = kit.add(shape, "pad", wear=0)
    # Lit by the strip: bright and cold right under it, gone at the bottom of the hollow.
    reach = np.linalg.norm(between(1) - edge, axis=1)
    loop = np.column_stack([edge[:, :2], reach])

    def lamp(p):
        """1 right under the strip, 0 where the hollow begins."""
        d = np.linalg.norm(p[:, None, :2] - loop[None, :, :2], axis=2)
        k = d.argmin(1)
        return np.clip(1 - d[np.arange(len(p)), k] / loop[k, 2], 0, 1)
    z = lambda p: p[:, 2]
    surface.tint(piece, 0x2F434F, local(kit, lambda p: np.ones(len(p))), .9)
    surface.tint(piece, 0xC4E2EE, local(kit, lambda p: lamp(p) ** 2 * (z(p) > .08)), .9)
    surface.tint(piece, 0x04080B, local(kit, lambda p: np.clip((.11 - z(p)) / .26, 0, 1) ** .65), .97)
    # The far wall of a dent catches the light from above, the near one lies in shadow.
    down = np.array(kit.matrix.to_3x3())[:, 1]

    def dent(c):
        k = np.clip(c.n @ down, 0, 1) * np.clip((.10 - inner(c.p)) / .08, 0, 1)
        c.color = c.color + k[:, None] * np.array([.030, .052, .066])
    inner = local(kit, z)
    piece.effects.append(dent)
    return Surface(shape), piece


def hardware(kit, rings):
    """Bands, lifting pins, chain lugs, couplings and the service spine on the back."""
    for y in BANDS:
        line = band_line(rings, y)
        kit.add(strap_over(line, y, BAND_W, .035), "petrol")
        x = line[0][0]
        # Latch on the right: a steel hook plate on a cast block.
        kit.plate(rect(.11, .18, .02), .15, finish="petrol", at=(x + .045, y, .05))
        kit.sweep(round_bar(.016, n=6), [(x + .075, y - .055, .18), (x + .075, y - .055, .235), (x + .075, y + .055, .235), (x + .075, y + .055, .18)],
                  .02, finish="steel")
        # Hinge bracket on the left: two cheeks that carry the pin.
        for s in (-1, 1):
            cheek = outline([(-.50, -.10), (-.50, .10), (HINGE[0] + .02, HINGE[1] + .055, .04), (HINGE[0] - .055, HINGE[1] + .03, .04),
                             (HINGE[0] - .05, HINGE[1] - .05, .04), (-.60, -.14)])
            kit.plate(cheek, .03, finish="petrol", at=(0, y + s * .06 + .015, 0), turn=(90, 0, 0))
        kit.drum(.028, .19, finish="steel", at=(HINGE[0], y, HINGE[1]), turn=(90, 0, 0), n=10)
    for s in (-1, 1):
        side = (0, s * 90, 0)
        kit.lathe([(0, 0), (.185, 0), (.165, .07), (.115, .115), (.115, .185), (0, .185)], 18, r=0, finish="petrol",
                  at=(s * .555, PIN_Y, PIN_Z), turn=side)
        kit.lathe([(0, 0), (.07, 0), (.07, .34), (0, .34)], 14, finish="steel", at=(s * .58, PIN_Y, PIN_Z), turn=side, wear=1)
        # Chain lug: an eye plate running back into the shell.
        eye = outline([(-.92, -.06), (-.92, -.34), (-1.22, -.385, .05), (-1.375, -.36, .06), (-1.375, -.24, .06), (-1.25, -.20, .05)])
        stand = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
        kit.plate(eye, .045, holes=[(-1.30, -.30, .034)], finish="steel", at=(s * .45 - .0225, 0, 0), turn=stand, wear=.9)
    # Coolant and air couplings at the foot, turned the way the hoses have to go.
    for at, out in zip(COUPLINGS, HOSE_OUT):
        kit.lathe([(0, 0), (.12, 0), (.11, .13), (.08, .145), (.08, .20), (0, .20)], 14, finish="petrol",
                  at=at, turn=along((0, 0, 0), out))
    # Spine: one duct over the crown and down the whole back.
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
    inner = [o.ring(.395, .16, .62), o.ring(.35, .16, .10), o.ring(.247, .12), o.ring(.247, .062), o.ring(.262, .05)]
    body = skin(inner + high, groups=[1, 1, 2, 3, 4, 5, 5, 5, 5], soft_caps=True)
    kit.add(body, "ceramic", wear=.4)
    # The inside lies in shade, so it never competes with the pod: one dark lining, a dim window.
    lining = skin([o.ring(.365, .17, .62), o.ring(.355, .17, .33), o.ring(.32, .165, .10), o.ring(.232, .128), o.ring(.232, .086), o.ring(.30, .086), o.ring(.41, .20, .40)],
                  groups=[1, 1, 1, 2, 3, 4], soft_caps=True)
    kit.add(lining, "rubber", wear=0)
    under, top = Surface(lining, -1), Surface(body)
    for base, flip, glass in ((under, True, "petrol"), (top, False, "frost")):
        lay = lambda p, h: np.column_stack([p, base.z(p, h)])[::-1 if flip else 1]
        n = 24
        kit.add(skin([lay(window_outline(.04, n), -.03), lay(window_outline(.036, n), .03),
                      lay(window_outline(-.012, n), .036), lay(window_outline(-.022, n), .004)], groups=[1, 2, 3]), "hose" if flip else "petrol", wear=0)
        pane = window_outline(-.01, n)
        mid = pane.mean(0)
        kit.add(skin([lay(pane, -.01), lay(pane, .018), lay(mid + (pane - mid) * .6, .03)], groups=[1, 2], soft_caps=True), glass, wear=0)
    # Vacuum stiffeners on the inside of the raised lid.
    for y in (-.91, -.69, -.47, -.25, -.03):
        half = .26 if y < -.8 else .34
        underside = [(x, y, float(under.z([(x, y)], .014)[0])) for x in np.linspace(-half, half, 7)]
        kit.sweep(round_bar(.041, n=7), underside, finish="primer", chamfer=0)
    life_light(kit, top, False, 6)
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


def harness(kit, pad):
    """The two ends of webbing that show, as they fell when the soldier threw them off."""
    def strap(points, ups):
        kit.add(ribbon(points, .10, .018, up=ups), "webbing", wear=0)
        p = np.array(points, float)
        buckle(kit, p[-1], p[-1] - p[-2], ups[-1], .16)
    z, right = (0, 0, 1), (1, 0, .35)
    # Right shoulder: flung over the rim, hanging outside. The only thing that crosses the ring.
    strap([(.42, .33, .12), (.47, .325, .185), (.55, .31, .238), (.63, .285, .245), (.70, .23, .17), (.735, .13, .0), (.745, .0, -.19), (.74, -.12, -.36)],
          [(-.4, 0, 1), (-.4, 0, 1), z, (.3, 0, 1), (.9, 0, .6), right, right, right])
    # Waist: slack along the left bolster.
    run = np.array([(-.36, .09), (-.34, .0), (-.325, -.12), (-.315, -.27), (-.31, -.42)])
    strap(np.column_stack([run, pad.z(run, .014) + [-.02, .006, .012, .004, .012]]), [(.25, 0, 1)] * 5)
    # The slot in the padding it comes out of.
    kit.plate(rect(.15, .05, .015), .05, finish="petrol", at=(-.36, .10, float(pad.z([(-.36, .10)])[0]) - .02), turn=(0, 14, 10), wear=0)


def tape(kit, o, torn):
    """One strip of white cloth tape held the lid down at the right shoulder. Opening the pod tore it in two.

    `torn` lists (distance outward from the edge, height) along the strip, with the side it shows.
    """
    side = o.ring(0)
    k = int(np.argmin(np.linalg.norm(side[:, :2] - [.60, 1.09], axis=1)))
    step = shapes._unit(side[(k + 1) % o.n] - side[k - 1])
    out = shapes._unit(np.array([step[1], -step[0], 0]) + step * .28)  # slightly crooked
    line = [side[k] + out * d + [0, 0, z] for d, z, _, _ in torn]
    kit.add(ribbon(line, .115, .014, [out * u + np.array([0, 0, v]) for _, _, u, v in torn], 2), "tape", wear=0)


# Flat over the pod's flange, the torn end hanging down its side.
TAPE_POD = ((-.115, .235, 0, 1), (-.06, .237, 0, 1), (-.01, .238, .2, 1), (.018, .21, 1, .5), (.028, .13, 1, 0), (.05, .05, 1, .1))
# Round the lid's free edge and loose across its dark lining.
TAPE_LID = ((.012, .33, 1, 0), (.014, .27, 1, -.3), (-.03, .226, 0, -1), (-.10, .22, 0, -1), (-.17, .27, 0, -1), (-.26, .31, 0, -1), (-.36, .30, .2, -1))


def hoses(kit):
    """Two heavy insulated hoses: out of the foot, a lazy belly, then down into the well's pipes."""
    m = Matrix.Translation(CENTRE) @ Matrix.Rotation(math.radians(TILT), 4, "X")
    for at, out, end in zip(COUPLINGS, HOSE_OUT, HOSE_ENDS):
        out = shapes._unit(out)
        a, d = np.array(m @ Vector(np.array(at) + out * .19)), np.array(m.to_3x3() @ Vector(out))
        e = np.array(end)
        b, c = a + d * .62, e + [0, -.03, .55]
        line = np.array([a * (1 - t) ** 3 + b * 3 * t * (1 - t) ** 2 + c * 3 * t * t * (1 - t) + e * t ** 3 for t in np.linspace(0, 1, 16)])
        line[0] -= d * .03
        with kit.collect() as made:
            kit.add(shapes._tube(line, [.071] * len(line), 10), "hose", wear=0)
            for i in (1, 3, 5, 12):
                kit.lathe([(0, -.027), (.09, -.027), (.092, .026), (0, .026)], 10, r=0,
                          finish="enamel", at=line[i], turn=along((0, 0, 0), line[i+1] - line[i-1]))
            # Quarter-turn release with a broad leather pull tab.
            with kit.placed(along(a, a + d)):
                kit.lathe([(0, -.11), (.144, -.11), (.139, -.04), (.105, .02), (0, .02)],
                          10, r=0, finish="leather")
                kit.plate(rect(.27, .075, .018), .075, finish="leather", at=(.105, 0, -.097))
            for p, q in ((line[0], line[1]), (line[-1], line[-2])):  # crimped steel sleeves
                kit.lathe([(0, 0), (.08, 0), (.08, .09), (0, .09)], 10, r=0, finish="steel", at=p, turn=along((0, 0, 0), q - p))
        surface.frost(made, mask=lambda p, q=a: np.clip(1.1 - np.linalg.norm(p - q, axis=1) / .34, 0, .55), up_bias=.7)


def icicles(kit, rings):
    """A few, where meltwater ran down the cold foot. They hang straight down in the world."""
    for x, y, z, size in ((-.30, -1.31, -.16, .20), (-.05, -1.42, -.14, .27), (.06, -1.41, -.15, .15), (.33, -1.29, -.16, .17)):
        kit.lathe([(0, -.03), (.03, -.03), (.024, size * .35), (.011, size * .75), (0, size)], 7, r=0, finish="frost", at=(x, y, z), turn=along((0, 0, 0), DOWN))


def rescue_fittings(kit, pad):
    """Fold-out handles and the slack lap belt spilling over the foot-side grip."""
    for side in (-1, 1):
        for y in (-.21, -.62):
            kit.plate(rect(.20, .14, .032), .19, finish="petrol", at=(side * .611, y, .052))
        x = side * .76
        kit.sweep(round_bar(.041, n=8), [(side * .60, -.21, .19), (x, -.21, .30),
                  (x, -.62, .30), (side * .60, -.62, .19)], .076, chamfer=0, finish="ceramic")
        kit.drum(.059, .24, finish="hose", at=(x, -.414, .30), turn=(90, 0, 0), n=10)

    # The torn-away restraint has caught on the handle. The tail hangs free.
    strap = [(-.33, -.34, .095), (-.21, -.39, -.08), (-.06, -.46, -.15),
             (.14, -.48, -.10), (.33, -.53, .16), (.47, -.54, .31),
             (.71, -.56, .36), (.81, -.59, .345), (.87, -.69, .18), (.85, -.84, -.05)]
    kit.add(ribbon(strap, .136, .026, [(0, 0, 1)] * 7 + [(.7, 0, 1), (1, 0, .4), (1, 0, .05)]), "leather", wear=0)
    buckle(kit, strap[-1], (0, -.15, -.23), (1, 0, .05), .20)
    # Padded cross ribs can still be seen in the impression left by the legs.
    for y in (-.91, -.74, -.59, -.22, -.06, .10):
        pts = [(x, y + .14 * x * x) for x in np.linspace(-.205, .205, 9)]
        kit.add(ribbon(np.column_stack([pts, pad.z(pts, .015)]), .081, .058, per=1), "primer", wear=0)

    # The ice cracked away in two scallops when the right-hand latch went.
    for i, (x, y, r) in enumerate(((.56, -.73, .092), (.546, -.84, .075), (.51, -.94, .104),
                                    (.458, -1.05, .102), (.34, -1.24, .085), (.26, -1.32, .114),
                                    (.16, -1.36, .076), (-.06, -1.408, .07))):
        kit.lathe([(0, -.08), (r, -.035), (r * .90, .022), (r * .48, .054), (0, .063)],
                  6, r=0, finish="frost", at=(x, y, .245), turn=(0, 13 * (i % 3), 34 * i))
        if i in (0, 2, 4, 5):
            kit.lathe([(0, -.04), (.048, 0), (.027, .16), (0, .22 + i * .028)], 6, r=0,
                      finish="frost", at=(x + .055, y - .035, .237), turn=along((0, 0, 0), DOWN))


def open_pod(kit):
    o = Outlines(62)
    with kit.placed(at=CENTRE, turn=(TILT, 0, 0)):
        with kit.collect() as body:
            rings, shell = open_shell(kit, o)
            hardware(kit, rings)
        pad, inside = liner(kit)
        harness(kit, pad)
        rescue_fittings(kit, pad)
        strut(kit)
        tape(kit, o, TAPE_POD)
        icicles(kit, rings)
        with kit.placed(lid_matrix()):
            lid(kit, Outlines(48))
            tape(kit, o, TAPE_LID)
        # Cold air pools in the foot and spills over the flange there.
        foot = lambda p: np.clip((-.62 - p[:, 1]) / .55, 0, 1)
        surface.frost([p for p in body if p.finish == "ceramic"], mask=local(kit, lambda p: foot(p) * .95), up_bias=.3, amount=.85)
        surface.frost(inside, mask=local(kit, lambda p: foot(p) * np.clip((p[:, 2] + .02) / .12, 0, 1)), up_bias=.2, amount=.7)
    hoses(kit)


def build(kit):
    with kit.prototype("pod-closed"):
        closed_pod(kit)
    with kit.prototype("pod-closed-far"):
        closed_pod_far(kit)
    open_pod(kit)
