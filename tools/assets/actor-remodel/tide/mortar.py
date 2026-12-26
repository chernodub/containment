"""Mortar snail. A high whorl acts as a counterweight behind the elevating
siphon. Raised sutures follow the spiral on the outside of the chamber."""

from math import sin, cos, pi
from kit import V, up, side, front, sides, elite, hinge, sweep, rib, hood, fang, hook, bulb, sucker
from anatomy import mouth
from hexapod import walk, spine

walk("bronze", mass=1.148, splayed=True)
spine(1.11)
c = V((-1.247, 0, 3.966))
bulb("bum", c, (2.376, 1.687, 2.347), "slate", 1, 22)
# Each suture is one continuous arched plate spanning both sides of the
# nautiloid shell. Stripes widen towards the opening of the last chamber.
for i in range(13):
    a = -0.64 + i * 0.354
    r = 2.262 - 0.019 * i
    rows = []
    for j in range(9):
        t = j / 8
        w = sin(pi * t) ** 0.66
        b = a - 0.14 * w
        d = front * cos(b) + up * sin(b)
        p = c + d * (r * (0.45 + 0.53 * w)) + side * (1.569 * cos(pi * t))
        rows.append((*p, 0.374 + 0.101 * w, 0.201 + 0.213 * w))
    d = front * cos(a) + up * sin(a)
    whorl = sweep("bum", rows, "shell" if i % 3 else "bronze", 6, d, 12, 1, 0.43, 0.09)
    rib("bum", [whorl(0.25 + 0.75 * j, 0.704) for j in range(11)], 0.066, "claw", 6, d, 6)
    if elite and i % 2:
        p = whorl(4, 0.05)
        fang(
            "bum", p - d * 0.21, p + d * 0.941, p + d * 1.294 - front * 0.712, 0.271, "ivory", 6, side, n=10
        )
for s, suffix in sides:
    y = side * s
    rows = []
    for i in range(39):
        t = i / 38
        a = t * 3.85 * pi + 0.45
        r = 0.082 + 1.827 * t
        p = c + y * (1.748 - 0.60 * t * t) + (front * cos(a) + up * sin(a)) * r
        rows.append((*p, 0.155 + 0.288 * t, 0.17 + 0.201 * t))
    lip = sweep("bum", rows, "amber" if elite else "bronze", 6, y, 14, 1, 0.38, 0.16)
    rib("bum", [lip(0.5 + i * 0.919, -0.602) for i in range(41)], 0.086, "bone", 6, y, 7)
    sucker("bum", c + y * 1.798, y, 0.338, "pitch", 6, 16, 0, "acid")
    hood(
        "spine2",
        (2.041, 0.286 * s, 3.454),
        (0.477, 1.598 * s, 4.489),
        0.554,
        0.384,
        "slate",
        (up + y).normalized(),
        0.83,
        n=14,
    )

# The foreground organ has a short, broad bell and pistoning ribs.
pivot = V((2.113, 0, 3.159))
barrel = hinge("horn", "neck", pivot, (0, -1, 0), 3, 5, 21, -4, 0.11)
axis = V((1, 0, 0.431)).normalized()
rim = pivot + axis * 2.166
sweep(
    barrel,
    [
        (*(pivot - axis * 0.364), 0.604, 0.559),
        (*pivot, 0.799, 0.764),
        (*(pivot + axis * 0.711), 0.779, 0.751),
        (*(pivot + axis * 1.576), 0.581, 0.629),
        (*(rim - axis * 0.274), 0.681, 0.692),
        (*rim, 0.348, 0.361),
    ],
    "pitch",
    2,
    up,
    18,
    3,
    0.18,
    0.09,
)
sucker(barrel, rim, axis, 0.986, "bone", 2, 28, 12, "acid")
for j in range(7):
    a = 2 * pi * j / 7
    d = side * cos(a) + axis.cross(side) * sin(a)
    hood(
        barrel,
        pivot + d * 0.543,
        rim + d * 0.714 - axis * 0.142,
        0.312,
        0.238,
        "bronze" if j % 2 else "slate",
        d,
        0.33,
        2,
        12,
    )
    rib(
        barrel,
        [
            pivot + d * 0.667,
            pivot + axis * 0.68 + d * 0.966,
            rim - axis * 0.554 + d * 0.799,
            rim + d * 0.816,
        ],
        0.102,
        "acid",
        7,
        d,
    )
# The small jaw directly below it still bites if cornered.
mouth("jaw", "jaw", (3.671, 0, 2.473), 0.588)
bulb("jaw", (3.201, 0, 2.273), (0.788, 0.721, 0.381), "hide", 2)
for s, suffix in sides:
    hook(
        "jaw",
        2,
        (3.06, 0.389 * s, 2.122),
        (4.007, 1.221 * s, 2.198),
        (4.114, 0.442 * s, 2.771),
        0.201,
        "bone",
    )
    feeler = hinge("smeller" + suffix, "head", (2.978, 0.362 * s, 2.843), (0, 0, s), 4, 9, 24, -14, 0.12)
    rib(
        feeler,
        [
            (2.818, 0.421 * s, 2.791),
            (3.262, 1.002 * s, 2.827),
            (4.013, 1.541 * s, 3.327),
            (4.941, 1.578 * s, 3.682),
        ],
        0.138,
        "slate",
        2,
    )
    bulb(feeler, (4.832, 1.571 * s, 3.649), (0.188, 0.121, 0.121), "bronze", 2, 10)
