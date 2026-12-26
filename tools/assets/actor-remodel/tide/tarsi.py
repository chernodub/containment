"""Sprung legs. The mesothoracic joints are set farther out and swept back.
The six footfalls in the old motion bank are paired diagonally."""

from kit import V, side, up, sides, sweep, hook, hood, support, ease

joints = [
    ((0.246, 0.124, 0.456), (0.234, 0.559, 0.626), (0.556, 0.627, 0.258), (0.725, 0.614, 0.016)),
    ((0.084, 0.143, 0.452), (-0.24, 0.519, 0.56), (-0.48, 0.78, 0.228), (-0.581, 0.93, 0.016)),
    ((-0.067, 0.12, 0.437), (-0.47, 0.24, 0.434), (-0.67, 0.43, 0.183), (-0.78, 0.543, 0.016)),
]


def knee(upper, lower, a, k, h, r):
    # The source clip translates as well as rotates at maximum extension.
    # Bridge the two ends of the joint with a continuous weighted ligament.
    def skin(p, t, u):
        w = ease((t - 0.18) * 1.5625)
        return {upper: 1 - w, lower: w}

    sweep(
        skin,
        [
            (*a.lerp(k, 0.61), r * 0.44, r * 0.46),
            (*a.lerp(k, 0.89), r * 0.79, r * 0.78),
            (*k, r * 0.95, r * 0.91),
            (*k.lerp(h, 0.14), r * 0.77, r * 0.75),
            (*k.lerp(h, 0.4), r * 0.43, r * 0.39),
        ],
        "sinew",
        5,
        up,
        9,
        2,
    )


def legs(paint, *, pairs=(0, 1, 2), thickness=1, stance=1, rear=0, blades=True, pads=False):
    for s, suffix in sides:
        for i in pairs:
            leg = "leg" + str(i if s < 0 else 5 - i)
            upper, lower = leg + "_upper", leg + "_lower"
            a, k, h, f = [
                V((x, y * s * (1 if j < 2 else stance), z)) for j, (x, y, z) in enumerate(joints[i])
            ]
            if i:
                h.x -= 0.81 * rear
                f.x -= rear
            r = thickness * (0.089 if i == 0 else 0.077)
            y = side * s
            support(upper, a, k, r, "hide")
            knee(upper, lower, a, k, h, r)
            hood(upper, a, k + up * r * 0.76, 1.26 * r, 0.83 * r, paint, arch=0.52, n=9, region=5)
            axis = (h - k).normalized()
            b = (y + up * 0.4).normalized()
            sweep(
                lower,
                [
                    (*k.lerp(h, -0.11), r * 0.6, r * 0.77),
                    (*k, r * 1.11, r * 1.21),
                    (*k.lerp(h, 0.21), r * 1.08, r),
                    (*k.lerp(h, 0.74), r * 0.57, r * 0.48),
                    (*k.lerp(h, 1.14), r * 0.47, r * 0.42),
                ],
                "pitch",
                5,
                b,
                9,
                1,
                0.28,
            )
            if blades:
                hood(lower, h - axis * r, k + b * r * 0.57, r * 0.88, 0.71 * r, paint, b, 0.72, 5, 9)
            if pads:
                # Broad wet tarsal pad rolls onto two recurved, split nails.
                heel = f.lerp(h, 0.19)
                support(lower, h, heel, r * 0.76, "gum", 5, 0.83)
                hood(lower, h.lerp(k, 0.23), heel - up * 0.012, r * 0.82, r * 0.74, "pitch", y, 0.33, 5, 10)
                for q in (-1, 1):
                    hook(
                        lower,
                        5,
                        heel + up * 0.047,
                        heel.lerp(f, 0.83) + y * q * r * 0.96,
                        f + y * q * r * 0.91 + (f - h) * 0.16 + up * 0.035,
                        r * 0.41,
                        "bone",
                        7,
                    )
            else:
                hook(lower, 5, h.lerp(k, 0.21), h.lerp(f, 0.34) + y * r * 0.37, f, r * 0.65, "ivory")
