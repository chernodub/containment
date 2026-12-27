"""Anatomy shared by the Tide sculpts. Coordinates are in the parent's
original bind space, +X towards the mouth, +Z dorsal. MIT."""

import sys
from math import asin, cos, sin, floor, pi
from anatomy import (
    V,
    up,
    front,
    side,
    verts,
    bridge,
    faces,
    weights,
    paint,
    regions,
    ease as ease,
    bulb,
    hook,
    signed,
    rank as rank,
    elite as elite,
    unit as unit,
)

species = sys.argv[-4]
hinges = []
sides = ((-1, ".R"), (1, ".L"))


def hinge(
    name,
    parent,
    point,
    axis,
    idle,
    walk,
    load,
    snap,
    lag=0,
    rate=1,
    *,
    bank=0,
    trim=0,
    slide=None,
    sway=0,
    retract=0,
    swell=0,
):
    """Parent-space flexion. Strike, release and recovery use the native clocks."""
    if species == "matron":
        # The Matron template is Y up, with the mouth on the Z axis.
        point, axis = [(y, z, x) for x, y, z in (point, axis)]
    hinges.append(
        dict(
            name=name,
            parent=parent,
            point=list(point),
            axis=list(axis),
            idle=idle,
            walk=walk,
            load=load,
            snap=snap,
            lag=lag,
            rate=rate,
        )
    )
    if bank:
        hinges[-1]["bank"] = bank
    if trim:
        hinges[-1]["trim"] = trim
    if slide:
        hinges[-1]["slide"] = slide
    if sway:
        hinges[-1]["sway"] = sway
    if retract:
        hinges[-1]["retract"] = retract
    if swell:
        hinges[-1]["swell"] = swell
    return name


def finish_faces(start, n, rows, region):
    for poly in bridge(start, n, rows):
        for i in range(2, len(poly)):
            faces.append((poly[0], poly[i - 1], poly[i]))
            regions.append(region)


def curve(rows, steps):
    """Smooth through sculpted sections, including widths and thicknesses."""
    for i, (p, q) in enumerate(zip(rows, rows[1:])):
        prev, after = rows[max(0, i - 1)], rows[min(len(rows) - 1, i + 2)]
        for j in range(steps):
            t = j / steps
            yield tuple(
                a + 0.5 * t * ((b - m) + t * ((2 * m - 5 * a + 4 * b - c) + t * (-m + 3 * a - 3 * b + c)))
                for m, a, b, c in zip(prev, p, q, after)
            )
    yield rows[-1]


def sweep(bone, rows, kind="shell", region=6, guide=up, n=12, steps=2, keel=0, flutes=0, power=0.86):
    """Fluted carapace, load-bearing limb, or a full tang cutting blade.
    Transport the frame around tight bends, without flipping at a vertical tip.
    The keel, cartilage lip and fluted valleys are modelled on the outer face."""
    sections = list(curve(rows, steps))
    spine = [V(r[:3]) for r in sections]
    start, last = len(verts), None
    for j, (p, row) in enumerate(zip(spine, sections)):
        t = j / (len(sections) - 1)
        tangent = (spine[min(j + 1, len(spine) - 1)] - spine[max(0, j - 1)]).normalized()
        across = guide.cross(tangent) if last is None else last - last.dot(tangent) * tangent
        if across.length < 0.001:
            across = tangent.orthogonal()
        across.normalize()
        last = across
        normal = tangent.cross(across)
        w, h = max(0.0001, row[3]), max(0.0001, row[4])
        for i in range(n):
            angle = 2 * pi * i / n
            u, v = signed(sin(angle), power), signed(-cos(angle), power)
            contour = max(0, v) * max(0, sin(t * pi)) ** 0.65
            ridge = (1 - abs(u)) ** 3 - 0.16 * cos(u * 3 * pi)
            relief = keel * ridge + flutes * (0.25 + 0.75 * cos(4 * pi * u + 0.42 * t))
            point = p + across * (w * u) + normal * (h * (v + contour * relief))
            verts.append(point)
            weights.append(bone(point, t, u) if callable(bone) else {bone: 1})
            paint.append((kind, t, abs(u) ** 5 + 0.31 * contour * max(0, ridge)))
    finish_faces(start, n, len(spine), region + 10 * {"furnace": 1, "vent": 2, "acid": 1}.get(kind, 0))

    # Mount ridges, valves and lip colour in the actual swept surface. t is a
    # (fractional) section number. u crosses the dorsal face from -1 to 1.
    def surface(t, u):
        row = min(len(spine) - 1, max(0, t * steps))
        arc = n * (0.5 - asin(signed(max(-1, min(1, u)), 1 / power)) / (2 * pi))

        def point(k):
            a = start + k * n + floor(arc)
            return verts[a].lerp(verts[a + 1], arc - floor(arc))

        return point(floor(row)).lerp(point(min(len(spine) - 1, floor(row) + 1)), row - floor(row))

    return surface


def fang(bone, a, b, c, r, kind="ivory", region=2, guide=side, flat=0.74, n=10):
    a, b, c = V(a), V(b), V(c)
    rows = []
    for t, w in [(0, 0.72), (0.16, 1), (0.48, 0.72), (0.77, 0.37), (1, 0.015)]:
        p = a * (1 - t) ** 2 + b * (2 * t * (1 - t)) + c * t * t
        rows.append((*p, r * w, r * flat * w))
    sweep(bone, rows, kind, region, guide, n, 2 if n > 8 else 1, 0.28, power=0.79)


def rib(bone, pts, r, kind="bone", region=6, guide=up, n=7):
    rows = []
    for i, p in enumerate(pts):
        width = r * (0.26 + 0.74 * max(0, sin(pi * i / (len(pts) - 1))) ** 0.45)
        rows.append((*p, width, width * 0.84))
    sweep(bone, rows, kind, region, guide, n, 1 if len(pts) > 5 else 2, 0.16)


def hood(bone, a, b, width, height, kind, guide=up, arch=0.2, region=6, n=16):
    """Broad mineral accretion with a bullnose, suture and recurved lip."""
    a, b = V(a), V(b)
    rows = []
    for t, w, h, lift in [
        (0, 0.16, 0.12, -0.2),
        (0.18, 0.73, 0.77, 0.13),
        (0.44, 1, 0.97, 0.72),
        (0.73, 0.88, 0.69, 0.88),
        (0.91, 0.55, 0.42, 0.93),
        (1, 0.12, 0.08, 1.08),
    ]:
        p = a.lerp(b, t) + guide * (lift * height * arch)
        rows.append((*p, w * width, h * height))
    return sweep(bone, rows, kind, region, guide, n, 1 if n <= 12 else 2, 0.68, 0.14, 0.8)


def sucker(bone, center, axis, r, kind="gum", region=2, n=18, teeth=0, lining="throat"):
    """Gently lobed radial valve with an actual recessed centre and rolled lip."""
    axis = V(axis).normalized()
    x = axis.orthogonal().normalized()
    z = axis.cross(x)
    center = V(center)
    start = len(verts)
    sections = [
        (-0.52, 0.38),
        (-0.28, 0.84),
        (0.01, 1),
        (0.17, 0.95),
        (0.27, 0.75),
        (0.15, 0.64),
        (-0.19, 0.47),
        (-0.27, 0.09),
    ]
    for j, (d, w) in enumerate(sections):
        for i in range(n):
            t = 2 * pi * i / n
            p = center + r * (axis * d + w * (1 + 0.043 * cos(5 * t)) * (x * cos(t) + z * sin(t)))
            verts.append(p)
            paint.append((kind, 0.24 + 0.7 * sin(pi * j / 7), abs(cos(5 * t)) ** 4))
            weights.append({bone: 1})
    finish_faces(start, n, len(sections), region)
    bulb(bone, center - axis * (r * 0.035), (0.14 * r, 0.59 * r, 0.59 * r), lining, region, 14, axis)
    for i in range(teeth):
        angle = pi * 2 * i / teeth
        direction = x * cos(angle) + z * sin(angle)
        m = center + direction * (r * 0.72)
        hook(
            bone,
            region,
            m + axis * r * 0.16,
            m + axis * r * 0.53,
            center + direction * r * (0.30 + 0.09 * (i % 2)) + axis * r * 0.18,
            r * 0.092,
            "ivory",
            7,
        )


def support(bone, a, b, r, shell="slate", region=5, tip=0.68, bow=None):
    """Ligament and overlapping exoskeleton with a visible insertion around the distal joint."""
    a, b = V(a), V(b)
    axis = (b - a).normalized()
    guide = up if abs(axis.z) < 0.83 else front
    offset = V(bow) if bow else guide * r * 0.22
    rows = []
    for t, w in [
        (-0.05, 0.44),
        (0.07, 0.89),
        (0.27, 1),
        (0.68, 0.68 + tip * 0.29),
        (0.92, tip),
        (1.055, tip * 0.6),
    ]:
        p = a.lerp(b, t) + offset * sin(t * pi)
        rows.append((*p, w * r, w * r * 0.91))
    sweep(bone, rows, shell, region, guide, 10, 1, 0.27, 0.12)
    if tip > 0.55:
        bulb(bone, a, (r * 0.86, r * 0.82, r * 0.80), "sinew", region, 8, axis)
