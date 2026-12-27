"""Fused heavy anatomy. The outer stance and palm plane belong to the
joint bank. Skin the complete flexor group before laying in breakaway armour."""

from kit import V, up, side, front, sweep, hood, rib, hook, fang, bulb, ease, paint, verts
from anatomy import mass

arms = ((-1, ".r"), (1, ".l"))


def muscle(parts, skin, region, budget, colour="sinew"):
    start = len(verts)
    mass(parts, skin, region, budget, voxel=0.069)
    for i in range(start, len(verts)):
        paint[i] = (colour, 0.5, 0)


def trunk(heft=1, hump=0.5, length=0, colour="sinew"):
    def skin(p):
        tail = ease((0.132 - p.x) / 1.811)
        neck = ease((p.x - 0.599) / 1.481)
        return {"tail": tail, "chest": 1 - tail - neck, "neck": neck}

    muscle(
        [
            ((-3.18 - length, 0, 2.38), (1.301, 0, 3.713), 1.481 * heft, 1.389 * heft),
            ((-2.441 - length, 0, 3.069), (1.647, 0, 4.031), 1.577 * heft, 1.483 * heft),
            ((-1.189 - length, 0, 3.836 + hump), (0.992, 0, 4.334 + hump), 1.119 * heft, 0.953 * heft),
            ((-0.318, 0, 4.154), (2.642, 0, 3.942), 0.977, 0.912),
            ((-2.559 - length, 0, 2.259), (-0.012, 0, 2.719), 1.158 * heft, 0.832),
            *[
                p
                for s, _ in arms
                for p in [
                    ((-1.313, 1.093 * s, 3.663), (0.758, 1.91 * s, 4.123), 0.982 * heft, 0.913),
                    ((-0.094, 0.57 * s, 4.471), (1.331, 0.533 * s, 2.839), 0.741, 0.617),
                    ((-1.962, 0.891 * s, 2.416), (0.397, 1.38 * s, 4.246), 0.611, 0.638),
                ]
            ],
        ],
        skin,
        1,
        2476,
        colour,
    )


def rear(s, suffix, heft, colour):
    y = side * s
    leg = "leg.back" + suffix
    foot = "foot.back" + suffix

    def skin(p):
        t = ease((s * p.y - 0.61) / 0.9)
        k = t * ease((2.44 - p.z) / 0.87)
        return {"tail": 1 - t, leg: t - k, foot: k}

    muscle(
        [
            ((-2.419, 0.472 * s, 3.064), (-1.238, 2.122 * s, 2.047), 0.958 * heft, 0.981 * heft),
            ((-2.145, 1.181 * s, 3.123), (-0.868, 2.072 * s, 1.769), 0.831 * heft, 0.739 * heft),
            ((-1.138, 1.932 * s, 2.336), (-2.836, 2.231 * s, 0.431), 0.619 * heft, 0.659 * heft),
            ((-2.711, 2.141 * s, 1.347), (-2.446, 2.144 * s, 0.094), 0.476, 0.44),
            ((-3.037, 2.136 * s, 0.456), (-1.429, 2.141 * s, 0.382), 0.609, 0.38),
        ],
        skin,
        5,
        1312,
    )
    hood(
        leg,
        (-0.921, 1.641 * s, 2.059),
        (-2.516, 2.202 * s, 3.596),
        0.889,
        0.42,
        colour,
        (y + up * 0.48).normalized(),
        0.779,
        5,
        14,
    )
    hood(foot, (-2.87, 2.22 * s, 0.756), (-1.412, 2.147 * s, 2.392), 0.517, 0.337, "slate", y, 0.633, 5, 12)
    for j in (-1, 0, 1):
        cy = s * (2.147 + 0.383 * j)
        hook(
            foot,
            5,
            (-2.227, cy, 0.381),
            (-1.317, cy, 0.567),
            (-1.099 + 0.133 * abs(j), cy, 0.053),
            0.219,
            "bone",
            9,
        )


def forelimb(s, suffix, heft):
    upper, fore, hand = ["shoulder" + suffix, "forearm" + suffix, "claw" + suffix]
    region = 3 if s > 0 else 4
    sh, el, wr = V((0.45, 1.59 * s, 4)), V((-0.04, 2.71 * s, 2.83)), V((1.65, 2.91 * s, 1.24))
    a1 = (el - sh).normalized()
    a2 = (a1 + (wr - el).normalized()).normalized()
    a3 = ((wr - el).normalized() + front).normalized()

    def skin(p):
        a = ease(((p - sh).dot(a1) + 0.86) / 1.02)
        b = a * ease(((p - el).dot(a2) + 0.46) / 0.92)
        c = b * ease(((p - wr).dot(a3) + 0.31) / 0.62)
        return {"chest": 1 - a, upper: a - b, fore: b - c, hand: c}

    muscle(
        [
            ((0.133, 0.463 * s, 4.143), (0.446, 3.178 * s, 3.961), 1.122 * heft, 1.11 * heft),
            ((0.456, 1.543 * s, 4.692), (-0.431, 2.964 * s, 2.607), 0.936 * heft, 0.938 * heft),
            ((1.046, 1.918 * s, 4.237), (0.298, 2.719 * s, 2.714), 0.648 * heft, 0.719 * heft),
            ((-0.15, 1.931 * s, 4.044), (-0.746, 2.891 * s, 2.635), 0.668, 0.574),
            ((-0.366, 2.443 * s, 3.431), (0.319, 2.87 * s, 1.982), 0.776 * heft, 0.689),
            ((-0.598, 2.691 * s, 3.197), (2.144, 2.96 * s, 0.988), 0.806 * heft, 0.749 * heft),
            ((0.099, 3.296 * s, 2.883), (1.745, 3.18 * s, 1.127), 0.509 * heft, 0.473 * heft),
            ((0.032, 2.458 * s, 2.919), (1.696, 2.599 * s, 1.228), 0.519, 0.537),
            ((1.139, 2.867 * s, 1.37), (2.491, 2.91 * s, 1.058), 0.807, 0.429),
        ],
        skin,
        region,
        2486,
    )

    def tendon(p, t, u):
        return skin(p)

    for j in (-1, 1):
        rib(
            tendon,
            [
                (-0.29, (2.769 + 0.354 * j) * s, 3.164),
                (0.276, (2.876 + 0.394 * j) * s, 3.116),
                (1.001, (2.879 + 0.472 * j) * s, 2.388),
                (1.761, (2.91 + 0.391 * j) * s, 1.737),
                (2.129, (2.91 + 0.428 * j) * s, 1.288),
            ],
            0.182,
            "hide",
            region,
            up,
        )
    return upper, fore, hand, region


def palm(hand, s, region, colour="knuckle", width=1):
    for i in (-1, 0, 1):
        p = V((2.958 - 0.165 * abs(i), s * (2.911 + 0.593 * i * width), 1.119))
        sweep(
            hand,
            [
                (*(p - front * 1.383 + up * 0.251), 0.201, 0.209),
                (*(p - front * 0.694 + up * 0.149), 0.421 * width, 0.469),
                (*(p - front * 0.291), 0.367 * width, 0.476),
                (*p, 0.323 * width, 0.426),
                (*(p + front * 0.198), 0.163 * width, 0.263),
            ],
            colour,
            region,
            up,
            12,
            2,
            0.119,
            0.13,
            0.589,
        )
        hook(
            hand,
            region,
            p - front * 0.163 + up * 0.146,
            p + front * 0.521,
            p + front * 0.39 - up * 0.448,
            0.197,
            "claw",
            8,
        )


def cheeks(center, r, colour):
    """The lower jaw slides as it opens. Its whole throat stays attached."""
    from raptor import span

    c = V(center)

    def p(x, y, z):
        return c + V((x, y, z)) * r

    span(
        "head",
        "jaw",
        2,
        [
            (*p(-1.43, 0, 0.517), r * 0.638, r * 0.636),
            (*p(-0.947, 0, 0.213), r * 0.807, r * 0.69),
            (*p(-0.864, 0, -0.151), r * 0.719, r * 0.583),
            (*p(-0.62, 0, -0.521), r * 0.589, r * 0.411),
            (*p(-0.287, 0, -0.681), r * 0.421, r * 0.314),
        ],
        front,
        15,
        "throat",
    )
    for s, suffix in arms:
        y = s * side
        span(
            "head",
            "jaw",
            2,
            [
                (*p(-1.47, 0.51 * s, 0.691), r * 0.381, r * 0.366),
                (*p(-0.899, 0.793 * s, 0.37), r * 0.382, r * 0.332),
                (*p(-0.774, 0.784 * s, 0.039), r * 0.331, r * 0.277),
                (*p(-0.682, 0.689 * s, -0.411), r * 0.264, r * 0.241),
                (*p(-0.446, 0.466 * s, -0.681), r * 0.203, r * 0.213),
            ],
            y,
            12,
            "sinew",
        )
        for i in range(3):
            x = -0.521 + 0.124 * i
            span(
                "head",
                "jaw",
                2,
                [
                    (*p(x, 0.693 * s, 0.49), r * 0.091, r * 0.12),
                    (*p(x + 0.015, 0.748 * s, 0.02), r * 0.074, r * 0.061),
                    (*p(x + 0.031, 0.676 * s, -0.471), r * 0.079, r * 0.108),
                ],
                y,
                7,
                "gum",
            )
        hood(
            "head",
            p(0.083, 0.461 * s, 0.478),
            p(-1.681, 1.08 * s, 1.027),
            r * 0.387,
            r * 0.301,
            colour,
            (up * 0.41 + y).normalized(),
            0.636,
            2,
            14,
        )
        hood(
            "jaw",
            p(-0.043, 0.381 * s, -0.712),
            p(-1.439, 0.926 * s, -0.168),
            r * 0.288,
            r * 0.203,
            "slate",
            y,
            0.729,
            2,
            12,
        )
        fang(
            "head",
            p(-0.121, 0.67 * s, 0.601),
            p(0.452, 0.992 * s, 0.072),
            p(0.128, 0.736 * s, -0.618),
            r * 0.149,
            "ivory",
            2,
            y,
            n=10,
        )
    bulb("jaw", p(-0.331, 0, -0.611), (r * 0.777, r * 0.803, r * 0.244), "hide", 2)
