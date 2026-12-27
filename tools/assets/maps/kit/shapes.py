"""Manufactured forms. Each function returns a closed `Shape` in metres, Z up.

Give a shape to `kit.add(shape, finish=..., at=..., turn=...)`.

How the pieces fit together, for someone new to this:

* An `Outline` is a flat closed 2D curve that remembers its sharp corners, so it can be
  shrunk cleanly. Anything asking for an outline also takes a plain list of (x, y) points.
  A third number on a point is that corner's radius: `(x, y, 0.05)`.
* A `Shape` is points plus faces. Every face knows what it is: a MAIN surface, a narrow
  EDGE chamfer (these catch light and wear), or a ROUND corner (smooth, not worn).
* Faces also have a label. `body` takes `finish=`, `detail` (bolts, couplings) takes
  `detail=`, so a pipe and its bolts can look different.
"""

import math

import numpy as np
from mathutils import Matrix, Vector
from mathutils.geometry import delaunay_2d_cdt

MAIN, EDGE, ROUND = 0, 1, 2
WEAR_STEP = 0.44  # long chamfers are cut this often, so wear can come and go along them


# --------------------------------------------------------------------------- small maths

def _unit(v):
    v = np.asarray(v, float)
    length = np.linalg.norm(v)
    return v / length if length > 1e-12 else v


def sides(radius, least=6):
    """How many flat sides make a circle of this radius look round in the game."""
    n = math.pi / math.acos(max(0.0, 1 - 0.0046 / max(radius, 0.0047)))
    return int(min(40, max(least, 2 * round(n / 2))))


def _arc_steps(angle, radius):
    """How many straight pieces a bend needs."""
    # A two-segment quarter turn on a 6 cm fillet misses the curve by
    # at most 4.6 mm (0.32 px at 1080p). Keep the closer sampling on
    # larger silhouettes, where a flat spot survives the ink pass.
    if radius <= .06:
        return max(2, math.ceil(angle / math.radians(45) - 1e-6))
    each = 2 * math.acos(max(0.5, 1 - 0.004 / max(radius, 0.0045)))
    return max(2, math.ceil(angle / min(each, math.radians(30)) - 1e-6))


def arc(cx, cy, radius, start, end, steps=None):
    """Points along an arc (degrees), for use inside an outline or a lathe profile."""
    steps = steps or _arc_steps(abs(math.radians(end - start)), radius)
    return [(cx + radius * math.cos(math.radians(a)), cy + radius * math.sin(math.radians(a)))
            for a in np.linspace(start, end, steps + 1)]


def along(a, b, up=(0, 0, 1)):
    """Matrix that puts local +Z on the line from a to b, starting at a. Local +Y leans to `up`."""
    z = _unit(np.subtract(b, a))
    up = np.asarray(up, float)
    if abs(z @ _unit(up)) > 0.98:
        up = np.array([0.0, 1.0, 0.0])
    x = _unit(np.cross(up, z))
    y = np.cross(z, x)
    m = np.eye(4)
    m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = x, y, z, a
    return Matrix(m.tolist())


# --------------------------------------------------------------------------- outlines

class Outline:
    """A closed 2D curve with rounded or chamfered corners. Usually made by `outline()`."""

    def __init__(self, corners, radii, steps, curved):
        self.corners, self.radii, self.steps, self.curved = corners, radii, steps, curved
        self.pts, self.tags = self._round()

    def _round(self):
        """Replace each corner by its arc. `tags` holds (kind, smoothing id) for every edge."""
        c, n = self.corners, len(self.corners)
        after = np.roll(c, -1, 0) - c
        length = np.maximum(np.linalg.norm(after, axis=1), 1e-9)
        d = after / length[:, None]
        pts, tags, group = [], [], 1
        for i in range(n):
            d1, d2, k = d[i - 1], d[i], self.steps[i]
            turn = math.atan2(d1[0] * d2[1] - d1[1] * d2[0], d1 @ d2)
            if k == 0:
                pts.append(c[i])
                if not self.curved[i]:
                    group += 1  # a hard corner starts a new smooth surface
            else:
                half = math.tan(abs(turn) / 2)
                trim = min(self.radii[i] * half, 0.46 * length[i - 1], 0.46 * length[i])
                r = trim / max(half, 1e-9)
                side = np.array([-d1[1], d1[0]]) * math.copysign(1, turn)
                start, centre = c[i] - d1 * trim, c[i] - d1 * trim + side * r
                kind = EDGE if k == 1 and turn > 0 else ROUND
                for j in range(k + 1):
                    a = turn * j / k
                    s, co = math.sin(a), math.cos(a)
                    v = start - centre
                    pts.append(centre + [co * v[0] - s * v[1], s * v[0] + co * v[1]])
                    if j < k:
                        tags.append((kind, 0))
                group += 1
            tags.append((MAIN, group))
        if self.steps[0] == 0 and self.curved[0]:  # the curve runs through the first point
            last = tags[-1][1]
            tags = [(k, tags[0][1] if g == last else g) if k == MAIN else (k, g) for k, g in tags]
        return np.array(pts), tags

    def inset(self, d):
        """The same curve moved `d` into the material, with the same number of points."""
        if abs(d) < 1e-9:
            return self
        c = self.corners
        e = np.roll(c, -1, 0) - c
        e = e / np.maximum(np.linalg.norm(e, axis=1), 1e-9)[:, None]
        nrm = np.stack([-e[:, 1], e[:, 0]], 1)
        before = np.roll(nrm, 1, 0)
        dot = np.maximum((nrm * before).sum(1), -0.8)
        cross = np.roll(e, 1, 0)[:, 0] * e[:, 1] - np.roll(e, 1, 0)[:, 1] * e[:, 0]
        radii = np.where(cross > 0, np.maximum(self.radii - d, 0.35 * self.radii), self.radii + max(d, 0))
        return Outline(c + (nrm + before) * (d / (1 + dot))[:, None], radii, self.steps, self.curved)

    def moved(self, x=0, y=0, turn=0):
        """A copy turned by `turn` degrees and shifted."""
        s, c = math.sin(math.radians(turn)), math.cos(math.radians(turn))
        return Outline(self.corners @ np.array([[c, s], [-s, c]]) + [x, y], self.radii, self.steps, self.curved)

    def hole(self):
        """The same curve running the other way, which makes it a cut-out."""
        order = np.arange(len(self.corners))[::-1]
        return Outline(self.corners[order], self.radii[order],
                       [self.steps[i] for i in order], [self.curved[i] for i in order])

    @property
    def size(self):
        return float(np.ptp(self.corners, axis=0).min())

    @property
    def thinnest(self):
        """Width of the narrowest neck, so chamfers never eat through a thin web."""
        a, b = self.corners, np.roll(self.corners, -1, 0)
        best = self.size
        for p, q in zip(a, b):
            d = q - p
            length = np.linalg.norm(d)
            if length < 1e-6:
                continue
            into = np.array([-d[1], d[0]]) / length
            mid = (p + q) / 2
            for s, e in zip(a, b):
                f = e - s
                det = into[0] * -f[1] + into[1] * f[0]
                if abs(det) < 1e-12:
                    continue
                r = s - mid
                t, u = (r[0] * -f[1] + r[1] * f[0]) / det, (into[0] * r[1] - into[1] * r[0]) / det
                if t > 1e-6 and 0 <= u <= 1:
                    best = min(best, t)
        return float(best)


def outline(points, r=None, steps=None):
    """Closed 2D curve from corner points, any direction.

    `r` rounds the outer corners; leave it out for a narrow chamfer sized to the shape, 0 for
    razor sharp. A point may carry its own radius: (x, y, r). Gentle turns under 35 degrees
    are treated as part of a smooth curve and left alone.
    """
    if isinstance(points, Outline):
        return points
    own = [p[2] if len(p) > 2 else None for p in points]
    c = np.array([p[:2] for p in points], float)
    if (c[:, 0] * np.roll(c[:, 1], -1) - c[:, 1] * np.roll(c[:, 0], -1)).sum() < 0:
        c, own = c[::-1], own[::-1]
    e = np.roll(c, -1, 0) - c
    length = np.linalg.norm(e, axis=1)
    auto = min(0.018, max(0.005, 0.06 * float(np.ptp(c, axis=0).min())))
    radii, count, curved = [], [], []
    for i in range(len(c)):
        a, b = e[i - 1], e[i]
        turn = math.atan2(a[0] * b[1] - a[1] * b[0], a @ b)
        smooth = abs(turn) < math.radians(35) and own[i] is None
        rad = own[i] if own[i] is not None else r
        if smooth or rad == 0 or (turn < 0 and rad is None):
            radii.append(0); count.append(0); curved.append(smooth)
            continue
        if rad is None:
            rad = auto
        rad = min(rad, 0.4 * min(length[i - 1], length[i]) / max(math.tan(abs(turn) / 2), 1e-6))
        radii.append(rad)
        # Small corners are one narrow chamfer. Big ones are a real curve.
        count.append(1 if rad <= 0.024 else steps or max(2, _arc_steps(abs(turn), rad)))
        curved.append(False)
    return Outline(c, np.array(radii, float), count, curved)


def rect(w, h, r=None, x=0, y=0):
    """Rectangle outline centred on (x, y)."""
    return outline([(x - w / 2, y - h / 2), (x + w / 2, y - h / 2), (x + w / 2, y + h / 2), (x - w / 2, y + h / 2)], r)


def circle(radius, x=0, y=0, n=None):
    """Round outline."""
    n = n or sides(radius)
    a = np.linspace(0, 2 * math.pi, n, endpoint=False) + math.pi / n
    c = np.stack([x + radius * np.cos(a), y + radius * np.sin(a)], 1)
    return Outline(c, np.zeros(n), [0] * n, [True] * n)


def slot(length, radius, x=0, y=0):
    """Long hole or pad with round ends, along X."""
    h = length / 2 - radius
    return outline(arc(x + h, y, radius, -90, 90) + arc(x - h, y, radius, 90, 270))


# --------------------------------------------------------------------------- the mesh

class Face:
    __slots__ = ("loops", "kind", "smooth", "label")

    def __init__(self, loops, kind=MAIN, smooth=0, label=0):
        self.loops, self.kind, self.smooth, self.label = loops, kind, smooth, label


class Shape:
    """Points and faces. `a + b` puts two shapes in one; `.moved(at, turn)` places a copy."""

    def __init__(self, verts=(), faces=()):
        self.verts = np.array(verts, float).reshape(-1, 3)
        self.faces = list(faces)
        self.opening = None  # `shell` puts the 3D loop of its opening here
        self._cache = None

    def __add__(self, other):
        return join([self, other])

    def moved(self, at=(0, 0, 0), turn=0):
        m = np.array(placement(at, turn))
        faces = self.faces
        if np.linalg.det(m[:3, :3]) < 0:
            faces = [Face([l[::-1] for l in f.loops], f.kind, f.smooth, f.label) for f in faces]
        s = Shape(self.verts @ m[:3, :3].T + m[:3, 3], faces)
        if self.opening is not None:
            s.opening = self.opening @ m[:3, :3].T + m[:3, 3]
        return s

    def as_detail(self):
        """Mark everything as `detail`, so it takes the detail finish."""
        return Shape(self.verts, [Face(f.loops, f.kind, f.smooth, 1) for f in self.faces])

    # -- turning faces into triangles, with the normals that make chamfers catch light

    def triangles(self, cuts=None, extra=None):
        """Cut into triangles. `cuts` {edge: pieces} and `extra` {face: (points, links)} add detail."""
        if not cuts and not extra:
            if self._cache is None:
                self._cache = self._triangles({}, {})
            return self._cache
        return self._triangles(cuts or {}, extra or {})

    def _triangles(self, cuts, extra):
        verts = [tuple(v) for v in self.verts]
        V = self.verts

        # 1. How many pieces each edge is cut into. The two long sides of a chamfer must agree.
        count, parent = dict(cuts), {}

        def find(e):
            while parent.get(e, e) != e:
                e = parent[e]
            return e

        key = lambda a, b: (a, b) if a < b else (b, a)
        for f in self.faces:
            if f.kind == MAIN:
                continue
            for loop in f.loops:
                for a, b in zip(loop, loop[1:] + loop[:1]):
                    e = key(a, b)
                    step = WEAR_STEP if f.kind == EDGE else 1.6 * WEAR_STEP
                    n = int(round(np.linalg.norm(V[a] - V[b]) / step))
                    if n > count.get(e, 1):
                        count[e] = n
            if len(f.loops) == 1 and len(f.loops[0]) == 4:
                a, b, c, d = f.loops[0]
                for e, g in ((key(a, b), key(c, d)), (key(b, c), key(d, a))):
                    e, g = find(e), find(g)
                    if e != g:
                        parent[g] = e
        most = {}
        for e, n in count.items():
            most[find(e)] = max(n, most.get(find(e), 1))
        for e in list(parent):
            if most.get(find(e), 1) > 1:
                count[e] = most[find(e)]
        for e in list(count):
            count[e] = max(count[e], most.get(find(e), 1))

        middle = {}

        def cut(a, b):
            """Points from a up to, not including, b."""
            e = key(a, b)
            n = count.get(e, 1)
            if n <= 1:
                return [a]
            if e not in middle:
                pa, pb = V[e[0]], V[e[1]]
                middle[e] = list(range(len(verts), len(verts) + n - 1))
                verts.extend(tuple(pa + (pb - pa) * i / n) for i in range(1, n))
            return [a] + (middle[e] if e[0] == a else middle[e][::-1])

        # 2. Cut faces into triangles.
        tris, owner, normals, areas, used = [], [], [], [], []
        edge_faces = np.zeros(len(V), int)
        for index, f in enumerate(self.faces):
            p = V[f.loops[0]]
            nrm = np.cross(p, np.roll(p, -1, 0)).sum(0)
            area = np.linalg.norm(nrm) / 2
            nrm = nrm / max(2 * area, 1e-12)
            normals.append(nrm)
            areas.append(area)
            if f.kind == EDGE:
                edge_faces[f.loops[0]] += 1
            parts = [[cut(a, b) for a, b in zip(l, l[1:] + l[:1])] for l in f.loops]
            loops = [[i for part in l for i in part] for l in parts]
            mine = {i for l in loops for i in l}
            out = None
            if len(loops) == 1 and index not in extra:
                l = loops[0]
                if len(l) == 3:
                    out = [tuple(l)]
                elif len(parts[0]) == 4:
                    n = [len(x) for x in parts[0]]
                    if n[0] == n[2] and n[1] == n[3] and min(n[0], n[1]) == 1:
                        out = self._strip(parts[0], verts, nrm)
            if out is None:
                pts, links = extra.get(index, ((), ()))
                start = len(verts)
                verts.extend(tuple(q) for q in pts)
                out = _fill(verts, loops, range(start, len(verts)), links, nrm)
                mine.update(i for t in out for i in t)
            tris.extend(out)
            owner.extend([index] * len(out))
            used.append(mine)

        # 3. Normals. A big surface keeps its own; a chamfer borrows those of the surfaces
        #    on either side, so the light rolls across it; curves share one average.
        smooth, at_vertex = {}, {}
        for index, f in enumerate(self.faces):
            group = (f.kind, f.smooth) if f.smooth else ((MAIN, -1 - index) if f.kind == MAIN else (f.kind, 0))
            for v in used[index]:
                k = (v, group)
                if k in smooth:
                    smooth[k] = smooth[k] + normals[index] * (areas[index] + 1e-9)
                else:
                    smooth[k] = normals[index] * (areas[index] + 1e-9)
                    at_vertex.setdefault(v, []).append(group)
        smooth = {k: _unit(v) for k, v in smooth.items()}
        corner_n = np.empty((len(tris) * 3, 3))
        for t, (tri, index) in enumerate(zip(tris, owner)):
            f, nrm = self.faces[index], normals[index]
            for j, v in enumerate(tri):
                if f.kind == MAIN:
                    corner_n[t * 3 + j] = smooth[(v, (MAIN, f.smooth))] if f.smooth else nrm
                    continue
                # Only neighbours facing roughly the same way: not the underside of a cast foot.
                groups = [g for g in at_vertex[v] if float(smooth[(v, g)] @ nrm) > 0.4] or at_vertex[v]
                best = ([g for g in groups if g[0] == MAIN] or [g for g in groups if g[0] == ROUND] or groups)
                corner_n[t * 3 + j] = max((smooth[(v, g)] for g in best), key=lambda q: float(q @ nrm))
        owner = np.array(owner, int)
        crest = np.array([not any(g[0] == MAIN for g in at_vertex.get(v, ())) for v in range(len(verts))])
        return {
            "verts": np.array(verts),
            "tris": np.array(tris, int).reshape(-1, 3),
            "corner_n": corner_n,
            "face_n": np.array(normals)[owner],
            "kind": np.array([f.kind for f in self.faces])[owner],
            "label": np.array([f.label for f in self.faces])[owner],
            "crest": crest,  # the middle of a rounded edge, away from the flat faces
            # Where three or more chamfers meet is the tip of a corner, which wears first.
            "tip": np.concatenate([edge_faces >= 3, np.zeros(len(verts) - len(V), bool)]),
        }

    @staticmethod
    def _strip(parts, verts, nrm):
        """Two triangles per step along a four-sided face that is cut one way only."""
        long = 0 if len(parts[0]) >= len(parts[1]) else 1
        a = parts[long] + [parts[(long + 1) % 4][0]]
        b = (parts[(long + 2) % 4] + [parts[(long + 3) % 4][0]])[::-1]
        out = []
        for i in range(len(a) - 1):
            q = [a[i], a[i + 1], b[i + 1], b[i]]
            p = [np.array(verts[k]) for k in q]
            good = lambda x, y, z: float(np.cross(p[y] - p[x], p[z] - p[x]) @ nrm)
            first = min(good(0, 1, 2), good(0, 2, 3))
            second = min(good(0, 1, 3), good(1, 2, 3))
            if np.linalg.norm(p[0] - p[2]) <= np.linalg.norm(p[1] - p[3]) + 1e-9:
                use_first = first > 0 or second <= 0
            else:
                use_first = not (second > 0 or first <= 0)
            out += [(q[0], q[1], q[2]), (q[0], q[2], q[3])] if use_first else [(q[0], q[1], q[3]), (q[1], q[2], q[3])]
        return out


def _plane(nrm):
    x = _unit(np.cross(nrm, [0, 0, 1] if abs(nrm[2]) < 0.9 else [1, 0, 0]))
    return np.stack([x, np.cross(nrm, x)])


def _fill(verts, loops, inner, links, nrm):
    """Triangulate a flat face with holes, through extra inner points."""
    axes = _plane(nrm)
    ids = [i for l in loops for i in l] + list(inner)
    flat = np.array([verts[i] for i in ids]) @ axes.T
    origin = flat.mean(0)
    edges, n = [], 0
    for l in loops:
        edges += [(n + i, n + (i + 1) % len(l)) for i in range(len(l))]
        n += len(l)
    links = [(n + a, n + b) for a, b in links]
    for tries in (edges + links, edges):
        pts, _, faces, came_from, _, _ = delaunay_2d_cdt([Vector(q) for q in flat - origin], tries, [], 1, 1e-7)
        if len(pts) == len(ids) and all(len(o) == 1 for o in came_from):
            break
    else:
        raise ValueError("A face crosses itself or two of its points coincide. Check the outline, its "
                         f"holes and corner radii. Near {np.round(np.mean([verts[i] for i in ids], 0), 3)}")
    at = np.array([came_from[i][0] for f in faces for i in f]).reshape(-1, 3)
    keep, n = np.ones(len(at), bool), len(loops[0])
    for l in loops[1:]:  # Blender fills the holes too; drop those triangles
        keep &= ~_inside(flat[n:n + len(l)], flat[at].mean(1))
        n += len(l)
    out = []
    for a, b, c in at[keep]:
        u, w = flat[b] - flat[a], flat[c] - flat[a]
        out.append((ids[a], ids[b], ids[c]) if u[0] * w[1] - u[1] * w[0] > 0 else (ids[a], ids[c], ids[b]))
    return out


def join(shapes):
    """Several shapes as one."""
    verts, faces, n = [], [], 0
    for s in shapes:
        verts.append(s.verts)
        faces += [Face([[i + n for i in l] for l in f.loops], f.kind, f.smooth, f.label) for f in s.faces]
        n += len(s.verts)
    out = Shape(np.concatenate(verts) if verts else (), faces)
    out.opening = next((s.opening for s in shapes if s.opening is not None), None)
    return out


def placement(at=(0, 0, 0), turn=0):
    """Matrix from a position and a turn: degrees about Z, (x, y, z) degrees, or a Matrix."""
    if isinstance(turn, (Matrix, np.ndarray)):
        m = Matrix(turn).to_4x4()
    elif isinstance(turn, (tuple, list)):
        m = Matrix.Identity(4)
        for axis, deg in zip("XYZ", turn):
            m = Matrix.Rotation(math.radians(deg), 4, axis) @ m
    else:
        m = Matrix.Rotation(math.radians(turn), 4, "Z")
    return Matrix.Translation(at) @ m


class _Builder:
    """Collects rings of points and the faces between them."""

    def __init__(self):
        self.verts, self.faces, self.n = [], [], 0

    def ring(self, pts):
        pts = np.asarray(pts, float).reshape(-1, 3)
        self.verts.append(pts)
        self.n += len(pts)
        return list(range(self.n - len(pts), self.n))

    def band(self, a, b, tags, kind=MAIN, group=0):
        """Quads from ring a to ring b. `group` keeps this band's smoothing apart from others."""
        n = len(a)
        for i, (k, g) in enumerate(tags):
            j = (i + 1) % n
            if kind == EDGE or (kind == MAIN and k == EDGE):
                use = EDGE
            elif kind == ROUND or k == ROUND:
                use = ROUND
            else:
                use = MAIN
            self.faces.append(Face([[a[i], a[j], b[j], b[i]]], use, group * 10000 + g if use == MAIN else 0))

    def cap(self, loops, flip=False):
        self.faces.append(Face([l[::-1] if flip else list(l) for l in loops]))

    def stack(self, rings, kinds, tags, start=True, end=True):
        """Rings in order, joined by bands. Returns the first and last ring."""
        ids = [self.ring(r) for r in rings]
        for i, kind in enumerate(kinds):
            self.band(ids[i], ids[i + 1], tags, kind, i + 1)
        if start:
            self.cap([ids[0]], True)
        if end:
            self.cap([ids[-1]])
        return ids[0], ids[-1]

    def shape(self):
        return Shape(np.concatenate(self.verts), self.faces)


def _lift(o, z):
    return np.column_stack([o.pts, np.broadcast_to(z, len(o.pts))])


# --------------------------------------------------------------------------- paths and sweeps

def _route(path, bend, closed):
    """Follow a path with rounded bends. Returns points, directions, and which are sharp mitres."""
    p = [np.asarray(q, float) for q in path]
    p = [q for i, q in enumerate(p) if i == 0 or np.linalg.norm(q - p[i - 1]) > 1e-6]
    if closed:
        if np.linalg.norm(p[0] - p[-1]) < 1e-6:
            p.pop()
        p = [(p[-1] + p[0]) / 2] + p + [(p[-1] + p[0]) / 2]
    out = [(p[0], _unit(p[1] - p[0]), None)]
    for i in range(1, len(p) - 1):
        d1, d2 = p[i] - p[i - 1], p[i + 1] - p[i]
        l1, l2 = np.linalg.norm(d1), np.linalg.norm(d2)
        d1, d2 = d1 / l1, d2 / l2
        turn = math.acos(np.clip(d1 @ d2, -1, 1))
        if turn < 1e-3:
            continue
        r = bend[i] if isinstance(bend, (list, tuple)) else bend
        if r <= 0:
            out.append((p[i], d1, d2))
            continue
        trim = min(r * math.tan(turn / 2), 0.48 * l1, 0.48 * l2)
        r = trim / math.tan(turn / 2)
        axis = _unit(np.cross(d1, d2))
        side = np.cross(axis, d1)
        centre = p[i] - d1 * trim + side * r
        steps = _arc_steps(turn, r)
        for j in range(steps + 1):
            a = turn * j / steps
            out.append((centre + (-side * math.cos(a) + d1 * math.sin(a)) * r,
                        d1 * math.cos(a) + side * math.sin(a), None))
    out.append((p[-1], _unit(p[-1] - p[-2]), None))
    return out


def _frames(route, up, closed=False):
    """A side and an up direction at every stop, carried along without twisting."""
    t = route[0][1]
    up = np.asarray(up, float)
    if abs(_unit(up) @ t) > 0.97:
        up = np.array([0.0, 1.0, 0.0]) if abs(t[1]) < 0.9 else np.array([0.0, 0.0, 1.0])
    y = _unit(up - t * (up @ t))
    frames = []

    def carry(y, a, b):
        axis = np.cross(a, b)
        s, c = np.linalg.norm(axis), a @ b
        if s < 1e-9:
            return y
        axis = axis / s
        return y * c + np.cross(axis, y) * s + axis * (axis @ y) * (1 - c)

    last = t
    for _, d, after in route:
        y = carry(y, last, d)
        frames.append((np.cross(y, d), y))
        last = d
        if after is not None:
            y, last = carry(y, d, after), after
    if closed:  # share out whatever twist the loop picked up
        x0, y0 = frames[0]
        off = math.atan2(frames[-1][1] @ x0, frames[-1][1] @ y0)
        for i, (x, y) in enumerate(frames):
            a = off * i / (len(frames) - 1)
            c, s = math.cos(a), math.sin(a)
            frames[i] = (x * c - y * s, y * c + x * s)
    return frames


class Section(Outline):
    """An outline to sweep. `bore` is the hole seen in its open ends."""
    bore = None


def _section(o, bore=None):
    s = Section(o.corners, o.radii, o.steps, o.curved)
    s.bore = bore
    return s


def i_beam(height=0.3, width=0.2, flange=0.03, web=0.025):
    """I section. Height along `up`."""
    h, w, t = height / 2, width / 2, web / 2
    f = h - flange
    half = [(w, -h), (w, -f), (t, -f), (t, f), (w, f), (w, h)]
    return _section(outline(half + [(-x, -y) for x, y in half]))


def channel(height=0.2, width=0.08, thickness=0.02):
    """C section, open toward +x."""
    h, w, t = height / 2, width, thickness
    return _section(outline([(0, -h), (w, -h), (w, -h + t), (t, -h + t), (t, h - t), (w, h - t), (w, h), (0, h)]))


def angle(a=0.1, b=0.1, thickness=0.018):
    """L section with its outer corner at 0,0."""
    t = thickness
    return _section(outline([(0, 0), (a, 0), (a, t), (t, t), (t, b), (0, b)]))


def box_tube(width=0.2, height=0.2, r=None, wall=0):
    """Rectangular tube. Give `wall` and its open ends read hollow."""
    r = min(0.022, 0.14 * min(width, height)) if r is None else r
    bore = rect(width - 2 * wall, height - 2 * wall, max(r - wall, 0.3 * r)).hole() if wall else None
    return _section(rect(width, height, r), bore)


def round_bar(radius=0.03, wall=0, n=None):
    """Round bar, or a tube when `wall` is given."""
    n = n or sides(radius)
    return _section(circle(radius, n=n), circle(radius - wall, n=n).hole() if wall else None)


def rail(height=0.16, foot=0.15, head=0.08):
    """Railway section: wide foot, thin web, thick head. Its base is at y = 0."""
    h, f, d = height, foot / 2, head / 2
    w = max(0.011, 0.11 * head)
    half = [(f, 0), (f, 0.1 * h), (w, 0.24 * h), (w, 0.66 * h), (d, 0.74 * h), (d, h)]
    return _section(outline(half + [(-x, y) for x, y in half[::-1]]))


def handrail(width=0.06, height=0.045):
    """Flattened grip tube."""
    r = height * 0.45
    return _section(rect(width, height, r))


def _end_chamfer(size):
    return min(0.016, max(0.004, 0.07 * size))


def sweep(section, path, bend=0.0, closed=False, up=(0, 0, 1), chamfer=None, hollow=0.3):
    """A section carried along a 3D path.

    `bend` is the radius of the turns, 0 for mitred corners. The section's y points to `up`
    and its x to the left as you travel (`channel` opens that way: sweep it
    with up=(0, 1, 0) toward -X to get a tray that opens upward). Ends are capped, or bored `hollow` deep if the
    section has a wall.
    """
    sec = section if isinstance(section, Outline) else outline(section)
    bore = getattr(sec, "bore", None)
    route = _route(path, bend, closed)
    frames = _frames(route, up, closed)
    c = 0 if closed else (min(_end_chamfer(sec.size), 0.3 * sec.thinnest) if chamfer is None else chamfer)
    b = _Builder()

    def ring(i, o, shift=0.0):
        p, d, after = route[i]
        x, y = frames[i]
        pts = p + d * shift + np.outer(o.pts[:, 0], x) + np.outer(o.pts[:, 1], y)
        if after is not None:  # mitre: slide each point along the beam onto the cut plane
            cutn = _unit(d + after)
            pts = pts - np.outer((pts - p) @ cutn / (d @ cutn), d)
        return b.ring(pts)

    inset = sec.inset(c)
    last = len(route) - 1
    rings, leg, legs = [], 1, []
    for i in range(last if closed else last + 1):
        rings.append(ring(i, sec, c if i == 0 else -c if i == last else 0))
        legs.append(leg)
        if route[i][2] is not None:
            leg += 1
    if closed:
        rings.append(rings[0])
    for i in range(len(rings) - 1):
        b.band(rings[i], rings[i + 1], sec.tags, MAIN, legs[i] if route[i][2] is None else legs[i] + 1)
    if closed:
        return b.shape()
    for at, full, flip in ((0, rings[0], True), (last, rings[-1], False)):
        loops = [full]
        if c:
            rim = ring(at, inset)
            b.band(*((rim, full) if flip else (full, rim)), sec.tags, EDGE)
            loops = [rim]
        if bore is not None:
            inward = 1 if flip else -1
            mouth, deep = ring(at, bore), ring(at, bore, inward * hollow)
            b.band(*((mouth, deep) if flip else (deep, mouth)), bore.tags, MAIN, 900 + at)
            b.cap([deep], not flip)
            loops.append(mouth)
        b.cap(loops, flip)
    return b.shape()


def _tube(points, radii, n, up=(0, 0, 1), label=0):
    """Round tube through many points with a radius at each. Used for hoses and welds."""
    p = np.asarray(points, float)
    d = np.gradient(p, axis=0)
    route = [(q, _unit(t), None) for q, t in zip(p, d)]
    b, unit = _Builder(), circle(1, n=n)
    rings = [b.ring(q + (np.outer(unit.pts[:, 0], x) + np.outer(unit.pts[:, 1], y)) * r)
             for (q, _, _), (x, y), r in zip(route, _frames(route, up), radii)]
    for a, c in zip(rings, rings[1:]):
        b.band(a, c, unit.tags, MAIN, 1)
    b.cap([rings[0]], True)
    b.cap([rings[-1]])
    s = b.shape()
    for f in s.faces:
        f.label = label
    return s


# --------------------------------------------------------------------------- turned parts

def lathe(profile, sides=None, arc=360, r=None):
    """Turn a profile around Z. `profile` is (radius, height) corners around the solid part.

    Start and end at radius 0 for a solid; any other profile closes on itself into a ring.
    Hard corners get a chamfer (`r` sets its size, a third number on a point sets one).
    Use `arc()` points for domes. Less than 360 degrees gives a flat-ended slice.
    """
    pts = [list(p) for p in profile]
    size = max(p[0] for p in pts)
    auto = min(0.016, max(0.004, 0.05 * size)) if r is None else r
    for i, p in enumerate(pts):
        if p[0] < 1e-6:
            pts[i] = [0.0, p[1], 0]
    o = outline([tuple(p) for p in pts], auto)
    n = sides or globals()["sides"](size, 8)
    whole = arc >= 360
    cols = n if whole else n + 1
    a = np.radians(np.linspace(0, arc, n + 1)[:cols])
    if whole:
        a = a + math.pi / n
    b, rows = _Builder(), []
    for rad, z in o.pts:
        if rad < 1e-6:
            rows.append(b.ring([(0, 0, z)]) * cols)
        else:
            rows.append(b.ring(np.stack([rad * np.cos(a), rad * np.sin(a), np.full(cols, z)], 1)))
    m = len(o.pts)
    for j in range(m):
        k = (j + 1) % m
        kind, group = o.tags[j]
        r0, r1 = o.pts[j][0], o.pts[k][0]
        if r0 < 1e-6 and r1 < 1e-6:
            continue
        if whole and min(r0, r1) < 1e-6 and abs(o.pts[j][1] - o.pts[k][1]) < 1e-6:
            b.cap([rows[j]] if r1 < 1e-6 else [rows[k]], r0 < 1e-6)
            continue
        for i in range(n):
            i2 = (i + 1) % cols
            q = [rows[j][i], rows[j][i2], rows[k][i2], rows[k][i]]
            q = [v for x, v in enumerate(q) if v != q[x - 1]]
            b.faces.append(Face([q], kind, group if kind == MAIN else 0))
    if not whole:
        b.cap([[row[0] for row in rows]])
        b.cap([[row[-1] for row in rows]], True)
    return b.shape()


def drum(radius, length, flange=0.0, flange_width=0.03, n=None):
    """Rope drum or roller around Z, centred, with optional end flanges `flange` tall."""
    h, w = length / 2, flange_width
    R = radius + flange
    if not flange:
        return lathe([(0, -h), (radius, -h), (radius, h), (0, h)], n)
    return lathe([(0, -h), (R, -h), (R, -h + w), (radius, -h + w), (radius, h - w), (R, h - w), (R, h), (0, h)], n)


def wheel(radius, width, flange=0.04, hub=None, double=True, n=None):
    """Rail wheel around Z, centred: tread, flanges `flange` tall, dished web and a raised hub."""
    h, R = width / 2, radius + flange
    f = min(0.24 * width, 0.045)
    hub = hub or 0.3 * radius
    rim, dish = radius * 0.8, 0.28 * h
    top = [(R - 0.012, h), (rim, h), (rim - 0.03, h - dish), (hub + 0.03, h - dish), (hub, h + 0.02), (0, h + 0.02)]
    tread = [(R, h - f * 0.6), (radius, h - f)] if double else [(radius, h)]
    if not double:
        top[0] = (radius - 0.015, h)
    low = [(radius, -h + f), (R, -h + f * 0.6), (R - 0.012, -h), (0, -h)]
    return lathe((low[::-1]) + tread[::-1] + top, n)


def sheave(radius, width, groove=0.04, n=None):
    """Grooved rope wheel around Z, centred."""
    h, rim = width / 2, radius - groove
    inner = radius * 0.72
    return lathe([(0, -h * 1.25), (radius * 0.24, -h * 1.25), (radius * 0.24, -h * 0.5), (inner, -h * 0.5), (inner, -h),
                  (radius, -h), (rim, -h * 0.25), (rim, h * 0.25), (radius, h), (inner, h), (inner, h * 0.5),
                  (radius * 0.24, h * 0.5), (radius * 0.24, h * 1.25), (0, h * 1.25)], n)


def dished(radius, depth, skirt=0.1, n=None):
    """Domed tank end standing on Z = 0: a straight skirt, then a shallow dome `depth` tall."""
    R = (radius ** 2 + depth ** 2) / (2 * depth)
    a = math.degrees(math.asin(min(1, radius / R)))
    dome = arc(0, skirt + depth - R, R, 90 - a, 90, max(4, sides(radius) // 5))
    return lathe([(0, 0), (radius, 0)] + [(max(0, x), z) for x, z in dome], n, r=min(0.02, 0.1 * radius))


# --------------------------------------------------------------------------- sheet and plate

def _hole_list(holes):
    out = []
    for h in holes or ():
        if not isinstance(h, Outline) and len(h) == 3 and all(isinstance(v, (int, float)) for v in h):
            h = circle(h[2], h[0], h[1])
        out.append(outline(h).hole())
    return out


def plate(outline_, thickness, holes=(), edge=None, r=None, recesses=()):
    """Flat sheet from Z = 0 up to `thickness`.

    `r` rounds the corners, `edge` is the chamfer width. `holes` are outlines or (x, y, radius).
    `recesses` are (outline, depth, slope): a sunk panel in the top, or a raised pad when
    `depth` is negative. `slope` is how far the walls lean in, in metres.
    """
    o = outline(outline_, r)
    c = min(0.016, max(0.004, 0.06 * min(o.size, 0.3)), 0.35 * thickness, 0.3 * o.thinnest) if edge is None else edge
    b, tops, bottoms = _Builder(), [], []
    for loop in [o] + _hole_list(holes):
        low, high = b.stack([_lift(loop, 0), _lift(loop, thickness - c), _lift(loop.inset(c), thickness)],
                            [MAIN, EDGE], loop.tags, False, False)
        bottoms.append(low)
        tops.append(high)
    tops += _sink(b, recesses, thickness)
    b.cap(tops)
    b.cap(bottoms, True)
    return b.shape()


def _sink(b, recesses, t):
    """Sunk panels or raised pads in a top face at height t. Returns the loops to cut out of it."""
    tops = []
    for shape, depth, slope in recesses:
        loop = outline(shape).hole()
        e = min(0.012, 0.3 * abs(depth))
        if depth > 0:
            rings = [_lift(loop.inset(-slope), t - depth), _lift(loop, t - e), _lift(loop.inset(e), t)]
            kinds = [MAIN, EDGE]
        else:
            rings = [_lift(loop.inset(-slope - e), t - depth), _lift(loop.inset(-slope), t - depth - e), _lift(loop, t)]
            kinds = [EDGE, MAIN]
        tops.append(b.stack(rings, kinds, loop.tags, True, False)[1])
    return tops


def fold(outline_, lip=0.06, sides="nsew", thickness=0.014, r=None, bend=0.02, holes=()):
    """Sheet-metal panel with its edges turned down. The face is at Z = 0, the lip hangs below.

    `sides` names the turned edges by the way they face (n is +y, e is +x), or lists their
    numbers in the outline. Other edges stay a thin raw sheet. Turn it 180 about X for a tray.
    """
    o = outline(outline_, r if r is not None else 0.02)
    c = o.corners
    e = np.roll(c, -1, 0) - c
    face = {"n": (0, 1), "s": (0, -1), "e": (1, 0), "w": (-1, 0)}
    turned = []
    for i in range(len(c)):
        out = _unit([e[i][1], -e[i][0]])
        turned.append(any(out @ face[s] > 0.7 for s in sides) if isinstance(sides, str) else i in sides)
    raw = bend + 0.004
    depth = []
    for i, k in enumerate(o.steps):
        before, after = (lip if turned[i - 1] else raw), (lip if turned[i] else raw)
        depth += [before + (after - before) * j / k for j in range(k + 1)] if k else [max(before, after)]
    depth = np.array(depth)
    t = min(thickness, bend - 0.002)
    inner = o.inset(t)
    rings = [_lift(inner, -t), _lift(inner, -depth), _lift(o, -depth), _lift(o, -bend)]
    kinds = [MAIN, MAIN, MAIN]
    steps = 2 if bend < 0.03 else 3
    for j in range(1, steps + 1):
        a = math.pi / 2 * j / steps
        rings.append(_lift(o.inset(bend * (1 - math.cos(a))), -bend + bend * math.sin(a)))
        kinds.append(EDGE if steps == 2 else ROUND)
    b = _Builder()
    low, high = b.stack(rings, kinds, o.tags, False, False)
    lows, highs = [low], [high]
    for h in _hole_list(holes):
        hl, hh = b.stack([_lift(h, -t), _lift(h, 0)], [MAIN], h.tags, False, False)
        lows.append(hl)
        highs.append(hh)
    b.cap(highs)
    b.cap(lows, True)
    return b.shape()


def recess(outline_, depth=0.08, slope=0.02, rim=0.03, thickness=0.012):
    """Pressed tray to drop into a hole: rim on Z = 0, walls lean in by `slope`, floor `depth` down."""
    o = outline(outline_)
    t = thickness
    rings = [_lift(o.inset(slope + t * 0.3), -depth - t), _lift(o.inset(-t), -t), _lift(o.inset(-rim), -t),
             _lift(o.inset(-rim), t * 0.4), _lift(o.inset(-rim + t * 0.6), t), _lift(o.inset(-t * 0.6), t),
             _lift(o, t * 0.4), _lift(o.inset(slope), -depth)]
    b = _Builder()
    b.stack(rings, [MAIN, MAIN, MAIN, EDGE, MAIN, EDGE, MAIN], o.tags)
    return b.shape()


def casting(outline_, height, draft=6, fillet=0.03, web=(), holes=(), r=None, recesses=()):
    """Cast foot, bracket or housing on Z = 0. Sides lean in by `draft` degrees, top edge is rounded.

    `web` adds ribs: ((x0, y0, top0), (x1, y1, top1), thickness) each, standing on the same base.
    `recesses` sink pockets or raise pads in the top, as for `plate`.
    """
    o = outline(outline_, r if r is not None else max(0.025, fillet))
    f = min(fillet, 0.45 * height, 0.3 * o.size)
    lean = math.tan(math.radians(draft))
    b = _Builder()
    steps = max(2, _arc_steps(math.pi / 2, f))
    levels, kinds = [(0, 0), (height - f, lean * (height - f))], [MAIN]
    for j in range(1, steps + 1):
        a = math.pi / 2 * j / steps
        levels.append((height - f + f * math.sin(a), lean * (height - f) + f * (1 - math.cos(a))))
        kinds.append(ROUND)
    low, high = b.stack([_lift(o.inset(d), z) for z, d in levels], kinds, o.tags, False, False)
    lows, highs = [low], [high]
    for h in _hole_list(holes):
        hl, hh = b.stack([_lift(h, 0), _lift(h, height - 0.008), _lift(h.inset(0.008), height)], [MAIN, EDGE], h.tags, False, False)
        lows.append(hl)
        highs.append(hh)
    b.cap(highs + _sink(b, recesses, height))
    b.cap(lows, True)
    return join([b.shape()] + [rib(p, q, t) for p, q, t in web])


def rib(a, b, thickness=0.03, draft=4):
    """Upright cast rib on Z = 0 from (x, y, top) to (x, y, top), thinner at the top."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = _unit([b[0] - a[0], b[1] - a[1]])
    s = np.array([-d[1], d[0]])
    h, lean = thickness / 2, math.tan(math.radians(draft))
    c = min(0.01, 0.3 * thickness)
    tags = [(MAIN, i + 1) for i in range(4)]

    def ring(z0, z1, half):
        half = max(half, 0.004)
        return [(*(a[:2] + s * -half), z0), (*(b[:2] + s * -half), z1), (*(b[:2] + s * half), z1), (*(a[:2] + s * half), z0)]
    top = h - lean * max(a[2], b[2])
    B = _Builder()
    B.stack([ring(0, 0, h), ring(a[2] - c, b[2] - c, top), ring(a[2], b[2], top - c)], [MAIN, EDGE], tags)
    return B.shape()


def gusset(a=0.2, b=0.2, thickness=0.025, clip=0.03):
    """Triangular stiffener in the XZ plane, centred on Y = 0: `a` along X, `b` up Z, clipped tips."""
    c = min(clip, 0.3 * min(a, b))
    s = plate([(0, 0), (a, 0), (a, c), (c, b), (0, b)], thickness)
    return s.moved((0, thickness / 2, 0), (90, 0, 0))


# --------------------------------------------------------------------------- shells

def _resample(o, n):
    """n evenly spaced points round an outline, starting from its lowest-angle point."""
    p = o.pts
    start = int(np.argmin(np.abs(np.arctan2(p[:, 1], p[:, 0]))))
    p = np.roll(p, -start, 0)
    p = np.concatenate([p, p[:1]])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    at = np.linspace(0, s[-1], n, endpoint=False)
    return np.stack([np.interp(at, s, p[:, k]) for k in (0, 1)], 1)


def _catmull(points, per):
    """Smooth curve through points (any dimension), `per` steps between each pair."""
    p = np.asarray(points, float)
    if len(p) < 3 and per <= 1:
        return p
    ext = np.concatenate([[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]])
    out = [p[0]]
    for i in range(1, len(ext) - 2):
        a, b, c, d = ext[i - 1:i + 3]
        for j in range(1, per + 1):
            t = j / per
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)


class Loft(Shape):
    """A lofted body. `grid` holds its surface points, rows along and columns around."""
    grid = None


def loft(sections, closed_ends=True, n=None, smooth=3, chamfer=0.02):
    """Smooth body through (outline, z) pairs, or through lists of matching 3D points.

    `n` points go round each section and `smooth` rows are added between sections, so four or
    five sections are enough. Flat ends get a rounded edge of `chamfer`.
    """
    if isinstance(sections[0][0], (Outline, list, tuple)) and np.isscalar(sections[0][1]):
        outs = [(outline(o), z) for o, z in sections]
        n = n or max(20, int(1.35 * sides(max(float(np.ptp(o.corners, axis=0).max()) for o, _ in outs) / 2)) // 2 * 2)
        rows = [np.column_stack([_resample(o, n), np.full(n, z)]) for o, z in outs]
    else:
        rows = [np.asarray(s, float) for s in sections]
        n = len(rows[0])
    grid = _catmull(rows, smooth)
    # Columns must turn the same way as outlines do, so faces point outward.
    centre0, centre1 = grid[0].mean(0), grid[-1].mean(0)
    if np.cross(grid[0] - centre0, np.roll(grid[0], -1, 0) - centre0).sum(0) @ (centre1 - centre0) < 0:
        grid = grid[:, ::-1]
    b, tags = _Builder(), [(MAIN, 1)] * n
    ids = [b.ring(r) for r in grid]
    for i in range(len(ids) - 1):
        b.band(ids[i], ids[i + 1], tags, MAIN, 1)
    if closed_ends:
        for row, ring, flip in ((grid[0], ids[0], True), (grid[-1], ids[-1], False)):
            mid = row.mean(0)
            if np.linalg.norm(row - mid, axis=1).max() < 1e-4:
                raise ValueError("End sections need some size; make the last one small instead of a point")
            out = _unit(centre1 - centre0) * (-1 if flip else 1)
            spoke = np.linalg.norm(row - mid, axis=1)[:, None]
            c = min(chamfer, 0.25 * float(spoke.min()))
            rim = b.ring(row - (row - mid) / spoke * c + out * c * 0.6)
            b.band(*((rim, ring) if flip else (ring, rim)), tags, ROUND)
            b.cap([rim], flip)
    else:
        b.cap([ids[0]], True)
        b.cap([ids[-1]])
    s = b.shape()
    out = Loft(s.verts, s.faces)
    out.grid = grid
    return out


def shell(body, thickness=0.05, opening=((0.15, 0.85), (90, 60)), r=0.15, steps=5):
    """Hollow a `loft`, with one rounded opening and a thick rim.

    `opening` is ((from, to) along the body 0..1, (middle, half width) in degrees round it),
    0 degrees being the section's +x and 90 its +y. `r` is the opening's corner radius in
    metres. The result's `.opening` is the 3D loop of the rim, ready for `sweep(seal, ...)`.
    """
    g = body.grid
    rows, n = g.shape[:2]
    lengths = np.linalg.norm(np.diff(g, axis=0), axis=2).mean(1)
    s = np.concatenate([[0], np.cumsum(lengths)])
    girth = np.linalg.norm(g - np.roll(g, -1, 1), axis=2).sum(1)
    around = float(girth.mean())

    # Surface directions: cross the two grid directions at every point.
    du = np.gradient(g, axis=0)
    dv = np.roll(g, -1, 1) - np.roll(g, 1, 1)
    nrm = np.cross(dv, du)
    nrm /= np.linalg.norm(nrm, axis=2)[:, :, None]

    # Work on the unrolled surface: x is metres round, y metres along. The seam goes opposite
    # the opening. Degrees are measured on the middle section.
    (u0, u1), (mid, half) = opening
    m = g[rows // 2] - g[rows // 2].mean(0)
    axis = _unit(g[-1].mean(0) - g[0].mean(0))
    # Local x and y of the section: for (outline, z) lofts these are simply world x and y.
    ex = np.array([1.0, 0, 0]) if abs(axis[0]) < 0.9 else np.array([0, 1.0, 0])
    ex = _unit(ex - axis * (ex @ axis))
    ey = np.cross(axis, ex)
    deg = np.degrees(np.unwrap(np.arctan2(m @ ey, m @ ex)))
    full = np.concatenate([deg, [deg[0] + 360]])

    def column(angle):
        return float(np.interp((angle - deg[0]) % 360 + deg[0], full, np.arange(n + 1)))
    c0, c1 = column(mid - half), column(mid + half)
    if c1 < c0:
        c1 += n
    seam = int(round((c0 + c1) / 2 + n / 2)) % n
    c0, c1 = (c0 - seam) % n, (c1 - seam) % n
    g2, n2 = np.roll(g, -seam, 1), np.roll(nrm, -seam, 1)
    g2, n2 = np.concatenate([g2, g2[:, :1]], 1), np.concatenate([n2, n2[:, :1]], 1)
    cell = around / n
    y0, y1 = u0 * s[-1], u1 * s[-1]
    hole = outline([(c0 * cell, y0), (c1 * cell, y0), (c1 * cell, y1), (c0 * cell, y1)], r, steps)
    # Cut the long straight sides so the rim follows the curved body.
    loop = []
    for p, q in zip(hole.pts, np.roll(hole.pts, -1, 0)):
        k = max(1, round(float(np.linalg.norm(q - p)) / min(cell * 1.1, 0.3)))
        loop += [p + (q - p) * i / k for i in range(k)]
    loop = np.array(loop)

    def at(xy, grid):
        x = np.clip(xy[:, 0] / cell, 0, n - 1e-9)
        y = np.clip(np.interp(xy[:, 1], s, np.arange(rows)), 0, rows - 1 - 1e-9)
        i, j = x.astype(int), y.astype(int)
        fx, fy = (x - i)[:, None], (y - j)[:, None]
        return ((grid[j, i] * (1 - fx) + grid[j, i + 1] * fx) * (1 - fy)
                + (grid[j + 1, i] * (1 - fx) + grid[j + 1, i + 1] * fx) * fy)

    # All grid points that are not in, or crowding, the opening.
    flat, index = [], {}
    keep_away = 0.45 * min(cell, float(lengths.min()))
    for j in range(rows):
        for i in range(n + 1):
            q = np.array([i * cell, s[j]])
            if not _inside(loop, q[None])[0] and _gap(loop, q[None])[0] > keep_away:
                index[(j, i)] = len(flat)
                flat.append(q)
    first = len(flat)
    flat = np.array(flat + list(loop))
    ring = list(range(first, first + len(loop)))
    border = ([(index[(0, i)], index[(0, i + 1)]) for i in range(n)]
              + [(index[(rows - 1, i)], index[(rows - 1, i + 1)]) for i in range(n)]
              + [(index[(j, i)], index[(j + 1, i)]) for j in range(rows - 1) for i in (0, n)])
    edges = border + list(zip(ring, ring[1:] + ring[:1]))
    # Draw the grid lines too, where they are whole, so quads stay tidy.
    edges += [(index[(j, i)], index[(j, i + 1)]) for j in range(1, rows - 1) for i in range(n)
              if (j, i) in index and (j, i + 1) in index and not _inside(loop, np.array([[(i + .5) * cell, s[j]]]))[0]]
    pts, _, faces, came, _, _ = delaunay_2d_cdt([Vector(q) for q in flat], edges, [], 1, 1e-7)
    middles = np.array([flat[[came[i][0] for i in f]].mean(0) for f in faces])
    faces = [f for f, gone in zip(faces, _inside(loop, middles)) if not gone]
    if len(pts) != len(flat):
        raise ValueError("shell: the opening reaches the ends of the body; make it smaller")

    base, N = at(flat, g2), at(flat, n2)
    N /= np.linalg.norm(N, axis=1)[:, None]
    down = _unit(g[-1].mean(0) - g[0].mean(0))
    deep = base - N * thickness
    for (j, i), k in index.items():  # the inner ends sit one thickness in from the outer ends
        if j == 0:
            deep[k] += down * thickness
        elif j == rows - 1:
            deep[k] -= down * thickness
    b = _Builder()
    outer, inner = b.ring(base), b.ring(deep)
    weld_ = list(range(len(flat)))
    for j in range(rows):
        weld_[index[(j, n)]] = index[(j, 0)]
    for f in faces:
        t = [came[i][0] for i in f]
        (ax, ay), (bx, by), (cx, cy) = flat[t]
        if (bx - ax) * (cy - ay) - (by - ay) * (cx - ax) < 0:
            t = t[::-1]
        t = [weld_[i] for i in t]
        b.faces.append(Face([[outer[i] for i in t]], MAIN, 1))
        b.faces.append(Face([[inner[i] for i in t[::-1]]], MAIN, 2))
    for row, flip in ((0, True), (rows - 1, False)):
        loop_ids = [index[(row, i)] for i in range(n)]
        edge = base[loop_ids]
        mid = edge.mean(0)
        spoke = np.linalg.norm(edge - mid, axis=1)[:, None]
        e = min(0.02, 0.35 * thickness, 0.25 * float(spoke.min()))
        rim, full = b.ring(edge - (edge - mid) / spoke * e + down * (-0.6 * e if flip else 0.6 * e)), [outer[i] for i in loop_ids]
        b.band(*((rim, full) if flip else (full, rim)), [(MAIN, 1)] * n, ROUND)
        b.cap([rim], flip)
        b.cap([[inner[i] for i in loop_ids]], not flip)
    # Rim: a chamfer, the thickness, a chamfer. The middle band is set back a little.
    c = min(0.014, 0.25 * thickness)
    toward = np.array([-(np.roll(loop, -1, 0) - np.roll(loop, 1, 0))[:, 1], (np.roll(loop, -1, 0) - np.roll(loop, 1, 0))[:, 0]]).T
    toward /= np.linalg.norm(toward, axis=1)[:, None]
    moved = at(loop + toward * c, g2)
    lip1 = b.ring(moved - N[ring] * c)
    lip2 = b.ring(moved - N[ring] * (thickness - c))
    o_ring, i_ring = [outer[i] for i in ring], [inner[i] for i in ring]
    tags = [(MAIN, 5)] * len(ring)
    b.band(o_ring, lip1, tags, EDGE)
    b.band(lip1, lip2, tags, MAIN, 7)
    b.band(lip2, i_ring, tags, EDGE)
    # Drop the seam's duplicate points.
    sh = b.shape()
    used = sorted({i for f in sh.faces for l in f.loops for i in l})
    new = {v: k for k, v in enumerate(used)}
    sh = Shape(sh.verts[used], [Face([[new[i] for i in l] for l in f.loops], f.kind, f.smooth, f.label) for f in sh.faces])
    sh.opening = base[ring]
    return sh


def _inside(loop, pts):
    """Which points lie inside a 2D loop."""
    a, b = np.asarray(loop), np.roll(loop, -1, 0)
    out = np.zeros(len(pts), bool)
    for (x0, y0), (x1, y1) in zip(a, b):
        cross = (y0 > pts[:, 1]) != (y1 > pts[:, 1])
        if y0 != y1:
            out ^= cross & (pts[:, 0] < (x1 - x0) * (pts[:, 1] - y0) / (y1 - y0) + x0)
    return out


def _gap(loop, pts):
    """Distance from points to a 2D loop."""
    a, b = np.asarray(loop), np.roll(loop, -1, 0)
    best = np.full(len(pts), 1e9)
    for p, q in zip(a, b):
        d = q - p
        t = np.clip((pts - p) @ d / max(d @ d, 1e-12), 0, 1)
        best = np.minimum(best, np.linalg.norm(pts - p - np.outer(t, d), axis=1))
    return best


# --------------------------------------------------------------------------- pipes, hoses, cables

def fasteners(points, normal=(0, 0, 1), size=0.045, kind="hex", washer=False):
    """Bolt heads on a surface. `kind` is hex, dome or countersunk; `size` is the head's width."""
    r, h = size / 2, size * {"hex": 0.6, "dome": 0.45, "countersunk": 0.14}[kind]
    sunk = 0.012
    if kind == "hex":
        levels = [(r, -sunk), (r, h * 0.72), (r * 0.8, h)]
    elif kind == "dome":
        levels = [(r, -sunk), (r, h * 0.25), (r * 0.62, h)]
    else:
        levels = [(r, -sunk), (r, h * 0.3), (r * 0.85, h)]
    one = circle(1, n=6)
    b = _Builder()
    if washer and kind != "countersunk":
        w = circle(r * 1.45, n=10)
        b.stack([_lift(w, -sunk), _lift(w, size * 0.1)], [MAIN], w.tags)
        levels = [(a, z + (size * 0.1 if z > 0 else 0)) for a, z in levels]
    rings = [np.column_stack([one.pts * a, np.full(6, z)]) for a, z in levels]
    tags = [(MAIN, 1 if kind == "dome" else i + 1) for i in range(6)]
    b.stack(rings, [MAIN, ROUND if kind == "dome" else EDGE], tags)
    s = b.shape().as_detail()
    out = []
    for i, p in enumerate(np.asarray(points, float).reshape(-1, 3)):
        # Nobody lines bolts up: turn each head a little differently.
        out.append(s.moved(turn=(i * 37) % 60).moved(turn=along(p, p + np.asarray(normal, float))))
    return join(out)


def ring_points(count, radius, z=0, start=0):
    """Points round a circle about Z, for bolt circles."""
    a = np.radians(start) + np.arange(count) * 2 * math.pi / count
    return np.stack([radius * np.cos(a), radius * np.sin(a), np.full(count, z)], 1)


def flange(radius, bolts=6, thickness=None):
    """Pipe flange with bolts, for a pipe of this radius. Its face is Z = 0, the pipe comes from +Z."""
    t = thickness or max(0.025, 0.28 * radius)
    R = radius + max(0.04, 0.55 * radius)
    disc = lathe([(0, 0), (R, 0), (R, t), (radius * 1.28, t), (radius * 1.08, t + 0.5 * radius + 0.01), (0, t + 0.5 * radius + 0.01)])
    size = min(0.045, 0.6 * (R - radius))
    return disc + fasteners(ring_points(bolts, (R + radius * 1.22) / 2, t), size=max(0.026, size)) if bolts else disc


def pipe(points, radius=0.05, bend=None, ends=("flange", "flange"), bolts=6, n=None):
    """Bent pipe. Each end is "flange", "swage" (a plain collar) or None. Ends take the detail finish."""
    bend = 2.2 * radius if bend is None else bend
    p = [np.asarray(q, float) for q in points]
    parts = [sweep(round_bar(radius, n=n or sides(radius, 8)), p, bend)]
    for end, a, b in ((ends[0], p[0], p[1]), (ends[1], p[-1], p[-2])):
        if end == "flange":
            parts.append(flange(radius, bolts).as_detail().moved(turn=along(a - _unit(b - a) * 0.004, b)))
        elif end == "swage":
            w = 0.9 * radius + 0.02
            parts.append(lathe([(0, 0), (radius * 1.2, 0), (radius * 1.2, w), (radius * 1.02, w + 0.4 * radius), (0, w + 0.4 * radius)])
                         .as_detail().moved(turn=along(a - _unit(b - a) * 0.004, b)))
    return join(parts)


def curve(points, sag=0.0, per=10, leave=(None, None), stub=0.0):
    """Smooth 3D curve through points. `sag` drops the middle of every span by that many metres.

    `leave` gives the direction at each end, pointing away from the coupling, so a hose comes
    straight out of it; `stub` is how far it stays straight. Returns points and distances.
    """
    p = [np.asarray(q, float) for q in points]
    ends = []
    for i, d in ((0, leave[0]), (-1, leave[1])):
        ends.append(p[i])
        if d is not None:
            p[i] = p[i] + _unit(d) * stub
    spans = [float(np.linalg.norm(b - a)) for a, b in zip(p, p[1:])]
    slope = [None] * len(p)  # direction of the curve at each point
    for i in range(1, len(p) - 1):
        a, b = spans[i - 1], spans[i]
        slope[i] = _unit((p[i] - p[i - 1]) / a * b + (p[i + 1] - p[i]) / b * a)
    if leave[0] is not None:
        slope[0] = _unit(leave[0])
    if leave[1] is not None:
        slope[-1] = -_unit(leave[1])

    def reach(i, d):
        """A hose that must turn right round swings wide instead of kinking."""
        along_ = float(slope[i] @ (p[i + 1] - p[i] if i == 0 else p[i] - p[i - 1])) / max(d, 1e-9)
        return d * (1.25 + 0.9 * max(0.0, 0.5 - along_)) if i in (0, len(p) - 1) else d
    out = [ends[0]] if leave[0] is not None and stub else []
    for i, d in enumerate(spans):
        a, b = p[i], p[i + 1]
        m0, m1 = slope[i], slope[i + 1]
        m0 = (b - a if m1 is None else 1.5 * (b - a) - 0.5 * m1 * d) if m0 is None else m0 * reach(i, d)
        m1 = (1.5 * (b - a) - 0.5 * m0) if m1 is None else m1 * reach(i + 1, d)
        # Free ends swing like a chain; ends held by a coupling keep their direction.
        held = slope[i] is not None or slope[i + 1] is not None
        for t in np.arange(0, per) / per:
            q = (a * (2 * t ** 3 - 3 * t ** 2 + 1) + m0 * (t ** 3 - 2 * t ** 2 + t)
                 + b * (3 * t ** 2 - 2 * t ** 3) + m1 * (t ** 3 - t ** 2))
            q = q - np.array([0, 0, sag * (16 * (t * (1 - t)) ** 2 if held else 4 * t * (1 - t))])
            out.append(q)
    out.append(p[-1])
    if leave[1] is not None and stub:
        out.append(ends[1])
    c = np.array(out)
    return c, np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))])


def _coupling(radius):
    """Crimped sleeve, then a hex nut. Starts at Z = 0 where it screws in; the hose comes from +Z."""
    r = radius
    nut = plate(circle(r * 1.75, n=6), r * 1.1 + 0.01, edge=0.18 * r)
    sleeve = lathe([(0, r * 0.8), (r * 1.35, r * 0.8), (r * 1.35, r * 3.2), (r * 1.12, r * 3.6), (0, r * 3.6)], sides(r * 1.3, 8))
    return (nut + sleeve).as_detail()


def hose(points, radius=0.035, sag=0.0, ribs=0.0, leave=(None, None), ends=True, n=None):
    """Rubber hose on a smooth hanging curve, ending in couplings (detail finish).

    `ribs` is the spacing of raised rings in metres; keep it above 0.06 or it turns to noise.
    """
    c, s = curve(points, sag, leave=leave, stub=3.8 * radius if ends else 0)
    step = ribs / 2 if ribs else max(0.03, min(0.12, 1.3 * radius))
    k = max(3, int(round(s[-1] / step)))
    at = np.linspace(0, s[-1], k + 1)
    p = np.stack([np.interp(at, s, c[:, i]) for i in range(3)], 1)
    if not ribs:  # leave out points where the hose runs straight
        keep, last = [0], 0
        for i in range(1, k):
            a, b = _unit(p[i] - p[last]), _unit(p[i + 1] - p[i])
            if a @ b < math.cos(math.radians(12)) or i - last >= 7:
                keep.append(i)
                last = i
        p = p[keep + [k]]
    for i in range(1, len(p) - 1):  # a rubber hose cannot fold; say so instead of drawing a pinch
        a, b = p[i] - p[i - 1], p[i + 1] - p[i]
        turn = math.acos(np.clip(_unit(a) @ _unit(b), -1, 1))
        if turn > 0.1 and (np.linalg.norm(a) + np.linalg.norm(b)) / 2 / turn < 1.8 * radius:
            print(f"hose: bend too tight near {np.round(p[i], 2)}; change `leave` or `sag`, or add a point")
            break
    radii = [radius * (1.14 if ribs and i % 2 else 1) for i in range(len(p))]
    parts = [_tube(p, radii, n or sides(radius, 6))]
    if ends:
        for a, b in ((p[0], p[1]), (p[-1], p[-2])):
            parts.append(_coupling(radius).moved(turn=along(a - _unit(b - a) * 0.012, b)))
    return join(parts)


def cable(points, radius=0.016, sag=0.0, leave=(None, None)):
    """Thin cable on a smooth curve, with a crimped sleeve at each end."""
    c = hose(points, radius, sag, leave=leave, ends=False, n=6)
    p = c.verts
    k = len(p) // 6
    mids = p.reshape(k, 6, 3).mean(1)
    sleeve = lathe([(0, 0), (radius * 1.7, 0), (radius * 1.7, radius * 5), (0, radius * 5)], 6).as_detail()
    return join([c] + [sleeve.moved(turn=along(a - _unit(b - a) * 0.012, b)) for a, b in ((mids[0], mids[1]), (mids[-1], mids[-2]))])


def cable_chain(path, width=0.16, height=0.09, pitch=0.13, bend=0.25, up=(0, 0, 1)):
    """Jointed plastic chain that carries cables to a moving part. Width lies along section x.

    Side plates are the body; the crossbars between them take the detail finish.
    """
    route = _route(path, bend, False)
    p = np.array([q[0] for q in route])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    frames = _frames(route, up)
    count = max(2, int(round(s[-1] / pitch)))
    pitch = s[-1] / count
    t = min(0.028, 0.18 * width)
    side = plate(rect(pitch * 1.3, height, 0.46 * height), t, edge=0.006)
    bar = plate(rect(width - t * 0.4, pitch * 0.58), 0.018, edge=0.004).as_detail()
    parts = []
    for i in range(count):
        a, b = ([np.interp((i + k) * pitch, s, p[:, j]) for j in range(3)] for k in (0, 1))
        d = _unit(np.subtract(b, a))
        k = min(len(frames) - 1, int(np.searchsorted(s, (i + 0.5) * pitch)))
        y = _unit(frames[k][1] - d * (frames[k][1] @ d))
        x = np.cross(y, d)
        m = np.eye(4)
        m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = x, y, d, (np.add(a, b)) / 2
        m = Matrix(m.tolist())
        # Neighbouring links overlap like real ones: every other one is narrower.
        w = width / 2 - (t * 0.75 if i % 2 else 0)
        stand = Matrix(((0, 0, 1, 0), (0, 1, 0, 0), (-1, 0, 0, 0), (0, 0, 0, 1)))  # plate x -> -d, y -> y, z -> x
        parts.append(side.moved(turn=m @ Matrix.Translation((w - t, 0, 0)) @ stand))
        parts.append(side.moved(turn=m @ Matrix.Translation((-w, 0, 0)) @ stand))
        for h in (height * 0.36, -height * 0.36 - 0.018):
            lay = Matrix(((1, 0, 0, 0), (0, 0, 1, h), (0, -1, 0, 0), (0, 0, 0, 1)))  # plate z -> y
            parts.append(bar.moved(turn=m @ lay))
    return join(parts)


# --------------------------------------------------------------------------- small assemblies

def weld(path, size=0.016, bend=0.0):
    """Lumpy weld bead lying in a seam. `size` is its radius."""
    route = _route(path, bend, False)
    p = np.array([q[0] for q in route])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    k = max(3, int(round(s[-1] / max(0.11, size * 6))))
    at = np.linspace(0, s[-1], k + 1)
    q = np.stack([np.interp(at, s, p[:, i]) for i in range(3)], 1)
    lump = 1 + 0.16 * np.sin(np.arange(k + 1) * 2.4) + 0.09 * np.sin(np.arange(k + 1) * 5.1)
    lump[[0, -1]] = 0.55
    return _tube(q, size * lump, 6)


def hinge(length=0.2, radius=0.022, leaf=0.07, knuckles=3):
    """Butt hinge along X on Z = 0: a barrel cut into knuckles between two bolted leaves."""
    gap = 0.012
    each = (length - gap * (knuckles - 1)) / knuckles
    parts = []
    for i in range(knuckles):
        x = -length / 2 + i * (each + gap)
        parts.append(lathe([(0, 0), (radius, 0), (radius, each), (0, each)], 10).moved((x, 0, radius * 0.8), (0, 90, 0)))
    parts.append(lathe([(0, 0), (radius * 0.6, 0), (radius * 0.6, length * 0.98), (0, length * 0.98)], 8)
                 .as_detail().moved((-length * 0.49, 0, radius * 0.8), (0, 90, 0)))
    for s in (1, -1):
        parts.append(plate(rect(length, leaf, 0.015, 0, s * (leaf / 2 + radius * 0.4)), 0.014).moved((0, 0, -0.002)))
        parts.append(fasteners([(x, s * (leaf * 0.6 + radius * 0.4), 0.012) for x in (-length * 0.32, length * 0.32)], size=0.03, kind="dome"))
    return join(parts)


def bracket(width=0.16, reach=0.18, height=0.18, thickness=0.022, bolts=True):
    """Bolted angle bracket. Back plate on the wall plane Y = 0, shelf reaching toward -Y on top, Z = 0."""
    t = thickness
    side = [(0, 0), (-reach, 0), (-reach, -t), (-t, -t, 0.02), (-t, -height), (0, -height)]
    hang = Matrix(((0, -1, 0, 0), (-1, 0, 0, 0), (0, 0, -1, 0), (0, 0, 0, 1)))  # gusset x -> -y, z -> -z
    parts = [_extrude_x(side, width)]
    parts.append(gusset(reach * 0.72, height * 0.72, t * 0.9).moved((0, -t * 0.5, -t * 0.5), hang))
    if bolts:
        parts.append(fasteners([(x, -t, -height * 0.72) for x in (-width * 0.32, width * 0.32)], (0, -1, 0)))
        parts.append(fasteners([(x, -reach * 0.72, 0) for x in (-width * 0.32, width * 0.32)], (0, 0, 1)))
    return join(parts)


def _extrude_x(yz, width):
    """Flat (y, z) profile pushed along X, centred."""
    c = 0.004
    o = outline(yz)
    b = _Builder()
    rings = [(-width / 2, c), (-width / 2 + c, 0), (width / 2 - c, 0), (width / 2, c)]
    b.stack([np.column_stack([np.full(len(o.pts), x), o.inset(d).pts]) for x, d in rings], [EDGE, MAIN, EDGE], o.tags)
    return b.shape()


def pipe_clamp(radius, standoff=0.06, width=0.05):
    """Clamp that holds a pipe to a wall. The wall is Z = 0, the pipe runs along X at Z = standoff + radius."""
    z, t = standoff + radius, 0.016
    R = radius + t
    foot = R + 0.055
    strap = ([(foot, 0), (foot, t), (R, t)] + [(R, z)] + arc(0, z, R, 0, 180, 6)[1:-1] + [(-R, z), (-R, t), (-foot, t), (-foot, 0)])
    parts = [_extrude_x(strap, width)]
    parts.append(fasteners([(0, s * (R + 0.029), t) for s in (1, -1)], size=0.034))
    return join(parts)
