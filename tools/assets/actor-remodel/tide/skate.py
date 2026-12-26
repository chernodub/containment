"""A benthic ray. The muscular leading spars carry a pleated blue mantle.
The hind pair of tarsi and independent little wrist spurs run under the wings."""

from tarsi import knee
from kit import V, up, front, side, sides, elite, hinge, sweep, rib, hood, fang, hook, ease, support, sucker

sweep(
    "chest",
    [
        (-0.39, 0, 0.50, 0.15, 0.09),
        (-0.11, 0, 0.50, 0.40, 0.22),
        (0.26, 0, 0.49, 0.43, 0.235),
        (0.44, 0, 0.465, 0.307, 0.157),
        (0.557, 0, 0.448, 0.149, 0.112),
    ],
    "hide",
    1,
    n=20,
)
sweep(
    "tail",
    [
        (-0.17, 0, 0.49, 0.26, 0.18),
        (-0.46, 0, 0.48, 0.235, 0.16),
        (-0.77, 0, 0.42, 0.108, 0.085),
        (-1.01, 0, 0.49, 0.06, 0.044),
        (-1.22, 0, 0.68, 0.019, 0.016),
    ],
    "pitch",
    1,
    n=16,
    steps=3,
)
fang("tail", (-0.935, 0, 0.48), (-1.13, 0, 0.57), (-1.34, 0, 0.79), 0.06, "ivory", 6)
sucker("chest", (0.639, 0, 0.432), (1, 0, 0.15), 0.204, "gum", 2, 22, 11, "throat")
# The gill is a recessed slit. The dorsal crest continues in one unbroken
# line into the barb-shaped tail, between two banks of armoured spiracles.
crown = hood("chest", (0.682, 0, 0.57), (-0.34, 0, 0.663), 0.28, 0.136, "pearl", arch=0.81, region=2, n=24)
rib("chest", [crown(0.19 + j * 0.44, 0) for j in range(11)], 0.032, "pitch", 2)
rib("chest", [crown(0.36 + j * 0.42, 0) + up * 0.021 for j in range(7)], 0.017, "rift", 2)
for s, suffix in sides:
    y = side * s
    for i in range(3):
        q = 1.15 + 0.81 * i
        rib("chest", [crown(q + 0.13 * k, (0.91 - 0.146 * k) * s) for k in range(6)], 0.027, "cobalt", 2)
    rib("chest", [crown(0.49 + 0.38 * k, 0.88 * s) for k in range(11)], 0.026, "ivory", 2)
    fang(
        "chest",
        (0.56, 0.126 * s, 0.544),
        (0.74, 0.11 * s, 0.642),
        (0.794, 0.021 * s, 0.506),
        0.074,
        "shell",
        2,
    )
    # The leading spar and tip rotate about two independent longitudinal
    # axes. Bias the flex towards the tip, leaving the feet planted.
    joint = hinge(
        "sail" + suffix, "chest", (0.04, 0.216 * s, 0.56), (s, 0, 0), 6, 14, 34, -13, 0.07, bank=-15 * s
    )
    wing = hinge(
        "foil" + suffix, joint, (-0.31, 0.86 * s, 0.697), (s, 0, 0), 9, 22, 14, -21, 0.23, bank=-7 * s
    )

    def fan(p, t, u):
        outer = ease((abs(p.y) - 0.68) * 2.1)
        inner = ease((abs(p.y) - 0.15) * 3.05)
        return {"chest": 1 - inner, joint: inner - outer, wing: outer}

    surface = sweep(
        fan,
        [
            (0.05, 0.10 * s, 0.52, 0.45, 0.153),
            (0.033, 0.365 * s, 0.562, 0.506, 0.172),
            (-0.015, 0.573 * s, 0.589, 0.427, 0.126),
            (-0.115, 0.783 * s, 0.615, 0.336, 0.083),
            (-0.291, 1.061 * s, 0.656, 0.234, 0.052),
            (-0.549, 1.28 * s, 0.76, 0.14, 0.037),
            (-0.822, 1.451 * s, 0.933, 0.009, 0.01),
        ],
        "tide",
        6,
        up,
        26,
        3,
        0.12,
        0.18,
        0.91,
    )
    # Each flexible radial is sunk into its membrane. The inside joint
    # crosses under a continuous serrated leading edge.
    rib(fan, [surface(0.68 + 0.425 * j, -s * 0.978) for j in range(13)], 0.045, "ivory", 6, up, 10)
    rib(fan, [surface(0.55 + 0.435 * j, -s * 0.835) for j in range(13)], 0.016, "rift", 6, up, 7)
    for i in range(4):
        station = 0.75 + i * 0.822
        spine = [surface(station + k * 0.113, s * (-0.63 + 0.2 * k)) for k in range(9)]
        rib(fan, spine, 0.029 - i * 0.002, "pitch", 6, up, 8)
        rib(fan, [p + up * 0.017 for p in spine[1:]], 0.011, "cobalt", 6, up, 6)
    for i in range(4):
        k = 1.28 + i * 0.774
        fang(
            fan,
            surface(k - 0.24, -s * 0.92),
            surface(k - 0.13, -s) + front * 0.15,
            surface(k + 0.31, -s) + front * 0.075,
            0.04,
            "ivory",
            6,
            up,
            0.71,
            8,
        )
    for j in range(3):
        q = j * 0.135
        hood(
            fan,
            (0.14 - q * 0.82, (0.395 + q) * s, 0.566),
            (-0.631 - q * 0.41, (0.539 + q) * s, 0.56 + q * 0.17),
            0.127,
            0.053,
            "tide",
            up,
            1.1,
            n=12,
        )
    # Raised flutes around a single hot gill slit, no eyes.
    for i in range(2):
        x = 0.23 - i * 0.174
        hood(
            "chest",
            (x + 0.12, 0.105 * s, 0.616),
            (x - 0.164, 0.373 * s, 0.657),
            0.111,
            0.056,
            "cobalt",
            up,
            0.83,
            n=12,
        )
    mandible = hinge("cheek" + suffix, "chest", (0.35, 0.222 * s, 0.448), (0, 0, s), 3, 5, 21, -12, 0.14)
    sweep(
        mandible,
        [
            (0.32, s * 0.212, 0.466, 0.125, 0.129),
            (0.54, s * 0.255, 0.427, 0.109, 0.116),
            (0.721, s * 0.314, 0.433, 0.076, 0.087),
            (0.834, s * 0.416, 0.549, 0.034, 0.046),
            (0.812, s * 0.469, 0.639, 0.004, 0.003),
        ],
        "shell",
        2,
        up,
        12,
        3,
        0.36,
    )
    fang(
        mandible,
        (0.601, s * 0.285, 0.456),
        (0.827, s * 0.341, 0.479),
        (0.913, s * 0.286, 0.543),
        0.052,
        "ivory",
        2,
    )
    hood(mandible, (0.271, 0.237 * s, 0.452), (0.779, 0.347 * s, 0.492), 0.094, 0.071, "cobalt", arch=0.31)
    # A scalloped ventral lobe and two light, hooked sets of legs.
    for i, coords in enumerate(
        [
            [(0.28, 0.11, 0.44), (0.233, 0.555, 0.622), (0.45, 0.509, 0.217), (0.63, 0.49, 0.022)],
            [(-0.095, 0.125, 0.432), (-0.47, 0.24, 0.431), (-0.597, 0.386, 0.185), (-0.713, 0.502, 0.022)],
        ]
    ):
        k = i * 2
        leg = "leg" + str(k if s < 0 else 5 - k)
        a, b, c, d = [V((x, j * s, z)) for x, j, z in coords]
        knee(leg + "_upper", leg + "_lower", a, b, c, 0.09)
        support(leg + "_upper", a, b, 0.097, "pitch")
        support(leg + "_lower", b, c, 0.09, "cobalt")
        hook(leg + "_lower", 5, b.lerp(c, 0.78), c.lerp(d, 0.28) + 0.019 * y, d, 0.043)
    if elite:
        # Split tails and reverse scimitars visibly fork the rank in plan.
        fang(
            "tail",
            (-0.46, 0.092 * s, 0.496),
            (-0.967, 0.44 * s, 0.611),
            (-1.22, 0.373 * s, 0.956),
            0.091,
            "ivory",
            6,
        )
        fang(
            fan,
            (-0.26, 1.08 * s, 0.68),
            (-0.591, 1.452 * s, 1.075),
            (-1.184, 1.336 * s, 1.096),
            0.092,
            "shell",
            6,
        )
        hood(joint, (0.312, 0.413 * s, 0.634), (-0.323, 0.655 * s, 0.94), 0.135, 0.069, "amber", arch=0.9)
for i in range(4):
    x = -0.16 - 0.163 * i
    hood(
        "tail",
        (x + 0.153, 0, 0.586 - i * 0.024),
        (x - 0.267, 0, 0.66 - i * 0.041),
        0.203 - i * 0.031,
        0.083 - i * 0.009,
        "cobalt" if not elite else "amber",
        arch=0.51,
        n=12,
    )
