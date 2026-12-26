"""Scissor beetle. Long medial shears, high sprung elbows and two scored
elytra over a vented abdomen. The dorsal covers split when the jaws open."""

from kit import up, side, front, sides, elite, hinge, sweep, rib, hood, fang, hook, bulb
from anatomy import mouth
from tarsi import legs

colour = "bronze" if elite else "jade"
legs(colour, thickness=1.07, stance=1.025)
# An interlocking waist accommodates the counter-rotation in the sprint clip.
sweep(
    "chest",
    [
        (-0.359, 0, 0.409, 0.116, 0.096),
        (-0.116, 0, 0.471, 0.304, 0.231),
        (0.153, 0, 0.475, 0.361, 0.251),
        (0.414, 0, 0.479, 0.278, 0.241),
        (0.588, 0, 0.462, 0.197, 0.139),
    ],
    "hide",
    1,
    n=18,
    steps=2,
)
sweep(
    "tail",
    [
        (-0.903, 0, 0.489, 0.107, 0.081),
        (-0.766, 0, 0.496, 0.29, 0.221),
        (-0.506, 0, 0.495, 0.398, 0.289),
        (-0.282, 0, 0.496, 0.342, 0.235),
        (-0.039, 0, 0.482, 0.191, 0.167),
    ],
    "sinew",
    1,
    n=18,
)
for i in range(4):
    x = -0.138 - 0.148 * i
    r = [0.278, 0.347, 0.392, 0.353][i]
    hood("tail", (x + 0.056, 0, 0.551), (x - 0.304, 0, 0.581), r, 0.182, "pitch", arch=0.44, n=12)
    rib(
        "tail",
        [(x, 0, 0.648), (x - 0.064, 0, 0.761), (x - 0.199, 0, 0.752)],
        0.041,
        "amber" if elite else "rift",
        7,
    )
# Broad, downward-cutting clypeus terminating above the inner bite.
mouth("chest", "chest", (0.648, 0, 0.431), 0.207, 7)
brow = sweep(
    "chest",
    [
        (-0.102, 0, 0.604, 0.182, 0.128),
        (0.094, 0, 0.626, 0.371, 0.211),
        (0.281, 0, 0.61, 0.296, 0.173),
        (0.526, 0, 0.584, 0.263, 0.115),
        (0.678, 0, 0.541, 0.145, 0.071),
        (0.753, 0, 0.487, 0.014, 0.025),
    ],
    "shell",
    2,
    up,
    22,
    3,
    0.48,
    0.086,
)
rib("chest", [brow(0.59 + 0.383 * j, 0) for j in range(11)], 0.028, "slate", 2)
for s, suffix in sides:
    y = side * s
    # Wing cases. Each vein grows out of the same swept plate and travels
    # with it, including on the elite's longer, saw-toothed trailing margin.
    base = hinge(
        "elytron" + suffix, "tail", (-0.11, 0.091 * s, 0.554), (0, s * 0.14, s), 1.9, 5, 16, -4, 0.12
    )
    wing = sweep(
        base,
        [
            (-0.023, 0.139 * s, 0.563, 0.095, 0.073),
            (-0.215, 0.201 * s, 0.625, 0.167, 0.134),
            (-0.448, 0.23 * s, 0.664, 0.218, 0.153),
            (-0.701, 0.217 * s, 0.645, 0.182, 0.114),
            (-0.911, 0.149 * s, 0.562, 0.131, 0.079),
            (-1.06, 0.103 * s, 0.477, 0.014, 0.009),
        ],
        colour,
        6,
        up,
        20,
        3,
        0.51,
        0.096,
    )
    for k in (-0.79, -0.08, 0.68):
        rib(
            base,
            [wing(0.21 + 0.375 * j, k * s) for j in range(13)],
            0.027 if k < 0 else 0.016,
            "bone" if k < -0.3 else "pitch",
            6,
            up,
        )
    for j in range(3):
        q = 1.31 + 0.8 * j
        p = wing(q, -0.733 * s)
        hook(
            base,
            6,
            p,
            p + up * 0.094 - y * 0.023 - front * 0.087,
            p - front * 0.187 + y * 0.076,
            0.05,
            "bone",
            8,
        )
        hood(
            "tail",
            (-0.182 - 0.143 * j, 0.218 * s, 0.505),
            (-0.504 - 0.139 * j, 0.393 * s, 0.351),
            0.153,
            0.064,
            "slate",
            y,
            0.36,
            6,
            10,
        )
    if elite:
        fang(
            base,
            (-0.269, 0.278 * s, 0.642),
            (-0.574, 0.629 * s, 0.898),
            (-1.119, 0.621 * s, 0.969),
            0.107,
            "bone",
            6,
            up,
            0.84,
            11,
        )
        fang(
            "chest",
            (0.29, 0.194 * s, 0.621),
            (0.491, 0.321 * s, 0.98),
            (0.859, 0.29 * s, 0.947),
            0.109,
            "ivory",
            2,
            y,
            0.83,
            10,
        )
    # Large jointed serrated mandibles sit well outside the inner teeth.
    # Close in different planes so the tips can cross without interlocking.
    mand = hinge("pincer" + suffix, "chest", (0.346, 0.171 * s, 0.466), (0, 0, s), 3, 5, 23, -14, 0.025)
    z = 0.418 + 0.041 * s
    bulb(mand, (0.437, 0.25 * s, z + 0.021), (0.158, 0.129, 0.117), "sinew", 2, 12)
    blade = sweep(
        mand,
        [
            (0.334, 0.206 * s, z, 0.119, 0.113),
            (0.535, 0.379 * s, z, 0.137, 0.134),
            (0.743, 0.487 * s, z - 0.021, 0.106, 0.133),
            (0.929, 0.448 * s, z + 0.008, 0.079, 0.102),
            (1.056, 0.269 * s, z + 0.05, 0.055, 0.067),
            (1.098, 0.114 * s, z + 0.088, 0.004, 0.004),
        ],
        "ivory",
        2,
        up,
        14,
        3,
        0.39,
        0.09,
        0.79,
    )
    rib(mand, [blade(0.24 + 0.331 * k, 0.43 * s) for k in range(13)], 0.032, colour, 2)
    for j in range(4):
        t = 1.611 + 0.55 * j
        p = blade(t, -0.681 * s) - up * 0.038
        hook(
            mand,
            2,
            p,
            p + front * 0.041 - y * 0.141,
            p - front * 0.029 - y * (0.19 - j * 0.017) - up * 0.035,
            0.05 - j * 0.003,
            "claw",
            8,
        )
    hook(
        "antenna_lower_" + ("left" if s > 0 else "right") + "0",
        2,
        (0.372, 0.133 * s, 0.396),
        (0.636, 0.279 * s, 0.276),
        (0.796, 0.113 * s, 0.35),
        0.061,
        "shell",
    )
    hood(
        "chest",
        (0.517, 0.177 * s, 0.587),
        (-0.14, 0.381 * s, 0.699),
        0.114,
        0.105,
        colour,
        (up + y * 0.4).normalized(),
        0.58,
        2,
        14,
    )
    rib("chest", [brow(0.68 + 0.381 * j, 0.514 * s) for j in range(10)], 0.036, colour, 2)
    # A long sensory whisker flattened back along the outside of the thorax.
    feeler = "antenna_" + ("left" if s > 0 else "right") + "0"
    rib(
        feeler,
        [
            (0.357, 0.171 * s, 0.512),
            (0.234, 0.401 * s, 0.648),
            (-0.041, 0.51 * s, 0.737),
            (-0.352, 0.578 * s, 0.759),
            (-0.629, 0.604 * s, 0.677),
        ],
        0.027,
        "pitch",
        2,
    )
