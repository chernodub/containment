"""High-striding darner. Two unequal pairs of veined fins share a pleated
flight muscle. The fore pair leads the rear pair through every beat."""

from kit import V, up, side, front, sides, elite, hinge, sweep, rib, hood, fang, hook, bulb
from anatomy import mouth
from raptor import stride, span

stride("ink", heft=0.84)
colour = "amber" if elite else "mauve"
bulb("torso", (-0.057, 0, 1.493), (0.538, 0.275, 0.298), "pitch", 1, 16)
bulb("chest", (0.238, 0, 1.676), (0.536, 0.361, 0.336), "slate", 1, 16, axis=(0.84, 0, 0.54))
span(
    "neck_lo",
    "neck_hi",
    1,
    [
        (0.221, 0, 1.649, 0.286, 0.24),
        (0.478, 0, 1.89, 0.221, 0.209),
        (0.673, 0, 2.142, 0.198, 0.176),
        (0.808, 0, 2.21, 0.154, 0.172),
    ],
    up,
    14,
)
span(
    "big_butt",
    "mid_butt",
    1,
    [
        (-0.181, 0, 1.478, 0.194, 0.19),
        (-0.565, 0, 1.615, 0.178, 0.204),
        (-1.124, 0, 1.784, 0.125, 0.166),
        (-1.51, 0, 1.614, 0.11, 0.115),
    ],
    up,
    14,
)
span(
    "mid_butt",
    "sting",
    1,
    [
        (-1.33, 0, 1.714, 0.101, 0.119),
        (-1.605, 0, 1.589, 0.124, 0.153),
        (-2.096, 0, 1.473, 0.111, 0.114),
        (-2.688, 0, 1.343, 0.021, 0.036),
    ],
    up,
    12,
)
for i in range(8):
    x = -0.203 - 0.261 * i
    z = [1.54, 1.641, 1.728, 1.791, 1.804, 1.694, 1.621, 1.546][i]
    b = "big_butt" if i < 3 else "mid_butt" if i < 5 else "sting"
    r = 0.249 - i * 0.014
    hood(
        b,
        (x + 0.115, 0, z - 0.071),
        (x - 0.299, 0, z + 0.103),
        r,
        r * 0.771,
        colour if i in (0, 3, 6) else "cobalt",
        arch=0.27,
        n=12,
    )
    rib(b, [(x + 0.114, 0, z), (x - 0.042, 0, z + 0.217), (x - 0.212, 0, z + 0.146)], 0.022, "rift", 7)

# The upper beak is a single light arc over a hook-lined lower mouth.
sweep(
    "head",
    [
        (0.341, 0, 2.388, 0.086, 0.061),
        (0.616, 0, 2.322, 0.319, 0.211),
        (0.939, 0, 2.241, 0.427, 0.261),
        (1.149, 0, 2.168, 0.349, 0.203),
        (1.36, 0, 2.016, 0.136, 0.134),
        (1.41, 0, 1.891, 0.021, 0.024),
    ],
    "pearl",
    2,
    up,
    18,
    2,
    0.48,
    0.12,
)
mouth("head", "jaw", (1.137, 0, 1.964), 0.247)
hood("jaw", (0.813, 0, 1.91), (1.341, 0, 1.805), 0.217, 0.12, "cobalt", -up, 0.22, 2)
for s, suffix in sides:
    y = side * s
    # Long fore pair and foreshortened aft pair leave a triangular gap.
    # The elastic leading edge is also the wing's pivot through the dive.
    for j in (0, 1):
        parent = "chest" if not j else "torso"
        base = V((0.28 - 0.46 * j, 0.204 * s, 1.867 - 0.097 * j))
        rows = [
            [
                (-0.09, 0.21, 0.03, 0.184, 0.078),
                (0.134, 0.64, 0.141, 0.227, 0.082),
                (0.291, 1.11, 0.27, 0.249, 0.073),
                (0.371, 1.746, 0.481, 0.281, 0.065),
                (0.228, 2.25, 0.618, 0.238, 0.053),
                (-0.194, 2.806, 0.815, 0.025, 0.018),
            ],
            [
                (0, 0.14, 0.01, 0.119, 0.084),
                (-0.241, 0.531, 0.079, 0.219, 0.098),
                (-0.42, 1.024, 0.166, 0.359, 0.081),
                (-0.861, 1.528, 0.29, 0.341, 0.065),
                (-1.411, 1.898, 0.376, 0.194, 0.048),
                (-1.846, 1.949, 0.455, 0.014, 0.017),
            ],
        ][j]
        wing = hinge(
            "wing" + str(j) + suffix,
            parent,
            base,
            (s * (1 - 0.28 * j), 0.51 * j, -0.23),
            9 - j,
            23 + j * 4,
            32 + j * 8,
            -21 + 0.43 * j,
            0.223 * j,
            1.89,
            bank=-s * (18 - 6 * j),
        )
        swept = sweep(
            wing,
            [(*(base + V((x, v * s, z))), w, h) for x, v, z, w, h in rows],
            colour if j else "cobalt",
            6,
            up,
            16,
            3,
            0.44,
            0.28,
            0.96,
        )
        rib(wing, [swept(0.019 + 0.292 * i, -s * 0.962) for i in range(18)], 0.052, "pearl")
        rib(wing, [swept(0.197 + 0.317 * i, -s * 0.48) for i in range(16)], 0.031, "pitch")
        for i in range(5):
            q = 0.732 + i * 0.783
            rib(
                wing,
                [swept(q + 0.108 * k, s * (-0.49 + 0.228 * k)) for k in range(7)],
                0.023,
                "tide" if i % 2 else "pitch",
                6,
                up,
                6,
            )
        if elite:
            # Secondary knives leave a notch behind both pairs of tips.
            p = swept(2.943, 0.658 * s)
            fang(
                wing,
                p,
                p + y * 0.779 + up * 0.461 - front * 0.381,
                p + y * (1.021 - 0.32 * j) - front * (0.973 + 0.21 * j) + up * 0.752,
                0.136,
                "ivory",
                6,
                up,
                0.46,
            )
    for i in range(3):
        q = V((0.47 - 0.186 * i, 0.112 * s, 1.745 - 0.052 * i))
        hood(
            "chest",
            q + front * 0.152,
            q + y * 0.446 - front * 0.351 + up * 0.279,
            0.152,
            0.153,
            "cobalt" if i % 2 else colour,
            up,
            0.34,
            n=14,
        )
    hook(
        "mandible" + suffix,
        2,
        (0.965, 0.217 * s, 2.079),
        (1.455, 0.46 * s, 1.921),
        (1.339, 0.108 * s, 1.721),
        0.101,
        "ivory",
    )
    hood(
        "head",
        (1.179, 0.197 * s, 2.117),
        (0.276, 0.433 * s, 2.532),
        0.193,
        0.121,
        "ink",
        (y + up).normalized(),
        0.81,
        2,
    )
    hook(
        "head",
        2,
        (0.782, 0.26 * s, 2.32),
        (0.381, 0.556 * s, 2.535),
        (-0.12, 0.796 * s, 2.519),
        0.077,
        colour,
    )
    # The prey basket folds below the head. These are carried on the arm
    # sockets, leaving the full four-part running cycle on the feet.
    arm = "arm_up" + suffix
    elbow = "arm_mid" + suffix
    wrist = "claw" + suffix
    a, b, c = V((0.526, 0.112 * s, 1.656)), V((0.616, 0.274 * s, 1.117)), V((1.128, 0.546 * s, 0.784))
    span(arm, elbow, 3 if s > 0 else 4, [(*a, 0.141, 0.149), (*b, 0.113, 0.127), (*c, 0.137, 0.119)], y, 12)
    fang(wrist, c, (0.74, 1.015 * s, 1.278), (0.282, 1.12 * s, 1.257), 0.134, "ivory", 2, y, 0.81, 12)
    hook(wrist, 2, c, (0.79, 0.746 * s, 1.397), (0.576, 0.927 * s, 1.471), 0.063, colour, 9)
