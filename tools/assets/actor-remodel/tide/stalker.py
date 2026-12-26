"""Orchid stalker. Two folding sickles and a continuous rhino-like sagittal
keel. Three ventral scutes pinch the waist behind the grasping forelimbs."""

from kit import V, up, side, front, sides, elite, hinge, sweep, rib, hood, fang, hook
from anatomy import mouth
from raptor import stride, span, claw_base

colour = "bronze" if elite else "mauve"
stride("ink" if not elite else "bronze", heft=1.135, cloven=True)
span(
    "torso",
    "chest",
    1,
    [
        (-0.61, 0, 1.52, 0.203, 0.179),
        (-0.239, 0, 1.494, 0.36, 0.375),
        (0.149, 0, 1.539, 0.399, 0.456),
        (0.369, 0, 1.673, 0.389, 0.348),
        (0.572, 0, 1.891, 0.219, 0.228),
    ],
    up,
    18,
)
span(
    "big_butt",
    "mid_butt",
    1,
    [
        (-0.174, 0, 1.429, 0.236, 0.214),
        (-0.58, 0, 1.599, 0.382, 0.37),
        (-1.013, 0, 1.791, 0.353, 0.296),
        (-1.425, 0, 1.678, 0.253, 0.224),
        (-1.627, 0, 1.61, 0.086, 0.093),
    ],
    up,
    16,
)
fang("sting", (-1.382, 0, 1.701), (-1.936, 0, 1.643), (-2.086, 0, 1.192), 0.156, "ivory", 1)
for j in range(6):
    x = 0.123 - 0.28 * j
    z = [1.747, 1.716, 1.844, 1.972, 2.01, 1.901][j]
    w = [0.394, 0.409, 0.445, 0.443, 0.39, 0.273][j]
    bone = ("torso", "torso", "big_butt", "big_butt", "mid_butt", "mid_butt")[j]
    plate = hood(
        bone,
        (x + 0.059, 0, z - 0.193),
        (x - 0.41, 0, z + 0.115),
        w,
        0.181,
        "ink" if j % 2 else colour,
        up,
        0.71,
        n=14,
    )
    for s, suffix in sides:
        rib(bone, [plate(0.679 + q * 0.409, 0.711 * s) for q in range(10)], 0.036, "shell")
        y = s * side
        hood(
            bone,
            (x, 0.39 * w * s, z - 0.222),
            (x - 0.371, w * 1.14 * s, z - 0.23),
            0.149,
            0.123,
            "jade" if j % 2 else "slate",
            (y + up * 0.48).normalized(),
            0.49,
            n=11,
        )
        if elite and j in (2, 3, 4):
            hook(
                bone,
                6,
                (x, 0.56 * w * s, z - 0.058),
                (x - 0.198, 0.502 * s, z + 0.277),
                (x - 0.743, 0.627 * s, z + 0.346),
                0.091,
                "ivory",
                9,
            )
span(
    "neck_lo",
    "neck_hi",
    1,
    [
        (0.29, 0, 1.608, 0.231, 0.225),
        (0.428, 0, 1.787, 0.254, 0.251),
        (0.506, 0, 2.007, 0.231, 0.236),
        (0.731, 0, 2.287, 0.244, 0.191),
    ],
    up,
    16,
)
brow = sweep(
    "head",
    [
        (-0.159, 0, 2.678, 0.02, 0.031),
        (0.29, 0, 2.489, 0.194, 0.151),
        (0.691, 0, 2.321, 0.384, 0.26),
        (0.963, 0, 2.226, 0.344, 0.224),
        (1.182, 0, 2.142, 0.177, 0.142),
        (1.344, 0, 1.969, 0.036, 0.051),
    ],
    "pearl",
    2,
    up,
    22,
    3,
    0.43,
    0.143,
)
rib("head", [brow(0.33 + j * 0.308, 0) for j in range(15)], 0.041, "pitch", 2)
mouth("head", "jaw", (1.128, 0, 1.964), 0.287, 7)
hood("jaw", (0.731, 0, 1.916), (1.251, 0, 1.795), 0.227, 0.133, "ink", -up, 0.49, 2, 14)
for s, suffix in sides:
    y = side * s
    # A fluted crest opens to reveal an otherwise hidden pink gill.
    ear = hinge("temple" + suffix, "head", (0.773, 0.245 * s, 2.238), (0, 0.22, -s), 3, 5, 21, -4, 0.09)
    p = V((1.089, 0.168 * s, 2.153))
    hood("head", p, p - front * 0.63 + y * 0.229 + up * 0.195, 0.138, 0.101, "sac", y, 0.47, 7, 12)
    shield = hood(
        ear,
        p + front * 0.047,
        p - front * 1.17 + y * 0.364 + up * 0.411,
        0.231,
        0.163,
        "ink",
        (up + y).normalized(),
        0.72,
        2,
        16,
    )
    rib(ear, [shield(0.27 + j * 0.46, 0.47 * s) for j in range(11)], 0.042, colour, 2)
    hook(
        "mandible" + suffix,
        2,
        (1.004, 0.172 * s, 2.048),
        (1.418, 0.478 * s, 1.915),
        (1.267, 0.077 * s, 1.556),
        0.094,
        "ivory",
        10,
    )
    rib(
        "jaw",
        [
            (0.931, 0.101 * s, 1.902),
            (1.072, 0.157 * s, 1.73),
            (1.019, 0.129 * s, 1.581),
            (0.843, 0.193 * s, 1.366),
        ],
        0.047,
        "gum",
        2,
    )
    for i in range(3):
        q = V((0.47 - i * 0.088, 0.114 * s, 1.798 - 0.128 * i))
        hood(
            "chest",
            q + front * 0.122,
            q + y * 0.338 - front * (0.617 + 0.112 * i) + up * 0.277,
            0.194,
            0.142,
            "cobalt" if i == 0 else "ink",
            (up + y).normalized(),
            0.48,
            n=12,
        )
    if elite:
        fang(
            ear,
            (0.593, 0.294 * s, 2.432),
            (0.22, 0.621 * s, 2.893),
            (-0.798, 0.744 * s, 3.126),
            0.167,
            "ivory",
            2,
            y,
            0.84,
            11,
        )
    wrist, w, region = claw_base(s, suffix, 1.13, colour)
    # Thickened hooked root, recurved bone edge. A thin second tendon runs
    # through the channel beneath the arch, joining the tip behind the teeth.
    blade = hinge("scythe" + suffix, wrist, w, (0, -1, 0.21 * s), 1.6, 4.7, 11, -8, 0.14)
    arch = sweep(
        blade,
        [
            (1.251, 0.486 * s, 0.721, 0.086, 0.077),
            (1.082, 0.641 * s, 0.836, 0.179, 0.231),
            (0.736, 1.021 * s, 1.113, 0.159, 0.319),
            (0.29, 1.389 * s, 1.32, 0.132, 0.276),
            (-0.288, 1.637 * s, 1.403, 0.098, 0.197),
            (-0.879, 1.754 * s, 1.27, 0.064, 0.117),
            (-1.296, 1.696 * s, 0.966, 0.007, 0.012),
        ],
        "ivory",
        region,
        up,
        16,
        3,
        0.29,
        0.12,
        0.731,
    )
    rib(blade, [arch(0.39 + 0.301 * i, -0.790 * s) for i in range(18)], 0.052, "ink", region)
    rib(blade, [arch(0.42 + 0.277 * i, 0.134 * s) for i in range(18)], 0.067, colour, region)
    for j in range(6):
        p = arch(1.502 + 0.646 * j, 0.724 * s) - up * (0.179 - 0.012 * j)
        hook(
            blade,
            region,
            p,
            p - front * 0.048 - up * (0.273 - 0.031 * j),
            p - front * (0.187 + 0.024 * j) - up * (0.402 - 0.028 * j),
            0.069 - j * 0.004,
            "shell",
            8,
        )
    if elite:
        hook(
            blade,
            region,
            (1.107, 0.694 * s, 0.936),
            (0.32, 1.502 * s, 2.061),
            (-0.919, 1.913 * s, 1.571),
            0.115,
            "bronze",
            11,
        )
