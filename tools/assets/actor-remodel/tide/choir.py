"""Choir. A living pipe colony feeding on one circulatory sac.
Throats open at different heights and fan apart in a ripple when it sings."""

from math import sin, cos, pi
from kit import V, up, side, front, sides, elite, hinge, sweep, rib, hood, fang, hook, bulb, sucker
from anatomy import mouth
from widow import walk, thorax

walk("jade", 1.046)
thorax()
colour = "amber" if elite else "lichen"
bulb("tail", (-3.467, 0, 9.183), (3.932, 3.719, 3.303), "jade", 1, 22)
bulb("tail.001", (-5.229, 0, 8.472), (3.712, 3.154, 2.788), "tide", 1, 18)
for j in range(3):
    p = V((1.6 - j * 1.651, 0, 9.899 + j * 0.21))
    hood(
        "body.001" if not j else "body.002",
        p + front * 1.65,
        p - front * 1.651 + up * 2.159,
        2.574,
        0.979,
        "pitch" if j % 2 else colour,
        up,
        0.547,
        n=14,
    )
    for s, suffix in sides:
        y = side * s
        hood(
            "body.002",
            p + y * 1.017,
            p + y * 3.511 - front * 2.097 - up * 1.294,
            1.343,
            0.884,
            "jade" if j % 2 else colour,
            (up + y).normalized(),
            0.83,
            n=12,
        )
# The rear pair is almost horizontal, the tallest throat points up.
for j, (x, z, h, spread, rake, r) in enumerate(
    [
        (-1.488, 9.431, 3.81, 3.91, 0.307, 1.091),
        (-3.217, 10.158, 6.176, 2.667, 1.931, 1.279),
        (-5.548, 9.988, 3.937, 2.619, 3.492, 1.148),
        (-4.221, 10.131, 8.267, 0, 2.134, 1.36),
    ]
):
    for s in (-1, 1) if spread else (0,):
        y = side * s
        base = V((x, 1.337 * s, z))
        # Grown tubes split into high pipes and lateral voices. Leave
        # open air between the rims even when the throat is closed.
        if elite:
            h, spread, rake, r = [
                (4.144, 6.927, -1.411, 1.289),
                (9.119, 4.569, 1.362, 1.446),
                (3.014, 4.745, 5.668, 1.295),
                # Both ranks sing through the shared flute30 socket.
                (8.267, 0, 2.134, 1.696),
            ][j]
        tip = base + up * h + y * spread - front * rake
        d = (up + 0.483 * front + y * 0.61).normalized()
        if j == 2:
            d = (up - front * 0.847 + y * 0.677).normalized()
        k = hinge(
            "flute" + str(j) + str(s),
            "tail",
            base,
            (-s, 0.43 if s else 1, 0),
            3,
            6,
            22 if s else 16,
            -13,
            0.141 * j + 0.076 * s,
        )
        stem = sweep(
            k,
            [
                (*base, r * 1.181, r),
                (*(base.lerp(tip, 0.318) + y * 0.229), r * 0.881, r * 0.81),
                (*(base.lerp(tip, 0.612) - front * 0.211), r * 0.679, r * 0.669),
                (*(tip - d * 0.832 * r), r * 0.889, r * 0.911),
                (*tip, r * 0.591, r * 0.579),
            ],
            "slate" if j % 2 else "tide",
            6,
            front,
            14,
            2,
            0.361,
            0.114,
        )
        for q in (-0.771, 0.771):
            rib(k, [stem(0.109 + i * 0.371, q) for i in range(11)], 0.167, "ivory", 6)
        sucker(k, tip, d, 1.227 * r, "shell" if j % 2 else colour, 7, 24, 0, "rift")
        if elite:
            # Pleated sacs inflate under the rims. Each one follows
            # its parent flute as it opens to sing.
            band = tip - d * (r * 0.75)
            for i in range(4):
                face = d.orthogonal().normalized()
                phi = pi * 0.5 * i + 0.73
                u = face * cos(phi) + d.cross(face) * sin(phi)
                hood(
                    k,
                    band + u * r * 0.36 - d * (r * 1.486),
                    band + u * r * 0.929 + d * (r * 0.314),
                    r * 0.495,
                    r * 0.513,
                    "jade" if j % 2 else "lichen",
                    u,
                    0.86,
                    6,
                    10,
                )
        # A few short teeth project over the opening like a pitcher plant lid.
        g = d.orthogonal().normalized()
        for i in range(4):
            a = 2 * pi * i / 4
            w = g * cos(a) + d.cross(g) * sin(a)
            hook(
                k,
                7,
                tip + w * r * 0.831,
                tip + w * r * 1.494 + d * r * 0.611,
                tip + w * r * 0.817 + d * r * (1.231 if elite else 0.788),
                0.25 * r,
                "amber" if elite else "lichen",
                8,
            )

sweep(
    "head",
    [
        (2.094, 0, 8.77, 1.039, 1.091),
        (3.288, 0, 8.896, 2.061, 1.72),
        (4.726, 0, 8.784, 1.773, 1.471),
        (5.834, 0, 8.191, 1.041, 0.924),
        (6.589, 0, 7.621, 0.215, 0.383),
    ],
    "pearl",
    2,
    up,
    18,
    3,
    0.43,
    0.127,
)
mouth("head", "jaw", (5.816, 0, 7.092), 1.346, 7)
for s, suffix in sides:
    y = side * s
    hood(
        "head",
        (5.621, 0.711 * s, 8.603),
        (2.389, 2.317 * s, 10.433),
        0.969,
        0.679,
        colour,
        (up + y).normalized(),
        0.779,
        2,
        14,
    )
    fang(
        "mandible_low" + suffix,
        (4.434, 1.013 * s, 7.948),
        (5.669, 2.96 * s, 5.558),
        (7.487, 0.884 * s, 6.941),
        0.711,
        "shell",
        2,
        y,
        n=12,
    )
    rib(
        "jaw",
        [
            (4.818, 0.683 * s, 6.984),
            (5.481, 1.227 * s, 5.313),
            (4.546, 1.709 * s, 3.383),
            (5.173, 1.879 * s, 2.181),
        ],
        0.262,
        "tide",
        2,
    )
    if elite:
        # A pair of low horizontal side horns widen the cluster into a fan.
        p = V((-4.613, 2.536 * s, 9.313))
        t = V((-5.215, 8.688 * s, 10.076))
        fang("tail", p, p + y * 3.341, t + y * 1.63, 1.071, "bronze", 6, up, 1.127, n=12)
        sucker("tail", t, y + up * 0.687, 1.207, "amber", 7, 20, 0, "rift")
