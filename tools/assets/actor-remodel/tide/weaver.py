"""Weaver. Two tensioned harps carry silk from the narrow spinnerets.
The lifted frame opens over the ally while the abdomen twists underneath."""

from math import sin, cos, tau
from kit import V, up, side, front, sides, elite, hinge, sweep, rib, hood, fang, hook, bulb, sucker
from anatomy import mouth
from widow import walk, thorax, arm

walk("ink" if not elite else "bronze", 0.786, barbs=True)
thorax(0.947)
colour = "amber" if elite else "mauve"
bulb("tail", (-4.623, 0, 9.831), (4.663, 3.911, 3.606), "pitch", 1, 22)
bulb("tail.001", (-6.032, 0, 10.05), (3.793, 3.114, 3.384), "ink", 1, 20)
for s, suffix in sides:
    y = side * s
    # Close-woven spiral marking on either half of the abdomen.
    lobe = sweep(
        "tail",
        [
            (0.108, 0.613 * s, 9.977, 0.674, 1.039),
            (-2.22, 1.601 * s, 10.955, 1.562, 1.911),
            (-4.541, 2.117 * s, 11.021, 2.283, 2.482),
            (-6.81, 1.71 * s, 11.395, 1.846, 1.786),
            (-8.688, 0.916 * s, 10.86, 0.97, 1.075),
            (-9.726, 0.53 * s, 10.17, 0.142, 0.338),
        ],
        "ink",
        6,
        up,
        20,
        3,
        0.32,
        0.11,
    )
    rib("tail", [lobe(0.31 + j * 0.291, -s * 0.85) for j in range(16)], 0.243, "pearl")
    for j in range(5):
        points = [
            lobe(0.56 + j * 0.669 + 0.316 * sin(k * 0.434), s * (-0.827 + 0.172 * k)) for k in range(11)
        ]
        rib("tail", points, 0.172, "bone" if j % 2 == 0 else colour)
    hood(
        "tail",
        (-1.466, 0.191 * s, 12.063),
        (-5.614, 0.911 * s, 13.479),
        1.161,
        0.714,
        colour,
        (up + y * 0.39).normalized(),
        0.516,
        n=12,
    )
    fang(
        "tip",
        (-7.203, 0.629 * s, 10.071),
        (-10.615, 1.532 * s, 10.359),
        (-12.736, 2.614 * s, 12.138),
        0.869,
        "ivory",
        6,
        y,
        0.71,
        12,
    )
    # The tips, filaments and base of the harp all move in its local frame.
    pivot = V((2.29, 1.197 * s, 8.94))
    harp = hinge("spindle" + suffix, "body", pivot, (-0.42 * s, 0.21, 0.84 * s), 3, 6, 22, -9, 0.137)
    outer = sweep(
        harp,
        [
            (*pivot, 0.583, 0.71),
            (3.115, 3.129 * s, 9.658, 0.629, 0.782),
            (4.675, 5.067 * s, 11.426, 0.681, 0.795),
            (6.393, 5.285 * s, 13.137, 0.511, 0.613),
            (8.103, 4.478 * s, 14.438, 0.388, 0.471),
            (9.469, 2.533 * s, 14.908, 0.049, 0.097),
        ],
        "pearl",
        6,
        up,
        14,
        3,
        0.431,
        0.11,
    )
    inner = sweep(
        harp,
        [
            (*pivot, 0.679, 0.801),
            (3.71, 1.936 * s, 9.811, 0.548, 0.679),
            (5.741, 2.161 * s, 10.433, 0.419, 0.618),
            (7.591, 2.267 * s, 11.533, 0.31, 0.327),
            (9.469, 2.533 * s, 14.908, 0.049, 0.097),
        ],
        colour,
        6,
        up,
        14,
        3,
        0.266,
    )
    for i in range(5):
        a, b = outer(1.37 + 0.65 * i, 0), inner(1.148 + 0.487 * i, 0)
        rib(harp, [a, a.lerp(b, 0.39) - up * 0.119, a.lerp(b, 0.68) - up * 0.169, b], 0.087, "rift", 7)
    if elite:
        # A second, much wider bow seats in the old ivory rebate. The
        # counter-woven strands flex with it, never across the shot socket.
        arch = sweep(
            harp,
            [
                (*outer(1.11, 0.1), 0.581, 0.693),
                (2.833, 6.158 * s, 10.981, 0.863, 0.719),
                (2.935, 9.688 * s, 12.813, 0.667, 0.765),
                (4.726, 10.237 * s, 15.123, 0.526, 0.614),
                (6.797, 8.675 * s, 16.63, 0.454, 0.437),
                (8.79, 4.89 * s, 16.194, 0.309, 0.254),
                (9.469, 2.533 * s, 14.908, 0.084, 0.093),
            ],
            "amber",
            6,
            up,
            13,
            3,
            0.44,
            0.157,
        )
        rib(harp, [arch(0.214 + 0.233 * i, 0.61 * s) for i in range(25)], 0.154, "pitch")
        for i in range(6):
            a = arch(1.184 + 0.681 * i, 0)
            b = outer(3.968 - 0.467 * i, 0.32)
            rib(
                harp,
                [a, a.lerp(b, 0.55) - up * (0.882 + 0.136 * i), b],
                0.104,
                "pearl" if i % 2 else "rift",
                7,
                up,
                7,
            )
    # Spindle-sized forelimbs fold in the shadow of the two great harps.
    # An ivory shuttle with a cut-back barb passes between the two threads.
    needle, joint, region = arm(s, suffix, colour, 0.561)
    start = joint + up * 0.391
    sweep(
        needle,
        [
            (*start, 0.364, 0.338),
            (7.661, 2.826 * s, 4.373, 0.539, 0.509),
            (7.853, 2.851 * s, 3.529, 0.413, 0.413),
            (7.921, 2.613 * s, 2.563, 0.308, 0.349),
            (7.732, 2.227 * s, 1.174, 0.161, 0.227),
            (7.116, 1.694 * s, 0.641, 0.017, 0.024),
        ],
        "ivory",
        region,
        y,
        10,
        2,
        0.172,
        0.139,
    )
    thread = []
    for j in range(19):
        f = j / 18
        spine = V((7.643 + f * 0.324, (2.841 - 0.232 * f) * s, 4.52 - f * 1.851))
        thread.append(spine + (front * cos(f * tau * 2.4) + y * sin(f * tau * 2.4)) * (0.512 - 0.204 * f))
    rib(needle, thread, 0.102, colour, region, n=5)
    fang(
        needle,
        (7.731, 2.37 * s, 1.691),
        (8.294, 2.57 * s, 2.294),
        (8.77, 2.623 * s, 3.091),
        0.293,
        "bone",
        region,
        y,
        n=8,
    )
    if elite:
        hook(needle, region, joint, (6.681, 3.276 * s, 3.074), (5.887, 3.498 * s, 1.711), 0.44, "amber", 10)
    # Short venom fangs are carried low, separated from the silk frame.
    fang(
        "mandible_up" + suffix,
        (4.678, 1.199 * s, 8.383),
        (6.973, 2.73 * s, 7.914),
        (7.181, 1.041 * s, 5.793),
        0.634,
        "ivory",
        2,
        y,
        0.83,
        12,
    )
    hook(
        "mandible_low" + suffix,
        2,
        (4.631, 0.819 * s, 7.566),
        (5.962, 1.881 * s, 5.863),
        (6.256, 0.259 * s, 6.273),
        0.453,
        "claw",
    )
sweep(
    "head",
    [
        (2.127, 0, 8.798, 1.083, 1.203),
        (3.694, 0, 8.916, 2.159, 1.743),
        (5.287, 0, 8.773, 1.597, 1.377),
        (6.383, 0, 8.33, 0.827, 0.774),
        (6.768, 0, 7.719, 0.137, 0.29),
    ],
    "pitch",
    2,
    n=20,
    keel=0.449,
    flutes=0.277,
)
hood("head", (6.149, 0, 8.381), (2.106, 0, 10.669), 1.141, 0.713, "mauve", up, 0.967, 2)
mouth("head", "jaw", (5.97, 0, 7.414), 1.362, 7)
sucker("body", (1.184, 0, 10.873), (0.39, 0, 1), 1.253, "ivory", 7, 24, 0, "rift")
