"""Wear, dirt, frost and light, painted into corner colors.

Every function takes `pieces`: one piece from `kit.add`, a list of them, or a whole
`with kit.collect() as pieces:` block. Points are in the same space you are building in,
so they work inside `kit.placed(...)`. Effects are painted in the order you call them.

Color only exists at corners of triangles. Where a gradient or a spot is needed on a big
flat face, these functions cut that face locally; everything else stays cheap.
"""

import math

import numpy as np
from mathutils import Matrix, Vector

try:
    from . import shapes
except ImportError:
    import shapes

DIRT = np.array([0.020, 0.016, 0.012])
FROST = np.array([0.62, 0.76, 0.86])


def linear(srgb_hex):
    """A color, '#rrggbb' or 0xRRGGBB, as the linear numbers the game lights with."""
    h = f"{srgb_hex:06x}" if isinstance(srgb_hex, int) else srgb_hex.lstrip("#")
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def noise(p, scale=1.0, seed=0):
    """Smooth random value 0..1 at each point. `scale` is blobs per metre."""
    q = np.asarray(p, float) * scale + seed * 17.31
    i = np.floor(q).astype(np.int64)
    f = q - i
    f = f * f * (3 - 2 * f)

    def lattice(dx, dy, dz):
        h = (i[:, 0] + dx) * 374761393 + (i[:, 1] + dy) * 668265263 + (i[:, 2] + dz) * 2147483647 + seed * 1274126177
        h = (h ^ (h >> 13)) * 1274126177 & 0xFFFFFFFF
        return ((h ^ (h >> 16)) & 0xFFFF) / 65535.0
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = ((f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2]))
                out = out + w * lattice(dx, dy, dz)
    return out


def _step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def _mix(a, b, t):
    return a + (b - a) * np.asarray(t)[:, None]


def _many(pieces):
    return list(pieces) if isinstance(pieces, (list, tuple)) else [pieces]


def _world(piece, points):
    m = np.array(piece.kit.matrix)
    return np.asarray(points, float).reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]


def _near(p, points, radius):
    """1 at the nearest of `points`, fading to 0 at `radius`."""
    best = np.full(len(p), 1e9)
    for q in points:
        best = np.minimum(best, np.linalg.norm(p - q, axis=1))
    return np.clip(1 - best / radius, 0, 1)


# ------------------------------------------------------------------ cutting faces locally

def _flat_faces(piece):
    """Large flat faces of a piece in world space: index, points of each loop, direction."""
    V = piece.world_verts()
    for index, f in enumerate(piece.shape.faces):
        if f.kind != shapes.MAIN:
            continue
        p = V[f.loops[0]]
        n = np.cross(p, np.roll(p, -1, 0)).sum(0)
        size = np.linalg.norm(n)
        if size < 1e-9:
            continue
        n = n / size
        if piece.flip:
            n = -n
        yield index, f, p, n, size / 2


def subdivide(pieces, size=0.3, near=None, radius=None, above=None, below=None):
    """Cut faces and edges into steps of `size` so colors can change across them.

    Limit it with `near` points and a `radius`, or world heights `below` / `above`.
    """
    for piece in _many(pieces):
        V = piece.world_verts()
        spots = None if near is None else _world(piece, near)

        def wanted(p):
            ok = np.ones(len(p), bool)
            if below is not None:
                ok &= p[:, 2] < below
            if above is not None:
                ok &= p[:, 2] > above
            if spots is not None:
                ok &= _near(p, spots, radius or size * 3) > 0
            return ok

        for index, f, p, n, area in list(_flat_faces(piece)):
            low, high = p.min(0), p.max(0)
            if below is not None and low[2] >= below or above is not None and high[2] <= above:
                continue
            if spots is not None and not any(np.linalg.norm(np.clip(q, low, high) - q) < (radius or size * 3) for q in spots):
                continue
            for l in f.loops:
                for a, b in zip(l, l[1:] + l[:1]):
                    k = int(round(np.linalg.norm(V[a] - V[b]) / size))
                    if k > 1 and wanted(V[a] + (V[b] - V[a]) * np.linspace(0, 1, 9)[:, None]).any():
                        e = (min(a, b), max(a, b))
                        piece.cuts[e] = max(k, piece.cuts.get(e, 1))
            if area < size * size * 1.5:
                continue
            axes = shapes._plane(n)
            o = p[0]
            flat = (p - o) @ axes.T
            lo, hi = flat.min(0), flat.max(0)
            xs, ys = (np.arange(a + size / 2, b, size) for a, b in zip(lo, hi))
            if not len(xs) or not len(ys):
                continue
            g = np.array([(x + (size / 2 if j % 2 else 0), y) for j, y in enumerate(ys) for x in xs])
            g = g[_room(piece, f, g, o, axes, size * 0.4)]
            if len(g):
                w = o + g @ axes
                piece.add_points(index, w[wanted(w)])


def _room(piece, f, flat, o, axes, margin):
    """Which flat points sit inside the face with some room to its edges."""
    V = piece.world_verts()
    ok = np.ones(len(flat), bool)
    for i, l in enumerate(f.loops):
        loop = (V[l] - o) @ axes.T
        ins = shapes._inside(loop, flat)
        ok &= (ins if i == 0 else ~ins) & (shapes._gap(loop, flat) > margin)
    return ok


# ------------------------------------------------------------------ the effects

def edge_wear(pieces, amount=1.0, touch=(), radius=0.5, scale=2.6):
    """How worn the chamfers are. Every piece starts at 0.6; 0 is factory new, 1 is heavy use.

    `touch` points are where hands, boots or loads rub: wear is solid within `radius`.
    """
    for piece in _many(pieces):
        piece.wear = (amount, _world(piece, touch) if len(touch) else None, radius, scale)


def paint_wear(c, wear):
    """Called by the kit first, before any other effect."""
    amount, touch, radius, scale = wear
    if amount <= 0:
        return
    n = 0.65 * noise(c.p, scale, 3) + 0.35 * noise(c.p, scale * 3.1, 4)
    level = n + 0.16 * c.tip + 0.34 * (amount - 0.6)
    if touch is not None:
        level = level + 0.5 * _near(c.p, touch, radius)
    w = _step(0.44, 0.60, level) * min(1, 0.45 + 0.55 * amount) * c.rubbed
    c.color = _mix(c.color, c.edge, w)


def grime(pieces, from_floor=0.6, under=0.5, amount=0.75, floor=0.0):
    """Dirt: darker toward the floor up to height `from_floor`, and on faces that look down."""
    if from_floor:
        subdivide(pieces, max(0.22, from_floor / 3), below=floor + from_floor)

    def paint(c):
        ragged = 0.65 + 0.7 * noise(c.p, 3.0, 11)
        low = np.clip(1 - (c.p[:, 2] - floor) / max(from_floor, 1e-6), 0, 1) ** 1.3 if from_floor else 0
        a = np.clip(np.maximum(low * ragged, under * _step(0.2, 0.9, -c.n[:, 2])) * amount, 0, 0.92)
        c.color = _mix(c.color, DIRT + c.color * 0.12, a)
    for piece in _many(pieces):
        piece.effects.append(paint)


def streaks(pieces, points, length=0.6, width=0.05, amount=0.6, color=None):
    """Drips running down an upright face from each point. Points may be up to 8 cm off the face."""
    pieces = _many(pieces)
    tint = DIRT if color is None else linear(color)
    for k, q in enumerate(_world(pieces[0], points)):
        best = None
        for piece in pieces:
            for index, f, p, n, _ in _flat_faces(piece):
                off = (q - p[0]) @ n
                if abs(n[2]) > 0.6 or abs(off) > 0.08 or (best and abs(off) >= best[0]):
                    continue
                down = shapes._unit(np.array([0, 0, -1.0]) + n * n[2])
                side = np.cross(n, down)
                axes = np.stack([side, down])
                start = ((q - n * off) - p[0]) @ axes.T
                if _room(piece, f, start[None] + [[0, 0.012]], p[0], axes, 0.004)[0]:
                    best = (abs(off), piece, index, f, p[0], n, axes, start)
        if best is None:
            print(f"streaks: no upright face within 8 cm of {np.round(q, 2)}")
            continue
        _, piece, index, f, o, n, axes, start = best
        run = length * (0.75 + 0.5 * float(noise(q[None], 5, k)[0]))
        rows = [(0.02, 0.7), (0.3, 1), (0.65, 0.7), (1, 0)]
        flat = np.array([(x * width * w, max(0.012, t * run)) for t, w in rows for x in ((-1, 0, 1) if w else (0,))]) + start
        ok = _room(piece, f, flat, o, axes, 0.006)
        piece.add_points(index, (o + flat @ axes)[ok])
        top, down, side = o + start @ axes, axes[1], axes[0]

        def paint(c, top=top, down=down, side=side, n=n, run=run):
            d = c.p - top
            along, across, off = d @ down, np.abs(d @ side), np.abs(d @ n)
            a = (np.clip(1 - across / width, 0, 1) * np.clip(1 - along / run, 0, 1) ** 0.6
                 * (along > -0.01) * (off < 0.01) * (c.face_n @ n > 0.9))
            c.color = _mix(c.color, tint, np.clip(a * amount, 0, 1))
        piece.effects.append(paint)


def frost(pieces, points=None, radius=1.0, up_bias=0.6, mask=None, amount=0.9, detail=None):
    """Pale ice around cold `points`, strongest on faces that look up, with a ragged edge.

    `mask(points) -> 0..1` can replace the points: it gets an (N, 3) array of world positions.
    `detail` is how finely faces are cut there; smaller is more ragged and costs triangles.
    """
    detail = detail or min(0.14, max(0.06, radius / 12))
    pieces = _many(pieces)
    if points is not None:
        subdivide(pieces, detail, near=points, radius=radius)
    spots = None if points is None else _world(pieces[0], points)

    def paint(c):
        near = _near(c.p, spots, radius) if mask is None else np.asarray(mask(c.p), float)
        up = 1 - up_bias + up_bias * _step(-0.1, 0.8, c.n[:, 2])
        rag = 0.5 * noise(c.p, 5, 21) + 0.5 * noise(c.p, 13, 22)
        a = _step(0.36, 0.48, near * (0.45 + 0.55 * up) + (rag - 0.5) * 0.7) * (near > 0) * (0.35 + 0.65 * up) * amount
        c.color = _mix(c.color, FROST, a)
    for piece in pieces:
        piece.effects.append(paint)


def tint(pieces, color, where, amount=1.0):
    """Paint any color where `where(points) -> 0..1` says so. Cut the faces first with `subdivide`."""
    rgb = linear(color)
    for piece in _many(pieces):
        piece.effects.append(lambda c: setattr(c, "color", _mix(c.color, rgb, np.clip(where(c.p), 0, 1) * amount)))


def glow(pieces, where=None):
    """Move whole pieces, or triangles whose centre passes `where(points) -> bool`, to the glow material."""
    for piece in _many(pieces):
        piece.glow = where or (lambda p: np.ones(len(p), bool))
