"""Orchid mantis. An erect neck over folded, serrated raptorial arms."""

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
bulb("torso", (-0.06, 0, 1.51), (0.61, 0.295, 0.324))
bulb("chest", (0.26, 0, 1.684), (0.48, 0.37, 0.31), "hide", axis=(0.83, 0, 0.54))
bulb("big_butt", (-0.733, 0, 1.612), (0.658, 0.34, 0.355), "hide", axis=(-1, 0, 0.37))
bulb("mid_butt", (-1.266, 0, 1.753), (0.417, 0.23, 0.211), "ink")
hook("sting", 1, (-1.408, 0, 1.77), (-1.78, 0, 1.694), (-1.78, 0, 1.34), 0.141, "claw")
for j in range(6):
    x = 0.088 - 0.25 * j
    z = 1.77 + 0.22 * min(j / 3, 1) - 0.064 * max(0, j - 3)
    w = (0.32, 0.37, 0.4, 0.385, 0.31, 0.234)[j]
    bone = ("torso", "torso", "big_butt", "big_butt", "big_butt", "mid_butt")[j]
    scale(bone, (x, 0, z - 0.17), (x - 0.46, 0, z - 0.02), w, 0.188, up, 0.133, shell)
    for s in (-1, 1):
        scale(
            bone,
            (x, s * w * 0.62, z - 0.176),
            (x - 0.39, s * w, z - 0.29),
            0.159,
            0.088,
            (side * s + up * 0.36).normalized(),
            0.062,
            "jade" if j % 2 == 0 else shell,
        )

segment("neck_lo", (0.275, 0, 1.66), (0.503, 0, 2.025), 0.23, "hide", 1, 0.71)
segment("neck_hi", (0.477, 0, 1.9), (0.744, 0, 2.24), 0.206, "slate", 1, 0.72)
loft(
    "head",
    2,
    "shell",
    [
        (0.091, 0, 2.49, 0.044, 0.058),
        (0.47, 0, 2.384, 0.279, 0.191),
        (0.763, 0, 2.315, 0.338, 0.227),
        (0.946, 0, 2.256, 0.309, 0.179),
        (1.098, 0, 2.17, 0.179, 0.116),
        (1.263, 0, 2.059, 0.038, 0.057),
    ],
    22,
    up,
    0.86,
    0.075,
    front,
)
bulb("jaw", (0.943, 0, 1.843), (0.208, 0.174, 0.071), shell, 2)
mouth("head", "jaw", (1.11, 0, 1.985), 0.231)
for s, suffix in [(-1, ".R"), (1, ".L")]:
    y = s * side
    scale(
        "head",
        (1.065, 0.219 * s, 2.132),
        (0.067, 0.486 * s, 2.492),
        0.211,
        0.104,
        (y + up).normalized(),
        0.114,
        shell,
    )
    hook(
        "mandible" + suffix,
        2,
        (0.984, 0.165 * s, 2.051),
        (1.323, 0.342 * s, 1.893),
        (1.238, 0.09 * s, 1.665),
        0.078,
    )
    seam(
        "jaw",
        [
            (0.963, 0.094 * s, 1.917),
            (1.043, 0.114 * s, 1.728),
            (0.985, 0.118 * s, 1.54),
            (0.87, 0.187 * s, 1.385),
        ],
        0.042,
        "gum",
        2,
    )
    scale("head", (0.958, 0.082 * s, 2.317), (0.15, 0.239 * s, 2.535), 0.112, 0.049, up, 0.055, "crest")
    if elite:
        hook(
            "head",
            6,
            (0.684, 0.22 * s, 2.319),
            (0.29, 0.558 * s, 2.692),
            (-0.27, 0.45 * s, 3.051),
            0.134,
            "ivory",
            12,
        )
        scale(
            "chest",
            (0.413, 0.23 * s, 1.756),
            (-0.37, 0.525 * s, 2.422),
            0.241,
            0.105,
            (y + up).normalized(),
            0.135,
            "bronze",
        )
    for j in range(3):
        scale(
            "chest",
            (0.45 - j * 0.082, 0.116 * s, 1.824 - j * 0.112),
            (-0.012 - j * 0.145, 0.368 * s, 1.95 - j * 0.129),
            0.183,
            0.101,
            (up + y).normalized(),
            0.064,
            "crest" if j == 0 else shell,
        )
    # The long recurved blade folds beside the abdomen in the reference pose.
    upper, mid, claw = [b + suffix for b in ("arm_up", "arm_mid", "claw")]
    sh, el, w = V((0.493, 0.19 * s, 1.78)), V((0.6, 0.27 * s, 1.13)), V((1.13, 0.55 * s, 0.78))
    segment(upper, sh, el, 0.172, "hide", 3, tip=0.64)
    scale(upper, el, sh + 0.13 * up, 0.192, 0.104, (y + front).normalized(), 0.105, shell)
    segment(mid, el, w, 0.169, "slate", 4, tip=0.9)
    scale(mid, el, w + 0.12 * front, 0.175, 0.094, (up + y).normalized(), 0.085, "crest")
    bulb(claw, w, (0.19, 0.166, 0.164), shell, 4)
    loft(
        claw,
        4,
        "shell",
        [
            (1.22, 0.55 * s, 0.77, 0.15, 0.089),
            (0.955, 0.733 * s, 0.937, 0.145, 0.215),
            (0.641, 1.011 * s, 1.106, 0.108, 0.248),
            (0.215, 1.253 * s, 1.202, 0.078, 0.166),
            (-0.279, 1.47 * s, 1.26, 0.051, 0.094),
            (-1.11, 1.73 * s, 1.102, 0.009, 0.012),
        ],
        12,
        up,
        0.75,
        0.064,
    )
    hook(claw, 4, (1.191, 0.558 * s, 0.784), (0.654, 1.172 * s, 1.487), (-0.551, 1.498 * s, 1.2), 0.075, shell)
    for j in range(5):
        a = V((0.914 - j * 0.243, (0.78 + j * 0.131) * s, 0.864 + 0.053 * j))
        hook(
            claw,
            4,
            a,
            a + V((0.01, 0.04 * s, -0.141)),
            a + V((-0.121, 0.026 * s, -0.306 + 0.015 * j)),
            0.052,
            "ivory",
        )
    for end, coords in [
        (
            "front",
            [
                (0.226, 0.143, 1.371),
                (0.382, 0.371, 1.086),
                (0.677, 0.743, 1.388),
                (0.61, 0.76, 0.345),
                (0.64, 0.82, 0.18),
                (0.78, 1, 0.03),
            ],
        ),
        (
            "back",
            [
                (-0.17, 0.19, 1.31),
                (-0.18, 0.57, 1.14),
                (-0.19, 1.11, 1.69),
                (-0.18, 1.39, 0.35),
                (-0.17, 1.49, 0.14),
                (-0.12, 1.86, 0.095),
            ],
        ),
    ]:
        pts = [V((x, y * s, z)) for x, y, z in coords]
        joints = ["leg_" + end + "_" + b + suffix for b in ("up", "up1", "mid", "lo", "lo1")]
        for i, b in enumerate(joints):
            a, c = pts[i : i + 2]
            if i == 4:
                hook(b, 5, a - up * 0.014, (a + c) * 0.5 + up * 0.019, c, 0.078, "ivory")
            else:
                segment(b, a, c, (0.133, 0.158, 0.115, 0.077)[i], "hide" if i % 2 else "slate")
        scale(joints[1], pts[1], pts[2] + up * 0.032, 0.166, 0.079, y, 0.056, shell)
        scale(joints[2], pts[2].lerp(pts[3], 0.66), pts[2] + up * 0.157, 0.144, 0.082, y, 0.068, "crest")
