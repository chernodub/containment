"""Broad coxae with three independent pairs of legs. Splints follow the
flexible insert, leaving light between the walking frame and the organs."""

from kit import V, up, side, sides, hood, rib, hook, fang, bulb
from anatomy import segment
from raptor import span

bindings = {
    "front": [
        (1.12, 1.76, 8.1),
        (1.29, 2.82, 4.54),
        (3.86, 5.65, 7.77),
        (4.46, 6.66, 5.82),
        (4.55, 6.97, 3.26),
        (3.57, 5.9, 0.09),
    ],
    "middle": [
        (-0.1, 1.82, 8.09),
        (-0.58, 3.02, 4.57),
        (-0.47, 6.29, 8.18),
        (-0.59, 7.61, 5.92),
        (-0.67, 8.1, 3.3),
        (-0.8, 6.74, 0.06),
    ],
    "back": [
        (-1.5, 1.85, 8.03),
        (-2.71, 2.53, 4.66),
        (-4.71, 5.39, 7.97),
        (-5.63, 6.35, 5.98),
        (-5.97, 6.54, 3.26),
        (-5.18, 5.29, 0.06),
    ],
}


def walk(colour, mass=1, pairs=("front", "middle", "back"), barbs=False):
    for s, suffix in sides:
        y = side * s
        for key in pairs:
            pts = [V((x, j * s, z)) for x, j, z in bindings[key]]
            for j, (a, b) in enumerate(zip(pts, pts[1:])):
                bone = "leg_" + key + (".00" + str(j) if j else "") + suffix
                if j == 4:
                    hook(
                        bone,
                        5,
                        a + up * 0.337,
                        a.lerp(b, 0.55) + y * 0.971,
                        b,
                        0.598 * mass,
                        "ivory" if barbs else "claw",
                        10,
                    )
                    continue
                r = mass * (0.834, 0.871, 0.791, 0.641)[j]
                segment(bone, a, b, r, "hide" if j < 2 else "pitch", 5, tip=0.77, n=10)
                if j == 1:
                    n = (up - y * 0.45).normalized()
                    plate = hood(
                        bone,
                        a + up * 0.187,
                        b + up * 0.499,
                        1.173 * mass,
                        0.622 * mass,
                        colour,
                        n,
                        0.553,
                        5,
                        12,
                    )
                    if barbs:
                        fang(
                            bone,
                            plate(2, 0),
                            b + up * 2.71,
                            b + up * 3.03 + y * 1.89,
                            0.448,
                            "shell",
                            5,
                            y,
                            n=8,
                        )
                if j > 1:
                    plate = hood(
                        bone,
                        b - up * 0.213,
                        a + up * 0.574,
                        0.878 * mass,
                        0.492 * mass,
                        colour if j == 2 else "slate",
                        y,
                        0.617,
                        5,
                        12,
                    )
                    if j == 2:
                        rib(bone, [plate(0.17 + k * 0.531, 0.03) for k in range(10)], 0.157, "bone", 5, y)


def thorax(width=1):
    for bone, x, z, r in (
        ("body", 2.5, 8.73, 2.294),
        ("body.001", 0.996, 8.925, 2.438),
        ("body.002", -0.717, 9.037, 2.385),
        ("tail", -2.307, 9.293, 2.252),
    ):
        bulb(bone, (x, 0, z), (2.123, r * width, r * 0.889), "hide", 1, 16)


def arm(s, suffix, colour, mass=1):
    y = side * s
    sh, el, w, c = [
        V((x, j * s, z))
        for x, j, z in [(3.12, 1.7, 9.16), (3.3, 2.42, 4.63), (7.3, 2.86, 6.94), (7.51, 2.8, 4.67)]
    ]
    region = 3 if s > 0 else 4
    a, b, k, h = [key + suffix for key in ("upper_arm", "upper_arm.001", "upper_arm.002", "claw")]
    segment(a, sh, el, mass * 1.048, "hide", region, 0.77, n=12)
    segment(b, el, w, mass * 1.171, "sinew", region, 0.86, n=12)
    segment(k, w, c, mass * 0.941, "slate", region, 0.83, n=12)
    hood(a, el, sh + up * 0.719, mass * 1.131, mass * 0.61, colour, y, 0.743, region, 14)
    hood(b, el, w + up * 0.637, mass * 1.326, mass * 0.843, colour, (up + y).normalized(), 0.81, region, 14)
    span(
        k,
        h,
        region,
        [
            (*w.lerp(c, 0.43), 0.57 * mass, 0.571 * mass),
            (*c, 0.91 * mass, 0.91 * mass),
            (*(c - up * 0.93), 0.532 * mass, 0.491 * mass),
        ],
        y,
        10,
    )
    return h, c, region
