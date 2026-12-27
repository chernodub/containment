"""Bastion. A broad living breakwater grown from two banks of fluted
scallop valves. Both banks release independently when the armour is broken."""

from math import sin, cos
from kit import V, up, side, front, elite, hinge, sweep, rib, hood, fang, bulb
from raptor import span
from strider import arms, trunk, rear, forelimb

trunk(1.09, 0.173, 0.322, "hide")
colour = "bronze" if elite else "cobalt"
# A soft, strongly banded back is deliberately exposed behind the gate.
for j in range(5):
    x = 0.417 - 0.76 * j
    z = [5.156, 5.097, 4.789, 4.398, 3.988][j]
    bone = "chest" if j < 3 else "tail"
    ridge = hood(
        bone,
        (x + 0.449, 0, z - 0.371),
        (x - 0.961, 0, z + 0.079),
        1.517 - 0.099 * j,
        0.426,
        "slate" if j % 2 else colour,
        up,
        0.411,
        n=14,
    )
    rib(bone, [ridge(0.43 + 0.457 * k, 0) for k in range(10)], 0.121, "bone")
bulb("head", (2.233, 0, 3.844), (1.261, 1.128, 1.055), "hide", 2, 18)
# Two horizontal valves meet in front of a recessed red mantle. Its
# pale rolled lips form the first line of the shield even after a break.
span(
    "head",
    "jaw",
    2,
    [
        (1.944, 0, 4.141, 0.713, 0.618),
        (2.657, 0, 3.951, 0.986, 0.638),
        (2.963, 0, 3.557, 0.881, 0.747),
        (2.846, 0, 3.048, 0.819, 0.588),
        (2.729, 0, 2.795, 0.449, 0.307),
    ],
    front,
    18,
    "throat",
)
for top in [-1, 1]:
    owner = "head" if top > 0 else "jaw"
    center = 3.502 - 0.124 * top
    g = up * top
    # The long lower valve scoops up past the lateral corners of the upper.
    plate = sweep(
        owner,
        [
            (1.533, 0, center + 0.391 * top + 0.229, 0.643, 0.473),
            (2.128, 0, center + 0.609 * top + 0.239, 0.931, 0.539),
            (2.871, 0, center + 0.583 * top + 0.141, 1.176, 0.497),
            (3.551 - 0.081 * top, 0, center + 0.481 * top, 1.042, 0.317),
            (3.898 - 0.057 * top, 0, center + 0.294 * top, 0.771, 0.133),
            (4.013 - 0.053 * top, 0, center + 0.269 * top, 0.328, 0.078),
        ],
        colour if top > 0 else "slate",
        2,
        g,
        22,
        3,
        0.48,
        0.141,
        0.796,
    )
    for k in range(-2, 3):
        q = k * 0.338
        rib(
            owner,
            [plate(0.36 + i * 0.325, q * (0.65 + i * 0.023)) for i in range(15)],
            0.089 if k else 0.161,
            "shell" if k else "pearl",
            2,
            g,
            8,
        )
    for side_sign in [-1, 1]:
        rib(owner, [plate(1.364 + i * 0.292, 0.954 * side_sign) for i in range(13)], 0.13, "pearl", 2, g, 9)
    rib(
        owner,
        [plate(4.162 - 0.603 * abs(j / 8) ** 2, j * 0.119) for j in range(-8, 9)],
        0.136,
        "pearl",
        2,
        g,
        8,
    )
# The filter comb flexes as a unit with the jaw. The red membranes between
# slats stay behind the mineral edge and draw inward as the valves open.
for j in range(-4, 5):
    q = j * 0.223
    x = 3.839 - 0.449 * q * q
    span(
        "head",
        "jaw",
        2,
        [
            (x - 0.168, q, 3.984, 0.148, 0.109),
            (x - 0.053, q * 1.059, 3.824, 0.107, 0.079),
            (x - 0.061, q * 1.034, 3.506, 0.091, 0.128),
            (x - 0.085, q * 1.062, 3.197, 0.109, 0.081),
            (x - 0.098, q * 0.932, 2.986, 0.141, 0.116),
        ],
        front,
        9,
        "gill" if abs(j) == 2 else "bone" if j % 2 else "gum",
    )
for s, suffix in arms:
    y = side * s
    rear(s, suffix, 1.056, colour)
    upper, fore, hand, region = forelimb(s, suffix, 1.101)
    # Splayed, broad shovel feet with a white leading edge. The soles
    # follow the original planted wrist, including during the overhead blow.
    paw = sweep(
        hand,
        [
            (1.276, 2.869 * s, 1.507, 0.506, 0.426),
            (1.742, 2.939 * s, 1.394, 0.845, 0.672),
            (2.331, 2.991 * s, 1.247, 1.131, 0.604),
            (2.973, 3.017 * s, 1.049, 1.196, 0.407),
            (3.292, 3.031 * s, 0.859, 1.029, 0.208),
            (3.455, 3.027 * s, 0.741, 0.429, 0.083),
        ],
        colour,
        region,
        up,
        18,
        3,
        0.637,
        0.213,
        0.72,
    )
    for j in (-1, 0, 1):
        rib(
            hand,
            [paw(0.704 + 0.344 * i, j * (0.274 + 0.043 * i)) for i in range(13)],
            0.141 if j else 0.188,
            "slate" if j else "bone",
            region,
            up,
            8,
        )
    rib(
        hand,
        [paw(4.661 - 0.779 * (j / 8) ** 2, j * 0.119) for j in range(-8, 9)],
        0.147,
        "shell",
        region,
        up,
        9,
    )
    fang(
        hand,
        (2.196, 3.639 * s, 1.256),
        (2.804, 4.591 * s, 1.063),
        (3.531, 4.183 * s, 0.659),
        0.298,
        "ivory",
        region,
        y,
        n=10,
    )
    hood(
        upper,
        (0.915, 1.681 * s, 4.039),
        (-0.787, 3.567 * s, 4.517),
        0.926,
        0.422,
        "slate",
        (up + y).normalized(),
        0.731,
        n=14,
    )
    hood(
        fore,
        (2.177, 2.851 * s, 1.381),
        (-0.318, 3.384 * s, 3.327),
        0.976,
        0.537,
        colour,
        (up + y).normalized(),
        0.461,
        region,
        14,
    )
    # A scallop reads movement with pores along the mantle. Their
    # turquoise catchlights remain visible from a grazing side view.
    membrane = hinge("palp" + suffix, "jaw", (2.519, 0.741 * s, 3.036), (0, 0, s), 2.3, 4.3, 11, -7, 0.16)
    flap = hood(
        membrane,
        (2.091, 0.787 * s, 3.559),
        (3.818, 1.031 * s, 2.918),
        0.441,
        0.351,
        "pitch",
        y,
        0.617,
        2,
        16,
    )
    for j in range(3):
        p = flap(1.76 + j * 0.867, 0.231 * s)
        bulb(membrane, p, (0.179, 0.197, 0.193), "slate", 2, 10, y)
        bulb(membrane, p + y * 0.143 + front * 0.038, (0.079, 0.113, 0.124), "tide", 2, 10, y)
    fang(
        membrane,
        (2.478, 1.127 * s, 3.252),
        (3.283, 1.789 * s, 2.361),
        (4.213, 0.873 * s, 3.484),
        0.267,
        "pearl",
        2,
        y,
        n=11,
    )
    pivot = V((1.159, 0.73 * s, 4.069))
    k = hinge("guard" + suffix, "chest", pivot, (0, 0, s), 1.31, 2.61, 12, -8, 0.033)
    # Radial plates in a shallow convex fan. The overlap narrows towards
    # the outer rim and exposes individual, broken growth lips.
    g = (front + up * 0.62).normalized()
    crown = hinge("mantle" + suffix, k, pivot, (0, -1, 0), 0.33, 1.1, 7, -4, 0.137)
    for j in range(6):
        owner = crown if j < 2 else k
        a = 0.141 + 0.284 * j
        p = pivot + y * (0.182 * j - 0.47) + up * (0.172 - 0.149 * j)
        d = up * cos(a) + y * sin(a)
        end = V((1.224 + 1.623 * sin(a), 0, 3.134)) + d * (4.393 + 0.499 * sin(a) + 0.21 * sin(5.914 * j))
        m = p.lerp(end, 0.48) + front * (1.313 - 0.068 * j)
        plate = sweep(
            owner,
            [
                (*p, 0.372, 0.211),
                (*p.lerp(m, 0.72), 0.649, 0.339),
                (*m, 0.723, 0.402),
                (*(m.lerp(end, 0.576) + front * 0.28), 0.881, 0.428),
                (*end, 0.717, 0.278),
                (*(end + d * 0.278 - front * 0.118), 0.411, 0.076),
            ],
            colour if j % 3 != 1 else "slate",
            6,
            g,
            18,
            3,
            0.761,
            0.167,
            0.831,
        )
        rib(
            owner,
            [plate(0.24 + i * 0.316, 0.031) for i in range(16)],
            0.141,
            "shell" if j % 2 == 0 else "pearl",
            6,
            g,
        )
        rib(owner, [plate(4.127 + 0.097 * i, -0.937 + 0.187 * i) for i in range(11)], 0.119, "bone", 6, g)
        if elite and j <= 1:
            fang(
                owner,
                plate(3, 0),
                end + d * 0.829 + front * 0.717,
                end + d * 1.186 - front * 0.793,
                0.336,
                "ivory",
                6,
                g,
                0.73,
                10,
            )
    if elite:
        # The outer shell doubles back past the elbow. The pale leading
        # edge is continuous with the fan and breaks with that side only.
        # Leave open air between the trailing edge and the soft flank.
        flange = sweep(
            k,
            [
                (2.37, 3.08 * s, 4.86, 0.41, 0.25),
                (2.85, 3.94 * s, 4.78, 1.09, 0.44),
                (2.95, 4.95 * s, 4.54, 1.42, 0.51),
                (2.29, 5.84 * s, 4.35, 1.38, 0.55),
                (1.13, 6.24 * s, 4.16, 1.17, 0.53),
                (-0.19, 6.33 * s, 4.32, 0.89, 0.33),
                (-1.38, 6.21 * s, 4.98, 0.48, 0.17),
                (-2.03, 5.78 * s, 5.64, 0.041, 0.029),
            ],
            "bronze",
            6,
            (front + 0.61 * y).normalized(),
            22,
            3,
            0.88,
            0.24,
            0.72,
        )
        for u, width, colour_edge in [
            (0.8 * s, 0.142, "ivory"),
            (-0.69 * s, 0.088, "bone"),
            (0, 0.149, "slate"),
        ]:
            rib(k, [flange(0.113 + 0.243 * i, u) for i in range(29)], width, colour_edge, 6, up, 9)
        for t in (2.3, 3.18, 4.01, 4.8):
            # Old growth lips run across the flank in a broken fan.
            rib(
                k,
                [
                    flange(t + 0.42 * u * u, s * u)
                    for u in (-0.9, -0.73, -0.52, -0.31, 0, 0.31, 0.52, 0.73, 0.9)
                ],
                0.087,
                "shell",
                6,
                front,
                8,
            )
        fang(
            k,
            (2.29, 4.37 * s, 5.21),
            (2.65, 6.13 * s, 6.25),
            (0.18, 7.12 * s, 7.5),
            0.574,
            "ivory",
            6,
            up,
            0.69,
            14,
        )
    # The outer guard wraps down past the forearm, leaving the striking
    # surfaces clear of its own rim throughout the crawl.
    hood(k, (1.397, 1.432 * s, 3.918), (2.466, 4.526 * s, 2.282), 0.691, 0.436, "bone", front, 0.819, n=16)
