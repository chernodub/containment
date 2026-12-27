"""Gore ram. Two fluted horns curve back past the temples, then curl out
around the muzzle. A third, lower point is set directly on the charge axis."""

from kit import V, up, side, front, elite, hinge, sweep, rib, hood, fang, hook
from strider import cheeks, arms, trunk, rear, forelimb
from raptor import span

colour = "amber" if elite else "carmine"
trunk(0.972, 0.941, 0.621)
for j in range(6):
    x = 1.139 - j * 0.714
    z = [5.296, 5.899, 5.803, 5.518, 4.873, 4.278][j]
    bone = "chest" if j < 4 else "tail"
    ridge = hood(
        bone,
        (x + 0.356, 0, z - 0.617),
        (x - 1.383, 0, z + 0.306),
        1.167 - 0.074 * j,
        0.528,
        colour if j < 3 else "pitch",
        up,
        0.83,
        n=16,
    )
    rib(bone, [ridge(0.44 + 0.37 * i, 0) for i in range(13)], 0.157, "bone")
    if elite:
        hook(
            bone,
            6,
            (x, 0, z - 0.31),
            (x - 0.613, 0, z + 1.102),
            (x - 1.588, 0, z + 1.116),
            0.297,
            "ivory",
            10,
        )

# A narrow sagittal blade is framed by the concavity of the two larger horns.
sweep(
    "neck",
    [
        (0.829, 0, 4.174, 0.829, 0.777),
        (1.371, 0, 4.361, 1.431, 1.296),
        (2.029, 0, 4.118, 1.217, 0.991),
        (2.611, 0, 3.717, 0.711, 0.796),
    ],
    "hide",
    1,
    n=18,
    keel=0.336,
)
skull = sweep(
    "head",
    [
        (1.163, 0, 4.389, 0.693, 0.528),
        (1.982, 0, 4.478, 1.143, 0.881),
        (2.963, 0, 4.156, 0.889, 0.813),
        (3.666, 0, 3.746, 0.633, 0.532),
        (4.288, 0, 3.394, 0.389, 0.297),
        (4.516, 0, 3.478, 0.138, 0.173),
    ],
    "shell",
    2,
    up,
    22,
    3,
    0.449,
    0.163,
)
spear = hinge("tine", "head", (2.941, 0, 4.109), (0, 1, 0), 1, 3, 14, -4, 0.137)
fang(spear, (3.143, 0, 3.988), (4.765, 0, 4.176), (5.992, 0, 4.948), 0.418, "ivory", 2, side, 0.868, 14)
rib(spear, [(3.079, 0, 4.467), (4.121, 0, 4.579), (5.114, 0, 4.685), (5.944, 0, 4.938)], 0.079, "bronze", 2)
cheeks((3.671, 0, 3.187), 0.821, colour)
# The spear is seated immediately above a re-curved rhinotheca. A pair
# of cheek vents opens either side of the beak when the neck retracts.
sweep(
    "head",
    [
        (2.714, 0, 3.682, 0.711, 0.516),
        (3.443, 0, 3.507, 0.836, 0.434),
        (4.013, 0, 3.326, 0.736, 0.333),
        (4.464, 0, 3.082, 0.503, 0.21),
        (4.683, 0, 2.794, 0.237, 0.16),
        (4.527, 0, 2.481, 0.049, 0.061),
    ],
    "pitch",
    2,
    up,
    18,
    3,
    0.342,
    0.037,
    0.719,
)
sweep(
    "jaw",
    [
        (1.428, 0, 3.377, 0.398, 0.461),
        (2.017, 0, 3.014, 0.672, 0.493),
        (2.947, 0, 2.691, 0.896, 0.396),
        (3.792, 0, 2.423, 0.773, 0.337),
        (4.177, 0, 2.502, 0.515, 0.291),
        (4.366, 0, 2.821, 0.157, 0.129),
    ],
    "claw",
    2,
    -up,
    16,
    3,
    0.296,
    0.092,
)
for j in range(-2, 3):
    off = 0.187 * j
    fang(
        "jaw",
        (3.613, off, 2.321),
        (4.238, off * 1.14, 2.198),
        (4.398, off * 0.824, 2.917 - 0.071 * abs(j)),
        0.19,
        "bone",
        2,
        up,
        n=9,
    )
for s, suffix in arms:
    y = side * s
    rear(s, suffix, 1.118, "pitch")
    upper, fore, hand, region = forelimb(s, suffix, 0.871)
    # Matched cloven hooves and a raised dewclaw. Plant the toe on
    # the locomotion sole, tilted forwards on the same axis as the horn.
    for j in [-1, 1]:
        q = 2.914 + 0.416 * j
        hoof = sweep(
            hand,
            [
                (1.578, (q - 0.259 * j) * s, 1.539, 0.301, 0.411),
                (1.963, (q - 0.141 * j) * s, 1.322, 0.498, 0.634),
                (2.422, (q - 0.041 * j) * s, 1.202, 0.467, 0.574),
                (2.846, q * s, 1.088, 0.397, 0.443),
                (3.128, (q + 0.067 * j) * s, 0.909, 0.314, 0.265),
                (3.319, (q + 0.153 * j) * s, 0.723, 0.072, 0.062),
            ],
            "pitch",
            region,
            up,
            16,
            3,
            0.461,
            0.068,
            0.736,
        )
        rib(hand, [hoof(1.09 + 0.277 * i, 0.061 * j) for i in range(14)], 0.138, "bronze", region, up, 9)
        for t in (1.71, 2.371):
            rib(hand, [hoof(t + 0.053 * i, i * 0.162) for i in range(-5, 6)], 0.063, "claw", region, up, 7)
    fang(
        hand,
        (1.929, 2.918 * s, 1.637),
        (2.66, 3.006 * s, 2.21),
        (3.219, 2.957 * s, 1.696),
        0.298,
        "ivory",
        region,
        y,
        n=11,
    )
    span(
        "head",
        "jaw",
        2,
        [
            (2.533, 0.516 * s, 3.813, 0.38, 0.319),
            (3.216, 0.636 * s, 3.245, 0.523, 0.296),
            (3.269, 0.614 * s, 2.912, 0.416, 0.318),
            (3.126, 0.529 * s, 2.511, 0.341, 0.233),
        ],
        (front + y).normalized(),
        12,
        "throat",
    )
    for j in range(3):
        q = V((2.427 + j * 0.431, (0.823 - 0.073 * j) * s, 4.145 - 0.188 * j))
        # The gill bed stays in the throat while each ivory operculum
        # opens on a separate hinge. Exhalation runs towards the muzzle.
        vent = hinge(
            "baffle" + str(j) + suffix,
            "head",
            q,
            (0.614 * s, 0, 0.789 * s),
            3.2,
            6.4,
            33 - 3 * j,
            -8,
            0.042 + 0.093 * j,
            1.53,
        )
        hood(
            "head",
            q - front * 0.075,
            q + front * 0.612 + y * 0.256 - up * 0.53,
            0.24,
            0.173,
            "gill" if not elite else "pollen",
            y,
            0.49,
            2,
            10,
        )
        hood(
            vent,
            q,
            q + front * 0.621 + y * 0.34 - up * 0.562,
            0.251,
            0.214,
            "bronze" if j == 0 else "bone",
            y,
            0.617,
            2,
            12,
        )
        rib(
            vent,
            [
                q + y * 0.147,
                q + front * 0.26 + y * 0.437 - up * 0.133,
                q + front * 0.521 + y * 0.472 - up * 0.393,
            ],
            0.095,
            "pitch",
            2,
            y,
            9,
        )
    # A pale leading lip tucks under the point, becoming visible when raised.
    fang(
        "head",
        (3.476, 0.511 * s, 3.449),
        (4.496, 0.863 * s, 3.281),
        (4.673, 0.081 * s, 2.647),
        0.184,
        "shell",
        2,
        y,
        n=12,
    )
    # Large lateral scales protect the triceps, leaving the elbow exposed.
    for j in range(3):
        q = V((1.173 - 0.404 * j, 1.663 * s, 4.274 - 0.194 * j))
        hood(
            upper,
            q,
            q + y * (1.726 - 0.147 * j) - front * 1.783 + up * (1.118 - 0.411 * j),
            1.012 - 0.088 * j,
            0.467,
            "bronze" if j % 2 else colour,
            (up + y * 0.67).normalized(),
            0.763,
            n=14,
        )
    hood(
        fore,
        (2.013, 3.037 * s, 1.43),
        (-0.236, 3.354 * s, 3.699),
        0.659,
        0.401,
        "bronze",
        (up + y + front).normalized(),
        0.781,
        region,
        12,
    )
    fang(
        "jaw",
        (3.123, 0.443 * s, 2.717),
        (3.828, 1.101 * s, 2.522),
        (4.481, 0.739 * s, 3.296),
        0.226,
        "bone",
        2,
        y,
        n=9,
    )
    rib("head", [skull(0.11 + 0.331 * i, 0.57 * s) for i in range(15)], 0.108, "pitch", 2)
    # A mature horn takes a much wider path around the socket before
    # returning to its inner point. The gap stays open above the cheek.
    spread = 1 if elite else 0
    horn = sweep(
        "head",
        [
            (1.656, 0.681 * s, 4.991, 0.416, 0.549),
            (1.381, 1.422 * s, 5.28, 0.732, 0.758),
            (
                1.376 - 0.54 * spread,
                (2.141 + 1.516 * spread) * s,
                5.069 + 0.63 * spread,
                0.657 + 0.19 * spread,
                0.671 + 0.185 * spread,
            ),
            (
                1.856 - 0.36 * spread,
                (2.648 + 2.037 * spread) * s,
                4.515 + 0.493 * spread,
                0.553 + 0.188 * spread,
                0.581 + 0.182 * spread,
            ),
            (
                2.849,
                (2.752 + 2.289 * spread) * s,
                4.083 + 0.187 * spread,
                0.424 + 0.195 * spread,
                0.452 + 0.191 * spread,
            ),
            (
                3.676 + 0.339 * spread,
                (2.542 + 1.926 * spread) * s,
                4.167 + 0.226 * spread,
                0.305 + 0.131 * spread,
                0.347 + 0.158 * spread,
            ),
            (
                4.489 + 0.635 * spread,
                (2.094 + 1.09 * spread) * s,
                4.738 + 0.31 * spread,
                0.217 + 0.113 * spread,
                0.254 + 0.11 * spread,
            ),
            (4.984 + 0.066 * spread, (1.291 + 0.659 * spread) * s, 5.31 + 0.729 * spread, 0.026, 0.041),
        ],
        "bronze" if elite else "knuckle",
        2,
        up,
        20,
        3,
        0.219,
        0.147,
        0.872,
    )
    for j in range(9):
        t = 0.571 + 0.646 * j
        rib(
            "head",
            [horn(t + 0.081 * i, -0.909 + 0.209 * i) for i in range(10)],
            0.132 - 0.009 * j,
            "claw" if j % 3 else "shell",
            2,
            y,
            7,
        )
    if elite:
        fang(
            "head",
            (1.423, 1.326 * s, 5.129),
            (1.187, 2.617 * s, 7.416),
            (3.796, 2.449 * s, 7.483),
            0.418,
            "bone",
            2,
            y,
            n=12,
        )
