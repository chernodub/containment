"""Weaver. Two tensioned harps carry silk from the narrow spinnerets.
The lifted frame opens over the ally while the abdomen twists underneath."""

from math import sin
from kit import V, up, side, sides, elite, hinge, sweep, rib, hood, fang, hook, bulb, sucker
from anatomy import mouth
from widow import walk, thorax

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
        fang(
            harp,
            outer(1.92, 0.14),
            outer(2.84, 0.113) + y * 3.71,
            outer(3.82, 0.319) + y * 3.4 + up * 2.82,
            0.578,
            "amber",
            6,
            up,
            1.1,
            11,
        )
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
