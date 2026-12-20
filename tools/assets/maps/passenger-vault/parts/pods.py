"""Occupied cryogenic sleeper pod prototypes for Passenger vault.

Pod space: origin at the centre of the pod body, +Y toward the sleeper's head,
+Z out of the front/lid, X across. Scaled uniformly from Map 1's curved capsule
by POD_SCALE = 0.86 (~2.49 m long, ~1.17 m wide) so 9 columns at 1.44 m pitch
fit across the chasm with crisp clamp and rail spacing.

This part only defines prototypes (`pod-closed-a`, `pod-closed-b`, `pod-closed-c`,
`pod-taped`, `pod-closed-far`); `chasm.py` places every world instance.
"""

import math

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from kit import shapes, surface
from kit.shapes import EDGE, MAIN, Face, along, rect

POD_SCALE = 0.86
BANDS = (-0.04 * POD_SCALE, -0.74 * POD_SCALE)
BAND_W = 0.11 * POD_SCALE
PIN_Y, PIN_Z = 0.55 * POD_SCALE, -0.05 * POD_SCALE
LAMP_Y = 0.165 * POD_SCALE

# Right half of Map 1's capsule outline and inner body weighting curve, scaled by POD_SCALE.
_SHELL_BASE = [
    (0, 1.45), (.26, 1.40), (.48, 1.25), (.63, 1.03), (.68, .77), (.665, .50), (.615, .22),
    (.575, -.08), (.57, -.38), (.575, -.65), (.545, -.93), (.44, -1.19), (.25, -1.38), (0, -1.45),
]
_BODY_BASE = [
    (0, 1.17), (.125, 1.135), (.195, 1.03), (.20, .90), (.175, .775), (.315, .64), (.375, .42),
    (.335, .12), (.285, -.18), (.265, -.48), (.235, -.78), (.20, -.97), (.12, -1.10), (0, -1.14),
]
SHELL = [(x * POD_SCALE, y * POD_SCALE) for x, y in _SHELL_BASE]
BODY = [(x * POD_SCALE, y * POD_SCALE) for x, y in _BODY_BASE]


# ------------------------------------------------------------------ rings and skins

def _loop(half):
    """Smooth closed curve from its right half, as dense points with a steady parameter."""
    h = np.array(half, float)
    p = np.concatenate([h[::-1], (h * [-1, 1])[1:-1]])
    out = []
    for i in range(len(p)):
        a, b, c, d = p[i - 1], p[i], p[(i + 1) % len(p)], p[(i + 2) % len(p)]
        for t in np.arange(12) / 12:
            out.append(0.5 * (
                2 * b + (c - a) * t
                + (2 * a - 5 * b + 4 * c - d) * t * t
                + (3 * b - a - 3 * c + d) * t ** 3
            ))
    return np.array(out)


class Outlines:
    """The pod's outline with `n` points spaced to match Map 1's curve density."""

    def __init__(self, n):
        a, b = _loop(SHELL), _loop(BODY)
        step = np.linalg.norm(np.roll(a, -1, 0) - a, axis=1) + 0.5 * np.linalg.norm(np.roll(b, -1, 0) - b, axis=1)
        s = np.concatenate([[0], np.cumsum(step)])
        at = np.linspace(0, s[-1], n, endpoint=False)
        pick = lambda p: np.stack([np.interp(at, s, np.append(p[:, k], p[0, k])) for k in (0, 1)], 1)
        self.n, self.outer = n, pick(a)

    @staticmethod
    def _inward(p, d):
        t = np.roll(p, -1, 0) - np.roll(p, 1, 0)
        t /= np.linalg.norm(t, axis=1)[:, None]
        return p + np.stack([-t[:, 1], t[:, 0]], 1) * d

    def ring(self, z, inset=0.0, toward=0.0):
        """The outline at height z, `inset` metres in, then drawn `toward` (0..1) the spine."""
        p = self._inward(self.outer, inset)
        spine = np.column_stack([np.zeros(self.n), np.clip(p[:, 1], -0.93 * POD_SCALE, 0.77 * POD_SCALE)])
        p = p + (spine - p) * toward
        return np.column_stack([p, np.full(self.n, z)])


def skin(rings, kinds=None, groups=None, loop=False, soft_caps=False):
    """Closed body through matching rings, from its underside outward and up to its top."""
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


def outward(shape):
    """Return the same closed body with faces turned outward."""
    t = shape.triangles()
    a, b, c = (t["verts"][t["tris"][:, i]] for i in range(3))
    if float(np.einsum("ij,ij->i", a, np.cross(b, c)).sum()) > 0:
        return shape
    return shapes.Shape(
        shape.verts,
        [Face([loop[::-1] for loop in f.loops], f.kind, f.smooth, f.label) for f in shape.faces],
    )


class Surface:
    """Queries a shape's height at (x, y) so hardware, windows and sleepers sit cleanly on it."""

    def __init__(self, shape, side=1):
        t = shape.triangles()
        self.tree, self.side = BVHTree.FromPolygons(t["verts"].tolist(), t["tris"].tolist()), side

    def z(self, xy, off=0.0):
        out = []
        for x, y in np.asarray(xy, float):
            hit = self.tree.ray_cast(Vector((x, y, 3.0 * self.side)), Vector((0, 0, -self.side)))[0]
            if hit is None:
                raise ValueError(f"Nothing under {x:.3f}, {y:.3f}")
            out.append(hit.z + off * self.side)
        return np.array(out)


def ribbon(points, width=0.075, thickness=0.014, up=(0, 0, 1), per=3):
    """Closed strip laid along a smooth curve with capped ends."""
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
        f.smooth = f.smooth % 10000 + 10000
    return outward(b.shape())


def strap_over(line, y, width, height):
    """Chamfered clamp band following `line` ((x, z) points at one y), socketed >= 3 cm into shell."""
    p = np.array(line, float)
    d = np.gradient(p, axis=0)
    out = np.stack([-d[:, 1], d[:, 0]], 1)
    out /= np.linalg.norm(out, axis=1)[:, None]
    w, c = width / 2, 0.010
    profile = [(-w, -0.032), (-w, height - c), (-w + c, height), (w - c, height), (w, height - c), (w, -0.032)]
    rings = [np.array([[q[0] + n[0] * h, y + s, q[1] + n[1] * h] for s, h in profile]) for q, n in zip(p, out)]
    tags = [(MAIN, 1), (EDGE, 0), (MAIN, 2), (EDGE, 0), (MAIN, 3), (MAIN, 4)]
    b = shapes._Builder()
    b.stack(rings, [MAIN] * (len(rings) - 1), tags)
    for f in b.faces[:-2]:
        if f.kind == MAIN:
            f.smooth = f.smooth % 10000 + 10000
    return outward(b.shape())


def simple_strap(line, y, width, height):
    """Lean 4-sided clamp band for distant pods, socketed >= 3 cm into the shell."""
    p = np.array(line, float)
    d = np.gradient(p, axis=0)
    out = np.stack([-d[:, 1], d[:, 0]], 1)
    out /= np.linalg.norm(out, axis=1)[:, None]
    w = width / 2
    profile = [(-w, -0.032), (-w, height), (w, height), (w, -0.032)]
    rings = [np.array([[q[0] + n[0] * h, y + s, q[1] + n[1] * h] for s, h in profile]) for q, n in zip(p, out)]
    b = shapes._Builder()
    b.stack(rings, [MAIN] * (len(rings) - 1), [(MAIN, i + 1) for i in range(4)])
    return outward(b.shape())


def across(rings, y):
    """Where a stack of rings crosses plane `y`: (x, z) up the right side, ring by ring."""
    out = []
    for r in rings:
        right = r[r[:, 0] >= -1e-6]
        order = np.argsort(right[:, 1])
        if right[:, 1].min() < y < right[:, 1].max():
            out.append((float(np.interp(y, right[order, 1], right[order, 0])), float(r[0, 2])))
    return out


# ------------------------------------------------------------------ shared capsule geometry

def shell_rings(o, fine=True):
    """Outside of the pressure shell, from the middle of the back up to the rim collar."""
    low = [
        (-.45, 0, .68), (-.435, 0, .42), (-.375, 0, .21), (-.26, 0, .07),
        (-.10, 0, .004), (.03, .004, 0), (.12, .03, 0),
    ]
    if not fine:
        low = [low[i] for i in (1, 3, 6)]
    return [o.ring(z * POD_SCALE, d * POD_SCALE, t) for z, d, t in low]


def lid_rings(o, fine=True):
    """Outside of the lid, from its lip over the dome to the crown."""
    high = [(.295, .05, 0), (.345, .058, .035), (.405, .058, .15), (.445, .058, .33), (.462, .058, .62)]
    if not fine:
        high = [high[i] for i in (0, 2, 4)]
    return [o.ring(z * POD_SCALE, d * POD_SCALE, t) for z, d, t in high]


def band_line(rings, y, lid=False):
    right = across(rings, y)
    left = [(-x, z) for x, z in right]
    return left + right[::-1] if lid else right[::-1] + left


def window_outline(grow=0.0, n=None):
    """Egg-shaped window outline: wide at the shoulders, round over the head."""
    pts = [
        (x * POD_SCALE, y * POD_SCALE)
        for x, y in [(0, .37), (.17, .385), (.265, .47), (.285, .62), (.265, .82), (.205, 1.0), (.11, 1.10), (0, 1.13)]
    ]
    loop = _loop(np.array(pts)[::-1])
    k = np.linspace(0, len(loop), n or 28, endpoint=False).astype(int)
    return Outlines._inward(loop[k], -grow)


def life_light(kit, top, lit=True, n=8):
    """Round lamp below the window, tilted toward (0, 0.34, 1) to face the high south camera."""
    at = (0, LAMP_Y, float(top.z([(0, LAMP_Y)])[0]))
    turn = along((0, 0, 0), (0, 0.34, 1))
    kit.lathe(
        [(0, -0.05 * POD_SCALE), (0.126 * POD_SCALE, -0.05 * POD_SCALE),
         (0.115 * POD_SCALE, 0.028 * POD_SCALE), (0, 0.028 * POD_SCALE)],
        n, r=0, finish="rubber", at=at, turn=turn, wear=0,
    )
    kit.lathe(
        [(0, 0.018 * POD_SCALE), (0.097 * POD_SCALE, 0.018 * POD_SCALE),
         (0.089 * POD_SCALE, 0.058 * POD_SCALE), (0, 0.072 * POD_SCALE)],
        n, r=0, finish="life" if lit else "dark", at=at, turn=turn, wear=0,
    )


def local(kit, mask):
    """Frost mask written in pod space, usable wherever the pod is placed."""
    inv = np.linalg.inv(np.array(kit.matrix))
    return lambda p: mask(p @ inv[:3, :3].T + inv[:3, 3])


# ------------------------------------------------------------------ sleeper relief variants

def _ccw(pts):
    """Ensure a 2D polygon winds counter-clockwise."""
    p = np.asarray(pts, float)
    area = float(np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]))
    return p if area > 0 else p[::-1].copy()


def _oval(cx, cy, rx, ry, angle_deg=0.0, n=14, asym=0.0):
    """Closed CCW oval with optional gentle tilt and cheek turn asymmetry."""
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    lx = rx * np.cos(a) * (1.0 + asym * np.cos(a))
    ly = ry * np.sin(a)
    th = math.radians(angle_deg)
    ct, st = math.cos(th), math.sin(th)
    return _ccw(np.column_stack([cx + lx * ct - ly * st, cy + lx * st + ly * ct]))


def _relief(kit, top, poly, peak, finish="petrol", wear=0.12, base=0.012, crest_tint=0x5B7382, tint_amount=0.42):
    """Rounded volumetric low-relief body resting on `top`, socketed below the dark backing."""
    p = _ccw(poly)
    mid = p.mean(0)
    lay = lambda q, h: np.column_stack([q, top.z(q, h)])
    rings = [
        lay(p, -0.010),
        lay(p, base + 0.004),
        lay(mid + (p - mid) * 0.42, peak),
    ]
    piece = kit.add(outward(skin(rings, soft_caps=True)), finish, wear=wear)
    if crest_tint is not None and tint_amount > 0:
        span = max(peak - base, 1e-4)
        surface.tint(
            piece,
            crest_tint,
            local(kit, lambda pts, t=top, b=base, sp=span: np.clip((pts[:, 2] - t.z(pts[:, :2], b)) / sp, 0, 1)),
            amount=tint_amount,
        )
    return piece


def _sleeper_a(kit, top):
    """Variant A: calm upright head and broad symmetric shoulders."""
    s = POD_SCALE
    right = [
        (0.0, 0.395 * s), (0.195 * s, 0.415 * s), (0.232 * s, 0.525 * s),
        (0.205 * s, 0.650 * s), (0.088 * s, 0.715 * s), (0.062 * s, 0.760 * s),
    ]
    chest = np.array(right + [(-x, y) for x, y in right[:0:-1]])
    neck = _oval(0.0, 0.755 * s, 0.056 * s, 0.055 * s, n=8)
    head = _oval(0.0, 0.875 * s, 0.118 * s, 0.148 * s, n=12)
    _relief(kit, top, chest, 0.029, "petrol")
    _relief(kit, top, neck, 0.025, "petrol", tint_amount=0.22)
    _relief(kit, top, head, 0.039, "petrol", tint_amount=0.50)


def _sleeper_b(kit, top):
    """Variant B: head gently turned/tilted ~11 deg (+0.025 m X offset), asymmetric shoulder line."""
    s = POD_SCALE
    chest = np.array([
        (0.0, 0.395 * s),
        (0.192 * s, 0.415 * s),
        (0.232 * s, 0.560 * s),   # right shoulder raised and fuller
        (0.196 * s, 0.680 * s),
        (0.098 * s, 0.728 * s),
        (0.070 * s, 0.765 * s),
        (-0.044 * s, 0.740 * s),
        (-0.085 * s, 0.665 * s),
        (-0.185 * s, 0.585 * s),  # left shoulder relaxed and lower
        (-0.212 * s, 0.480 * s),
        (-0.172 * s, 0.405 * s),
    ])
    neck = _oval(0.013, 0.748 * s, 0.054 * s, 0.055 * s, angle_deg=-9.0, n=8)
    head = _oval(0.025, 0.865 * s, 0.112 * s, 0.145 * s, angle_deg=-12.0, n=14, asym=0.08)
    _relief(kit, top, chest, 0.028, "petrol")
    _relief(kit, top, neck, 0.025, "petrol", tint_amount=0.22)
    _relief(kit, top, head, 0.038, "petrol", tint_amount=0.50)


def _sleeper_c(kit, top):
    """Variant C: slenderer (~0.86x) sleeper lower on a pillow with a folded blanket ridge."""
    s = POD_SCALE
    w = 0.86
    # Subtle low headrest bolster behind the neck/lower head (kept darker so head silhouette stays crisp).
    pillow = np.array([
        (-0.155 * s, 0.760 * s), (0.155 * s, 0.760 * s),
        (0.165 * s, 0.835 * s), (0.145 * s, 0.885 * s),
        (-0.145 * s, 0.885 * s), (-0.165 * s, 0.835 * s),
    ])
    right = [
        (0.0, 0.390 * s), (0.190 * w * s, 0.405 * s), (0.228 * w * s, 0.495 * s),
        (0.198 * w * s, 0.600 * s), (0.084 * w * s, 0.655 * s), (0.058 * w * s, 0.700 * s),
    ]
    chest = np.array(right + [(-x, y) for x, y in right[:0:-1]])
    neck = _oval(-0.004, 0.708 * s, 0.052 * w * s, 0.050 * s, angle_deg=4.0, n=8)
    head = _oval(-0.006, 0.812 * s, 0.116 * w * s, 0.136 * s, angle_deg=5.0, n=12)
    # Folded blanket cuff curving gently across the upper chest.
    blanket = np.array([
        (-0.185 * s, 0.455 * s), (-0.090 * s, 0.435 * s), (0.0, 0.430 * s),
        (0.090 * s, 0.440 * s), (0.185 * s, 0.465 * s), (0.205 * s, 0.525 * s),
        (0.105 * s, 0.515 * s), (0.0, 0.505 * s), (-0.105 * s, 0.510 * s), (-0.205 * s, 0.515 * s),
    ])
    _relief(kit, top, pillow, 0.020, "rubber", wear=0, crest_tint=0x2B3842, tint_amount=0.60)
    _relief(kit, top, chest, 0.026, "petrol")
    _relief(kit, top, neck, 0.024, "petrol", tint_amount=0.22)
    _relief(kit, top, head, 0.036, "petrol", tint_amount=0.50)
    _relief(kit, top, blanket, 0.033, "slate", wear=0.06, crest_tint=0x7F95A0, tint_amount=0.35)


# ------------------------------------------------------------------ doctor's cloth tape

def _medical_tape(kit, body, frame):
    """One ~0.30 m strip of white medical cloth tape across the upper-right bezel onto the lid."""
    surf = Surface(shapes.join([body, frame]))
    body_surf = Surface(body)

    # Natural slight angle starting squarely on the upper-right bezel shoulder onto the ceramic lid.
    a = np.array([0.194, 0.824])
    b = np.array([0.468, 0.708])
    ts = np.linspace(0.0, 1.0, 11)
    tangent = b - a
    tangent = tangent / np.linalg.norm(tangent)
    side = np.array([-tangent[1], tangent[0]])

    xys = [a + (b - a) * t for t in ts]
    half_w = 0.052
    z_raw = []
    for xy in xys:
        # Take max height across the tape width so the top face clears the bezel and lid dome cleanly.
        zs = [float(surf.z([xy + side * d])[0]) for d in (-half_w, 0.0, half_w)]
        z_raw.append(max(zs))

    # Smooth the bezel-to-lid drop so the cloth tape drapes cleanly without spline overshoot,
    # keeping centerline seated near the surface (underside embedded, top proud).
    z_smooth = np.array(z_raw, float)
    for _ in range(3):
        nxt = z_smooth.copy()
        nxt[1:-1] = 0.25 * z_smooth[:-2] + 0.50 * z_smooth[1:-1] + 0.25 * z_smooth[2:]
        z_smooth = np.maximum(nxt, np.array(z_raw) - 0.0025)
    z_smooth += 0.002

    points, ups = [], []
    eps = 0.022
    for xy, z_seat in zip(xys, z_smooth):
        bx0 = float(body_surf.z([xy - [eps, 0]])[0])
        bx1 = float(body_surf.z([xy + [eps, 0]])[0])
        by0 = float(body_surf.z([xy - [0, eps]])[0])
        by1 = float(body_surf.z([xy + [0, eps]])[0])
        nrm = shapes._unit(np.array([-(bx1 - bx0) / (2 * eps), -(by1 - by0) / (2 * eps), 1.0]))
        points.append([xy[0], xy[1], float(z_seat)])
        ups.append(nrm)

    kit.add(ribbon(points, width=2 * half_w, thickness=0.032, up=ups, per=1), "tape", wear=0)


# ------------------------------------------------------------------ near-tier closed pod

def _closed_pod(kit, sleeper_fn, frost_amount, taped=False):
    s = POD_SCALE
    o = Outlines(30)
    low, high = shell_rings(o, False), lid_rings(o, False)
    body = skin(
        low + [o.ring(0.135 * s, 0.075 * s), o.ring(0.215 * s, 0.075 * s)] + high,
        groups=[1, 1, 2, 3, 4, 5, 5],
        soft_caps=True,
    )
    with kit.collect() as pieces:
        kit.add(body, "ceramic")
        for y in BANDS:
            kit.add(simple_strap(band_line(low, y), y, BAND_W, 0.03 * s), "petrol")
            kit.add(strap_over(band_line(high, y, True), y, BAND_W, 0.03 * s), "petrol")
            for side in (-1, 1):  # left hinge, right latch bridging the collar seam
                kit.plate(
                    rect(0.13 * s, 0.15 * s, 0), 0.24 * s, edge=0,
                    finish="petrol", at=(side * 0.575 * s, y, 0.06 * s),
                )
        for side in (-1, 1):  # lifting-pin sockets
            kit.lathe(
                [(0, 0), (0.13 * s, 0), (0.10 * s, 0.19 * s), (0, 0.19 * s)],
                8, r=0, finish="petrol", at=(side * 0.55 * s, PIN_Y, PIN_Z), turn=(0, side * 90, 0),
            )

        # Insulated return from the left shoulder gland to the upper clamp block.
        # Both the 1.40 m and 1.44 m pitch racks carry this socket.
        feed = [(-.395, .70, .29), (-.395, .70, .465), (-.465, .67, .51),
                (-.59, .54, .445), (-.685, .31, .25), (-.71, .15, .02),
                (-.71, BANDS[0], -.125)]
        kit.add(shapes._tube(feed, [.047] * len(feed), 7, up=(1, 0, 0)), "hose", wear=0)
        kit.lathe(
            [(0, 0), (.103, 0), (.103, .125), (.076, .16), (0, .16)],
            8, r=0, finish="steel", at=(-.395, .70, .265), wear=0,
        )

        top = Surface(body)
        lay = lambda p, h: np.column_stack([p, top.z(p, h)])
        n = 20

        # Dark recessed interior backing inside the window, 1.2-1.4 cm proud of ceramic lid.
        backing_edge = window_outline(0.002 * s, n)
        bmid = backing_edge.mean(0)
        backing = outward(skin(
            [lay(backing_edge, -0.018), lay(backing_edge, 0.012), lay(bmid + (backing_edge - bmid) * 0.55, 0.014)],
            soft_caps=True,
        ))
        kit.add(backing, "rubber", wear=0)

        # A brushed lip catches the overhead wash above the inset pane.
        frame = outward(skin(
            [
                lay(window_outline(0.109 * s, n), -0.020),
                lay(window_outline(0.087 * s, n), 0.076),
                lay(window_outline(-0.010 * s, n), 0.104),
                lay(window_outline(-0.018 * s, n), -0.016),
            ],
            groups=[1, 2, 3, 4],
            loop=True,
        ))
        rim = kit.add(frame, "steel", wear=0)
        surface.tint(rim, 0xE2EFF4, local(kit, lambda p: np.clip(
            (p[:, 2] - top.z(p[:, :2]) - .04) / .035, 0, 1)), amount=.88)

        # Volumetric sleeper silhouette inside the dark backing.
        sleeper_fn(kit, top)

        # Frosted ice canopy dome: closed convex shell with hollow underside >= 1.5 cm
        # above every sleeper relief peak and the dark backing, rim socketed into bezel.
        pane = window_outline(0.006 * s, n)
        pmid = pane.mean(0)
        glass = outward(skin(
            [
                lay(pmid + (pane - pmid) * 0.52, 0.058),
                lay(pmid + (pane - pmid) * 0.84, 0.052),
                lay(pane, 0.035),
                lay(pane, 0.044),
                lay(pmid + (pane - pmid) * 0.84, 0.064),
                lay(pmid + (pane - pmid) * 0.52, 0.070),
            ],
            groups=[1, 1, 2, 3, 3],
            soft_caps=True,
        ))
        lens = kit.add(glass, "ice", wear=0)
        surface.tint(lens, 0x092439, lambda p: np.ones(len(p)))
        # Condensation gathers on one cold shoulder and trails down the seal.
        # Leave the centre clear so the head and blanket read through the pane.
        def mist(p):
            x, y = p[:, 0] / s, p[:, 1] / s
            drift = (frost_amount - .54) * 4
            edge = ((x - drift * .09) / .28) ** 2 + ((y - .74) / .39) ** 2
            return np.clip((edge - .46) * 1.35 + .16 * np.sin(y * 17 + drift), 0, 1)

        surface.tint(lens, 0xBCE7F4, local(kit, mist), amount=frost_amount)

        if taped:
            _medical_tape(kit, body, frame)

    life_light(kit, top, True, 10)
    cold = lambda p: np.clip((p[:, 1] / s - 0.45) * 1.3, 0, 1) * np.clip(np.abs(p[:, 0] / s) * 2.2 - 0.35, 0, 1)
    surface.frost(pieces[:1], mask=local(kit, cold), amount=frost_amount)


# ------------------------------------------------------------------ lean mid/deep-tier pod

def _closed_pod_far(kit):
    """Lean occupied pod for tiers >= 2 and distant racks: capsule silhouette, bands, dark window, life light."""
    s = POD_SCALE
    o = Outlines(24)
    rings = [
        o.ring(-0.40 * s, 0, 0.25),
        o.ring(-0.10 * s, 0.004 * s),
        o.ring(0.15 * s, 0.03 * s),
        o.ring(0.345 * s, 0.058 * s, 0.035),
        o.ring(0.462 * s, 0.058 * s, 0.62),
    ]
    body = skin(rings, groups=[1, 1, 2, 2], soft_caps=True)
    kit.add(body, "ceramic")

    top = Surface(body)
    lay = lambda p, h: np.column_stack([p, top.z(p, h)])

    pane = window_outline(0.084 * s, 12)
    dark = window_outline(-0.005 * s, 12)
    kit.add(outward(skin([lay(pane, -0.020), lay(pane, 0.038)], soft_caps=True)), "steel")
    kit.add(outward(skin([lay(dark, 0.014), lay(dark, 0.050)], soft_caps=True)), "rubber", wear=0)

    # Subtle dark head bump inside the recessed window.
    head = _oval(0.0, 0.84 * s, 0.115 * s, 0.145 * s, n=8)
    hmid = head.mean(0)
    bump = kit.add(
        outward(skin([lay(head, 0.036), lay(hmid + (head - hmid) * 0.55, 0.066)], soft_caps=True)),
        "rubber", wear=0,
    )
    surface.tint(
        bump, 0x26343E,
        local(kit, lambda pts, t=top: np.clip((pts[:, 2] - t.z(pts[:, :2], 0.050)) / 0.016, 0, 1)),
        amount=0.85,
    )

    for y in BANDS:
        kit.add(simple_strap(band_line(rings[2:], y, True), y, BAND_W, 0.025), "petrol")

    life_light(kit, top, True, 8)


def build(kit):
    with kit.prototype("pod-closed-a"):
        _closed_pod(kit, _sleeper_a, frost_amount=0.55)
    with kit.prototype("pod-closed-b"):
        _closed_pod(kit, _sleeper_b, frost_amount=0.40)
    with kit.prototype("pod-closed-c"):
        _closed_pod(kit, _sleeper_c, frost_amount=0.68)
    with kit.prototype("pod-taped"):
        _closed_pod(kit, _sleeper_a, frost_amount=0.55, taped=True)
    with kit.prototype("pod-closed-far"):
        _closed_pod_far(kit)
