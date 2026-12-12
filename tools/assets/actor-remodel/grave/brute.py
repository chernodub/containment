"""Graveback and its heavy castes."""

from anatomy import (
    V,
    bulb,
    ease,
    front,
    hook,
    loft,
    mass,
    paint,
    rank,
    scale,
    seam,
    side,
    up,
    verts,
    weights,
)


def torso(p):
    back = ease((-p.x + 0.12) / 1.83)
    neck = ease((p.x - 0.67) / 1.28)
    return {"chest": 1 - back - neck, "tail": back, "neck": neck}


mass(
    [
        ((-3.02, 0, 2.77), (1.54, 0, 3.8), 1.49, 1.51),
        ((-1.86, 0, 3.64), (1.76, 0, 4.27), 1.64, 1.36),
        ((-0.9, 0, 4.09), (2.24, 0, 4), 1.09, 1),
        ((-2.94, 0, 2.48), (-0.21, 0, 2.53), 1.15, 0.84),
        *[
            part
            for s in (-1, 1)
            for part in [
                ((0.06, s * 0.65, 4.37), (1.43, s * 0.53, 2.95), 0.71, 0.59),
                ((-1.91, s * 0.83, 2.34), (0.59, s * 1.35, 4.11), 0.51, 0.63),
                ((-1.17, s * 0.83, 3.93), (0.8, s * 2.08, 4.14), 0.86, 0.87),
                ((0.55, s * 1.15, 3.15), (2.17, s * 0.61, 4.35), 0.39, 0.38),
            ]
        ],
    ],
    torso,
    1,
    2950,
)

# Descending dorsal mantle. Stagger the outer rows between spine segments.
for i, (x, z, w) in enumerate(
    [
        (1.11, 5.08, 0.88),
        (0.42, 5.14, 1),
        (-0.31, 5.02, 0.92),
        (-1, 4.68, 0.78),
        (-1.59, 4.24, 0.68),
        (-2.04, 3.81, 0.59),
        (-2.36, 3.38, 0.49),
    ]
):
    bone = "chest" if i < 4 else "tail"
    scale(
        bone,
        (x, 0, z - 0.16),
        (x - 1.21 + 0.068 * i, 0, z + 0.05 - 0.115 * i),
        w,
        0.35 - 0.022 * i,
        curl=0.38 - 0.036 * i,
        kind="crest",
    )


def limbs(s, suffix):
    y = side * s
    upper, fore, hand, leg, foot = [
        name + suffix for name in ("shoulder", "forearm", "claw", "leg.back", "foot.back")
    ]
    limb = 3 if s > 0 else 4
    for i, (x, z) in enumerate([(0.53, 4.94), (-0.17, 4.84), (-0.86, 4.57), (-1.45, 4.18), (-1.97, 3.71)]):
        scale(
            "chest" if i < 3 else "tail",
            (x, s * 0.64, z - 0.15),
            (x - 1.28, s * (1.46 - 0.092 * i), z - 0.22 - 0.1 * i),
            0.72 - 0.036 * i,
            0.29,
            (up + 0.8 * y).normalized(),
            0.3,
        )
    # Shoulder, triceps, brachioradialis, metacarpal pad.
    sh, el, wr = V((0.45, 1.59 * s, 4)), V((-0.04, 2.71 * s, 2.83)), V((1.65, 2.91 * s, 1.24))
    elbow = ((el - sh).normalized() + (wr - el).normalized()).normalized()
    wrist = ((wr - el).normalized() + front).normalized()

    def arm(p):
        a = ease(((p - sh).dot((el - sh).normalized()) + 0.86) / 1.02)
        b = a * ease(((p - el).dot(elbow) + 0.46) / 0.92)
        c = b * ease(((p - wr).dot(wrist) + 0.31) / 0.62)
        return {"chest": 1 - a, upper: a - b, fore: b - c, hand: c}

    mass(
        [
            ((0.14, 0.45 * s, 4.17), (0.48, 3.17 * s, 3.98), 1.21, 1.16),
            ((0.51, 1.57 * s, 4.8), (-0.43, 2.96 * s, 2.61), 0.89, 0.94),
            ((1.05, 1.89 * s, 4.21), (0.28, 2.8 * s, 2.61), 0.67, 0.66),
            ((-0.26, 1.94 * s, 4.11), (-0.67, 2.81 * s, 2.49), 0.59, 0.61),
            ((-0.19, 2.43 * s, 3.52), (0.18, 2.79 * s, 2.06), 0.72, 0.69),
            ((-0.57, 2.72 * s, 3.21), (1.99, 2.91 * s, 1.03), 0.79, 0.81),
            ((0.03, 3.21 * s, 2.98), (1.66, 3.16 * s, 1.09), 0.45, 0.54),
            ((0.16, 2.46 * s, 2.98), (1.79, 2.58 * s, 1.15), 0.53, 0.54),
            ((0.62, 2.88 * s, 2.33), (2.62, 2.93 * s, 0.84), 0.59, 0.51),
            ((1.36, 2.91 * s, 1.26), (2.65, 2.91 * s, 1.01), 0.81, 0.45),
        ],
        arm,
        limb,
        2920,
        0.057,
    )
    # Fan the mantle away from the head, keeping a deep notch at the neck.
    for j in range(3):
        tip = [(2.86, 5.22), (2.62, 5.02), (2.23, 4.51)][j]
        scale(
            upper,
            (1.51 - j * 0.57, 1.13 * s, 4.21 - j * 0.03),
            (-0.28 - j * 0.72, tip[0] * s, tip[1]),
            1.06 - 0.11 * j,
            0.47,
            (up + 0.32 * y).normalized(),
            0.54 - 0.055 * j,
            "crest" if j == 0 else "slate",
        )
        scale(
            upper,
            (1.48 - j * 0.54, 1.84 * s, 3.82 - j * 0.17),
            (-0.13 - j * 0.69, (3.46 - 0.16 * j) * s, 4.37 - 0.27 * j),
            0.82 - 0.05 * j,
            0.374,
            (up * 0.66 + y).normalized(),
            0.45,
        )
    # Smaller ossicles embedded in the anterior deltoid.
    for j in range(2):
        scale(
            upper,
            (1.05, 1.57 * s, 3.44 - j * 0.25),
            (1.05 - j * 0.35, (2.78 + 0.22 * j) * s, 4.32 - 0.46 * j),
            0.43,
            0.21,
            (front + 0.22 * y).normalized(),
            0.15,
        )
    for j in range(3):
        scale(
            "chest",
            (1.09, 0.11 * s, 2.46 + 0.28 * j),
            (0.04, (1.66 + 0.082 * j) * s, 3.09 + 0.28 * j),
            0.32,
            0.19,
            (front + y - up * 0.44).normalized(),
            0.19,
        )
    scale(upper, (0.83, 2.48 * s, 3.62), (-1.04, 3.1 * s, 3.32), 0.58, 0.29, y, 0.34)
    for j in range(3):
        scale(
            fore,
            (2.24 - 0.65 * j, 2.9 * s, 1.38 + 0.51 * j),
            (1.14 - 0.78 * j, 3.03 * s, 2.74 + 0.44 * j),
            0.87 + 0.04 * j,
            0.42,
            (up + front + 0.22 * y).normalized(),
            0.26,
            "crest" if j == 1 else "slate",
        )
        scale(
            fore,
            (2.11 - 0.61 * j, 3.33 * s, 1.14 + 0.4 * j),
            (0.6 - 0.64 * j, 3.7 * s, 1.95 + 0.42 * j),
            0.48,
            0.22,
            (0.25 * up + y).normalized(),
            0.22,
        )
    # Load-bearing knuckle pads. Claws turn in at the last phalanx.
    for j in (-1, 0, 1):
        cy = s * (2.91 + 0.51 * j)
        x = 2.92 - abs(j) * 0.16
        loft(
            hand,
            limb,
            "hide",
            [
                (1.73, cy, 1.17, 0.18, 0.18),
                (2.14, cy, 1.15, 0.31, 0.34),
                (x - 0.34, cy, 1.08, 0.32, 0.4),
                (x - 0.11, cy, 0.91, 0.29, 0.26),
                (x - 0.09, cy, 0.75, 0.19, 0.075),
            ],
            10,
            up,
            0.83,
            axial=front,
        )
        scale(hand, (1.72, cy, 1.28), (x - 0.24, cy, 1.35), 0.29, 0.17, up, 0.09)
        hook(hand, limb, (x - 0.32, cy, 1.13), (x + 0.25, cy, 0.99), (x + 0.23, cy, 0.65), 0.23, "claw")
    hook(hand, limb, (1.82, 2.37 * s, 1.21), (2.08, 1.68 * s, 1.27), (2.55, 1.89 * s, 0.84), 0.29, "claw")

    # Hind legs and hooked hind toes.
    def haunch(p):
        t = ease((s * p.y - 0.61) / 0.9)
        k = t * ease((2.44 - p.z) / 0.87)
        return {"tail": 1 - t, leg: t - k, foot: k}

    mass(
        [
            ((-2.26, 0.39 * s, 3.22), (-1.24, 2.12 * s, 2.02), 0.93, 1.03),
            ((-2.24, 1.22 * s, 3.2), (-0.83, 2.06 * s, 1.78), 0.78, 0.76),
            ((-1.11, 1.9 * s, 2.39), (-2.89, 2.22 * s, 0.49), 0.55, 0.61),
            ((-1.34, 2.03 * s, 2.19), (-2.73, 2.22 * s, 0.97), 0.55, 0.67),
            ((-2.66, 2.14 * s, 1.25), (-2.53, 2.14 * s, 0.08), 0.44, 0.44),
            ((-2.91, 2.14 * s, 0.44), (-1.51, 2.15 * s, 0.41), 0.6, 0.39),
        ],
        haunch,
        5,
        1570,
    )
    for i in range(2):
        scale(
            leg,
            (-0.85 - i * 0.58, 1.49 * s, 2.45 + 0.32 * i),
            (-1.82 - i * 0.81, 2.46 * s, 2.66 + 0.23 * i),
            0.67,
            0.31,
            (y + up).normalized(),
            0.24,
        )
    scale(foot, (-1.39, 2.19 * s, 1.91), (-2.93, 2.43 * s, 0.85), 0.48, 0.24, (y + up).normalized(), 0.25)
    for j in (-1, 0, 1):
        cy = s * (2.16 + 0.38 * j)
        x = -1.32 - 0.12 * abs(j)
        loft(
            foot,
            5,
            "hide",
            [
                (-2.44, cy, 0.48, 0.16, 0.23),
                (-2, cy, 0.36, 0.25, 0.31),
                (x - 0.36, cy, 0.34, 0.26, 0.29),
                (x - 0.09, cy, 0.3, 0.16, 0.16),
            ],
            8,
        )
        hook(foot, 5, (x - 0.4, cy, 0.39), (x + 0.01, cy, 0.38), (x + 0.17, cy, 0.045), 0.19, "claw")


limbs(-1, ".r")
limbs(1, ".l")


def warden():
    # The ram bank animates front legs, with a much lower wrist than the
    # knuckle-walk bank. Keep their blended wrist weights on the same foot.
    for i, skin in enumerate(weights):
        for suffix in (".r", ".l"):
            arm = skin.pop("shoulder" + suffix, 0)
            wrist = skin.pop("claw" + suffix, 0)
            lower = skin.pop("forearm" + suffix, 0)
            if arm:
                skin["leg.front" + suffix] = arm
            if lower + wrist:
                skin["foot.front" + suffix] = lower + wrist
                verts[i].z -= 0.44 * wrist
    bulb("head", (2.322, 0, 4.252), (1.282, 1.314, 1.037), "slate", 2, 22)
    bulb("jaw", (3.152, 0, 3.376), (0.949, 1.103, 0.474), "hide", 2, 22)
    bulb("jaw", (3.734, 0, 3.575), (0.398, 0.877, 0.396), "throat", 7, 20)
    loft(
        "head",
        6,
        "bronze",
        [
            (1.511, 0, 4.994, 0.934, 0.44),
            (2.12, 0, 5.183, 1.158, 0.512),
            (2.921, 0, 5.056, 1.12, 0.422),
            (3.477, 0, 4.716, 0.89, 0.356),
            (3.987, 0, 4.35, 0.483, 0.24),
            (4.128, 0, 4.09, 0.221, 0.141),
        ],
        20,
        up,
        0.84,
        0.21,
        front,
    )
    hook("head", 6, (3.113, 0, 4.933), (4.173, 0, 5.351), (4.462, 0, 6.347), 0.473, "ivory", 16)
    # The fault between the two heavy ramming lobes opens into the furnace.
    for s in (-1, 1):
        y = s * side
        loft(
            "head",
            2,
            "shell",
            [
                (1.088, 0.68 * s, 4.463, 0.497, 0.412),
                (1.816, 0.653 * s, 4.623, 0.779, 0.761),
                (2.585, 0.739 * s, 4.536, 0.725, 0.871),
                (3.247, 0.622 * s, 4.355, 0.622, 0.717),
                (3.848, 0.463 * s, 4.153, 0.384, 0.511),
                (4.034, 0.368 * s, 4.084, 0.188, 0.31),
            ],
            22,
            up,
            0.72,
            0.125,
            front,
        )
        seam(
            "head",
            [
                (2.248, 0.053 * s, 5.103),
                (2.945, 0.08 * s, 5.019),
                (3.663, 0.154 * s, 4.64),
                (3.961, 0.187 * s, 4.194),
                (3.918, 0.214 * s, 3.872),
            ],
            0.137,
            "furnace",
            7,
        )
        hook("head", 2, (3.736, 0.721 * s, 4.189), (4.303, 0.762 * s, 3.966), (4.083, 0.663 * s, 3.424), 0.189)
        seam(
            "jaw",
            [(4.034, 0.114 * s, 3.423), (4.108, 0.178 * s, 3.556), (4.018, 0.411 * s, 3.723)],
            0.107,
            "furnace",
            7,
        )
        hook(
            "head",
            6,
            (2.842, 1.044 * s, 4.363),
            (2.36, 2.218 * s, 4.506),
            (1.13, 2.418 * s, 5.461),
            0.474,
            "ivory",
            16,
        )
        hook(
            "jaw",
            2,
            (3.084, 0.781 * s, 3.182),
            (4.352, 1.524 * s, 3.103),
            (4.36, 1.187 * s, 4.522),
            0.352,
            "ivory",
            14,
        )
        for j in range(3):
            scale(
                "head",
                (3.14 - j * 0.23, 0.973 * s, 4.13 - j * 0.19),
                (1.61 - j * 0.29, 1.66 * s, 4.631 - j * 0.293),
                0.486,
                0.271,
                y,
                0.206,
                "bronze",
            )
            hook(
                "jaw",
                2,
                (3.943, (0.116 + 0.214 * j) * s, 3.38),
                (4.237, (0.122 + 0.215 * j) * s, 3.52),
                (4.219, (0.154 + 0.22 * j) * s, 3.781 - 0.046 * j),
                0.123,
            )
            hook(
                "chest",
                6,
                (1.02 - j * 0.574, 0.877 * s, 4.986),
                (0.476 - j * 0.816, 1.17 * s, 5.911 - j * 0.059),
                (-0.22 - j * 0.829, 1.526 * s, 6.53 - j * 0.277),
                0.441,
                "bronze" if j == 1 else "claw",
                12,
            )
    for i, (tag, t, r) in enumerate(paint):
        if tag == "crest":
            paint[i] = ("bronze", t, r)


def graveback():
    # Mouth cavity recedes behind the tooth line. The continuous cranial vault
    # has no sockets. Its sides pinch into the lower edge above the maxilla.
    loft(
        "head",
        2,
        "throat",
        [
            (1.35, 0, 3.98, 0.63, 0.57),
            (1.99, 0, 3.89, 0.85, 0.85),
            (2.43, 0, 3.86, 0.79, 0.69),
            (2.65, 0, 3.76, 0.66, 0.57),
            (2.73, 0, 3.78, 0.42, 0.49),
        ],
        18,
        up,
        0.83,
        axial=front,
    )
    loft(
        "head",
        2,
        "gum",
        [
            (1.87, 0, 4.23, 0.7, 0.25),
            (2.43, 0, 4.32, 0.93, 0.27),
            (2.94, 0, 4.26, 0.78, 0.22),
            (3.23, 0, 4.22, 0.54, 0.174),
            (3.31, 0, 4.23, 0.29, 0.12),
        ],
        18,
        up,
        0.74,
    )
    loft(
        "head",
        2,
        "vault",
        [
            (0.94, 0, 4.52, 0.68, 0.41),
            (1.34, 0, 4.64, 0.92, 0.58),
            (1.87, 0, 4.75, 1.08, 0.58),
            (2.25, 0, 4.75, 1.06, 0.53),
            (2.69, 0, 4.69, 0.955, 0.478),
            (3.03, 0, 4.58, 0.81, 0.39),
            (3.25, 0, 4.47, 0.56, 0.295),
            (3.38, 0, 4.36, 0.33, 0.182),
            (3.46, 0, 4.3, 0.175, 0.106),
            (3.48, 0, 4.275, 0.062, 0.047),
        ],
        32,
        up,
        0.78,
        0.02,
        front,
    )
    loft(
        "jaw",
        2,
        "slate",
        [
            (1.66, 0, 3.64, 0.57, 0.31),
            (2.17, 0, 3.38, 0.83, 0.34),
            (2.67, 0, 3.17, 0.77, 0.3),
            (3.05, 0, 3.11, 0.63, 0.26),
            (3.26, 0, 3.13, 0.37, 0.22),
            (3.31, 0, 3.17, 0.15, 0.13),
        ],
        16,
        up,
        0.79,
        0.03,
        front,
    )
    loft(
        "jaw",
        2,
        "gum",
        [
            (2.03, 0, 3.59, 0.66, 0.15),
            (2.56, 0, 3.4, 0.78, 0.18),
            (3.04, 0, 3.32, 0.63, 0.16),
            (3.27, 0, 3.29, 0.29, 0.11),
        ],
        16,
        axial=front,
    )
    for s in (-1, 1):
        y = side * s
        # Curved hinge tendons, cheek blade and arch under the zygoma.
        loft(
            "head",
            2,
            "hide",
            [
                (1.47, 0.56 * s, 4.29, 0.48, 0.6),
                (1.95, 0.74 * s, 4.04, 0.46, 0.66),
                (2.38, 0.81 * s, 3.95, 0.28, 0.46),
                (2.56, 0.75 * s, 3.87, 0.15, 0.31),
            ],
            12,
            axial=front,
        )
        scale(
            "head",
            (2.96, 0.68 * s, 4.46),
            (1.05, 1.22 * s, 4.95),
            0.39,
            0.21,
            (y + up * 0.17).normalized(),
            0.21,
            "bone",
        )
        scale("jaw", (2.98, 0.47 * s, 3.18), (1.76, 0.98 * s, 3.75), 0.31, 0.17, y, 0.145)
        for i in range(3):
            x = 2.35 + 0.14 * i
            loft(
                "jaw",
                2,
                "gum",
                [
                    (x - 0.13, 0.77 * s, 3.43 - 0.04 * i, 0.13, 0.09),
                    (x, 0.794 * s, 3.72, 0.092, 0.057),
                    (x + 0.07, 0.787 * s, 4.26, 0.105, 0.112),
                ],
                8,
                front,
            )
        # A heavy pair of sabres and a shorter, opposing row of grasping teeth.
        hook(
            "head",
            2,
            (2.86, 0.749 * s, 4.47),
            (3.64, 1.14 * s, 3.85),
            (3.04, 0.78 * s, 2.75 + 0.17 * s),
            0.238,
            "ivory",
            14,
        )
        hook("head", 2, (2.73, 0.825 * s, 4.27), (3.05, 0.94 * s, 3.92), (2.92, 0.86 * s, 3.46), 0.139)
        hook("jaw", 2, (2.89, 0.58 * s, 3.23), (3.26, 0.73 * s, 3.56), (3.11, 0.71 * s, 3.92), 0.147)
        for j in range(4):
            y0 = (0.082 + 0.166 * j) * s
            length = (0.48, 0.608, 0.425, 0.56)[j] if s < 0 else (0.39, 0.55, 0.49, 0.59)[j]
            x = 3.232 - 0.022 * j * j
            hook(
                "head",
                2,
                (x, y0, 4.24),
                (x + 0.128, y0, 3.99),
                (x - 0.053, y0 * (0.78 + 0.08 * j), 4.24 - length),
                0.097,
                "ivory",
                7,
            )
            hook(
                "jaw",
                2,
                (x - 0.075, y0, 3.29),
                (x + 0.027, y0, 3.49),
                (x - 0.14, y0, 3.58 + 0.063 * ((j + 1) % 3)),
                0.083,
                "ivory",
                7,
            )


if rank == "boss":
    warden()
else:
    graveback()
    if rank == "elite":
        # The elite drags a heavier right fist and carries a split crest.
        for i, (tag, t, r) in enumerate(paint):
            if tag == "crest":
                paint[i] = ("bronze", t, r)
        for s in (-1, 1):
            hook(
                "head",
                6,
                (2.61, 0.693 * s, 4.789),
                (1.746, 1.453 * s, 5.286),
                (1.012, 1.344 * s, 6.233),
                0.327,
                "claw",
                14,
            )
            hook(
                "chest",
                6,
                (0.462, 0.52 * s, 4.831),
                (-0.154, 0.683 * s, 6.219),
                (-1.06, 0.481 * s, 6.836),
                0.49,
                "ivory",
                14,
            )
        for i in range(3):
            scale(
                "forearm.r",
                (1.96 - 0.471 * i, -3.26, 1.381 + 0.394 * i),
                (0.66 - 0.532 * i, -3.995, 2.164 + 0.4 * i),
                0.637,
                0.398,
                -side,
                0.427,
                "bronze",
            )
