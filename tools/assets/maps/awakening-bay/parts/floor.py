"""The deck of the bay: steel plates on the thaw side, soft matting in the recovery hall, and the
water barrier between them.

How it works: the whole floor is one net of triangles seen from above. Everything that has to show
as a line, such as a seam, a slot or the edge of a wheel track, is laid into the net first, and a
loose grid of points fills the space between. The net is then cut up by material. Neighbours share
their border points, so there is no crack anywhere. Heights and colors are worked out for each
point afterwards.

What it tells: pods are lifted over the kerb and set down in the middle of the lane, where the cold
they bring spreads as frost and runs off into a drain. A trolley takes each one to a cradle. Later
the passenger is wheeled east over the barrier, where the water stays behind, and goes on foot.

World space: X east, Y north, Z up, deck at 0.
"""

import math

import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

from kit import shapes, surface
from kit.shapes import MAIN, Face, Shape
from kit.surface import linear, noise

WALLS = [(7.5, -2.81), (26.88, -2.81), (26.88, -1.25), (29.06, -1.25), (29.06, -0.31), (34.69, -0.31), (34.69, -1.25), (40, -1.25),
         (40, -11.88), (41.56, -11.88), (41.56, -20), (40, -20), (40, -35.31), (26.88, -35.31), (26.88, -33.13), (8.44, -33.13),
         (1.56, -26.25), (1.56, -19.06), (0.31, -19.06), (0.31, -11.25), (1.56, -11.25), (1.56, -8.75)]
DOOR = (30.40, 33.35)                    # the doorway has a threshold of its own
WELL = (9.50, 24.69, -16.25, -9.06)      # outer edge of the kerb: west, east, south, north
TUCK = 0.05                              # how far the floor runs on under walls and kerb

# Barrier between the halves, from west to east: channel with its cover, then the cast lip.
COVER_W, COVER_E, LIP_E = 26.45, 26.80, 26.95
BAR_N, BAR_S = -2.81, -33.13
CROSSING = -19.3                         # where everyone steps over it

FRAME = 1.75                             # the hull's frames; plates are one wide and two long
COLUMNS = [17.10 + FRAME * k for k in range(-9, 6)]
DRAIN_X, DRAIN_N, DRAIN_S = 17.60, -22.00, -30.75          # between the two banks of cradles
KERB_DRAIN, KERB_W, KERB_E = -16.90, COLUMNS[6], COLUMNS[11]
HALF = 0.215                              # half the width of a drain cover
RAILS, RAIL_N, RAIL_S = (8.90, 25.31), -9.40, -27.30        # slots of the crane's floor rails
POD_X = 16.60                            # the crane's path

SHEET = (40.0 - LIP_E) / 5               # matting panels, five across the hall
BORDER = 0.32                            # strip of matting along the hall's walls

DECK, MAT, COVER, CAST = 0, 1, 2, 3
PLATE, MATTING = linear(0x606466), linear(0x6F6759)
ICE, BLACK = linear(0xB4C4CC), np.array([0.004, 0.005, 0.006])


# ------------------------------------------------------------------ plane geometry

def offset(loop, out):
    """The same closed line moved `out` metres outward (clockwise seen from above)."""
    p = np.array(loop, float)
    d = np.roll(p, -1, 0) - p
    d /= np.linalg.norm(d, axis=1)[:, None]
    n = np.column_stack([-d[:, 1], d[:, 0]])
    m = np.roll(n, 1, 0)
    return p + (n + m) * (out / (1 + (n * m).sum(1)))[:, None]


def box(x0, x1, y0, y1):
    return np.array([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], float)


def clipped(a, b, loop):
    """The parts of a line that lie inside a closed line."""
    a, b, d = np.array(a, float), np.array(b, float), np.subtract(b, a)
    cuts = [0.0, 1.0]
    for p, q in zip(loop, np.roll(loop, -1, 0)):
        e = q - p
        det = d[0] * e[1] - d[1] * e[0]
        if abs(det) > 1e-12:
            r = p - a
            t, u = (r[0] * e[1] - r[1] * e[0]) / det, (r[0] * d[1] - r[1] * d[0]) / det
            if 0 < t < 1 and -1e-9 <= u <= 1 + 1e-9:
                cuts.append(t)
    cuts = sorted(cuts)
    spans = [(s, t) for s, t in zip(cuts, cuts[1:]) if t - s > 1e-6]
    inside = shapes._inside(loop, np.array([a + d * (s + t) / 2 for s, t in spans]))
    return [(a + d * s, a + d * t) for (s, t), ok in zip(spans, inside) if ok]


def far(p, a, b):
    """Distance of points from straight pieces a-b, one column per piece."""
    d = b - a
    t = np.clip(((p[:, None] - a) * d).sum(2) / np.maximum((d * d).sum(1), 1e-12), 0, 1)
    return np.linalg.norm(p[:, None] - a - t[..., None] * d, axis=2)


def from_line(p, line):
    line = np.asarray(line, float)
    return far(p, line[:-1], line[1:]).min(1)


def curve(points, step=0.5):
    """A smooth line through a few points."""
    line = shapes._catmull(np.array(points, float), 8)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    at = np.linspace(0, s[-1], max(2, round(s[-1] / step) + 1))
    return np.column_stack([np.interp(at, s, line[:, i]) for i in range(2)])


def beside(line, d):
    """The same line, `d` metres to its left."""
    t = np.gradient(line, axis=0)
    t /= np.linalg.norm(t, axis=1)[:, None]
    return line + np.column_stack([-t[:, 1], t[:, 0]]) * d


# ------------------------------------------------------------------ the net

class Net:
    """Lines and points seen from above, and how deep the grooves among them are."""

    def __init__(self):
        self.points, self.edges, self.known = [], [], {}
        self.walls = []                  # straight pieces that the filling grid keeps away from
        self.grooves = []                # (a, b, half width, depth)

    def line(self, pts, closed=False, z=None, keep=True):
        first = len(self.points)
        self.points += [tuple(map(float, p[:2])) for p in pts]
        n = len(pts)
        if z is not None:
            self.known.update({first + i: z for i in range(n)})
        pairs = [(i, (i + 1) % n) for i in range(n if closed else n - 1)]
        self.edges += [(first + i, first + j) for i, j in pairs]
        if keep:
            self.walls += [(pts[i], pts[j]) for i, j in pairs]

    def run(self, a, b, step=1.17):
        n = max(1, math.ceil(math.dist(a, b) / step - 0.2))
        return [np.array(a) + np.subtract(b, a) * i / n for i in range(n + 1)]

    def groove(self, a, b, width=0.026, depth=0.010, step=1.17):
        """A shallow joint with a rounded bottom. Colors can change along it every `step`."""
        a, b = np.array(a, float), np.array(b, float)
        if math.dist(a, b) < 0.02:
            return
        d = (b - a) / np.linalg.norm(b - a)
        side = np.array([-d[1], d[0]]) * width / 2
        stops = self.run(a, b, step)
        for s in (-1, 0, 1):
            self.line([p + side * s for p in stops], keep=s == 0)
        self.grooves.append((a, b, width / 2, depth))

    def island(self, x, y, turn, rings):
        """Outlines inside one another, each with its height. Used for slots and ribs."""
        c, s = (0, 1) if turn else (1, 0)
        for pts, z in rings:
            self.line([(x + c * u - s * v, y + s * u + c * v) for u, v in pts], closed=True, z=z)

    def slot(self, x, y, turn, long=0.20, wide=0.042):
        h, r = long / 2, wide / 2
        rim = [(-h, 0), (-h + r * 0.8, -r), (h - r * 0.8, -r), (h, 0), (h - r * 0.8, r), (-h + r * 0.8, r)]
        self.island(x, y, turn, [(rim, 0.0), ([(u * 0.93, v * 0.65) for u, v in rim], -0.03)])

    def solve(self, inside, grid):
        """Join everything into triangles. Returns points, triangles and the heights known in advance."""
        a, b = (np.array([w[i] for w in self.walls], float) for i in (0, 1))
        free = np.concatenate([p[far(p, a, b).min(1) > 0.17] for p in np.array_split(grid, 40)])
        points = self.points + [tuple(p) for p in free]
        verts, _, faces, origin, *_ = delaunay_2d_cdt([Vector(p) for p in points], self.edges, [], 0, 1e-5, True)
        v = np.array([tuple(p) for p in verts])
        t = np.array([f[:] for f in faces])
        p = v[t]
        turn = (p[:, 1, 0] - p[:, 0, 0]) * (p[:, 2, 1] - p[:, 0, 1]) - (p[:, 1, 1] - p[:, 0, 1]) * (p[:, 2, 0] - p[:, 0, 0])
        t = np.where((turn < 0)[:, None], t[:, ::-1], t)[np.abs(turn) > 1e-9]
        t = t[inside(v[t].mean(1))]
        known = {i: self.known[k] for i, ks in enumerate(origin) for k in ks if k in self.known}
        return v, t, known


# ------------------------------------------------------------------ where things lie

def in_hall(p):
    return (p[:, 0] > LIP_E) | ((p[:, 0] > 26.7) & ((p[:, 1] > BAR_N) | (p[:, 1] < BAR_S)))


def in_box(p, x0, x1, y0, y1):
    return (p[:, 0] > x0) & (p[:, 0] < x1) & (p[:, 1] > y0) & (p[:, 1] < y1)


def covers(p):
    """Steel covers of the three channels, and the lip."""
    return (in_box(p, COVER_W, LIP_E, BAR_S, BAR_N) | in_box(p, KERB_W, KERB_E, KERB_DRAIN - HALF, KERB_DRAIN + HALF)
            | in_box(p, DRAIN_X - HALF, DRAIN_X + HALF, DRAIN_S, DRAIN_N))


def cross_seams(i):
    """Where the short joints lie in one column of plates, shifted by half a plate from column to column."""
    y = -4.5 - FRAME * (i % 2)
    while y > -32:                       # the last plates run on to the south wall
        yield y
        y -= 2 * FRAME


HALL_IN = offset([(LIP_E, -35.31), (LIP_E, -1.25)] + WALLS[3:13], -BORDER)
HALL_IN[:2, 0] = LIP_E                   # no border along the lip

# The trolley, out from below the crane to both banks, and on to the barrier.
ROUTES = [curve([(POD_X, -18.5), (POD_X, -20.9)]),
          curve([(9.9, -21.6), (14.2, -21.6), (19.0, -21.55), (21.8, -21.3), (24.4, -20.4), (26.38, -19.4)])]
GAUGE = 0.35                             # half the distance between the trolley's wheels
# On foot: barrier to chairs, chairs to the walking bars, chairs to the door, barrier to the door.
WALKS = [(curve([(27.0, CROSSING), (30.0, -18.9), (34.0, -17.2), (39.2, -15.8)], 0.7), 1.0),
         (curve([(38.9, -15.6), (38.2, -19.5), (38.5, -24.0), (39.2, -27.6)], 0.7), 0.95),
         (curve([(38.8, -14.6), (36.0, -10.6), (33.0, -6.0), (31.9, -0.4)], 0.7), 0.95),
         (curve([(27.0, CROSSING), (29.2, -17.2), (31.0, -12.0), (31.9, -6.0)], 0.7), 0.5)]


# ------------------------------------------------------------------ laying it out

def lay_deck(net, floor):
    """Steel plates, their long sides along the way pods travel."""
    for x in COLUMNS:
        for a, b in clipped((x, 0), (x, -36), floor):
            if x == COLUMNS[9]:          # gives way to the drain between the banks
                net.groove(a, (x, DRAIN_N))
                net.groove((DRAIN_X, DRAIN_S), (DRAIN_X, b[1]))
            else:
                net.groove(a, b)
    edges = [0.0] + COLUMNS + [COVER_W]
    for i, (w, e) in enumerate(zip(edges, edges[1:])):
        if e - w < 1:                    # the narrow strip along the barrier has few joints
            rows = list(cross_seams(i))[1::2]
        else:
            rows = cross_seams(i)
        for y in rows:
            west, east = w, e
            if y < DRAIN_N and w == COLUMNS[8]:
                east = DRAIN_X - (HALF if y > DRAIN_S else 0)
            if y < DRAIN_N and w == COLUMNS[9]:
                west = DRAIN_X + (HALF if y > DRAIN_S else 0)
            if abs(y - KERB_DRAIN) < 0.5 and KERB_W <= w < KERB_E:
                continue
            for a, b in clipped((west, y), (east, y), floor):
                rail = next((r for r in RAILS if a[0] < r < b[0] and RAIL_S < y < RAIL_N), None)
                if rail:
                    net.groove(a, (rail - 0.108, y))
                    net.groove((rail + 0.108, y), b)
                elif b[0] - a[0] > 0.15:
                    net.groove(a, b)
    # A joint right across, where the column between the banks makes room for the drain.
    net.groove((COLUMNS[8], DRAIN_N), (COLUMNS[10], DRAIN_N))
    for x in RAILS:
        net.line(sum([net.run(*s)[:-1] for s in (((x - 0.11, RAIL_S), (x + 0.11, RAIL_S)), ((x + 0.11, RAIL_S), (x + 0.11, RAIL_N)),
                                                  ((x + 0.11, RAIL_N), (x - 0.11, RAIL_N)), ((x - 0.11, RAIL_N), (x - 0.11, RAIL_S)))], []), closed=True)
        net.line(box(x - 0.10, x + 0.10, RAIL_S + 0.01, RAIL_N - 0.01), closed=True, z=-0.026)


def lay_channel(net, a, b, across, n, step=1.17):
    """Cover of a channel from a to b in `n` lengths, each with a slotted grate and a plain end to lift it by."""
    a, b = np.array(a, float), np.array(b, float)
    d = (b - a) / np.linalg.norm(b - a)
    side = np.array([-d[1], d[0]])
    for s in across:
        net.groove(a + side * s, b + side * s, step=step)
    long = np.linalg.norm(b - a) / n
    middle = side * sum(across) / 2
    for i in range(n + 1):
        p = a + d * long * i
        if 0 < i < n:
            net.groove(p + side * across[0], p + side * across[1], 0.022, 0.008)
        if i < n:
            grate = abs(d[0]) > 0.5 or a[0] == DRAIN_X
            count = 11 if grate else 4
            for k in range(count):
                q = p + d * long * (k + 1) / (count + 1) + middle
                net.slot(*q, abs(d[0]) > 0.5, .314 if grate else .21, .078 if grate else .055)


def lay_drains(net):
    lay_channel(net, (KERB_W, KERB_DRAIN), (KERB_E, KERB_DRAIN), (-HALF, HALF), 5, 0.3)   # fine, because the frost crosses it
    lay_channel(net, (DRAIN_X, DRAIN_S), (DRAIN_X, DRAIN_N), (-HALF, HALF), 5)
    for x in (KERB_W, KERB_E):           # the deck's own joints close the ends in the lane
        net.groove((x, KERB_DRAIN - HALF), (x, KERB_DRAIN + HALF))
    net.groove((DRAIN_X - HALF, DRAIN_S), (DRAIN_X + HALF, DRAIN_S))


LIP = [(26.835, 0.006), (26.875, 0.010), (26.915, 0.006)]


def lay_barrier(net):
    middle = (COVER_W + COVER_E) / 2
    half = (COVER_E - COVER_W) / 2
    lay_channel(net, (middle, BAR_S - TUCK), (middle, BAR_N + TUCK), (-half, half), 17)
    for x, _ in LIP + [(LIP_E, 0)]:
        net.line(net.run((x, BAR_S - TUCK), (x, BAR_N + TUCK)), keep=x == LIP_E)
    net.line([(26.7, BAR_N), (27.0, BAR_N)])
    net.line([(26.7, BAR_S), (27.0, BAR_S)])


def lay_matting(net):
    """Panels welded edge to edge, inside a border strip that runs round the walls."""
    weld = dict(width=0.030, depth=0.005)
    for a, b in zip(HALL_IN[1:], np.roll(HALL_IN, -1, 0)[1:]):
        if a[0] > LIP_E + 0.01 or b[0] > LIP_E + 0.01:
            net.groove(a, b, **weld)
    for k in range(5):
        x = LIP_E + k * SHEET
        if k:
            for a, b in clipped((x, 0), (x, -36), HALL_IN):
                net.groove(a, b, **weld)
        y = -6.0 + (k % 2) * SHEET
        while y > -35:
            for a, b in clipped((x, y), (x + SHEET if k < 4 else 42, y), HALL_IN):
                net.groove(a, b, **weld)
            y -= 2 * SHEET


GRIPS = [POD_X - 0.85, POD_X + 0.85]     # under the two skids of a pod
PAD = (0.26, -20.08, -18.72)             # half width, south, north


def lay_grips(net):
    """Two dark pads with low ribs, where the crane sets a pod down."""
    for x in GRIPS:
        net.line(box(x - PAD[0], x + PAD[0], PAD[1], PAD[2]), closed=True)
        for k in range(4):
            y = PAD[2] - 0.17 - 0.34 * k
            rim = box(-0.22, 0.22, -0.055, 0.055)
            net.island(x, y, False, [(rim, 0.0), (rim * [0.95, 0.45], 0.007)])


# Bonded inserts replace the floor inside their rolled edges. The warm side
# has a washable speckled apron at the door and resilient green-grey rubber
# below the chair swivels. The crane lowers its load onto a much heavier shoe.
def insert(x, y, w, h, r):
    return shapes.rect(w, h, r, x, y).pts


LANDING = insert(POD_X, -18.91, 4.52, 3.40, .52)
THRESHOLD = shapes.outline([(30.1, -.62), (33.65, -.62), (34.68, -3.84, .89),
                            (34.12, -4.85, .72), (29.63, -4.85, .72), (29.07, -3.84, .89)]).pts
CHAIR_PADS = [insert(39.49, y, 3.83, 1.86, .51) for y in (-12.60, -14.58, -16.56, -18.54)]
BARS = insert(38.60, -30.73, 2.64, 6.96, .44)
BENCH = insert(37.39, -2.54, 3.47, 2.34, .79)
WORK = insert(28.04, -2.61, 1.83, 2.48, .34)
# Removable pump and cable covers along the dry side of the water barrier.
HATCHES = [insert(27.93, y, 1.38, 2.07, .19) for y in (-8.1, -14.45, -23.31, -30.36)]


def lay_inserts(net):
    for loop in [LANDING, THRESHOLD, *CHAIR_PADS, BARS, BENCH, WORK, *HATCHES]:
        for d in (-.052, 0, .048, .11):
            rim = shapes.outline(loop, 0).inset(d).pts
            net.line(sum([net.run(a, b, .48)[:-1] for a, b in zip(rim, np.roll(rim, -1, 0))], []), closed=True)
    for loop in HATCHES:
        x, y = np.mean(loop, axis=0)
        for side in (-1, 1):
            net.slot(x, y + side * .74, False, .38, .11)


def inlay(p, mid, color, loops, stock):
    for loop in loops:
        inside = shapes._inside(loop, mid[:, :2])
        q = p[inside]
        d = from_line(q[:, :2], np.vstack([loop, loop[0]]))
        # One dark caulk bed, one pressed retaining shoe with a polished lip.
        field = linear(stock) * (.79 + .42 * noise(q, 1.85, 11))[:, None]
        if loop is THRESHOLD:
            path = np.exp(-((q[:, 0] - 31.91) / 1.16) ** 2)
            field = surface._mix(field, linear(0xC2B596), path * (.33 + .40 * noise(q, 2, 9)))
        elif loop is LANDING:
            field *= (1 + .68 * np.clip(q[:, 2] / .007, 0, 1))[:, None]
        else:
            field *= np.clip(.76 + d * .72, .76, 1.26)[:, None]
        edge = np.where((d < .024)[:, None], linear(0x222C2E), linear(0x988D79))
        color[inside] = np.where((d < .080)[:, None], edge, field)
    return color


# Paired caster scuffs occur where the trolley pivots, not along its
# entire route. One wheel skids more than the other on each turn.
PIVOTS = [(curve(points, .16), .62) for points in (
    [(13.49, -22.66), (13.65, -22.18), (14.04, -21.76), (14.64, -21.49)],
    [(18.87, -21.52), (19.58, -21.75), (20.15, -22.11), (20.44, -22.75)],
    [(22.58, -26.32), (22.36, -26.92), (21.75, -27.54), (20.26, -27.98), (18.35, -28.15)],
    [(26.97, -19.54), (28.24, -19.20), (29.48, -18.60), (30.18, -17.51), (30.34, -16.80)],
    [(36.52, -15.25), (37.21, -15.44), (37.57, -15.78), (37.74, -16.32)],
    [(29.33, -5.93), (30.31, -5.68), (30.92, -5.24), (31.22, -4.43)],
)]
# The wider litter turns off the old trolley path. Its rear castors stand
# 1.5 m apart. The inner one picks up grit as it pivots towards the ward.
PIVOTS.append((curve([(31.6875, -11.42), (31.6875, -11.95), (31.55, -13.1),
                      (31.03, -14.35), (30.11, -15.62), (29.21, -16.54)], .17), 1.5))


def scuffs(p, color):
    for line, axle in PIVOTS:
        margin = axle + .24
        pick = np.all((p[:, :2] > line.min(0) - margin) & (p[:, :2] < line.max(0) + margin), 1)
        q = p[pick]
        for side, strength in ((.0, .52), (axle, .32)):
            track = beside(line, side)
            fade = np.minimum(np.linalg.norm(q[:, :2] - track[0], axis=1), np.linalg.norm(q[:, :2] - track[-1], axis=1))
            tire = np.clip(1 - from_line(q[:, :2], track) / .062, 0, 1)
            k = strength * tire * np.clip(fade / .37, 0, 1) * (.14 + 1.22 * noise(q, 3.8, 24))
            color[pick] *= (1 - k[:, None])


def lay_tracks(net):
    """Lines along every track and path, so that a worn line keeps its shape and fades out on both sides."""
    lines = [beside(route, wheel + d) for route in ROUTES for wheel in (-GAUGE, GAUGE) for d in (-0.11, 0.0, 0.11)]
    lines += [beside(line, side + d) for line, axle in PIVOTS for side in (0, axle) for d in (-.061, 0, .061)]
    lines += [beside(line, d) for line, _ in WALKS for d in (-1.0, -0.45, 0.0, 0.45, 1.0)]
    # None may touch the barrier, whose slots have heights of their own.
    sides = [line[:, 0].mean() > COVER_W for line in lines]
    lines = [line[line[:, 0] > LIP_E + 0.02] if east else line[line[:, 0] < COVER_W - 0.03] for line, east in zip(lines, sides)]
    for line in lines:
        net.line(line, keep=False)
    return np.concatenate(lines)


def loose_points():
    """The grid that carries soft changes of color: finer where frost lies and where people walk."""
    def grid(x0, x1, y0, y1, step):
        ys = np.arange(y0, y1, step * 0.9)
        return np.array([(x + (step / 2 if j % 2 else 0), y) for j, y in enumerate(ys) for x in np.arange(x0, x1, step)])
    frost = grid(13.9, 19.3, -19.6, -16.3, 0.19)
    frost = frost[np.hypot(frost[:, 0] - POD_X, (frost[:, 1] + 16.3) * 0.9) < 2.6]
    wide = grid(0.3, 42, -35.4, -0.2, 0.70)
    wide = wide[np.hypot(wide[:, 0] - POD_X, (wide[:, 1] + 16.3) * 0.9) > 2.75]
    beside_bar = wide[:, 0] > 25.2
    beside_bar &= (wide[:, 0] < COVER_W) & (wide[:, 1] < BAR_N) & (wide[:, 1] > BAR_S)
    wet = grid(25.45, 26.4, BAR_S, BAR_N, 0.36)       # the ragged edge of the wet along the barrier
    return frost, np.concatenate([wide[~beside_bar], wet])


# ------------------------------------------------------------------ color

def deck_color(p, mid, frost):
    """Grey plate. Pale where wheels and boots polish it, dark where water stands, white where cold sinks."""
    xy, middle = p[:, :2], mid[:, :2]
    # At the two banks the drain replaces the joint at column nine.
    # Sample the plate on the correct side so the cut never fans across a triangle.
    i = np.searchsorted(COLUMNS, middle[:, 0])
    i = np.where((middle[:, 1] < DRAIN_N) & (middle[:, 0] < DRAIN_X) & (i == 10), 9, i)
    row = np.floor((middle[:, 1] + 4.5 + FRAME * (i % 2)) / (2 * FRAME))
    plate = (np.sin(i * 12.9898 + row * 78.233) * 43758.5453) % 1
    tone = 1 + 0.28 * (plate - 0.5) + 0.23 * (noise(p, 0.45, 5) - 0.5)

    wheels = np.zeros(len(p))
    for route in ROUTES:
        for side in (-GAUGE, GAUGE):
            wheels = np.maximum(wheels, np.clip(1 - from_line(xy, beside(route, side)) / 0.11, 0, 1))
    wheels *= 0.06 + 1.34 * surface._step(.22, .82, noise(p, 1.17, 8))
    boots = np.zeros(len(p))
    for x0, x1 in ((9.4, 15.1), (20.1, 25.0)):      # round each bank of cradles, most at its front
        d = np.hypot(np.maximum(np.maximum(x0 - p[:, 0], p[:, 0] - x1), 0), np.maximum(np.maximum(-26.3 - p[:, 1], p[:, 1] + 22.9), 0))
        boots = np.maximum(boots, np.clip(1 - d / 1.3, 0, 1) * (0.5 + 0.8 * noise(p, 0.9, 13)))
    gate = np.clip(1 - np.abs(p[:, 1] - CROSSING) / 3.2, 0, 1) * np.clip(1 - (COVER_W - p[:, 0]) / 2.6, 0, 1)
    tone = tone + 0.37 * wheels + 0.22 * np.maximum(boots, gate)

    ragged = 0.4 + 1.2 * noise(p, 1.1, 17)
    along = np.clip((p[:, 0] - KERB_W + 0.6) / 1.2, 0, 1) * np.clip((KERB_E + 0.6 - p[:, 0]) / 1.2, 0, 1)
    wet = np.clip(1 - np.abs(p[:, 1] - KERB_DRAIN) / 0.9, 0, 1) * along
    wet = np.maximum(wet, np.clip(1 - np.abs(p[:, 0] - DRAIN_X) / 0.9, 0, 1) * np.clip((DRAIN_N + 0.5 - p[:, 1]) / 1, 0, 1) * np.clip((p[:, 1] - DRAIN_S + 0.5) / 1, 0, 1))
    wet = np.maximum(wet, 1.1 * np.clip(1.25 - (COVER_W - p[:, 0]) / 0.9, 0, 1))
    tone = tone * (1 - 0.22 * np.clip(wet * ragged, 0, 1))
    # Reflected light in the wet depression around the loose grate.
    splash = np.exp(-((p[:, 0] - 16.56) ** 2 + (p[:, 1] + 31.32) ** 2) / 2.25)
    tone += 1.75 * splash

    color = PLATE * tone[:, None]
    inlay(p, mid, color, [LANDING], 0x38464A)
    for x in GRIPS:
        cleat = in_box(mid, x - PAD[0], x + PAD[0], PAD[1], PAD[2])
        color[cleat] *= (.48 + 1.65 * np.clip((p[cleat, 2] - .003) / .007, 0, 1))[:, None]
    return color + (ICE - color) * (0.72 * frost)[:, None]


def frost_on(p):
    """A thin sheet of ice below the open pod. It fans out to the south in tongues."""
    dx, dy = p[:, 0] - POD_X, -16.15 - p[:, 1]
    r, a = np.hypot(dx, dy), np.degrees(np.arctan2(dx, np.maximum(dy, 1e-6)))
    tongues = noise(np.column_stack([a / 26, r * 0.35, 0 * a]), 1.0, 31)
    ahead = np.cos(np.radians(a)) ** 1.5       # little of it creeps sideways along the kerb
    reach = 0.9 + (0.5 + 1.3 * tongues) * ahead
    fine = noise(p, 4.0, 33) - 0.5
    return surface._step(0.0, 0.36, 1 - r / reach + 0.22 * fine)


def mat_color(p, mid):
    i = np.floor((mid[:, 0] - LIP_E) / SHEET)
    row = np.floor((mid[:, 1] + 6.0 - (i % 2) * SHEET) / (2 * SHEET))
    sheet = (np.sin(i * 41.31 + row * 17.77 + 3) * 9631.17) % 1
    tone = 1 + 0.31 * (sheet - 0.5) + 0.26 * (noise(p, 0.5, 6) - 0.5)
    border = ~shapes._inside(HALL_IN, mid[:, :2])
    tone = np.where(border, 0.49, tone)
    worn = np.zeros(len(p))
    for line, much in WALKS:
        worn = np.maximum(worn, much * np.clip((1.0 - from_line(p[:, :2], line)) / 0.8, 0, 1))
    worn = worn * (0.35 + 1.0 * noise(p, 0.45, 23))
    pale = linear(0xA79C82)
    color = MATTING * tone[:, None]
    color = surface._mix(color, pale, np.clip(.44 * worn, 0, 1))
    inlay(p, mid, color, CHAIR_PADS + [BARS], 0x465755)
    inlay(p, mid, color, [BENCH, WORK], 0x75503B)
    inlay(p, mid, color, [THRESHOLD], 0x8B816C)
    return inlay(p, mid, color, HATCHES, 0x625E53)


def steel_color(p, mid):
    color = np.tile(linear(0x777B7C), (len(p), 1))
    lip = mid[:, 0] > COVER_E
    bright = np.exp(-((p[:, 1] - CROSSING) / 2.1) ** 2) * lip
    cast = np.where(lip[:, None], linear(0x8E9092), color)
    return cast + (linear(0xD6D2C8) - cast) * (0.75 * bright)[:, None]


# ------------------------------------------------------------------ putting it together

def build(kit):
    floor = offset(WALLS, TUCK)
    k = next(i for i, p in enumerate(WALLS) if p == (29.06, -0.31))
    floor = np.concatenate([floor[:k + 1], [(DOOR[0], floor[k][1]), (DOOR[0], -0.31), (DOOR[1], -0.31), (DOOR[1], floor[k][1])], floor[k + 1:]])
    w, e, s, n = WELL
    shaft = box(w + TUCK, e - TUCK, s + TUCK, n - TUCK)

    # The cast strip, painted deck and rubber mat share a steel substrate.
    # Mesh compression can otherwise part their edges by a millimetre.
    kit.plate(shapes.outline(offset(WALLS, -.06), 0), .14,
              holes=[shapes.outline(box(w-.06, e+.06, s-.06, n+.06), 0)],
              at=(0, 0, -.196), edge=0, finish='hull')

    net = Net()
    for loop in (floor, shaft):
        net.line(sum([net.run(a, b)[:-1] for a, b in zip(loop, np.roll(loop, -1, 0))], []), closed=True)
    # Joints end below the walls and the kerb, so only the open deck is searched for them.
    west = [tuple(p) for p in floor if p[0] < 20]
    lay_deck(net, np.array([(COVER_W, BAR_N + TUCK), (COVER_W, BAR_S - TUCK)] + west[1:] + west[:1]))
    lay_drains(net)
    lay_barrier(net)
    lay_matting(net)
    lay_grips(net)
    lay_inserts(net)

    frost, wide = loose_points()
    tracks = lay_tracks(net)
    wide = wide[np.concatenate([np.linalg.norm(q[:, None] - tracks, axis=2).min(1) for q in np.array_split(wide, 20)]) > 0.22]
    grid = np.concatenate([frost, wide, tracks])

    def inside(p):
        return shapes._inside(floor, p) & ~shapes._inside(shaft, p)
    flat, tris, known = net.solve(inside, grid)

    # Heights: flat, except in joints and on the lip.
    z = np.zeros(len(flat))
    for a, b, half, depth in net.grooves:
        d = far(flat, a[None], b[None])[:, 0]
        z = np.minimum(z, -depth * np.clip(1 - d / half, 0, 1))
    on_lip = in_box(flat, COVER_E + 0.013, LIP_E, BAR_S - 0.1, BAR_N + 0.1)
    z = np.where(on_lip, np.interp(flat[:, 0], [COVER_E + 0.013] + [x for x, _ in LIP] + [LIP_E], [0] + [h for _, h in LIP] + [0]), z)
    for i, h in known.items():
        z[i] = h
    for x in RAILS:
        z = np.where(in_box(flat, x - 0.103, x + 0.103, RAIL_S + 0.005, RAIL_N - 0.005), -0.026, z)
    for loop in [LANDING, THRESHOLD, *CHAIR_PADS, BARS, BENCH, WORK, *HATCHES]:
        mask = shapes._inside(loop, flat)
        edge = from_line(flat[mask], np.vstack([loop, loop[0]]))
        # Retaining rim, then filled rubber. Preserve the raised cleats and recessed pulls.
        section = np.interp(edge, [0, .048, .11, .16], [-.009, .008, .002, .003])
        z[mask] = np.where(z[mask] < -.02, z[mask], np.maximum(z[mask], 0) + section)
    z[np.abs(z) < 1e-5] = 0
    verts = np.column_stack([flat, z])

    mid = flat[tris].mean(1)
    kind = np.where(covers(mid), np.where(mid[:, 0] > COVER_E, CAST, COVER), np.where(in_hall(mid), MAT, DECK))
    for which, finish in ((DECK, "primer"), (MAT, "cork"), (COVER, "primer"), (CAST, "steel")):
        mine = tris[kind == which]
        used = np.unique(mine)
        index = np.zeros(len(verts), int)
        index[used] = np.arange(len(used))
        skin = kit.add(Shape(verts[used], [Face([list(map(int, t))], MAIN, 1) for t in index[mine]]), finish=finish, wear=0,
                       group="thaw-deck" if which == DECK else "clinic-floor" if which == MAT else "static")

        def paint(c, which=which):
            m = np.repeat(c.p.reshape(-1, 3, 3).mean(1), 3, 0)
            if which == DECK:
                c.color = deck_color(c.p, m, frost_on(c.p))
            elif which == MAT:
                c.color = mat_color(c.p, m)
            else:
                c.color = steel_color(c.p, m)
                ice = 0.6 * frost_on(c.p)
                c.color = c.color + (ICE - c.color) * ice[:, None]
            if which in (MAT, DECK):
                scuffs(c.p, c.color)
            low = np.clip(-c.p[:, 2] / 0.010, 0, 1)
            c.color = c.color * (1 - 0.67 * low)[:, None]
            c.color = np.where((c.p[:, 2] < -0.028)[:, None], BLACK, np.where((c.p[:, 2] < -0.015)[:, None], PLATE * 0.3, c.color))
            # Joints have soft shoulders: level at the rim and in the middle, tilted between.
            level = np.array([0.0, 0.0, 1.0])
            tilted = np.abs(c.face_n[:, 2]) < 0.9999
            n = level + (c.face_n - level) * (np.where(tilted, 0.55, 0.0) * np.where(c.p[:, 2] < -0.004, 0.5, 1))[:, None]
            c.n = n / np.linalg.norm(n, axis=1)[:, None]
        skin.effects.append(paint)
    runoff(kit)


def runoff(kit):
    """Cold water on each bank of the drain. The thin overflow on the
    rubber fans to the right of the marine and stalls against a cleat."""
    def sheet(loop, z, seed):
        rim = shapes.outline(loop, .095, steps=3)
        film = kit.plate(rim, z + .018, edge=.004, at=(0, 0, -.018),
                         finish="primer", group="meltwater", wear=0, cut=.106)

        def wet(c):
            # The lip of the film picks up broken reflections of the hoist.
            x, y = c.p[:, 0], c.p[:, 1]
            d = from_line(c.p[:, :2], np.vstack([rim.pts, rim.pts[0]]))
            ripple = noise(c.p * [1, 3.8, 1], 3, seed)
            shine = np.exp(-((x - 16.68 + .18 * np.sin(y * 10)) / .76) ** 2)
            light = (.03 + .49 * ripple) * np.clip(1 - d / .029, 0, 1) + .18 * shine * ripple
            c.color = surface._mix(linear(0x1C313C), linear(0xB4D9E5), np.clip(light, 0, 1))
        film.effects.append(wet)

    sheet([(15.35, -16.68), (15.63, -16.54), (16.15, -16.52), (16.30, -16.22),
           (16.98, -16.22), (17.08, -16.45), (17.55, -16.43), (17.46, -16.55),
           (17.94, -16.54), (18.38, -16.69), (17.89, -16.72), (16.68, -16.71),
           (16.13, -16.70), (15.85, -16.65)], .014, 42)
    sheet([(16.29, -17.10), (17.04, -17.095), (17.45, -17.18), (18.18, -17.105),
           (18.33, -17.12), (18.11, -17.23), (17.95, -17.33), (17.61, -17.34),
           (17.42, -17.49), (17.72, -17.67), (18.03, -17.65), (18.26, -17.83),
           (18.20, -17.98), (17.98, -18.06), (17.79, -18.32), (17.94, -18.40),
           (17.84, -18.51), (17.47, -18.55), (17.37, -18.79), (17.21, -18.83),
           (17.15, -18.59), (17.26, -18.44), (16.98, -18.08), (16.40, -17.88),
           (16.20, -17.56), (15.63, -17.49), (15.88, -17.30), (16.18, -17.35)], .020, 6)
    for i, (x, y, w, h) in enumerate(((15.57, -17.62, .47, .12), (18.22, -18.26, .21, .08),
                                      (17.06, -19.04, .13, .22), (15.04, -16.63, .28, .10))):
        sheet([(x + w * .5 * math.cos(a), y + h * .5 * math.sin(a)) for a in np.arange(8) * math.pi / 4], .015, 12 + i)
