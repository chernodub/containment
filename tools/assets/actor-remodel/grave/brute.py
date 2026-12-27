"""Bonecrusher, Siegebreaker and the Graveback Warden in a common bind pose."""

from anatomy import (
    V,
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


def foundation():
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

    # One vertebral line remains visible as the shoulder shields grow together.
    for i, (x, z) in enumerate(
        [(1, 5.52), (0.28, 5.50), (-0.46, 5.32), (-1.18, 5.07), (-1.88, 4.65), (-2.47, 4.08)]
    ):
        bone = "chest" if i < 4 else "tail"
        scale(bone, (x + 0.42, 0, z - 0.47), (x - 0.52, 0, z - 0.05), 0.32, 0.21, up, 0.16, "bone")
        if rank == "base":
            continue
        for s in (-1, 1):
            outward = (up + 0.65 * side * s).normalized()
            if rank == "boss":
                # Broad swept leaves follow the arch. Their stems disappear into
                # the preceding row, leaving a notch between the two banks.
                rise = (1.37, 1.95, 1.96, 1.63, 1.04, 0.53)[i]
                scale(
                    bone,
                    (x + 0.58, 0.38 * s, z - 0.66),
                    (x - 1.24, 1.17 * s, z + rise),
                    1.29 - 0.073 * i,
                    0.53,
                    outward,
                    0.49,
                    "crest",
                )
                scale(
                    bone,
                    (x + 0.39, 0.87 * s, z - 1.09),
                    (x - 1.32, (2.37 - 0.12 * i) * s, z + rise * 0.46),
                    1.12 - 0.064 * i,
                    0.42,
                    (up + side * s).normalized(),
                    0.39,
                )
            else:
                width = (0.94 if s < 0 else 0.71) - 0.055 * i
                scale(
                    bone,
                    (x + 0.45, 0.34 * s, z - 0.47),
                    (x - 0.97, (1.38 - 0.09 * i) * s, z + 0.22),
                    width,
                    0.32,
                    outward,
                    0.31,
                )


def knuckles(s, hand, limb):
    # Four short metacarpals curl under a stepped row of dentine anvils.
    # Bury the roots in the palm and hold their soles at the old claw plane.
    for j in range(4):
        offset = j - 1.5
        cy = s * (2.91 + 0.56 * offset)
        x = 3.04 - 0.113 * offset**2
        h = 1.81 - 0.11 * offset**2
        loft(
            hand,
            limb,
            "hide",
            [
                (1.48, cy - s * 0.13 * offset, 1.23, 0.21, 0.19),
                (2.01, cy, 1.31, 0.37, 0.44),
                (x - 0.54, cy, 1.31, 0.35, h - 1.25),
                (x - 0.31, cy, 1.17, 0.29, 0.45),
                (x - 0.27, cy, 0.92, 0.21, 0.24),
            ],
            12,
            up,
            0.78,
            axial=front,
        )
        loft(
            hand,
            limb,
            "knuckle",
            [
                (x - 0.58, cy, 1.21, 0.18, 0.27),
                (x - 0.34, cy, 1.15, 0.29, 0.48),
                (x - 0.08, cy, 1.14, 0.283, 0.49 - 0.016 * abs(offset)),
                (x + 0.082, cy + 0.018 * s, 1.13, 0.248, 0.42),
                (x + 0.13, cy + 0.046 * s, 1.16 + 0.045 * offset, 0.15, 0.235),
            ],
            12,
            up,
            0.48,
            0.06,
            front,
        )
        seam(
            hand,
            [
                (1.26, cy - 0.24 * s * offset, 1.79),
                (1.9, cy, h - 0.07),
                (x - 0.54, cy, h),
                (x - 0.26, cy, 1.48),
            ],
            0.092,
            "bone",
            limb,
        )


def hammer(upper, fore, hand, limb):
    # The right wrist drives the entire striking face. Shingled elbow
    # plates slide over the wrist so its seam can close during the coil.
    for j in range(3):
        scale(
            upper,
            (1.56 - 0.54 * j, -1.32, 4.09 - 0.28 * j),
            (-0.41 - 0.59 * j, -3.64 + 0.14 * j, 5.29 - 0.53 * j),
            1.39 - 0.09 * j,
            0.58,
            (up - 0.63 * side).normalized(),
            0.43,
            "crest" if j == 0 else "slate",
        )
    seam(
        upper,
        [(1.38, -1.53, 4.5), (1.23, -2.02, 4.91), (0.77, -2.58, 5.1), (0.42, -3.09, 5.14)],
        0.17,
        "bronze",
    )
    for j in range(2):
        scale(
            fore,
            (1.91 - 0.73 * j, -2.94, 1.67 + 0.57 * j),
            (-0.43 - 0.68 * j, -3.76, 3.38 + 0.47 * j),
            1.47 - 0.09 * j,
            0.75,
            (up + front - 0.3 * side).normalized(),
            0.36,
            "slate",
        )
    # The outer guard overlaps the joint, leaving a deep crease behind
    # the cutting edge even when viewed down the length of the arm.
    scale(hand, (2.99, -3.09, 1.95), (0.78, -3.48, 3.15), 1.31, 0.44, up, 0.33, "slate")
    scale(hand, (2.75, -3.85, 1.41), (0.69, -4.18, 2.33), 0.82, 0.4, -side, 0.32, "crest")
    # Broad flint wedge. The narrow, pale bevel is part of the same sweep.
    loft(
        hand,
        limb,
        "maul",
        [
            (0.67, -2.98, 2.15, 0.74, 0.52),
            (1.26, -3.04, 2.04, 1.19, 0.93),
            (1.83, -3.11, 1.86, 1.37, 1.09),
            (2.37, -3.14, 1.67, 1.36, 1.00),
            (2.87, -3.13, 1.48, 1.17, 0.82),
            (3.15, -3.09, 1.32, 1.02, 0.66),
            (3.39, -3.08, 1.16, 0.86, 0.40),
        ],
        16,
        up,
        0.39,
        0.24,
        front,
    )


def limbs(s, suffix):
    y = side * s
    upper, fore, hand, leg, foot = [
        name + suffix for name in ("shoulder", "forearm", "claw", "leg.back", "foot.back")
    ]
    limb = 3 if s > 0 else 4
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
    # Taut bundles cross the flexor and fan into the four digits. Each
    # follows the same blended skin as the underlying forearm.
    start = len(verts)
    for j in (-1, 0, 1):
        seam(
            fore,
            [
                (-0.39, (2.78 + j * 0.32) * s, 3.24),
                (0.25, (2.94 + j * 0.38) * s, 3.04),
                (1.04, (2.91 + j * 0.44) * s, 2.35),
                (1.65, (2.91 + j * 0.42) * s, 1.74),
                (2.18, (2.91 + j * 0.41) * s, 1.36),
            ],
            0.22 if j == 0 else 0.18,
            "sinew",
            limb,
        )
    for j in (-1, 1):
        seam(
            upper,
            [
                (1.02, 1.42 * s, 4.01),
                (1.29, (1.93 + 0.25 * j) * s, 3.86),
                (1.06, (2.31 + 0.34 * j) * s, 3.39),
                (0.53, (2.74 + 0.28 * j) * s, 2.93),
                (0.24, 2.83 * s, 2.6),
            ],
            0.31,
            "sinew",
            limb,
        )
    for i in range(start, len(verts)):
        weights[i] = arm(verts[i])

    if rank == "base":
        normal = (up + y * 0.57).normalized()
        loft(
            upper,
            limb,
            "knuckle",
            [
                (1.36, 1.54 * s, 4.05, 0.23, 0.21),
                (1.20, 1.93 * s, 4.55, 0.57, 0.37),
                (0.72, 2.34 * s, 4.85, 0.89, 0.46),
                (0.23, 2.81 * s, 4.87, 1.05, 0.35),
                (-0.13, 3.29 * s, 4.66, 0.72, 0.24),
                (-0.41, 3.58 * s, 4.21, 0.09, 0.05),
            ],
            14,
            normal,
            0.81,
            0.32,
            (y - front).normalized(),
        )
        hook(upper, limb, (0.19, 2.31 * s, 4.68), (0.56, 2.87 * s, 5.26), (0.68, 3.44 * s, 4.03), 0.41)
        knuckles(s, hand, limb)
    elif rank == "elite" and s < 0:
        hammer(upper, fore, hand, limb)
    else:
        if rank == "boss":
            for j in range(3):
                scale(
                    upper,
                    (1.44 - 0.51 * j, 1.04 * s, 4.51 - 0.27 * j),
                    (-0.59 - 0.63 * j, (3.21 - 0.19 * j) * s, 5.81 - 0.48 * j),
                    1.21 - 0.1 * j,
                    0.44,
                    (up + 0.44 * y).normalized(),
                    0.41,
                )
        scale(
            fore,
            (1.93, 3.08 * s, 1.61),
            (-0.26, 3.45 * s, 3.22),
            0.58,
            0.27,
            (up + front + y).normalized(),
            0.21,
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
    if rank != "base":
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


def skull():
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


def finish():
    # The Warden grows a longer, reinforced version of the same blind brow.
    head_start = len(verts)
    skull()
    if rank == "boss":
        for i in range(head_start, len(verts)):
            p = verts[i]
            p.x += 0.74 * ease((p.x - 1.24) / 2.12)
            p.y *= 1.17
            if paint[i][0] == "vault":
                p.z += 0.27 * ease((p.z - 4.34) / 0.53)
        # One uninterrupted fissure, ending at the lip where the existing
        # charge effect samples the most forward furnace vertex.
        seam(
            "head",
            [
                (2.13, 0, 5.43),
                (2.68, 0, 5.54),
                (3.36, 0, 5.39),
                (3.78, 0, 5.14),
                (4.03, 0, 4.83),
                (4.22, 0, 4.41),
                (4.21, 0, 4.26),
            ],
            0.135,
            "furnace",
            7,
        )
        for s in (-1, 1):
            hook(
                "head",
                6,
                (2.69, 0.76 * s, 4.86),
                (1.74, 1.99 * s, 5.83),
                (0.47, 2.24 * s, 6.42),
                0.53,
                "bone",
                14,
            )
        seam("jaw", [(3.54, -0.64, 3.38), (3.92, 0, 3.38), (3.54, 0.64, 3.38)], 0.1, "furnace", 7)
        warden()

    for i, (tag, t, rim) in enumerate(paint):
        if tag == "hide":
            paint[i] = ("sinew", t, rim)


def build():
    foundation()
    limbs(-1, ".r")
    limbs(1, ".l")
    finish()
