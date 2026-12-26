"""Walking base for the bombardiers. Two folding hind pairs and a pair of
foreclaws. The pads and elbow sockets stay in the original bind positions."""

from kit import V, up, side, front, sides, hood, rib, hook, fang
from anatomy import segment
from raptor import span

points = {
    "leg_m": [
        (0.575, 0.998, 3.489),
        (0.291, 1.199, 1.463),
        (0.266, 1.433, 1.135),
        (0.64, 2.729, 3.907),
        (0.51, 2.995, 3.08),
        (0.247, 2.962, 0.652),
        (0.174, 3.187, 0.293),
        (0.136, 3.512, 0.217),
        (0.19, 3.99, 0.04),
    ],
    "leg_b": [
        (-0.757, 0.764, 2.991),
        (-1.164, 0.767, 1.32),
        (-1.36, 0.869, 0.943),
        (-2.07, 1.817, 3.178),
        (-2.44, 2.09, 2.698),
        (-2.57, 1.842, 0.516),
        (-2.715, 1.929, 0.175),
        (-2.925, 2.144, 0.181),
        (-3.09, 2.36, 0.04),
    ],
    "hand": [(1.604, 0.801, 3.202), (1.719, 0.891, 1.184), (2.275, 1.151, 0.924), (3.28, 1.49, 0.045)],
}


def walk(colour, mass=1, splayed=False):
    for s, suffix in sides:
        y = s * side
        for key, base in points.items():
            pts = [V((x, j * s, z)) for x, j, z in base]
            small = key == "hand"
            g = (front * (0.84 if small else 0.46) + y).normalized()
            if small:
                # The hand carries translation tracks during the launch. Its
                # two knuckles need continuous tissue between inserts.
                for j in (1, 2):
                    a, k, b = pts[j - 1 : j + 2]
                    u = "hand" + ("" if j == 1 else "1") + suffix
                    v = "hand" + str(j) + suffix
                    r = (0.342 if j == 1 else 0.275) * mass
                    span(
                        u,
                        v,
                        5,
                        [
                            (*a.lerp(k, 0.63), r * 0.41, r * 0.43),
                            (*a.lerp(k, 0.9), r * 0.96, r * 0.91),
                            (*k, r, r),
                            (*k.lerp(b, 0.119), r * 0.791, r * 0.814),
                            (*k.lerp(b, 0.36), r * 0.382, r * 0.371),
                        ],
                        g,
                        9,
                        "sinew",
                    )
            for j, (a, b) in enumerate(zip(pts, pts[1:])):
                bone = key + (str(j) if j else "") + suffix
                if j == len(pts) - 2:
                    r = (0.271 if small else 0.154) * mass
                    hook(bone, 5, a.lerp(b, -0.067), a.lerp(b, 0.55) + up * 0.164, b, r, "ivory", 9)
                    if small and splayed:
                        fang(
                            bone,
                            a,
                            a.lerp(b, 0.73) + up * 0.29 + y * 0.53,
                            b + y * 0.427,
                            r * 0.68,
                            "shell",
                            5,
                            y,
                            n=8,
                        )
                    continue
                r = mass * (0.393, 0.284, 0.371, 0.36, 0.311, 0.192, 0.172)[j]
                segment(bone, a, b, r, "hide" if j < 3 else "pitch", 5, tip=0.67, n=9)
                if j in (0, 2, 4):
                    start, end = (a, b) if j == 2 else (b.lerp(a, 0.156), a)
                    pad = hood(
                        bone,
                        start + g * 0.023,
                        end + g * 0.311 + up * 0.318,
                        mass * 0.481,
                        mass * 0.261,
                        colour,
                        g,
                        0.62,
                        5,
                        12,
                    )
                    if j == 4 or small:
                        rib(bone, [pad(0.15 + i * 0.542, 0.18) for i in range(9)], 0.079, "bone", 5, g, 7)
                if j == 3:
                    hook(
                        bone,
                        5,
                        b,
                        a + y * 0.648,
                        a + y * 0.633 + up * 0.71,
                        0.191,
                        "bone" if splayed else colour,
                        8,
                    )


def spine(scale=1):
    for a, b, segments in [
        (
            "bum",
            "spine",
            [
                (-1.14, 0, 2.89, 1.02),
                (-0.681, 0, 3.035, 1.165),
                (-0.108, 0, 3.29, 1.113),
                (0.446, 0, 3.415, 0.955),
            ],
        ),
        (
            "spine1",
            "spine2",
            [
                (0.123, 0, 3.283, 0.919),
                (0.682, 0, 3.324, 1.097),
                (1.493, 0, 3.283, 0.973),
                (2.086, 0, 3.114, 0.694),
            ],
        ),
        (
            "neck",
            "head",
            [
                (1.697, 0, 3.223, 0.694),
                (2.123, 0, 3.242, 0.742),
                (2.845, 0, 3.068, 0.593),
                (3.14, 0, 2.933, 0.566),
            ],
        ),
    ]:
        span(a, b, 1, [(x, y, z, scale * r, scale * 0.86 * r) for x, y, z, r in segments], up, 16)
