"""Brood Matron. The cephalic shield, eight walking legs and abdominal
basket have distinct weight and motion. Vessels inflate between pairs of
pale ribs. The valves protect the opening where the pod actually leaves."""

from kit import V, up, front, side, hinge, sweep, hood, rib, fang, bulb, support
from anatomy import mouth


def legs(s):
    y = side * s
    for j, (x, k, knee, z, foot, w) in enumerate(
        [
            (0.639, 0.847, 0.847, 0.979, 1.119, 1.081),
            (0.398, 0.473, 1.021, 1.046, 0.569, 1.302),
            (0.1, -0.1, 1.071, 1.062, -0.198, 1.355),
            (-0.124, -0.523, 0.938, 0.988, -0.893, 1.159),
        ]
    ):
        a, b, c = V((x, (0.315 + j * 0.013) * s, 0.647)), V((k, knee * s, z)), V((foot, w * s, 0.006))
        u, l = f"coxa_{s}_{j}", f"tibia_{s}_{j}"
        guide = (up + y * 0.36).normalized()
        support(u, a, b, 0.149, "sinew")
        hood(u, a + up * 0.039, b + up * 0.101, 0.193, 0.112, "pitch", guide, 0.66, 5, 14)
        mid = b.lerp(c, 0.67) + y * 0.136
        support(l, b, mid, 0.117, "hide", 5, 0.738, y * 0.076)
        bulb(l, b, (0.121, 0.133, 0.137), "bronze", 5, 12)
        scale = hood(
            l,
            mid - up * 0.043,
            b + up * 0.181 + y * 0.021,
            0.161,
            0.115,
            "mauve" if j == 0 else "ink",
            y,
            0.84,
            5,
            14,
        )
        rib(l, [scale(0.32 + i * 0.49, 0) for i in range(10)], 0.036, "claw", 5, y)
        fang(l, mid + up * 0.143, mid.lerp(c, 0.427) + y * 0.078, c, 0.097, "ivory", 5, y, n=11)
        fang(
            l,
            b - up * 0.081,
            b + y * 0.129 + up * 0.111,
            b + y * 0.091 + up * 0.239 - front * 0.11,
            0.082,
            "shell",
            5,
            y,
            n=9,
        )


def abdomen(s):
    y = side * s
    for j, (x, w, h) in enumerate(
        [(-0.24, 0.57, 1.681), (-0.576, 0.716, 1.854), (-0.921, 0.726, 1.908), (-1.248, 0.57, 1.737)]
    ):
        p = V((x, s * 0.174, 1.382))
        bone = hinge(f"lamella_{s}_{j}", "brood_sac", p, (s, 0, 0), 2.6, 4.1, -19, 7, 0.13 * j, 0.841)
        # Embryonic chambers bulge through the gaps between the struts.
        bulb(
            "brood_sac",
            (x - 0.016, (w - 0.21) * s, 1.258),
            (0.278, 0.259, (h - 1.228) * 0.91),
            "sac",
            7,
            14,
            (0, 0.327 * s, 1),
        )
        scaffold = sweep(
            bone,
            [
                (x + 0.127, 0.02 * s, h - 0.246, 0.062, 0.047),
                (x + 0.09, w * 0.257 * s, h - 0.053, 0.11, 0.097),
                (x + 0.036, w * 0.71 * s, h - 0.101, 0.096, 0.073),
                (x - 0.012, w * 0.971 * s, 1.401, 0.062, 0.061),
                (x - 0.138, w * 1.03 * s, 1.071, 0.048, 0.045),
                (x - 0.219, w * 0.81 * s, 0.83, 0.009, 0.012),
            ],
            "shell",
            6,
            up,
            13,
            2,
            0.48,
            0.137,
        )
        rib(bone, [scaffold(0.123 + 0.312 * i, 0) for i in range(16)], 0.031, "bronze", 6, y)
        # Raised vessels stay on the soft sac as the ribs open.
        rib(
            "brood_sac",
            [
                (x - 0.174, 0.311 * w * s, h - 0.13),
                (x - 0.143, 0.716 * w * s, h - 0.149),
                (x - 0.14, 0.941 * w * s, 1.492),
                (x - 0.186, 1.031 * w * s, 1.26),
                (x - 0.183, 0.964 * w * s, 0.953),
            ],
            0.071,
            "vent",
            7,
            y,
            11,
        )
        hood(
            bone,
            (x + 0.061, 0.063 * s, h - 0.219),
            (x - 0.211, 0.528 * w * s, h + 0.117),
            0.149,
            0.101,
            "pitch",
            (up + y * 0.37).normalized(),
            0.61,
            6,
            14,
        )
    b = f"valve_{s}"
    hood(b, (-1.161, 0.484 * s, 1.062), (-1.717, 0.101 * s, 0.993), 0.331, 0.178, "ink", y, 0.76, 7, 18)
    fang(
        b,
        (-1.218, 0.258 * s, 0.941),
        (-1.689, 0.489 * s, 0.591),
        (-1.669, 0.024 * s, 0.637),
        0.14,
        "claw",
        7,
        y,
        n=12,
    )
    rib(
        b,
        [
            (-1.252, 0.576 * s, 1.188),
            (-1.488, 0.453 * s, 1.249),
            (-1.667, 0.254 * s, 1.115),
            (-1.682, 0.173 * s, 0.992),
        ],
        0.055,
        "vent",
        7,
        y,
        10,
    )


def shield(s):
    y = side * s
    # Elongated genal spines diverge on the cast. The double rim hides
    # their insertion behind the skull, even when it pitches into a bite.
    b = hinge(f"diadem_{s}", "mantle", (0.693, 0.281 * s, 0.944), (-s, 0, 0), 1.69, 2.84, -13, 7, 0.12)
    shield = sweep(
        b,
        [
            (1.161, 0.215 * s, 0.914, 0.127, 0.126),
            (0.867, 0.361 * s, 1.04, 0.297, 0.221),
            (0.572, 0.564 * s, 1.124, 0.358, 0.217),
            (0.263, 0.72 * s, 1.21, 0.338, 0.191),
            (-0.116, 0.91 * s, 1.276, 0.245, 0.146),
            (-0.494, 1.133 * s, 1.379, 0.131, 0.098),
            (-0.817, 1.237 * s, 1.557, 0.012, 0.013),
        ],
        "ink",
        6,
        (up + y * 0.32).normalized(),
        21,
        3,
        0.56,
        0.212,
        0.827,
    )
    for k, color in [(0, "bronze"), (-s * 0.88, "shell")]:
        rib(b, [shield(0.07 + i * 0.343, k) for i in range(18)], 0.052, color, 6, up, 9)
    for j in range(4):
        t = 1.98 + 0.71 * j
        p = shield(t, -s * 0.44)
        fang(
            b,
            p - up * 0.101,
            p + y * 0.239 + up * 0.166,
            p - front * (0.259 + 0.031 * j) + up * 0.264 + y * 0.331,
            0.089,
            "claw",
            6,
            y,
            n=10,
        )
    for j in range(3):
        p = V((1.087 - j * 0.139, (0.11 + j * 0.133) * s, 1.081))
        fang(
            "skull",
            p - up * 0.159,
            p - front * 0.132 + up * 0.456 + y * (0.031 + j * 0.067),
            p - front * (0.671 + 0.08 * j) + y * (0.114 + 0.101 * j) + up * (0.772 - 0.113 * j),
            0.137 - 0.012 * j,
            "ivory",
            6,
            y,
            n=12,
        )
    hood(
        "skull",
        (1.417, 0.087 * s, 0.79),
        (0.486, 0.61 * s, 1.288),
        0.174,
        0.14,
        "bronze",
        (up + y * 0.59).normalized(),
        0.82,
        2,
        16,
    )
    # Opposed sickles moving independently at the bite socket.
    jaw = f"mandible_{s}"
    plate = sweep(
        jaw,
        [
            (1.016, 0.164 * s, 0.787, 0.103, 0.119),
            (1.226, 0.289 * s, 0.642, 0.153, 0.143),
            (1.466, 0.407 * s, 0.529, 0.134, 0.121),
            (1.643, 0.323 * s, 0.508, 0.106, 0.074),
            (1.739, 0.19 * s, 0.562, 0.058, 0.043),
            (1.783, 0.043 * s, 0.719, 0.009, 0.006),
        ],
        "ivory",
        2,
        y,
        16,
        3,
        0.57,
        0.17,
    )
    rib(jaw, [plate(0.11 + i * 0.32, 0) for i in range(15)], 0.053, "claw", 2, y)
    for j in range(3):
        q = V((1.269 + 0.133 * j, (0.289 + 0.041 * j) * s, 0.584 - 0.032 * j))
        fang(
            jaw,
            q,
            q + front * 0.067 - y * 0.112 - up * 0.059,
            q + front * 0.099 - y * 0.168 + up * 0.091,
            0.053,
            "bone",
            2,
            y,
            n=9,
        )


sweep(
    "mantle",
    [
        (-0.643, 0, 0.942, 0.288, 0.197),
        (-0.136, 0, 0.757, 0.632, 0.418),
        (0.368, 0, 0.783, 0.661, 0.472),
        (0.881, 0, 0.794, 0.417, 0.292),
        (1.072, 0, 0.774, 0.194, 0.22),
    ],
    "hide",
    1,
    up,
    22,
    3,
    0.386,
)
hood("mantle", (0.961, 0, 0.832), (-0.564, 0, 1.188), 0.814, 0.288, "pitch", up, 0.724, 6, 21)
sweep(
    "brood_sac",
    [
        (-0.064, 0, 0.823, 0.351, 0.317),
        (-0.32, 0, 1.041, 0.644, 0.577),
        (-0.738, 0, 1.113, 0.737, 0.721),
        (-1.121, 0, 1.12, 0.644, 0.672),
        (-1.473, 0, 1.019, 0.341, 0.341),
        (-1.576, 0, 0.96, 0.158, 0.178),
    ],
    "sac",
    7,
    up,
    24,
    3,
    0.103,
)
sweep(
    "skull",
    [
        (0.573, 0, 0.918, 0.314, 0.181),
        (0.849, 0, 0.988, 0.507, 0.322),
        (1.128, 0, 0.972, 0.459, 0.262),
        (1.352, 0, 0.912, 0.31, 0.169),
        (1.522, 0, 0.857, 0.119, 0.114),
    ],
    "shell",
    2,
    up,
    21,
    3,
    0.681,
    0.123,
    0.761,
)
hood("skull", (0.912, 0, 0.733), (1.432, 0, 0.473), 0.298, 0.162, "pitch", -up, 0.649, 2, 15)
mouth("skull", "skull", (1.368, 0, 0.685), 0.249, 8)
for s in (-1, 1):
    legs(s)
    abdomen(s)
    shield(s)
