"""Giant isopod. Laterally compressed brood chambers under an articulated cuirass."""

from anatomy import (
    V,
    bulb,
    elite,
    front,
    hook,
    loft,
    mouth,
    scale,
    seam,
    segment,
    side,
    up,
)

shell = "bronze" if elite else "ink"
# Convex spine rolls down around the gravid organ. Leave a window between ribs.
for j, (bone, x, z, w) in enumerate(
    [
        ("body", 2.5, 8.78, 2.51),
        ("body.001", 1.01, 9.12, 3.2),
        ("body.002", -0.61, 9.23, 3.91),
        ("tail", -2.23, 9.49, 4.14),
        ("tail.001", -4.01, 9.83, 3.58),
        ("tip", -5.82, 10.031, 2.46),
    ]
):
    h = w * 0.84
    bulb(bone, (x, 0, z), (2.28, w, h), "hide" if j == 0 else "sac", 7, 20)
    scale(bone, (x + 1.91, 0, z + h * 0.578), (x - 1.42, 0, z + h * 0.86), w * 0.76, 0.739, up, 0.831, shell)
    for s in (-1, 1):
        y = side * s
        scale(
            bone,
            (x + 1.38, 0.365 * w * s, z + h * 0.64),
            (x - 1.021, 0.858 * w * s, z + h * 0.622),
            1.03,
            0.453,
            (y + up).normalized(),
            0.324,
            "crest",
        )
        seam(
            bone,
            [
                (x + 0.53, 0.28 * w * s, z + h * 0.864),
                (x + 0.39, 0.74 * w * s, z + h * 0.76),
                (x + 0.21, 1.005 * w * s, z + 0.23 * h),
                (x - 0.13, 1.015 * w * s, z - 0.224 * h),
                (x - 0.47, 0.74 * w * s, z - 0.763 * h),
            ],
            0.266,
            "shell",
        )
        if j in (2, 3, 4):
            for i in range(2):
                bulb(bone, (x - 0.677, s * w * 0.965, z + 0.54 - i * 1.04), (0.522, 0.367, 0.587), "yolk", 7, 12)
        if elite:
            hook(
                bone,
                6,
                (x, 0.39 * w * s, z + h * 0.75),
                (x - 0.37, 1.035 * w * s, z + h + 0.891),
                (x - 1.29, 1.193 * w * s, z + h + 1.45),
                0.458,
                "ivory",
            )
bulb("tip", (-7.17, 0, 10.116), (1.032, 1.678, 1.307), "gum", 7)
loft(
    "head",
    2,
    "shell",
    [
        (2.19, 0, 9.541, 1.262, 0.654),
        (3.081, 0, 9.69, 1.961, 1.261),
        (4.132, 0, 9.583, 2.181, 1.339),
        (5.27, 0, 9.23, 1.937, 1.18),
        (6.13, 0, 8.841, 1.324, 0.737),
        (6.615, 0, 8.594, 0.362, 0.327),
    ],
    24,
    up,
    0.81,
    0.45,
    front,
)
bulb("jaw", (5.17, 0, 7.206), (1.281, 1.223, 0.341), "slate", 2)
mouth("head", "jaw", (6.191, 0, 7.812), 1.382, 7)
for s, suffix in [(-1, ".R"), (1, ".L")]:
    y = side * s
    hook("head", 2, (5.71, 1.273 * s, 8.644), (6.987, 1.562 * s, 7.681), (6.557, 0.95 * s, 6.72), 0.331)
    seam(
        "head",
        [
            (6.245, 0.36 * s, 9.121),
            (5.19, 0.778 * s, 10.368),
            (4.099, 0.844 * s, 10.922),
            (2.766, 0.677 * s, 10.772),
        ],
        0.174,
        "bone",
    )
    for i in range(2):
        scale(
            "head",
            (5.827 - i * 0.612, 0.917 * s, 8.745),
            (2.18 - i * 0.73, (2.038 + i * 0.357) * s, 10.248),
            0.89,
            0.52,
            (up + y).normalized(),
            0.482,
            shell,
        )
    segment("mandible_up" + suffix, (4.68, 1.32 * s, 8.45), (5.208, 2.127 * s, 7.511), 0.591, "hide", 2)
    hook(
        "mandible_up.001" + suffix,
        2,
        (5.121, 2.043 * s, 7.56),
        (6.773, 2.781 * s, 7.243),
        (7.086, 1.111 * s, 7.665),
        0.49,
    )
    segment("mandible_low" + suffix, (4.54, 1.034 * s, 7.831), (5.424, 1.077 * s, 6.182), 0.431, "hide", 2)
    hook(
        "mandible_low.001" + suffix,
        2,
        (5.359, 1.107 * s, 6.219),
        (6.936, 1.013 * s, 5.911),
        (7.063, 0.231 * s, 6.687),
        0.412,
        "claw",
    )
    arm, elbow, wrist, claw = [b + suffix for b in ("upper_arm", "upper_arm.001", "upper_arm.002", "claw")]
    sh, el, w, c = [
        V((x, y * s, z))
        for x, y, z in [(3.12, 1.7, 9.16), (3.3, 2.42, 4.63), (7.3, 2.86, 6.94), (7.51, 2.8, 4.67)]
    ]
    segment(arm, sh, el, 1.027, "hide", 3, tip=0.67, n=14)
    segment(elbow, el, w, 1.062, "hide", 4, tip=0.84, n=14)
    segment(wrist, w, c, 0.945, "slate", 4, n=14)
    scale(arm, el, sh + 0.346 * up, 1.027, 0.417, y, 0.45, shell)
    for j in range(3):
        scale(
            elbow,
            el.lerp(w, 0.38 * j),
            el.lerp(w, 0.44 + 0.33 * j) + up * 0.513,
            1.08,
            0.56,
            (up + y).normalized(),
            0.615,
            shell,
        )
    hook(claw, 4, c + up * 0.612, c + front * 1.511 - up * 2.091, (6.79, 2.64 * s, 0.6), 0.871, "ivory", 14)
    hook(claw, 4, c + up * 0.38, c - front * 0.61 - up * 0.781, c - front * 0.11 - up * 1.926, 0.449, "claw")
    for prefix, pts in [
        (
            "leg_front",
            [
                (1.12, 1.76, 8.1),
                (1.29, 2.82, 4.54),
                (3.86, 5.65, 7.77),
                (4.46, 6.66, 5.82),
                (4.55, 6.97, 3.26),
                (3.57, 5.9, 0.09),
            ],
        ),
        (
            "leg_middle",
            [
                (-0.1, 1.82, 8.09),
                (-0.58, 3.02, 4.57),
                (-0.47, 6.29, 8.18),
                (-0.59, 7.61, 5.92),
                (-0.67, 8.1, 3.3),
                (-0.8, 6.74, 0.06),
            ],
        ),
        (
            "leg_back",
            [
                (-1.5, 1.85, 8.03),
                (-2.71, 2.53, 4.66),
                (-4.71, 5.39, 7.97),
                (-5.63, 6.35, 5.98),
                (-5.97, 6.54, 3.26),
                (-5.18, 5.29, 0.06),
            ],
        ),
    ]:
        pts = [V((x, y * s, z)) for x, y, z in pts]
        for j, (a, b) in enumerate(zip(pts, pts[1:])):
            bone = prefix + (f".00{j}" if j else "") + suffix
            if j == 4:
                hook(bone, 5, a + up * 0.37, a.lerp(b, 0.55) + y * 0.88, b, 0.571, "claw", 12)
                continue
            segment(bone, a, b, (0.807, 0.829, 0.749, 0.638)[j], "hide" if j < 2 else "slate", n=12)
            if j == 1:
                scale(
                    bone, a + up * 0.92, b + up * 0.431, 1.013, 0.44, (up - y * 0.55).normalized(), 0.524, shell
                )
            elif j > 1:
                scale(bone, b, a + up * 0.571, 0.767, 0.413, y, 0.472, shell if j == 2 else "crest")
