"""Toll bell. A scalloped medusa on four walking hooks. The skirt carries
a ring of resonating chimes whose distal ends lag on the squeeze."""

from math import cos, sin, pi
from kit import V, up, side, front, sides, elite, hinge, sweep, rib, fang, hook, bulb, sucker
from anatomy import mouth
from widow import walk

walk("tide", 0.851, pairs=("front", "back"))
colour = "mauve" if elite else "cobalt"
c = V((-0.432, 0, 9.679))
# Thick, fluted mantle with a recurved rolled margin and a buried underside.
sweep(
    "body.001",
    [
        (c.x, 0, 6.293, 2.067, 1.955),
        (c.x, 0, 7.83, 4.125, 4.11),
        (c.x, 0, 8.29, 6.513, 6.493),
        (c.x, 0, 9.478, 6.238, 6.222),
        (c.x, 0, 11.331, 5.773, 5.743),
        (c.x, 0, 13.606, 4.682, 4.634),
        (c.x, 0, 15.217, 2.758, 2.768),
        (c.x, 0, 15.953, 0.691, 0.697),
    ],
    colour,
    1,
    front,
    38,
    3,
    0.017,
    0.041,
    0.991,
)
sweep(
    "body.001",
    [
        (c.x, 0, 7.871, 4.113, 4.027),
        (c.x, 0, 8.172, 6.381, 6.322),
        (c.x, 0, 8.524, 6.772, 6.748),
        (c.x, 0, 8.937, 6.317, 6.301),
    ],
    "rift" if not elite else "vent",
    7,
    front,
    36,
    2,
    power=0.978,
)
for i in range(12):
    a = 2 * pi * i / 12
    d = front * cos(a) + side * sin(a)
    w = up.cross(d)
    f = c + d * 4.38 - up * 1.092
    j = hinge("chime" + str(i), "body.001", c + d * 2.013 + up * 2.892, w, 2, 4, -18, 19, 0.011 * i)
    edge = sweep(
        j,
        [
            (c.x + d.x * 0.521, d.y * 0.521, 15.466, 0.392, 0.377),
            (*(c + d * 3.073 + up * 5.064), 0.886, 0.649),
            (*(c + d * 5.15 + up * 3.331), 1.223, 0.689),
            (*(c + d * 6.221 + up * 0.876), 1.57, 0.711),
            (*(c + d * 6.561 - up * 0.836), 1.482, 0.469),
            (*(c + d * 7.433 - up * 1.631 + w * 0.612), 0.503, 0.184),
        ],
        "tide" if i % 2 else colour,
        6,
        d,
        14,
        2,
        0.341,
        0.132,
    )
    rib(
        j, [edge(0.171 + 0.319 * k, 0.12) for k in range(16)], 0.141, "pearl" if i % 3 else "pitch", 6, d, 8
    )
    for stripe in range(2):
        t = 2.14 + stripe * 0.76
        rib(
            j,
            [edge(t + 0.087 * k, -0.831 + 0.232 * k) for k in range(8)],
            0.106,
            "pitch" if stripe else "bone",
            6,
            d,
            6,
        )
    if i % 3:
        # Keep central paths open for the two massive pendulous feelers.
        name = "tendril" + str(i)
        h = hinge(name, "body.001", f, w, 8, 13, -32, 19, 0.218 + 0.033 * i)
        sweep(
            h,
            [
                (*f, 0.523, 0.484),
                (*(f + d * 0.762 - up * 1.609), 0.433, 0.517),
                (*(f + d * 1.281 - up * 3.711 + w * 0.766), 0.374, 0.327),
                (*(f + d * 0.379 - up * 5.412 + w * 1.678), 0.227, 0.261),
                (*(f - d * 0.611 - up * 5.756 + w * 1.319), 0.068, 0.081),
            ],
            "ink",
            5,
            d,
            9,
            2,
            0.13,
        )
        hook(
            h,
            5,
            f + d * 0.839 - up * 4.541 + w * 1.209,
            f + d * 0.581 - up * 6.136 + w * 1.993,
            f - d * 1.764 - up * 5.368 + w * 0.923,
            0.266,
            "pearl",
            8,
        )
    if elite and i % 2 == 0:
        # The second mantle forms six recurved eaves, hinged to the
        # corresponding chime. Lift them clear of the legs at compression.
        brim = sweep(
            j,
            [
                (*(c + d * 4.85 + up * 2.88), 0.51, 0.63),
                (*(c + d * 6.49 + up * 1.21), 1.64, 0.77),
                (*(c + d * 7.753 + up * 0.37 + w * 0.396), 1.971, 0.538),
                (*(c + d * 8.81 + up * 0.511 + w * 1.316), 1.943, 0.363),
                (*(c + d * 9.711 + up * 1.73 + w * 2.29), 1.408, 0.337),
                (*(c + d * 9.872 + up * 3.48 + w * 2.95), 0.39, 0.202),
                (*(c + d * 9.479 + up * 4.167 + w * 3.12), 0.028, 0.051),
            ],
            "mauve" if i % 4 == 0 else "tide",
            6,
            (up + d * 0.38).normalized(),
            14,
            2,
            0.542,
            0.119,
        )
        for u in (-0.665, 0.722):
            rib(j, [brim(0.677 + 0.352 * q, u) for q in range(15)], 0.169, "pearl", 6, up, 8)
        rib(j, [brim(0.351 + 0.286 * q, 0.02) for q in range(17)], 0.19, "rift", 7, up, 7)
        fang(
            j,
            c + d * 4.129 + up * 3.891,
            c + d * 5.116 + up * 7.417,
            c + d * 2.386 + up * 9.133,
            0.634,
            "ivory",
            6,
            d,
            0.72,
            12,
        )

sucker("body.001", c + up * 6.37, up, 2.117, "pearl", 7, 28, 0, "rift" if not elite else "vent")
bulb("body.001", c + up * 6.706, (0.568, 0.913, 0.923), "rift" if not elite else "vent", 7, 16, up)
# A stout folded siphon is the front of the animal.
bulb("head", (4.621, 0, 7.827), (2.267, 1.614, 1.794), "pitch", 2, 16)
mouth("head", "jaw", (6.341, 0, 7.033), 1.138, 6)
for s, suffix in sides:
    y = side * s
    claw = hinge(
        "tendril" + suffix, "head", (4.597, 1.324 * s, 7.831), (0, -1, 0.471 * s), 6, 11, 29, -17, 0.291
    )
    sweep(
        claw,
        [
            (4.113, 0.964 * s, 8.161, 0.617, 0.726),
            (5.764, 2.146 * s, 6.28, 0.738, 0.761),
            (6.012, 2.943 * s, 3.376, 0.511, 0.458),
            (7.034, 3.676 * s, 1.823, 0.331, 0.337),
            (8.194, 3.726 * s, 2.381, 0.164, 0.186),
            (8.163, 3.402 * s, 3.437, 0.032, 0.048),
        ],
        "tide",
        2,
        y,
        12,
        3,
        0.271,
        0.131,
    )
    rib(
        claw,
        [
            (4.812, 1.82 * s, 7.411),
            (5.529, 2.745 * s, 6.192),
            (5.979, 3.429 * s, 3.143),
            (7.164, 3.927 * s, 1.986),
        ],
        0.154,
        "rift",
        7,
        y,
    )
