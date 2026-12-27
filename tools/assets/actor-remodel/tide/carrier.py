"""Carrier. An ovigerous isopod. Paired half-cages hinge off six successive
vertebrae. Warm larvae remain visible through the gaps between pale ribs."""

from kit import V, up, side, front, sides, elite, hinge, sweep, rib, hood, fang, hook, bulb, sucker
from anatomy import mouth
from widow import walk, arm

colour = "bronze" if elite else "ink"
walk(colour, 1.067)
for j, (b, x, z, r) in enumerate(
    [
        ("body", 2.5, 8.78, 2.532),
        ("body.001", 0.953, 9.12, 3.407),
        ("body.002", -0.799, 9.346, 4.089),
        ("tail", -2.562, 9.467, 4.639),
        ("tail.001", -4.51, 9.77, 4.241),
        ("tip", -6.312, 10.03, 3.369),
    ]
):
    h = r * 0.876
    c = V((x, 0, z))
    bulb(b, c, (2.668, r, h), "hide" if j == 0 else "sac", 7, 20)
    cap = hood(
        b,
        c + front * 2.091 + up * (h * 0.62),
        c - front * 1.713 + up * (h * 0.96),
        r * 0.788,
        0.929,
        colour,
        up,
        0.984,
        n=16,
    )
    rib(b, [cap(0.091 + 0.429 * k, 0) for k in range(12)], 0.233, "slate")
    for s, suffix in sides:
        y = s * side
        g = (y + up).normalized()
        hingeName = hinge(
            "operculum" + str(j) + suffix,
            b,
            c + up * h * 0.814 + y * r * 0.351,
            (s, 0, 0),
            1.81,
            2.61,
            14,
            7,
            0.071 * j,
        )
        root = c + up * h * 0.77 + y * r * 0.23 + front * 0.636
        points = [
            root,
            c + front * 0.372 + y * r * 0.761 + up * h * 0.797,
            c + front * 0.228 + y * r * 1.026 + up * h * 0.326,
            c - front * 0.026 + y * r * 1.063 - up * h * 0.248,
            c - front * 0.24 + y * r * 0.742 - up * h * 0.779,
            c - front * 0.638 + y * r * 0.323 - up * h * 0.934,
        ]
        rib(hingeName, points, 0.327, "shell", 6, g, 10)
        # Repeated windows display the blistered yolk, framed along the top
        # edge by a keeled guard and below by the free tip of each rib.
        hood(
            hingeName,
            root + up * 0.191,
            points[2] - front * 1.197 + up * 0.732,
            1.093,
            0.509,
            "bronze" if elite else "slate",
            g,
            0.709,
            n=12,
        )
        if j in (2, 3, 4, 5):
            for i in range(2):
                p = c + y * (r * 0.979) - front * 0.871 + up * (0.776 - i * 1.382)
                bulb(b, p, (0.641, 0.482, 0.813), "yolk" if i else "vent", 7, 12)
                rib(
                    b,
                    [
                        p + up * 0.708,
                        p + front * 0.532 + y * 0.28,
                        p + front * 0.421 - up * 0.517,
                        p - front * 0.234 - up * 0.768,
                    ],
                    0.098,
                    "gum",
                    7,
                    y,
                )
        if elite:
            fang(
                hingeName,
                root,
                points[1] + up * 2.269 + y * 1.974,
                points[2] + up * 4.793 + y * 1.752 - front * 1.482,
                0.55,
                "ivory",
                6,
                g,
                n=10,
            )
sucker("tip", (-8.332, 0, 10.109), (-1, 0, 0.112), 1.589, "gum", 7, 24, 0, "vent")

# Keep the mouth proud of the gravid belly and separate the feeding jaws
# from the two, much longer, sickle-bearing walking forelimbs.
brow = sweep(
    "head",
    [
        (1.511, 0, 9.621, 1.161, 0.647),
        (3.119, 0, 9.742, 2.321, 1.221),
        (4.11, 0, 9.593, 2.274, 1.397),
        (5.273, 0, 9.169, 1.917, 1.191),
        (6.178, 0, 8.867, 1.34, 0.812),
        (6.829, 0, 8.412, 0.296, 0.294),
    ],
    "shell",
    2,
    up,
    22,
    3,
    0.487,
    0.168,
)
mouth("head", "jaw", (6.067, 0, 7.729), 1.721, 8)
hood("jaw", (3.951, 0, 7.666), (6.623, 0, 6.368), 1.292, 0.819, "pitch", -up, 0.743, 2)
for s, suffix in sides:
    y = side * s
    rib("head", [brow(0.337 + i * 0.361, 0.44 * s) for i in range(13)], 0.192, "ink", 2)
    hood(
        "head",
        (5.811, 0.981 * s, 8.846),
        (1.524, 2.777 * s, 10.877),
        1.132,
        0.704,
        colour,
        (up + y).normalized(),
        0.739,
        2,
        14,
    )
    hook(
        "mandible_up" + suffix,
        2,
        (4.729, 1.101 * s, 8.479),
        (6.774, 3.842 * s, 6.993),
        (7.336, 1.193 * s, 7.778),
        0.548,
        "ivory",
        12,
    )
    fang(
        "mandible_low" + suffix,
        (4.573, 0.989 * s, 7.932),
        (5.424, 1.547 * s, 4.874),
        (7.326, 0.691 * s, 6.676),
        0.459,
        "claw",
        2,
        y,
        n=10,
    )
    k, c, region = arm(s, suffix, colour, 1.063)
    hook(
        k,
        region,
        c + up * 0.711,
        c + front * 1.899 - up * 2.361,
        (6.701, 2.595 * s, 0.439),
        0.978,
        "ivory",
        14,
    )
    fang(
        k,
        c + up * 0.392,
        c - front * 1.121 - up * 1.381,
        c - front * 0.073 - up * 2.584,
        0.439,
        "bone",
        region,
        y,
        n=10,
    )
    if elite:
        fang(
            k,
            c + up * 0.277,
            c + front * 2.335 + y * 1.733 - up * 1.057,
            c + front * 1.442 + y * 2.674 - up * 3.061,
            0.638,
            "ivory",
            region,
            y,
        )
