"""Brood Matron. Horseshoe-crab mantle, splayed walking legs and a veined egg sac."""

from anatomy import V, bulb, front, hook, loft, mouth, scale, seam, segment, side, up

bulb("mantle", (0.214, 0, 0.726), (0.874, 0.556, 0.416), "hide", 1, 22)
bulb("brood_sac", (-0.797, 0, 1.044), (0.836, 0.674, 0.717), "sac", 7, 26, (-1, 0, 0.273))
loft(
    "mantle",
    6,
    "ink",
    [
        (0.922, 0, 0.78, 0.228, 0.151),
        (0.665, 0, 0.838, 0.543, 0.279),
        (0.376, 0, 0.863, 0.678, 0.32),
        (0.057, 0, 0.909, 0.719, 0.326),
        (-0.28, 0, 0.966, 0.643, 0.261),
        (-0.57, 0, 0.976, 0.43, 0.126),
    ],
    24,
    up,
    0.84,
    0.127,
    -front,
)
loft(
    "skull",
    2,
    "shell",
    [
        (0.422, 0, 0.965, 0.23, 0.157),
        (0.638, 0, 1.031, 0.423, 0.259),
        (0.863, 0, 1.007, 0.461, 0.274),
        (1.123, 0, 0.953, 0.419, 0.233),
        (1.322, 0, 0.874, 0.291, 0.145),
        (1.466, 0, 0.827, 0.114, 0.076),
    ],
    24,
    up,
    0.85,
    0.089,
    front,
)
bulb("skull", (1.196, 0, 0.632), (0.22, 0.249, 0.09), "ink", 2)
mouth("skull", "skull", (1.348, 0, 0.716), 0.207, 7)
for s in (-1, 1):
    y = side * s
    # Rib cage fans back toward the two valves without covering their opening.
    for j in range(4):
        x = -0.177 - j * 0.296
        h = (1.584, 1.757, 1.792, 1.629)[j]
        w = (0.514, 0.641, 0.679, 0.573)[j]
        seam(
            "brood_sac",
            [
                (x, 0, h - 0.065),
                (x - 0.098, 0.54 * s * w, h - 0.076),
                (x - 0.19, 0.944 * s * w, 1.343),
                (x - 0.211, s * w, 1.036),
                (x - 0.139, 0.84 * s * w, 0.739),
            ],
            0.076,
            "shell",
        )
        scale(
            "brood_sac",
            (x + 0.104, 0.112 * s, h - 0.156),
            (x - 0.265, 0.52 * w * s, h - 0.068),
            0.174,
            0.099,
            (up + y * 0.4).normalized(),
            0.157,
            "ink",
        )
        # These raised veins receive the gameplay vent pulse.
        seam(
            "brood_sac",
            [
                (x - 0.065, 0.73 * w * s, 1.481),
                (x - 0.039, 0.963 * w * s, 1.271),
                (x - 0.052, 1.01 * w * s, 1.062),
                (x - 0.019, 0.922 * w * s, 0.914),
            ],
            0.052,
            "vent",
            7,
        )
    valve = f"valve_{s}"
    scale(valve, (-1.021, 0.39 * s, 0.953), (-1.58, 0.097 * s, 1.103), 0.216, 0.127, y, 0.039, "crest")
    hook(valve, 7, (-1.23, 0.29 * s, 0.874), (-1.62, 0.293 * s, 0.716), (-1.586, 0.039 * s, 0.65), 0.073, "claw")
    for j in range(3):
        scale(
            "mantle",
            (0.814 - j * 0.217, 0.272 * s, 0.938),
            (0.132 - j * 0.297, 0.766 * s, 1.034 - 0.114 * j),
            0.251,
            0.116,
            (up + y).normalized(),
            0.102,
            "crest" if j == 0 else "ink",
        )
        # Diadem roots radiate from a low common crest.
        hook(
            "skull",
            6,
            (1.012 - j * 0.067, (0.143 + j * 0.102) * s, 1.077),
            (0.76 - j * 0.127, (0.196 + 0.108 * j) * s, 1.389),
            (0.324 - j * 0.074, (0.186 + j * 0.224) * s, 1.691 - 0.124 * j),
            0.109 if j == 0 else 0.096,
            "ivory",
            12,
        )
    scale(
        "skull",
        (1.324, 0.16 * s, 0.822),
        (0.46, 0.529 * s, 1.174),
        0.167,
        0.117,
        (up + y).normalized(),
        0.125,
        "bronze",
    )
    jaw = f"mandible_{s}"
    hook(
        jaw,
        2,
        (1.067, 0.169 * s, 0.749),
        (1.582, 0.653 * s, 0.368),
        (1.686, 0.069 * s, 0.669),
        0.124,
        "ivory",
        12,
    )
    hook(jaw, 2, (1.276, 0.24 * s, 0.614), (1.472, 0.173 * s, 0.486), (1.472, 0.083 * s, 0.655), 0.056, "claw")
    for j, (x, k, knee, z, foot, w) in enumerate(
        [
            (0.64, 0.85, 0.85, 0.98, 1.119, 1.081),
            (0.4, 0.47, 1.02, 1.05, 0.569, 1.302),
            (0.1, -0.1, 1.07, 1.06, -0.198, 1.355),
            (-0.12, -0.52, 0.94, 0.99, -0.893, 1.159),
        ]
    ):
        a, b, c = V((x, 0.31 * s, 0.66)), V((k, knee * s, z)), V((foot, w * s, 0.006))
        u, l = f"coxa_{s}_{j}", f"tibia_{s}_{j}"
        segment(u, a, b, 0.126, "hide")
        scale(u, a + up * 0.067, b + up * 0.061, 0.16, 0.085, up, 0.067, "ink")
        bulb(l, b, (0.116, 0.115, 0.121), "bronze", 5)
        mid = b.lerp(c, 0.61) + y * 0.072
        segment(l, b, mid, 0.102, "hide")
        scale(l, mid, b + up * 0.121, 0.159, 0.079, y, 0.064, "crest")
        hook(l, 5, mid + up * 0.112, mid.lerp(c, 0.54) + y * 0.055, c, 0.076, "ivory")
