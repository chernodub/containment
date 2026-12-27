"""Quillback. A porcupine comb lies flat behind four forward launch grooves.
The dorsal quills stand on end as the discharge muscles contract."""

from math import sin, cos
from kit import V, up, side, front, sides, elite, hinge, sweep, rib, hood, fang, bulb, sucker
from anatomy import mouth
from hexapod import walk, spine

walk("pitch", 1.02)
spine(1.13)
colour = "amber" if elite else "cobalt"
sweep(
    "bum",
    [
        (-3.389, 0, 3.376, 0.304, 0.427),
        (-2.328, 0, 3.389, 1.521, 1.353),
        (-1.241, 0, 3.426, 1.608, 1.398),
        (-0.326, 0, 3.467, 1.212, 1.039),
        (0.358, 0, 3.417, 0.444, 0.539),
    ],
    "ink",
    1,
    n=20,
    steps=3,
    keel=0.22,
)
for i in range(4):
    p = V((-2.824 + i * 0.557, 0, 3.349))
    for s, suffix in sides:
        y = s * side
        g = (y + up * 0.22).normalized()
        hood(
            "bum",
            p + y * (0.592 + i * 0.083),
            p + y * (1.343 + i * 0.147) - front * 1.234 + up * 0.639,
            0.605,
            0.391,
            colour,
            g,
            0.89,
            n=12,
        )
        fang(
            "bum",
            p + y * 0.944,
            p - front * 1.119 + y * (1.232 + 0.149 * i),
            p - front * 2.311 + y * (1.74 + 0.232 * i) + up * 0.643,
            0.192,
            "shell",
            6,
            up,
            n=8,
        )
# Each rib of the comb has two crossed rows with separate ferrules.
for j, (x, z) in enumerate([(-2.139, 4.212), (-1.11, 4.47), (-0.107, 4.006), (0.901, 3.861)]):
    parent = ["bum", "bum", "spine", "spine1"][j]
    bone = hinge("quill" + str(j), parent, (x, 0, z - 0.446), (0, 1, 0), 3, 6, 32, -14, 0.071 * j)
    for k in range(-2, 3):
        # The second molt pulls the two outer rows away from the back.
        # The long barbs hinge with the comb, parallel to the four sockets.
        outer = elite and abs(k) == 2
        q = k * (0.704 if outer else 0.589 if j % 2 else 0.477) + 0.047 * j
        d = side * sin(q) + up * cos(q)
        root = V((x, 0, z - 1.153)) + d * (1.015 + 0.21 * (j < 2))
        length = 2.984 - 0.216 * j + 0.363 * sin(2.915 * k + 1.488 * j)
        tip = root + d * (1.962 + 0.512 * cos(k * 1.72 + j * 0.604)) - front * length
        if outer:
            tip += d * (2.134 - 0.26 * j) - front * (1.13 if j == 0 else 0.19) + up * (0.53 - 0.11 * j)
        p = root + d * 0.691 - front * 0.31
        hood(bone, root - d * 0.304, p, 0.379, 0.297, colour, d, 0.4, n=10)
        blade = sweep(
            bone,
            [
                (*root, 0.172, 0.181),
                (*p, 0.328 if outer else 0.248, 0.311 if outer else 0.232),
                (*p.lerp(tip, 0.27), 0.307 if outer else 0.184, 0.29 if outer else 0.198),
                (*p.lerp(tip, 0.68), 0.149 if outer else 0.113, 0.16 if outer else 0.13),
                (*tip, 0.009, 0.014),
            ],
            "bone" if (k + j) % 3 else "bronze",
            6,
            d,
            10,
            2,
            0.271,
        )
        if outer:
            # Backward-facing barb and a pale keratin ferrule.
            a = blade(2.91, 0)
            fang(
                bone,
                a - d * 0.21,
                a + up * 0.22 + front * 0.28,
                a + front * 0.96 - d * 0.17,
                0.14,
                "bronze",
                6,
                d,
                n=9,
            )
            rib(
                bone,
                [blade(2.47 + 0.028 * i, -0.98 + 0.193 * i) for i in range(11)],
                0.092,
                "ivory",
                6,
                d,
                7,
            )
        rib(bone, [blade(0.592 + 0.337 * i, -0.232) for i in range(10)], 0.056, "pitch", 6, d, 6)
    if elite:
        fang(
            bone,
            (x, 0, z),
            (x - 0.617, 0, z + 2.457),
            (x - 2.329, 0, z + 3.377),
            0.28,
            "amber",
            6,
            side,
            n=10,
        )

bulb("head", (3.033, 0, 2.994), (1.073, 0.778, 0.813), "hide", 2)
mouth("head", "jaw", (3.883, 0, 2.573), 0.622, 5)
hood("jaw", (2.951, 0, 2.43), (4.13, 0, 2.065), 0.647, 0.349, "bronze", -up, 0.22, 2)
hood("head", (4.384, 0, 2.751), (2.106, 0, 3.697), 0.716, 0.433, "pitch", up, 1.04, 2, 18)
rib(
    "head",
    [(4.228, 0, 2.951), (3.802, 0, 3.471), (3.271, 0, 3.992), (2.483, 0, 4.283), (1.863, 0, 4.665)],
    0.113,
    "shell",
    2,
)
for s, suffix in sides:
    y = side * s
    # Keep the middle lane clear. Two pale points on each side present
    # the same open wedge as the four projectiles.
    for j in range(2):
        a = (0.19, 0.42)[j]
        d = front * cos(a) + y * sin(a)
        root = V((2.228, 0.644 * s, 3.51 - 0.471 * j))
        k = hinge("rack" + str(j) + suffix, "neck", root, (0, -1, s * 0.451), 2, 3, 7, -4, 0.137 * j)
        rim = root + d * (1.537 + 0.234 * j)
        sweep(
            k,
            [
                (*(root - 0.477 * d), 0.159, 0.163),
                (*root, 0.361, 0.357),
                (*(rim - d * 0.49), 0.43, 0.394),
                (*rim, 0.34, 0.363),
            ],
            colour,
            2,
            up,
            12,
            2,
            0.31,
        )
        sucker(k, rim, d, 0.445, "slate", 2, 14, 0, "furnace")
        fang(
            k,
            rim - 0.219 * d,
            rim + d * 0.43,
            rim + d * (1.769 if elite else 1.24),
            0.188,
            "ivory",
            2,
            y,
            n=10,
        )
    for j in range(3):
        p = V((1.551 - 0.741 * j, 0.81 * s, 3.296))
        hood(
            "spine2" if j == 0 else "spine1",
            p,
            p - front * 1.519 + y * 1.146 + up * 0.485,
            0.592,
            0.284,
            colour,
            (up + y).normalized(),
            0.778,
            n=12,
        )
    fang(
        "jaw",
        (3.27, 0.241 * s, 2.236),
        (4.017, 1.074 * s, 2.11),
        (4.29, 0.701 * s, 2.751),
        0.178,
        "bone",
        2,
        y,
        n=10,
    )
