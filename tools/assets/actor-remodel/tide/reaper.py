"""Fiddler crab. One tall, crescent-shelled harpe with an independently
closing inner spur. The small hand leaves open the outside of its orbit."""

from kit import V, up, side, front, sides, elite, hinge, sweep, rib, hood, fang, hook, bulb
from raptor import stride, claw_base

stride("carmine", heft=1.3, cloven=True)
bulb("torso", (-0.10, 0, 1.411), (0.77, 0.74, 0.45), "hide", 1, 16)
sweep(
    "chest",
    [
        (-0.77, 0, 1.59, 0.34, 0.189),
        (-0.54, 0, 1.64, 0.75, 0.387),
        (-0.075, 0, 1.69, 0.99, 0.432),
        (0.356, 0, 1.728, 0.89, 0.394),
        (0.67, 0, 1.75, 0.51, 0.271),
        (0.827, 0, 1.718, 0.23, 0.17),
    ],
    "hide",
    1,
    up,
    18,
    3,
    0.28,
    0.13,
)
colour = "amber" if elite else "carmine"
plate = sweep(
    "chest",
    [
        (0.814, 0, 1.87, 0.153, 0.102),
        (0.468, 0, 1.892, 0.534, 0.211),
        (0.137, 0, 1.917, 0.741, 0.302),
        (-0.267, 0, 1.897, 0.83, 0.314),
        (-0.598, 0, 1.841, 0.65, 0.199),
        (-0.978, 0, 1.641, 0.311, 0.147),
        (-1.087, 0, 1.579, 0.114, 0.05),
    ],
    colour,
    6,
    up,
    24,
    3,
    0.42,
    0.13,
)
rib("chest", [plate(0.56 + i * 0.46, 0) for i in range(12)], 0.045, "pitch")
# Crustacean mouthparts peel sideways. A recurved keel shields two
# short rows of overlapping inner combs in the throat of the carapace.
bulb("chest", (0.768, 0, 1.595), (0.358, 0.494, 0.359), "throat", 2, 16)
mask = sweep(
    "chest",
    [
        (0.236, 0, 1.928, 0.371, 0.181),
        (0.649, 0, 1.889, 0.484, 0.194),
        (0.968, 0, 1.866, 0.324, 0.168),
        (1.157, 0, 1.798, 0.179, 0.136),
        (1.222, 0, 1.531, 0.033, 0.036),
    ],
    colour,
    2,
    up,
    18,
    3,
    0.44,
    0.173,
)
rib("chest", [mask(0.241 + 0.268 * i, 0) for i in range(15)], 0.078, "bone", 2)
for s, suffix in sides:
    y = side * s
    # Deep-set eyes under a heavy ridge. Keep them much smaller and
    # darker than the blade on the rim of the silhouette.
    hood(
        "chest",
        (0.466, 0.243 * s, 1.846),
        (0.749, 0.714 * s, 1.834),
        0.207,
        0.131,
        "slate",
        up,
        0.413,
        2,
        13,
    )
    bulb("chest", (0.861, 0.411 * s, 1.768), (0.137, 0.144, 0.114), "cornea", 2, 14)
    rib(
        "chest",
        [(0.895, 0.335 * s, 1.841), (0.963, 0.447 * s, 1.823), (0.871, 0.556 * s, 1.746)],
        0.028,
        "bronze",
        2,
        y,
    )
    fang(
        "chest",
        (0.637, 0.242 * s, 1.956),
        (0.875, 0.517 * s, 2.027),
        (0.943, 0.731 * s, 1.862),
        0.084,
        "shell",
        2,
        up,
        n=10,
    )
    for j in range(3):
        q = V((0.867, 0.286 * s, 1.654 - j * 0.092))
        hook(
            "chest",
            2,
            q,
            q + front * 0.259 + up * 0.061,
            q + front * 0.232 - y * 0.234 - up * 0.023,
            0.068,
            "gum",
            9,
        )
    mandible = hinge(
        "mandiblePlate" + suffix,
        "chest",
        (0.643, 0.349 * s, 1.531),
        (0.107 * s, 0, s),
        4.8,
        7.3,
        25,
        -12,
        0.07 + 0.033 * s,
    )
    jaw = sweep(
        mandible,
        [
            (0.539, 0.291 * s, 1.673, 0.094, 0.131),
            (0.794, 0.409 * s, 1.529, 0.177, 0.153),
            (0.973, 0.432 * s, 1.391, 0.166, 0.171),
            (1.136, 0.336 * s, 1.355, 0.138, 0.119),
            (1.218, 0.182 * s, 1.381, 0.095, 0.063),
            (1.247, 0.019 * s, 1.468, 0.018, 0.026),
        ],
        "bone",
        2,
        y,
        13,
        3,
        0.379,
        0.127,
        0.762,
    )
    rib(mandible, [jaw(0.533 + 0.316 * i, 0) for i in range(13)], 0.079, colour, 2, y)
    for j in range(2):
        q = V((0.966 + j * 0.167, (0.322 - 0.071 * j) * s, 1.437))
        fang(
            mandible,
            q,
            q + up * 0.171 - y * 0.073,
            q + up * 0.208 - y * 0.156 + front * 0.075,
            0.071,
            "ivory",
            2,
            y,
            n=8,
        )
for i in range(4):
    x = -0.396 - 0.161 * i
    hood(
        "torso",
        (x + 0.191, 0, 1.436),
        (x - 0.161, 0, 1.110 + 0.083 * i),
        0.57 - 0.077 * i,
        0.136,
        colour,
        -up,
        0.29,
        1,
        12,
    )
for s, suffix in sides:
    y = side * s
    # Scalloped fan behind a broad unbroken frontal shield.
    for j in range(4):
        t = 1.32 + 0.847 * j
        p = plate(t, -0.69 * s)
        q = plate(t + 0.53, -0.985 * s)
        fang(
            "chest",
            p,
            q + y * 0.338 + up * 0.067,
            q + y * (0.531 + 0.077 * j) - front * 0.339,
            0.169,
            "shell" if j == 0 else colour,
            6,
            up,
            0.84,
            10,
        )
        rib(
            "chest",
            [plate(t + 0.11 * i, -s * (0.14 + 0.147 * i)) for i in range(6)],
            0.031,
            "bone" if j % 2 else "pitch",
            6,
        )
    # Solid plates over the hinges with a row of cropped cheek spines.
    for j in range(3):
        bar = V((0.387 - j * 0.074, 0.578 * s, 1.799 - j * 0.147))
        hood(
            "chest",
            bar - front * 0.171,
            bar + front * 0.417 - y * 0.243 - up * 0.193,
            0.145,
            0.117,
            "carmine" if j != 1 else "slate",
            (front + y).normalized(),
            0.49,
            2,
            12,
        )
        hook(
            "chest",
            2,
            bar,
            bar + front * 0.266 + y * 0.157,
            bar + front * 0.451 - y * 0.077 - up * 0.174,
            0.084,
            "bone",
            9,
        )
    if elite:
        fang(
            "chest",
            (-0.372, 0.519 * s, 1.953),
            (-0.799, 1.104 * s, 2.426),
            (-1.681, 1.239 * s, 2.501),
            0.211,
            "shell",
            6,
            up,
            0.84,
            12,
        )
    claw, w, reg = claw_base(s, suffix, 1.33 if s > 0 else 0.96, colour, "pitch")
    g = (y + up).normalized()
    hood(
        claw,
        w - front * 0.258,
        w + front * 0.379 + up * 0.071,
        0.322 if s > 0 else 0.229,
        0.26 if s > 0 else 0.201,
        colour,
        g,
        0.667,
        reg,
        14,
    )
    if s < 0:
        fang(
            claw,
            w,
            w + V((-0.431, -0.606, 0.498)),
            w + V((-0.863, -0.588, 0.391)),
            0.191,
            "shell",
            reg,
            up,
            0.81,
            12,
        )
        fang(
            claw,
            w,
            w + V((-0.41, -0.047, 0.564)),
            w + V((-0.792, -0.394, 0.416)),
            0.112,
            colour,
            reg,
            up,
            0.64,
            10,
        )
        continue
    # The long outside blade has a thin, damaged ivory cutting edge. The
    # leading ridge faces up as the wrist turns through the sweep.
    shell = sweep(
        claw,
        [
            (1.295, 0.491, 0.638, 0.126, 0.112),
            (1.05, 0.651, 0.859, 0.291, 0.37),
            (0.766, 0.976, 1.046, 0.274, 0.434),
            (0.298, 1.39, 1.219, 0.217, 0.396),
            (-0.358, 1.771, 1.316, 0.165, 0.29),
            (-1.112, 1.92, 1.307, 0.104, 0.166),
            (-1.861, 1.735, 1.223, 0.049, 0.097),
            (-2.307, 1.35, 1.049, 0.005, 0.009),
        ],
        colour,
        reg,
        up,
        22,
        3,
        0.48,
        0.087,
        0.73,
    )
    rib(claw, [shell(0.33 + 0.32 * j, 0.83) for j in range(21)], 0.092, "ivory", reg, up, 10)
    rib(claw, [shell(0.49 + 0.341 * j, -0.06) for j in range(18)], 0.066, "slate", reg, up, 10)
    for j in range(8):
        t = 1.355 + j * 0.652
        p = shell(t, 0.831)
        hook(
            claw,
            reg,
            p,
            p - up * 0.244 - y * 0.11,
            p - up * (0.384 - 0.017 * j) - front * 0.161 - y * 0.15,
            0.104 - j * 0.006,
            "ivory",
            8,
        )
        rib(
            claw,
            [shell(t + 0.09 * i, -0.82 + 0.209 * i) for i in range(8)],
            0.047 - 0.002 * j,
            "bronze" if j % 2 else "shell",
            reg,
        )
    spur = hinge("harpe" + suffix, claw, w, (0, -1, 0.16), 4, 7, 18, -9, 0.025)
    fang(
        spur,
        w + up * 0.062,
        (0.305, 1.131, 2.435),
        (-1.319, 1.288, 1.676),
        0.211,
        "shell",
        reg,
        up,
        1.11,
        14,
    )
    if elite:
        fang(
            claw,
            (0.835, 0.878, 1.124),
            (-0.343, 2.61, 1.918),
            (-1.955, 2.381, 1.566),
            0.21,
            "bone",
            reg,
            up,
            1.24,
            14,
        )
