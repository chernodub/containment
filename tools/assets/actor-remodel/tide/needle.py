"""Needle. A sprung rostrum seats in a split breastbone. The two closes of
the latch are visible from above. Its steering vanes open on the backswing."""

from kit import up, side, sides, elite, hinge, sweep, rib, hood, fang, hook
from tarsi import legs

colour = "carmine" if elite else "amber"
legs("bronze", pairs=(0, 2), thickness=1.09, stance=0.84, rear=0.16)
sweep(
    "chest",
    [
        (-0.53, 0, 0.433, 0.095, 0.098),
        (-0.21, 0, 0.49, 0.204, 0.171),
        (0.17, 0, 0.502, 0.297, 0.249),
        (0.39, 0, 0.524, 0.245, 0.21),
        (0.638, 0, 0.536, 0.084, 0.085),
    ],
    "sinew",
    1,
    n=18,
    keel=0.29,
)
sweep(
    "tail",
    [
        (-0.063, 0, 0.44, 0.167, 0.144),
        (-0.438, 0, 0.46, 0.188, 0.141),
        (-0.819, 0, 0.511, 0.117, 0.091),
        (-1.013, 0, 0.686, 0.041, 0.046),
    ],
    "slate",
    1,
    n=14,
)
for i in range(5):
    x = -0.14 - 0.157 * i
    r = 0.249 - i * 0.026
    z = 0.579 + 0.142 * (i / 4) ** 3
    hood(
        "tail",
        (x + 0.129, 0, z - 0.077),
        (x - 0.304, 0, z + 0.059),
        r,
        0.089,
        colour if i % 2 == 0 else "pitch",
        arch=0.69,
        n=12,
    )
    rib("tail", [(x + 0.07, 0, z), (x - 0.015, 0, z + 0.11), (x - 0.26, 0, z + 0.13)], 0.024, "bone")

# A spring of dark living keratin with a hooked, translucent cutting end.
sting = hinge("rostrum", "chest", (0.282, 0, 0.551), (0, -1, 0), 2, 3, 17, -6, 0.05)
sweep(
    sting,
    [
        (0.24, 0, 0.554, 0.123, 0.104),
        (0.552, 0, 0.553, 0.156, 0.125),
        (0.867, 0, 0.547, 0.093, 0.092),
        (1.159, 0, 0.536, 0.054, 0.047),
        (1.491, 0, 0.57, 0.003, 0.003),
    ],
    "shell",
    2,
    n=16,
    steps=3,
    keel=0.51,
    flutes=0.19,
    power=0.67,
)
rib(
    sting,
    [(0.449, 0, 0.704), (0.61, 0, 0.741), (0.88, 0, 0.702), (1.19, 0, 0.596), (1.472, 0, 0.569)],
    0.041,
    "bronze",
    2,
)
rib(sting, [(0.474, 0, 0.708), (0.622, 0, 0.768), (0.884, 0, 0.739), (1.119, 0, 0.634)], 0.019, "pollen", 2)
for s, suffix in sides:
    y = side * s
    # Alternating ratchet teeth along the underside of the point.
    for i in range(3):
        q = i * 0.131
        fang(
            sting,
            (0.98 + q, (0.056 - 0.013 * i) * s, 0.535),
            (0.962 + q, 0.157 * s, 0.476),
            (0.796 + q * 1.14, (0.176 - 0.017 * i) * s, 0.418),
            0.039 - i * 0.005,
            "ivory",
            2,
            up,
            0.93,
            8,
        )
    joint = hinge("sear" + suffix, "chest", (0.226, 0.168 * s, 0.538), (0, 0, s), 3, 5, 21, -4, 0.04)
    guard = sweep(
        joint,
        [
            (-0.29, 0.223 * s, 0.613, 0.032, 0.033),
            (-0.016, 0.226 * s, 0.627, 0.114, 0.157),
            (0.27, 0.186 * s, 0.664, 0.121, 0.156),
            (0.49, 0.144 * s, 0.631, 0.095, 0.103),
            (0.774, 0.127 * s, 0.557, 0.019, 0.023),
        ],
        colour,
        2,
        up,
        16,
        2,
        0.56,
        0.11,
    )
    rib(joint, [guard(j * 0.46, -s * 0.48) for j in range(9)], 0.032, "ivory", 2)
    hook(
        joint,
        2,
        (0.136, 0.259 * s, 0.65),
        (0.341, 0.389 * s, 0.655),
        (0.729, 0.245 * s, 0.51),
        0.056,
        "slate",
    )
    hook(
        joint,
        2,
        (0.306, 0.132 * s, 0.415),
        (0.533, 0.263 * s, 0.313),
        (0.823, 0.12 * s, 0.389),
        0.059,
        "ivory",
    )
    blade = hinge("vane" + suffix, "tail", (-0.498, 0.081 * s, 0.515), (0, 0, -s), 3, 8, 21, -8, 0.26)
    swept = sweep(
        blade,
        [
            (-0.418, 0.043 * s, 0.493, 0.043, 0.039),
            (-0.62, 0.158 * s, 0.555, 0.102, 0.107),
            (-0.867, 0.252 * s, 0.676, 0.098, 0.105),
            (-1.213, 0.419 * s, 0.744, 0.073, 0.065),
            (-1.382, 0.462 * s, 0.786, 0.004, 0.004),
        ],
        colour,
        6,
        up,
        12,
        2,
        0.73,
    )
    rib(blade, [swept(j * 0.48, s * 0.89) for j in range(9)], 0.029, "bone")
    if elite:
        # Forked lance, with enough air between tines to survive a small view.
        fang(
            joint,
            (0.013, 0.219 * s, 0.612),
            (0.579, 0.647 * s, 0.698),
            (1.222, 0.337 * s, 0.637),
            0.102,
            "ivory",
            2,
            up,
            0.74,
            12,
        )
        fang(
            blade,
            (-0.58, 0.15 * s, 0.516),
            (-1.019, 0.662 * s, 0.623),
            (-1.28, 0.732 * s, 0.58),
            0.089,
            "bronze",
            6,
            up,
        )
hood("chest", (0.47, 0, 0.674), (-0.383, 0, 0.728), 0.137, 0.105, "pitch", arch=0.91, region=2, n=18)
fang("chest", (0.306, 0, 0.704), (-0.069, 0, 1.062), (-0.551, 0, 0.937), 0.092, "shell", 6, side, 0.76, 12)
