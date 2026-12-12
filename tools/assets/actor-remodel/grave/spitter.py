"""Frilled lizard. A pleated warning fan surrounds the acid pharynx."""

from math import cos, sin

from anatomy import (
    V,
    bulb,
    elite,
    front,
    hook,
    loft,
    mouth,
    scale,
    seam,
    segment,
    side,
    up,
)

shell = "bronze" if elite else "jade"
bulb("bum", (-1.63, 0, 3.349), (1.72, 1.36, 1.37), "acid", 7, 22)
for j in range(3):
    x = -0.03 - 0.595 * j
    scale(
        "bum",
        (x, 0, 3.94 + 0.214 * j),
        (x - 1.42, 0, 4.217 - 0.055 * j),
        0.78 + 0.086 * j,
        0.344,
        up,
        0.45,
        shell,
    )
for s in (-1, 1):
    y = side * s
    for j in range(4):
        x = -0.32 - 0.638 * j
        seam(
            "bum",
            [
                (x, 0, 4.47),
                (x - 0.19, 0.846 * s, 4.39),
                (x - 0.29, 1.381 * s, 3.68),
                (x - 0.32, 1.369 * s, 3.126),
                (x - 0.382, 0.927 * s, 2.447),
            ],
            0.145,
            "bone",
        )
        scale(
            "bum",
            (x, 0.54 * s, 4.168),
            (x - 0.61, 1.23 * s, 3.723),
            0.377,
            0.168,
            (up + y).normalized(),
            0.17,
            shell,
        )
for bone, a, b, r in [
    ("spine", (-0.89, 0, 3.12), (0.767, 0, 3.49), 1.056),
    ("spine1", (0.2, 0, 3.245), (1.62, 0, 3.361), 0.951),
    ("spine2", (1.04, 0, 3.094), (2.21, 0, 3.12), 0.807),
    ("neck", (1.62, 0, 3.238), (2.95, 0, 3.11), 0.667),
]:
    segment(bone, a, b, r, "hide", 1, 0.86, n=16)
    scale(bone, V(b) + up * (r * 0.54), V(a) + up * (r * 0.831), r * 1.04, r * 0.34, up, 0.34, shell)
bulb("neck", (2.29, 0, 2.704), (0.89, 0.874, 0.933), "acid", 7, 18)
loft(
    "head",
    2,
    "shell",
    [
        (1.942, 0, 3.286, 0.43, 0.328),
        (2.37, 0, 3.48, 0.837, 0.539),
        (2.91, 0, 3.4, 0.939, 0.586),
        (3.399, 0, 3.266, 0.834, 0.541),
        (3.793, 0, 3.114, 0.64, 0.359),
        (4.06, 0, 2.976, 0.32, 0.201),
        (4.146, 0, 2.865, 0.118, 0.123),
    ],
    22,
    up,
    0.86,
    0.134,
    front,
)
bulb("jaw", (3.392, 0, 2.198), (0.746, 0.576, 0.253), "slate", 2, 18)
mouth("head", "jaw", (3.766, 0, 2.583), 0.612)
bulb("jaw", (3.652, 0, 2.508), (0.218, 0.336, 0.093), "acid", 7, 14)
for s, suffix in [(-1, ".R"), (1, ".L")]:
    y = side * s
    # Radial pleats grow from the neck, with warmer exposed tissue at each fold.
    extent = 1.96 if elite else 1.57
    for j in range(7):
        a = -0.67 + 0.343 * j
        radial = y * cos(a) + up * sin(a)
        edge = extent * (1 + 0.167 * sin(1.7 * j + 0.29))
        root = V((2.72, 0, 3.13)) + radial * 0.447
        end = V((1.79 + 0.31 * sin(a), 0, 3.14)) + radial * edge
        scale(
            "neck",
            root,
            end,
            edge * 0.271,
            0.138,
            (front + radial * 0.36).normalized(),
            0.135,
            "web" if elite else "acid",
        )
        hook("neck", 6, root, root.lerp(end, 0.56) + front * 0.291, end + radial * 0.14, 0.087, "claw")
    scale(
        "head",
        (3.898, 0.411 * s, 2.92),
        (2.184, 0.967 * s, 3.592),
        0.391,
        0.274,
        (up + y).normalized(),
        0.202,
        shell,
    )
    hook("jaw", 2, (3.258, 0.451 * s, 2.18), (3.661, 0.958 * s, 2.153), (4.111, 0.59 * s, 2.788), 0.161)
    hook(
        "head", 2, (3.722, 0.52 * s, 2.965), (4.108, 0.571 * s, 2.641), (3.926, 0.43 * s, 2.286), 0.117, "ivory"
    )
    seam(
        "head",
        [(3.63, 0.43 * s, 3.349), (3.18, 0.639 * s, 3.671), (2.681, 0.742 * s, 3.758), (2.123, 0.593 * s, 3.53)],
        0.113,
        shell,
    )
    for j in range(3):
        seam(
            "neck",
            [
                (2.091 + j * 0.241, 0.382 * s, 2.021),
                (1.945 + j * 0.241, 0.72 * s, 2.41),
                (2.011 + j * 0.241, 0.8 * s, 3.031),
            ],
            0.072,
            "bone",
        )
    # Folded limbs use every moving knee in the bank. Distal hooks end on deck.
    for prefix, pts in [
        (
            "leg_m",
            [
                (0.57, 1, 3.49),
                (0.29, 1.2, 1.46),
                (0.27, 1.43, 1.14),
                (0.64, 2.73, 3.91),
                (0.5, 3, 3.1),
                (0.25, 2.96, 0.65),
                (0.17, 3.19, 0.29),
                (0.14, 3.51, 0.22),
                (0.19, 3.99, 0.04),
            ],
        ),
        (
            "leg_b",
            [
                (-0.76, 0.76, 2.99),
                (-1.16, 0.77, 1.32),
                (-1.36, 0.87, 0.94),
                (-2.07, 1.82, 3.18),
                (-2.44, 2.07, 2.7),
                (-2.57, 1.84, 0.52),
                (-2.72, 1.93, 0.18),
                (-2.93, 2.14, 0.18),
                (-3.09, 2.36, 0.04),
            ],
        ),
        ("hand", [(1.6, 0.8, 3.2), (1.72, 0.89, 1.18), (2.27, 1.15, 0.89), (3.28, 1.49, 0.045)]),
    ]:
        pts = [V((x, y * s, z)) for x, y, z in pts]
        for j, (a, b) in enumerate(zip(pts, pts[1:])):
            bone = prefix + (str(j) if j else "") + suffix
            if j == len(pts) - 2:
                hook(bone, 5, a, a.lerp(b, 0.55) + up * 0.131, b, 0.25 if prefix == "hand" else 0.142, "ivory")
            else:
                segment(
                    bone,
                    a,
                    b,
                    (0.386, 0.284, 0.39, 0.336, 0.295, 0.178, 0.158)[j],
                    "hide" if j in (0, 1, 2, 5) else "slate",
                    n=12,
                )
            if j in (0, 2, 4) and j < len(pts) - 2:
                normal = (front * 0.56 + y).normalized()
                start, end = (a, b) if j == 2 else (b.lerp(a, 0.196), a)
                scale(
                    bone,
                    start + normal * 0.113,
                    end + normal * 0.29 + up * 0.226,
                    0.414,
                    0.209,
                    normal,
                    0.242,
                    shell,
                )
            if j == 3:
                hook(bone, 6, b, a + y * 0.47, a + y * 0.42 + up * 0.48, 0.18, "claw")
