"""Blood leech. A corkscrewing belly on four small walking pads. Nested,
recurved teeth and a short bank of gill lamellae draw blood into the crop."""

from math import cos, sin, pi
from kit import V, up, front, side, sides, elite, hinge, sweep, rib, hood, fang, hook, sucker, ease
from tarsi import legs

legs("carmine", pairs=(0, 2), stance=0.77, thickness=1.09, blades=False, pads=True)
# The rear two pivots trail a planted front half. Keep the bend continuous
# through the flexible tissue, but let each small sclerite ride a single joint.
crop = hinge("crop", "tail", (-0.38, 0, 0.49), (0, 0, 1), 6, 17, -16, 11, 0.17)
tip = hinge("fluke", crop, (-0.824, -0.062, 0.45), (0, 0, 1), 14, 27, -25, 14, 0.32)


def skin(p, t, u):
    mid = ease((0.16 - p.x) * 3.1)
    rear = ease((-p.x - 0.237) * 2.7)
    end = ease((-p.x - 0.729) * 3.8)
    return {"chest": 1 - mid, "tail": mid - rear, crop: rear - end, tip: end}


sweep(
    skin,
    [
        (0.64, 0, 0.489, 0.262, 0.241),
        (0.403, 0, 0.451, 0.269, 0.23),
        (0.126, 0, 0.422, 0.212, 0.201),
        (-0.217, 0.041, 0.457, 0.313, 0.271),
        (-0.492, 0.044, 0.46, 0.276, 0.245),
        (-0.801, -0.053, 0.416, 0.192, 0.183),
        (-1.026, -0.058, 0.355, 0.11, 0.123),
        (-1.24, 0.09, 0.379, 0.073, 0.063),
        (-1.31, 0.158, 0.469, 0.021, 0.022),
    ],
    "hide",
    1,
    n=18,
    steps=3,
    keel=0.14,
    power=0.94,
)
for i, (x, y, z, r) in enumerate(
    [
        (0.24, 0, 0.441, 0.246),
        (0.083, 0.012, 0.445, 0.255),
        (-0.082, 0.031, 0.45, 0.312),
        (-0.287, 0.038, 0.45, 0.354),
        (-0.48, 0.036, 0.461, 0.317),
        (-0.674, -0.018, 0.437, 0.269),
        (-0.863, -0.064, 0.401, 0.21),
        (-1.026, -0.062, 0.356, 0.144),
        (-1.16, 0.031, 0.369, 0.109),
    ]
):
    # Contractile hoops with a wet belly and a dry armour lip.
    sweep(
        skin,
        [
            (x + 0.125, y, z, r * 0.82, r * 0.79),
            (x + 0.042, y, z, r * 0.98, r * 0.93),
            (x - 0.028, y, z, r * 1.04, r),
            (x - 0.117, y, z, r * 0.91, r * 0.83),
        ],
        "carmine" if i % 2 else "sinew",
        1,
        n=14,
        steps=2,
        power=0.95,
    )
    hood(
        skin,
        (x + 0.125, y, z + 0.45 * r),
        (x - 0.158, y, z + 0.92 * r),
        r * 0.77,
        r * 0.356,
        "pitch" if i % 3 else "mauve",
        arch=0.64,
        n=11,
    )
    if 1 < i < 7:
        for s, suffix in sides:
            d = (up + 0.75 * side * s).normalized()
            p = V((x, y, z)) + d * (0.88 * r)
            # Each sac grows out from a buried neck between two ribs.
            # Carry its capillary and outer vessels on the same joint.
            weights = skin(p, 0, 0)
            parent = max(weights, key=weights.get)
            bladder = hinge(
                "bladder" + str(i) + suffix,
                parent,
                p - d * 0.054 - front * 0.012,
                front,
                -2.2 * s,
                -3.1 * s,
                9 * s,
                -5 * s,
                0.085 * (i - 2),
                1.5,
                swell=0.61 if i in (3, 4, 5) else 0.52,
            )
            q = side * s
            sac = sweep(
                bladder,
                [
                    (*(p - d * 0.112), 0.043, 0.052),
                    (*(p - d * 0.018), 0.067, 0.081),
                    (*(p + d * 0.036), 0.078, 0.103),
                    (*(p + d * 0.112 - front * 0.013), 0.072, 0.107),
                    (*(p + d * 0.166 - front * 0.024), 0.054, 0.076),
                    (*(p + d * 0.187 - front * 0.028), 0.031, 0.046),
                    (*(p + d * 0.195 - front * 0.027), 0.009, 0.013),
                ],
                "sac" if i % 2 else "crop",
                27,
                q,
                12,
                1,
                0.055,
                power=0.98,
            )
            rib(
                bladder,
                [sac(0.78 + j * 0.71, s * (0.39 - 0.64 * sin(0.83 * j))) for j in range(7)],
                0.009,
                "gill",
                27,
                q,
                5,
            )
            rib(
                skin,
                [
                    p + front * 0.075,
                    p + q * 0.087,
                    d * 0.56 * r + V((x, y, z)) + q * 0.69 * r,
                    V((x - 0.068, y + s * 0.982 * r, z - 0.06)),
                ],
                0.031,
                "bone",
                6,
                d,
            )
            if elite:
                root = p + front * 0.092 - q * 0.044
                fang(
                    skin,
                    root - d * 0.051,
                    root + d * 0.38,
                    root + d * 0.459 - front * 0.208,
                    0.065,
                    "ivory",
                    6,
                    side,
                    1,
                    9,
                )

if elite:
    # The heavier crop pulls on two wide caudal flukes. Keep the two
    # lobes on the last pivot so the backbeat follows the body wave.
    for s, suffix in sides:
        y = s * side
        root = V((-0.877, -0.051, 0.419))
        flipper = sweep(
            tip,
            [
                (*root, 0.062, 0.07),
                (-1.016, -0.052 + 0.194 * s, 0.396, 0.143, 0.087),
                (-1.128, -0.048 + 0.358 * s, 0.423, 0.217, 0.078),
                (-1.239, -0.031 + 0.533 * s, 0.491, 0.181, 0.067),
                (-1.364, -0.051 + 0.646 * s, 0.584, 0.112, 0.049),
                (-1.52, -0.088 + 0.683 * s, 0.637, 0.015, 0.013),
            ],
            "mauve",
            6,
            up,
            12,
            2,
            0.491,
            0.168,
        )
        for u in (-0.72, 0.1, 0.79):
            rib(
                tip,
                [flipper(0.26 + i * 0.367, u) for i in range(13)],
                0.024,
                "bone" if u < 0 else "pitch",
                6,
                up,
                7,
            )
        fang(
            tip,
            root,
            root - front * 0.206 + y * 0.32 + up * 0.061,
            root - front * 0.664 + y * 0.284 + up * 0.201,
            0.086,
            "carmine",
            6,
            up,
            n=9,
        )

# A thick basal cuff keeps roots embedded even in the fully raised bite.
jaw = hinge("disc", "chest", (0.26, 0, 0.449), (0, -1, 0), 4, 6, 14, -6, 0.03)
sweep(
    jaw,
    [
        (0.128, 0, 0.438, 0.164, 0.133),
        (0.334, 0, 0.472, 0.28, 0.249),
        (0.501, 0, 0.519, 0.313, 0.295),
        (0.617, 0, 0.562, 0.209, 0.201),
    ],
    "gum",
    2,
    n=20,
)
v = V((1, 0, 0.249)).normalized()
centre = V((0.662, 0, 0.573))
w = v.cross(side)
sucker(jaw, centre, v, 0.355, "carmine", 2, 35, 19, "throat")
for i in range(13):
    a = 2 * pi * (i + 0.22) / 13
    d = side * cos(a) + w * sin(a)
    hook(
        jaw,
        2,
        centre + d * 0.14 + v * 0.028,
        centre + d * 0.132 + v * 0.143,
        centre + d * 0.074 + v * 0.047,
        0.018,
        "shell",
        6,
    )
# Seven mobile lobes pinch shut around the outer rim of the disc.
for i in range(7):
    a = 2 * pi * i / 7
    d = side * sin(a) + w * cos(a)
    base = centre + d * 0.279 - v * 0.147
    lam = hinge("labium" + str(i), jaw, base, v.cross(d), 4, 5, 21, -14, 0.025 * i)
    hood(
        lam,
        base - v * 0.091,
        centre + v * 0.084 + d * 0.371,
        0.131,
        0.086,
        "mauve" if elite else "pitch",
        d,
        0.29,
        2,
        12,
    )
    fang(
        lam,
        base,
        centre + d * 0.486 + v * 0.105,
        centre + d * 0.332 + v * 0.188,
        0.059,
        "ivory",
        2,
        d,
        0.88,
        8,
    )
    if i % 2:
        rib(lam, [base, base + d * 0.113 + v * 0.057, centre + d * 0.395 + v * 0.103], 0.017, "gill", 7, d)
    if elite and i in (0, 1, 2, 5, 6):
        hook(lam, 6, base, base + d * 0.284 - v * 0.106, base + d * 0.367 - v * 0.358, 0.071, "ivory")
