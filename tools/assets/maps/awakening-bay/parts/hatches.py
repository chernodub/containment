"""The four places where creatures come into the bay.

Each one was forced open from the other side: an air trunk under the deck, a floor drain, a
wall, and the deck plate beside the well. One kind of creature did all of it, and left the same dark
resin everywhere: smooth, low, built up in layers, pulled into ribs where it grips steel.

How the holes work: the deck is a closed surface, so nothing here goes below it. The camera
always looks north and down at 54 degrees, so a point `d` metres down a shaft is seen 0.73 d
further south on the deck. Each "inside" is a real shaft drawn onto the deck that way, as a
relief a few centimetres high that sinks to black. The near wall of a shaft is never seen, and
a raised rim hides where the drawing ends.

World space: X east, Y north, Z up, deck at 0.
"""

import math

import numpy as np

from kit import shapes, surface
from kit.shapes import EDGE, MAIN, Face, Shape, outline, rect

SLIDE = math.cos(math.radians(54)) / math.sin(math.radians(54))  # how far south a metre of depth is seen
BLACK = np.array([0.0012, 0.0016, 0.0022])


# ------------------------------------------------------------------ building blocks

def relief(top, tris, base=-0.012):
    """A solid from its upper skin: upright sides at the border and a flat underside at `base`.

    `tris` run counter-clockwise seen from above.
    """
    top = np.asarray(top, float)
    used = np.unique(np.array(tris).ravel())
    index = np.full(len(top), -1)
    index[used] = np.arange(len(used))
    top, tris, n = top[used], index[np.array(tris)], len(used)
    low = np.column_stack([top[:, :2], np.full(n, base)])
    faces = [Face([list(map(int, t))], MAIN, 1) for t in tris]
    ways = {(int(a), int(b)) for t in tris for a, b in zip(t, np.roll(t, -1))}
    border = sorted((a, b) for a, b in ways if (b, a) not in ways)
    faces += [Face([[b, a, a + n, b + n]], MAIN, 1) for a, b in border]
    follow, loops = dict(border), []
    if len(follow) < len(border):     # the border touches itself: copy the upper skin instead of one flat face
        return Shape(np.concatenate([top, low]), faces + [Face([[int(i) + n for i in t[::-1]]], MAIN, 2) for t in tris])
    while follow:
        loop = [min(follow)]
        while loop[-1] in follow:
            loop.append(follow.pop(loop[-1]))
        loops.append(loop[:-1])
    area = lambda l: abs((top[l][:, 0] * np.roll(top[l][:, 1], -1) - top[l][:, 1] * np.roll(top[l][:, 0], -1)).sum())
    loops.sort(key=area, reverse=True)
    faces.append(Face([[i + n for i in l[::-1]] for l in loops]))
    return Shape(np.concatenate([top, low]), faces)


def sheet(grid, thick, smooth=None):
    """A bent plate. `grid` holds points by row and column; the plate grows away from their normal.

    The far side takes the `detail` finish, so paint and bare metal can differ. Torn edges wear.
    `smooth` is the same plate before it was torn: a steadier guide for which way its faces look.
    """
    g = np.asarray(grid, float)
    m, k = g.shape[:2]
    guide = g if smooth is None else np.asarray(smooth, float)
    nrm = np.cross(np.gradient(guide, axis=0), np.gradient(guide, axis=1))
    nrm /= np.maximum(np.linalg.norm(nrm, axis=2), 1e-9)[..., None]
    at = lambda i, j, s: (i * k + j) + s * m * k
    faces = []
    for i in range(m - 1):
        for j in range(k - 1):
            a, b, c, d = (i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)
            for t in ((a, b, c), (a, c, d)):
                faces.append(Face([[at(*p, 0) for p in t]], MAIN, 1))
                faces.append(Face([[at(*p, 1) for p in t[::-1]]], MAIN, 2, 1))
    ring = [(i, 0) for i in range(m)] + [(m - 1, j) for j in range(1, k)] + [(i, k - 1) for i in range(m - 2, -1, -1)] + [(0, j) for j in range(k - 2, 0, -1)]
    for p, q in zip(ring, ring[1:] + ring[:1]):
        faces.append(Face([[at(*q, 0), at(*p, 0), at(*p, 1), at(*q, 1)]], EDGE, 0, 1))
    return Shape(np.concatenate([g.reshape(-1, 3), (g - nrm * thick).reshape(-1, 3)]), faces)


def flesh(lines, x, y, melt=0.035):
    """How deep inside the resin a point is, in metres, negative outside. `lines` are (x, y, half width)."""
    total = 0
    for line in lines:
        for (x0, y0, r0), (x1, y1, r1) in zip(line, line[1:]):
            t = np.clip(((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1)
            gap = np.hypot(x - x0 - t * (x1 - x0), y - y0 - t * (y1 - y0)) - (r0 + t * (r1 - r0))
            total = total + np.exp(np.clip(-gap / melt, -60, 60))
    return melt * np.log(np.maximum(total, 1e-26))


def resin(kit, lines, ground=lambda x, y: 0 * x, cell=0.07, thick=0.045, ribs=None):
    """A low skin of resin with a wet rounded edge, lying on `ground(x, y)`.

    The outline is cut exactly where the resin ends, so it runs smooth. `ribs(x, y)` adds height.
    """
    pts = np.array([p for l in lines for p in l])
    r = pts[:, 2].max() + 0.1
    xs = np.arange(pts[:, 0].min() - r, pts[:, 0].max() + r + cell, cell)
    ys = np.arange(pts[:, 1].min() - r, pts[:, 1].max() + r + cell, cell)
    x, y = np.meshgrid(xs, ys, indexing="ij")
    f = flesh(lines, x, y)
    # Points close to the edge move onto it, or they would leave slivers behind.
    h = 1e-3
    gx, gy = (flesh(lines, x + h, y) - f) / h, (flesh(lines, x, y + h) - f) / h
    near = np.abs(f) < 0.3 * cell
    s = np.where(near, f / np.maximum(gx ** 2 + gy ** 2, 0.4), 0)
    x, y = x - s * gx, y - s * gy
    f = np.where(near, 0.0, f)
    verts, f = list(np.stack([x.ravel(), y.ravel()], 1)), list(f.ravel())
    n, cuts, tris = len(ys), {}, []

    def edge(a, b):
        if f[a] == 0:
            return a
        k = (min(a, b), max(a, b))
        if k not in cuts:
            t = f[a] / (f[a] - f[b])
            cuts[k] = len(verts)
            verts.append(verts[a] + (verts[b] - verts[a]) * t)
        return cuts[k]
    for i in range(len(xs) - 1):
        for j in range(n - 1):
            a, b, c, d = i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1
            for t in (((a, b, c), (a, c, d)) if (i + j) % 2 else ((a, b, d), (b, c, d))):
                if max(f[p] for p in t) <= 0:
                    continue
                poly = []
                for p, q in zip(t, t[1:] + t[:1]):
                    if f[p] >= 0:
                        poly.append(p)
                    if (f[p] >= 0) != (f[q] >= 0):
                        poly.append(edge(p, q) if f[p] >= 0 else edge(q, p))
                poly = list(dict.fromkeys(poly))
                tris += [(poly[0], poly[m], poly[m + 1]) for m in range(1, len(poly) - 1)]
    v = np.array(verts)
    deep = np.clip(flesh(lines, v[:, 0], v[:, 1]), 0, None)
    round_ = np.sqrt(1 - (1 - np.clip(deep / 0.08, 0, 1)) ** 2)
    z = 0.014 + thick * round_ + 0.22 * np.clip(deep - 0.05, 0, 0.2)
    if ribs is not None:
        z = z + ribs(v[:, 0], v[:, 1]) * round_
    skin = kit.add(relief(np.column_stack([v, ground(v[:, 0], v[:, 1]) + z]), tris), finish="resin", wear=0)
    surface.tint(skin, 0x6E4A40, lambda p: 0.30 + 0.5 * surface.noise(p, 3, 7))  # cloudy, like old varnish
    return skin


def strand(kit, points, radii, n=6):
    """One pulled rope of resin, thick where it grips and thin where it hangs."""
    route = shapes._catmull(np.column_stack([points, radii]), 2)
    piece = kit.add(shapes._tube(route[:, :3], route[:, 3], n), finish="resin", wear=0)
    surface.tint(piece, 0x6E4A40, lambda p: 0.30 + 0.5 * surface.noise(p, 3, 7))
    return piece


# ------------------------------------------------------------------ deck torn open from below

RIM = 0.08             # height of a torn edge. The game's glow lies at 0.06, so it stays inside


class Tear:
    """A hole torn in the deck plate: its ragged edge, the swollen deck round it, the shaft inside."""

    def __init__(self, x, y, wide, deep, ragged, swelling):
        self.x, self.y, self.wide, self.deep, self.ragged = x, y, wide, deep, ragged
        self.swelling = swelling        # how far out the deck is pushed up, by direction in degrees

    def mouth(self, a):
        """Distance from the middle to the torn edge in the direction `a` (degrees)."""
        q = np.radians(a)
        r = self.wide * self.deep / np.sqrt((self.deep * np.cos(q)) ** 2 + (self.wide * np.sin(q)) ** 2)
        return r + sum(size * np.sin(times * q + shift) for size, times, shift in self.ragged)

    def around(self, a, out, z):
        """A point beside the mouth: direction, distance outside its edge, height."""
        r = self.mouth(a) + out
        return np.stack([self.x + r * np.cos(np.radians(a)), self.y + r * np.sin(np.radians(a)), z + 0 * r], -1)

    def bulge(self, x, y):
        """Height of the swollen deck, falling away inside the mouth."""
        dx, dy = x - self.x, y - self.y
        a = np.degrees(np.arctan2(dy, dx))
        out = np.hypot(dx, dy) - self.mouth(a)
        return np.where(out > 0, RIM * np.clip(1 - out / self.swelling(a), 0, 1) ** 1.5, RIM - 0.4 * np.clip(-out, 0, 0.12))

    def edge(self, kit, step):
        """The swollen deck with the broken edge of the plate."""
        angles = np.arange(0, 360, step)
        wide = self.swelling(angles)
        rings = [self.around(angles, *q) for q in ((-0.03, -0.012), (-0.012, RIM - 0.01), (0.015, RIM), (0.35 * wide, 0.5 * RIM), (0.7 * wide, 0.14 * RIM), (wide, -0.012))]
        n, m = len(angles), len(rings)
        faces = []
        for i in range(m):
            for j in range(n):
                k, l = (i + 1) % m, (j + 1) % n
                faces.append(Face([[i * n + j, k * n + j, k * n + l, i * n + l]], EDGE if i in (0, 1) else MAIN, 1 if i < m - 1 else 2))
        kit.add(Shape(np.concatenate(rings), faces), finish="primer", wear=1.0)

    def shaft(self, kit, ribs, columns=15, thick=0.085, light=1.0):
        """The inside, seen down through the tear: ribbed steel, then nothing. `ribs` are their depths."""
        bright = light
        edge = self.around(np.linspace(0, 360, 181), 0.03, 0)[:, :2]
        up, down = edge[:91][::-1], edge[90:]       # the far edge and the near edge, both west to east
        xs = np.linspace(up[0, 0] + 0.02, up[-1, 0] - 0.02, columns)
        far, near = (np.interp(xs, *l[np.argsort(l[:, 0])].T) for l in (up, down))
        rows = [0, 0.05] + [d + s for d in ribs for s in (0, 0.02, thick - 0.01, thick + 0.01)] + [ribs[-1] + 0.22, ribs[-1] + 0.4, ribs[-1] + 0.8]
        verts, ids = [], np.zeros((len(rows), len(xs)), int)
        for j, x in enumerate(xs):
            ended = None
            for i, d in enumerate(rows):
                y = far[j] - d * SLIDE
                if ended is None:
                    verts.append((x, max(y, near[j]), 0.034 - 0.016 * min(d, 1.2) + 0.012 * any(0.01 < d - q < thick - 0.005 for q in ribs)))
                    ids[i, j] = len(verts) - 1
                    if y <= near[j] + 0.004 or i == len(rows) - 1:
                        ended = ids[i, j]
                else:
                    ids[i, j] = ended
        tris = []
        for i in range(len(rows) - 1):
            for j in range(len(xs) - 1):
                a, b, c, d = ids[i, j], ids[i + 1, j], ids[i + 1, j + 1], ids[i, j + 1]
                tris += [t for t in ((a, b, c), (a, c, d)) if len(set(t)) == 3]
        skin = kit.add(relief(verts, tris), finish="primer", wear=0)
        black = ribs[-1] + 0.32

        def paint(c):
            d = (np.interp(c.p[:, 0], xs, far) - c.p[:, 1]) / SLIDE
            light = np.interp(d / black, [0, 0.04, 0.16, 0.4, 0.72, 1.0], [0.60, 0.42, 0.30, 0.12, 0.025, 0.0])
            rib = np.zeros(len(d))
            for q in ribs:
                rib = np.where((d > q + 0.01) & (d < q + thick), 1.0, np.where((d >= q + thick) & (d < q + thick + 0.03), -0.8, rib))
            # The far side of a shaft catches more light than its flanks.
            flank = 1 - 0.75 * np.clip(np.abs(c.p[:, 0] - self.x) / (self.wide + 0.02), 0, 1) ** 2
            c.color = BLACK + c.color * (bright * light * (1 + 1.5 * rib) * flank)[:, None]
        skin.effects.append(paint)

    def petal(self, kit, name, middle, half, tall, back):
        """One tongue of deck plate: it rises at the edge of the mouth and curls back outward.

        `middle` and `half` are directions in degrees, `tall` its height, `back` how far the tip rolls out.
        """
        rng = kit.random(f"petal {name}")
        reach = min(0.22, float(self.swelling(middle)) * 0.8)
        path = [(reach, -0.004), (0.05, 0.6 * RIM), (-0.02, max(0.48 * tall, 0.9 * RIM)), (0.01, 0.86 * tall), (0.5 * back, tall), (back, 0.80 * tall)]
        path = shapes._catmull(path, 2)
        us = np.linspace(-1, 1, 5)
        torn = [rng.uniform(-0.12, 0.0) - 0.14 * u * u for u in us]
        n = len(path)

        def grid(torn):
            rows = []
            for i in range(n):
                t = i / (n - 1)
                wide = half * np.interp(t, [0, 0.35, 1], [1.15, 1.0, 0.40])
                at = [t * (1 + short) * (n - 1) for short in torn]
                rows.append([self.around(middle + u * wide, *(np.interp(s, np.arange(n), path[:, k]) for k in (0, 1))) - [0, 0, 0.08 * tall * u * u * t]
                             for u, s in zip(us, at)])
            return np.array(rows)[:, ::-1]
        piece = kit.add(sheet(grid(torn), min(0.02, 0.17 * tall), grid([np.mean(torn)] * 5)), finish="primer", detail="ceramic", wear=0.3)
        # The underside never saw paint. It is grey, and darkest low down where it was torn.
        surface.tint(piece, 0x2A3338, lambda p: np.interp(p[:, 2], [0.02, tall], [0.75, 0.25]))


# ------------------------------------------------------------------ burst duct

def burst_duct(kit):
    """The air trunk dives into the deck just west of here and runs on below the plate."""
    # Little swelling in the west, where the trunk's flange holds the deck down.
    tear = Tear(6.17, -6.47, 0.66, 0.61, [(0.022, 5, 0.6), (0.014, 9, 2)],
                lambda a: 0.12 + 0.22 * np.clip((np.abs(np.asarray(a) % 360 - 180) - 30) / 60, 0, 1))
    tear.shaft(kit, [0.20, 0.42, 0.66, 0.93])
    tear.edge(kit, 12.0)
    for k, shape in enumerate([(101, 33, 0.28, 0.24), (42, 27, 0.22, 0.28), (-10, 25, 0.15, 0.22), (150, 18, 0.20, 0.17), (-58, 24, 0.12, 0.20)]):
        tear.petal(kit, k, *shape)
    x, y = tear.x, tear.y
    # Up out of the throat, over the low edge in the south, and out where they ran.
    resin(kit, [
        [(x - 0.34, y - 0.06, 0.06), (x - 0.33, y - 0.34, 0.08), (x - 0.27, y - 0.66, 0.11), (x - 0.30, y - 0.96, 0.075), (x - 0.24, y - 1.14, 0.06)],
        [(x - 0.05, y - 0.28, 0.055), (x - 0.04, y - 0.50, 0.07), (x - 0.02, y - 0.72, 0.095), (x + 0.03, y - 0.90, 0.075)],
        [(x - 0.54, y - 0.20, 0.055), (x - 0.53, y - 0.46, 0.065), (x - 0.50, y - 0.70, 0.08)],
        [(x - 0.50, y - 0.62, 0.06), (x - 0.25, y - 0.70, 0.085), (x, y - 0.68, 0.06)],
    ], tear.bulge, cell=0.062)
    # Ropes that grip the torn plate and run down into the dark.
    for a, side, r in ((118, -0.05, 0.034), (68, 0.06, 0.028)):
        (x0, y0, _), (x1, y1, _) = tear.around(a, 0.09, 0), tear.around(a, -0.02, 0)
        strand(kit, [(x0, y0, 0.16), (x1, y1, 0.17), (x1 + side, y1 - 0.12, 0.05), (x1 + 1.6 * side, y1 - 0.36, 0.025)], [0.5 * r, 1.5 * r, r, 0.8 * r])


# ------------------------------------------------------------------ thaw drain

DRAIN = (16.88, -31.41)
CURB = 0.07            # height of the cast frame round the drain


def drain_ground(x, y):
    """Height of the sump drawing, the frame and the deck beside it."""
    out = np.maximum(np.abs(x - DRAIN[0]) - 0.64, np.abs(y - DRAIN[1]) - 0.49)
    return np.interp(out, [-0.04, 0.0, 0.12, 0.17], [0.022, CURB, CURB, 0.0])


def sump(kit):
    """A steel basin that slopes to its outlet, seen down through the frame."""
    with kit.placed(at=(*DRAIN, 0)):
        wall = 0.78 * SLIDE            # how much of the picture the far wall takes up
        rows = [(0.50, 0.66, 0.0), (0.50 - 0.45 * wall, 0.58, 0.45), (0.50 - 0.55 * wall, 0.565, 0.55), (0.50 - wall, 0.48, 1.0)]
        rows += [(0.50 - wall - t * (1.0 - wall), 0.48 - 0.07 * t, 1.0 + t) for t in (0.2, 0.4, 0.6, 0.8, 1.0)]
        inner = np.linspace(-1, 1, 11)
        verts, tris, n = [], [], len(inner) + 2
        for y, half, d in rows:
            z = 0.034 - 0.010 * d
            verts += [(-0.67, y, 0.036)] + [(u * half, y, z + 0.004 * (0.4 < d < 0.5)) for u in inner] + [(0.67, y, 0.036)]
        for i in range(len(rows) - 1):
            for j in range(n - 1):
                a, b, c, d = i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1
                tris += [(a, b, c), (a, c, d)] if j < n / 2 else [(a, b, d), (b, c, d)]
        skin = kit.add(relief(verts, tris), finish="primer", wear=0)

        def paint(c):
            x, y = c.p[:, 0] - DRAIN[0], 0.50 - (c.p[:, 1] - DRAIN[1])
            side = np.clip((np.abs(x) - 0.40) / 0.27, 0, 1)
            north = np.interp(y, [0, 0.22, 0.26, 0.30, wall, wall + 0.01], [0.95, 0.55, 0.80, 0.34, 0.10, 0.10])
            basin = np.interp(np.hypot(x - 0.10, (y - 0.78) * 1.2), [0.22, 0.5, 0.75], [0.012, 0.045, 0.09])
            light = np.where(y < wall, north, basin) * (1 - 0.75 * side * (x > 0)) * (1 - 0.45 * side)
            c.color = BLACK + c.color * light[:, None]
        skin.effects.append(paint)

        # The outlet: its collar is torn out of round, and beyond it there is only dark.
        lie = shapes.Matrix(((1.15, 0, 0), (0, 0.80, 0), (0, 0, 1)))
        hole = kit.lathe([(0, -0.01), (0.20, -0.01), (0.20, 0.024), (0, 0.024)], sides=18, finish="rubber", wear=0, at=(0.10, -0.28, 0), turn=lie)
        surface.tint(hole, 0x020304, lambda p: 1 + 0 * p[:, 0])
        kit.lathe([(0.19, -0.01), (0.262, -0.01), (0.25, 0.018), (0.195, 0.03)], sides=18, finish="primer", wear=0, r=0, at=(0.10, -0.28, 0), turn=lie)
        breath(kit, (0.10, -0.265), 0.14, 0.09, 0.032)

        # Cast frame, let into the deck.
        kit.sweep(outline([(-0.02, -0.02), (-0.02, CURB - 0.015), (0.0, CURB), (0.10, CURB), (0.125, 0.03), (0.16, 0.022), (0.16, -0.02)], 0),
                  [(0.65, -0.50, 0), (-0.65, -0.50, 0), (-0.65, 0.50, 0), (0.65, 0.50, 0)][::-1], closed=True, finish="primer", wear=0.9)


def breath(kit, at, wide, deep, z):
    """A sliver of dull light far down, on the far side of a dark hole."""
    a = np.radians(np.linspace(200, 340, 9)[::-1])
    out = np.column_stack([at[0] + wide * np.cos(a), at[1] - deep * np.sin(a)])
    inside = np.column_stack([at[0] + wide * 0.92 * np.cos(a), at[1] - deep * 0.72 * np.sin(a) - 0.0])
    n = len(a)
    verts = np.column_stack([np.concatenate([out, inside]), np.full(2 * n, z)])
    tris = []
    for i in range(n - 1):
        for t in ((i, i + 1, n + i + 1), (i, n + i + 1, n + i)):
            p, q, r = verts[list(t)][:, :2]
            tris.append(t if (q - p)[0] * (r - p)[1] - (q - p)[1] * (r - p)[0] > 0 else t[::-1])
    kit.add(relief(verts, tris, z - 0.012), finish="brood", wear=0)


def grate(kit):
    """The cast grate, shoved aside. One end lies on the deck, the other hangs over the hole."""
    long, wide, thick = 1.34, 1.06, 0.075
    tilt = shapes.Matrix.Rotation(math.radians(17), 4, "Z") @ shapes.Matrix.Rotation(math.radians(-6.5), 4, "Y")
    with kit.placed(at=(16.22, -31.60, 0.082), turn=tilt):
        kit.plate(rect(long, wide, 0.07), thick, holes=[rect(long - 0.22, wide - 0.22, 0.04)], edge=0.014, finish="primer", wear=0.9)
        for k in range(6):
            x = (k - 2.5) * 0.178
            y = wide / 2 - 0.09
            bend = {4: (0.07, 0.10), 5: (-0.035, 0.0), 3: (-0.085, 0.02)}.get(k, (0, 0))
            path = [(x, -y, 0.036), (x + 0.2 * bend[0], -0.6 * y, 0.036 + 0.25 * bend[1]), (x + bend[0], 0.02, 0.036 + bend[1]), (x + 0.25 * bend[0], 0.6 * y, 0.036 + 0.25 * bend[1]), (x, y, 0.036)]
            path = shapes._catmull(path, 2) if any(bend) else [path[0], path[-1]]
            kit.sweep(outline([(-0.032, -0.028), (0.032, -0.028), (0.026, 0.028), (-0.026, 0.028)], 0), path, 0.3, finish="primer", wear=0.9)


def thaw_drain(kit):
    sump(kit)
    with kit.collect() as loose:
        grate(kit)
    surface.tint(loose, 0xB0C7CA, lambda p: .64 + .26 * np.sin(6 * p[:, 0]))
    x, y = DRAIN
    # Sump inspection lamp, recessed in the north lip. Its spill catches
    # the loose grate even with the overhead gantry switched off.
    kit.plate(rect(.71, .141, .041), .109, at=(x - .255, y + .57, -.012), finish="rubber")
    kit.plate(rect(.55, .077, .026), .048, at=(x - .255, y + .57, .071), finish="life")
    resin(kit, [
        [(x + 0.38, y - 0.14, 0.055), (x + 0.46, y + 0.12, 0.065), (x + 0.56, y + 0.40, 0.085), (x + 0.64, y + 0.62, 0.11), (x + 0.58, y + 0.84, 0.085), (x + 0.48, y + 1.00, 0.06)],
        [(x + 0.62, y - 0.20, 0.055), (x + 0.68, y + 0.10, 0.06), (x + 0.76, y + 0.40, 0.085), (x + 0.82, y + 0.64, 0.075)],
        [(x + 0.25, y + 0.34, 0.055), (x + 0.30, y + 0.46, 0.065), (x + 0.36, y + 0.62, 0.075), (x + 0.30, y + 0.76, 0.05)],
        [(x + 0.34, y + 0.60, 0.06), (x + 0.62, y + 0.60, 0.08)],
    ], drain_ground, cell=0.066)


# ------------------------------------------------------------------ stitched cut

WALL_X = 40.0
CUT_SOUTH, CUT_NORTH = -25.01, -23.11      # the piece of wall this part stands in for
LAYERS = [(0.0, 0.06, 1.0, "wall"), (0.05, 0.27, 0.91, "pad"), (0.25, 0.36, 0.70, "hull"), (0.34, 0.41, 1.0, "dark")]


def lips(z):
    """Y of the cut's two edges at a height. It slants from the floor up to the south, and gapes widest at the top."""
    z = np.asarray(z, float)
    wave = 0.025 * np.sin(6 * z)
    return -24.16 - 0.52 * z + wave, -23.62 - 0.10 * z + wave


def wall_piece(kit):
    """The wall's own layers, ending at the cut: inner panel, quilt, frame skin, outer skin."""
    made = []
    for x0, x1, top, finish in LAYERS:
        zs = np.linspace(0, top, 5)
        south, north = lips(zs)
        back = 0.03 if finish == "pad" else 0.0     # the quilt has shrunk back from the blade
        for points in ([(CUT_SOUTH, 0)] + [(y - back, z) for y, z in zip(south, zs)] + [(CUT_SOUTH, top)],
                       [(y + back, z) for y, z in zip(north, zs)] + [(CUT_NORTH, top), (CUT_NORTH, 0)]):
            made.append(kit.sweep(outline(points, 0), [(WALL_X + x0, 0, 0), (WALL_X + x1, 0, 0)], chamfer=0, finish=finish, wear=0, cut=0.3))
    surface.tint([p for p in made if p.finish in ("pad", "wall")], 0x020304, lambda p: 0.8 * (p[:, 2] > 0.80) * (p[:, 0] > WALL_X + 0.01))
    # Deep in the gap the layers sink into the dark.
    surface.tint(made, 0x050304, lambda p: np.interp(p[:, 2], [0.1, 0.85], [0.97, 0.35]) * (p[:, 0] > WALL_X + 0.01) * (p[:, 1] > CUT_SOUTH + 0.01) * (p[:, 1] < CUT_NORTH - 0.01))
    # The hand rail and the skirting of the hall run on from both sides and end where the panel was peeled.
    for a, b in ((CUT_SOUTH, float(lips(0.8)[0]) - 0.10), (float(lips(0.8)[1]) + 0.16, CUT_NORTH)):
        kit.sweep(outline([(0.02, 0.74), (-0.05, 0.76), (-0.05, 0.88), (0.02, 0.90)], 0), [(WALL_X, b, 0), (WALL_X, a, 0)], chamfer=0, finish="leather", wear=0)
    for a, b in ((CUT_SOUTH, float(lips(0)[0]) - 0.20), (float(lips(0)[1]) + 0.20, CUT_NORTH)):
        kit.sweep(outline([(-0.025, 0.0), (0.02, 0.0), (0.02, 0.13), (-0.025, 0.13)], 0), [(WALL_X, b, 0), (WALL_X, a, 0)], chamfer=0, finish="leather", wear=0)
    # What lies behind the cut is never lit.
    dark = [kit.plate(rect(0.46, 1.3, 0), 0.02, edge=0, finish="rubber", wear=0, at=(WALL_X + 0.24, -23.98, -0.005)),
            kit.sweep(outline([(-24.40, 0), (-23.50, 0), (-23.60, 0.60), (-24.62, 0.60)], 0), [(WALL_X + 0.415, 0, 0), (WALL_X + 0.45, 0, 0)], chamfer=0, finish="rubber", wear=0)]
    surface.tint(dark, 0x030203, lambda p: 1 + 0 * p[:, 0])


def flap(kit, side, bow):
    """The inner panel along one edge of the cut, pushed out into the room and rolled back on itself."""
    zs = np.linspace(0.0, 1.0, 7)
    roll = shapes._catmull([(0.30, 0.008), (0.16, -0.015), (0.03, -0.09), (0.03, -0.17), (0.09, -0.215)], 2)   # (from the edge, out of the wall)
    grid = []
    for z in zs:
        y = lips(z)[side]
        size = bow * (0.45 + 0.55 * math.sin(math.pi * min(1, 0.25 + 0.75 * z))) * (1 + 0.12 * math.sin(9 * z + side))
        grid.append([(WALL_X + (out * size if out < 0 else out), y + (1 if side else -1) * along, z * 0.995 + 0.003) for along, out in roll])
    g = np.array(grid)
    piece = kit.add(sheet(g[:, ::-1] if side == 0 else g, 0.014), finish="cream", detail="primer", wear=0.5)
    surface.tint(piece, 0x3A2A28, lambda p: 0.55 * np.clip((WALL_X - 0.05 - p[:, 0]) / 0.15, 0, 1))


def stitched_cut(kit):
    wall_piece(kit)
    flap(kit, 0, 0.8)
    flap(kit, 1, 1.0)
    # The lacing. Each rope was drawn from one edge to the other; now both halves hang where they snapped.
    top = lambda side: float(lips(1.0)[side])
    n, t = top(1), top(0)
    for x, r, droop in ((40.03, 0.046, 0.22), (40.27, 0.040, 0.12)):      # over the top of the wall
        strand(kit, [(x + 0.03, n + 0.32, 0.97), (x + 0.01, n + 0.15, 1.02), (x, n - 0.04, 0.99), (x - 0.03, n - 0.24, 0.97 - droop), (x - 0.04, n - 0.34, 0.78 - droop)],
               [0.5 * r, 1.5 * r, 1.25 * r, 0.8 * r, 0.5 * r])
        strand(kit, [(x + 0.03, t - 0.24, 0.97), (x + 0.01, t - 0.09, 1.02), (x - 0.01, t + 0.06, 0.99), (x - 0.02, t + 0.17, 0.86)], [0.6 * r, 1.5 * r, 1.1 * r, 0.6 * r])
    for z, r in ((0.62, 0.044), (0.30, 0.048)):                            # across the face of the panel
        south, north = (float(v) for v in lips(z))
        strand(kit, [(39.97, south - 0.34, z + 0.06), (39.91, south - 0.17, z + 0.05), (39.78, south - 0.02, z + 0.02), (39.72, south + 0.10, z - 0.10), (39.72, south + 0.12, z - 0.22)],
               [0.5 * r, 1.5 * r, 1.2 * r, 0.8 * r, 0.6 * r])
        strand(kit, [(39.97, north + 0.36, z + 0.04), (39.90, north + 0.17, z + 0.06), (39.77, north, z + 0.02), (39.74, north - 0.16, z - 0.10)], [0.5 * r, 1.5 * r, 1.2 * r, 0.6 * r])
    # The tongue that ran out over the floor.
    resin(kit, [
        [(40.22, -23.86, 0.10), (39.95, -23.92, 0.15), (39.68, -24.04, 0.15), (39.48, -24.10, 0.14), (39.40, -24.09, 0.12)],
        [(40.00, -24.12, 0.08), (39.76, -24.34, 0.11), (39.66, -24.42, 0.10)],
        [(40.00, -23.72, 0.07), (39.76, -23.72, 0.10), (39.66, -23.69, 0.09)],
    ], lambda x, y: 0.10 * np.clip((x - 39.7) / 0.4, 0, 1), cell=0.068)
    kit.sweep(outline([(-23.96, 0.10), (-23.74, 0.10), (-23.78, 0.34), (-23.94, 0.26)], 0), [(WALL_X + 0.40, 0, 0), (WALL_X + 0.41, 0, 0)], chamfer=0, finish="brood", wear=0)


# ------------------------------------------------------------------ broken rail

def groove(kit, a, b, half=0.024):
    """A short gouge in the deck plate: a dark cut with a burr of bare metal thrown up on its far side."""
    a, b = np.array(a, float), np.array(b, float)
    d = (b - a) / np.linalg.norm(b - a)
    side = np.array([-d[1], d[0]]) * (1 if d[0] > 0 else -1)
    t = np.array([0.0, 0.45, 1.0])
    w = np.array([0.35, 1.0, 0.3])[:, None] * half
    mid = a + (b - a) * t[:, None]
    n = len(t)
    rows = [mid - side * w, mid + side * w * 0.5, mid + side * w * 1.25]
    tris = [q for r in range(2) for i in range(n - 1) for k in [r * n + i] for q in ((k, k + 1, k + n + 1), (k, k + n + 1, k + n))]
    if d[0] <= 0:
        tris = [q[::-1] for q in tris]
    cut = kit.add(relief(np.column_stack([np.concatenate(rows), np.repeat([0.009, 0.009, 0.014], n)]), tris), finish="primer", wear=0)

    def paint(c):
        away = (c.p[:, :2] - a) @ side
        c.color = np.where((away > 0.65 * half)[:, None], c.color * 1.1, c.color * 0.10)
    cut.effects.append(paint)


def broken_rail(kit):
    """Beside the place where the guard rail is torn, the deck plate was torn open too, from underneath."""
    tear = Tear(25.56, -10.74, 0.50, 0.42, [(0.030, 3, 1.9), (0.020, 7, 0.4)],
                lambda a: 0.13 + 0.09 * np.sin(np.radians(a)) ** 2)
    # A deck beam crosses a hand below the plate; under it there is nothing to see.
    tear.shaft(kit, [0.26, 0.56], columns=13, thick=0.13, light=0.32)
    tear.edge(kit, 15.0)
    for k, shape in enumerate([(112, 34, 0.25, 0.20), (52, 25, 0.17, 0.18), (-38, 28, 0.115, 0.16)]):
        tear.petal(kit, f"rail {k}", *shape)
    x, y = tear.x, tear.y
    # From the resin on the kerb into the hole, and over the plate's low edge.
    resin(kit, [
        [(x - 0.62, y - 0.40, 0.09), (x - 0.42, y - 0.30, 0.10), (x - 0.25, y - 0.18, 0.075)],
        [(x - 0.40, y - 0.36, 0.08), (x - 0.16, y - 0.50, 0.085), (x - 0.02, y - 0.57, 0.08)],
        [(x - 0.10, y - 0.48, 0.07), (x - 0.04, y - 0.30, 0.055)],
    ], tear.bulge, cell=0.066)
    # Where they pulled themselves out: three claws at a time, each pull ending at the torn edge.
    for (ax, ay), (bx, by), (gx, gy) in (((26.02, -11.28), (25.90, -11.13), (0.10, 0.045)), ((25.60, -11.66), (25.56, -11.45), (0.105, 0.0)), ((25.02, -10.26), (25.15, -10.36), (0.06, 0.085))):
        for claw in (-1, 0, 1):
            far = 1 - 0.22 * abs(claw)
            end = np.array([bx + gx * claw, by + gy * claw])
            groove(kit, end + (np.array([ax, ay]) - [bx, by]) * 1.15 * far, end)


def build(kit):
    burst_duct(kit)
    thaw_drain(kit)
    stitched_cut(kit)
    broken_rail(kit)
