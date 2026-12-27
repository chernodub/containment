"""Siren. The ridged horn and three chambers at its root resonate together.
Six independent coral blades peel away from the aperture before the lance."""

from math import sin, cos, pi
from kit import V, up, side, front, sides, elite, hinge, sweep, rib, hood, fang, bulb, sucker
from anatomy import segment
from hexapod import walk, spine

walk("mauve", 0.905)
spine(0.971)
colour = "amber" if elite else "carmine"
sweep(
    "bum",
    [
        (0.361, 0, 3.346, 0.489, 0.384),
        (-0.462, 0, 3.214, 0.939, 0.849),
        (-1.463, 0, 2.978, 1.017, 0.981),
        (-2.486, 0, 2.737, 0.744, 0.668),
        (-3.472, 0, 2.961, 0.318, 0.355),
        (-4.174, 0, 3.591, 0.148, 0.166),
    ],
    "mauve",
    1,
    n=18,
    steps=3,
    keel=0.281,
    flutes=0.19,
)
fang("bum", (-3.119, 0, 2.838), (-4.218, 0, 3.027), (-4.53, 0, 4.487), 0.37, "bone", 6, side, n=12)
for i in range(4):
    x = -0.734 * i
    z = [3.758, 3.796, 3.613, 3.379][i]
    hood(
        "bum",
        (x + 0.417, 0, z - 0.117),
        (x - 1.11, 0, z + 0.411),
        1.004 - 0.093 * i,
        0.449,
        "ink" if i % 2 else colour,
        up,
        0.581,
        n=14,
    )
    for s, suffix in sides:
        y = s * side
        hood(
            "bum",
            (x, 0.494 * s, z - 0.442),
            (x - 1.332, (1.191 - 0.123 * i) * s, z - 0.427),
            0.568,
            0.173,
            "mauve",
            (up * 0.33 + y).normalized(),
            0.81,
            n=12,
        )
# The two outer coils of the mature organ turn forward again over the
# narrow abdomen. They flare on the horn's downbeat, out of phase with
# each other. Leave the loop hollow from above and the thin wall visible.
if elite:
    for s, suffix in sides:
        y = s * side
        root = V((-0.83, 0.37 * s, 3.54))
        tube = hinge("coil" + suffix, "bum", root, (s, 0, 0), 2.6, 4.1, 14.4, -5.7, 0.18 + 0.08 * s, 1.31)
        # Aim the offset mouths up and out. Both vents stay dark so that
        # only the actual projectile socket reads as an open throat.
        lip = V((-0.922, 3.98, 5.19) if s > 0 else (-0.411, -2.79, 6.85))
        normal = V((0.308, 0.86, 0.297) if s > 0 else (0.216, -0.387, 0.938)).normalized()
        tube_surface = sweep(
            tube,
            [
                (*root, 0.43, 0.39),
                (-1.88, 0.77 * s, 3.66, 0.47, 0.42),
                (-3.22, 0.91 * s, 4.11, 0.36, 0.33),
                (-4.08, 1.66 * s, 4.68, 0.37, 0.354),
                (-3.83, 2.87 * s, 5.11, 0.397, 0.38),
                (-2.79, 3.39 * s, 5.26, 0.46, 0.47),
                (-1.61, (2.859 if s > 0 else -2.618), 5.33 - 0.327 * s, 0.52, 0.57),
                (*(lip - normal * 0.778), 0.648, 0.623),
                (*(lip - normal * 0.269), 0.779, 0.783),
            ],
            "mauve",
            7,
            up,
            18,
            3,
            0.18,
            0.22,
            0.93,
        )
        rib(tube, [tube_surface(0.24 + i * 0.229, 0.58 * s) for i in range(34)], 0.097, "bone", 6, up, 7)
        rib(tube, [tube_surface(0.23 + i * 0.226, -0.34 * s) for i in range(34)], 0.074, "bronze", 6, up, 7)
        for k in range(4):
            q = 3.22 + k * 1.08
            rib(
                tube,
                [tube_surface(q + 0.021 * j, -0.97 + 0.19 * j) for j in range(11)],
                0.118,
                "ink",
                6,
                up,
                8,
            )
        sucker(tube, lip, normal, 0.981, "bone", 6, 26, 0, "throat")
        for j in range(5):
            phi = j * 2 * pi / 5
            edge = front.cross(normal).normalized()
            fan = edge * cos(phi) + normal.cross(edge) * sin(phi)
            hood(
                tube,
                lip - normal * 0.974 + fan * 0.32,
                lip + normal * (0.12 + 0.32 * cos(phi)) + fan * (1.15 + 0.131 * sin(phi)),
                0.455,
                0.182,
                "amber" if j % 2 else "mauve",
                fan,
                0.84,
                6,
                12,
            )

# The bell sweeps out of the neck along the actual discharge line.
centre = V((4.124, 0, 3.166))
bell = hinge("horn", "head", (2.801, 0, 3.173), (0, 1, 0), 3, 4, -8, 4, 0.03)
sweep(
    bell,
    [
        (2.011, 0, 3.226, 0.557, 0.556),
        (2.488, 0, 3.159, 0.641, 0.728),
        (3.071, 0, 3.114, 0.79, 0.817),
        (3.759, 0, 3.126, 1.18, 1.142),
        (4.063, 0, 3.166, 1.332, 1.277),
    ],
    "ink",
    2,
    up,
    22,
    3,
    0.178,
    0.139,
)
sucker(bell, centre, front, 1.37, "mauve", 2, 36, 0, "throat")
sucker(bell, centre + front * 0.122, front, 0.629, "pitch", 7, 24, 0, "vent")
bulb(bell, centre + front * 0.218, (0.182, 0.271, 0.283), "sac", 7, 12)
for i in range(6):
    a = 2 * pi * i / 6
    d = side * cos(a) + up * sin(a)
    w = front.cross(d)
    f = centre + d * 0.631 - front * 1.336
    k = hinge("fin" + str(i), bell, f, w, 4, 8, 21, -4, i * 0.039)
    end = centre + d * (1.847 if i in (0, 3) else 1.54) + front * 0.443
    axis = (front + d * 0.477).normalized()
    leaf = sweep(
        k,
        [
            (*f, 0.276, 0.238),
            (*(f + d * 0.235 + front * 0.361), 0.427, 0.293),
            (*(centre + d * 1.316 - front * 0.182), 0.609, 0.264),
            (*end, 0.568, 0.208),
            (*(end + front * 0.601 + w * 0.436 + d * 0.18), 0.243, 0.141),
            (*(end + front * 0.962 + w * 0.824 + d * 0.074), 0.021, 0.025),
        ],
        colour,
        6,
        d,
        14,
        2,
        0.41,
        0.13,
    )
    rib(k, [leaf(0.238 + 0.343 * j, 0.01) for j in range(14)], 0.102, "bone", 6, d)
    fang(
        k,
        centre + d * 1.25,
        centre + d * 1.493 + front * 0.727,
        centre + d * 0.889 + front * 0.976,
        0.169,
        "ivory",
        2,
        d,
        0.858,
        10,
    )
    if elite:
        fang(
            k,
            f,
            centre - front * 0.69 + d * 2.813,
            centre - front * 1.485 + d * 3.165 + w * 0.421,
            0.188,
            "amber",
            6,
            d,
            0.931,
            10,
        )
# Resonance chambers behind the mouth, each with a separate flared ostium.
for i in range(3):
    s = i - 1
    d = V((0.47, s * 0.671, 1)).normalized()
    root = V((0.423, 0.411 * s, 3.576))
    p = root + d * (1.971 - 0.492 * abs(s))
    segment("spine1", root, p, 0.519, "pitch", 1, 0.77, n=14)
    hood("spine1", root, p, 0.552, 0.37, "mauve", front, 0.63, n=12)
    sucker("spine1", p, d, 0.531, "bone", 7, 16, 0, "vent")
for s, suffix in sides:
    y = side * s
    for j in range(3):
        q = V((1.77 - 0.512 * j, 0.643 * s, 3.361 - 0.107 * j))
        hood(
            "spine2",
            q,
            q - front * 1.33 + y * (1.312 - 0.201 * j) + up * (1.097 - 0.422 * j),
            0.468,
            0.297,
            "cobalt" if j % 2 else "ink",
            (up + y).normalized(),
            0.712,
            n=12,
        )
    # Opposed tuning spurs run under the throat.
    fang(
        "jaw",
        (3.057, 0.412 * s, 2.422),
        (4.631, 0.968 * s, 0.906),
        (5.808, 0.477 * s, 2.161),
        0.27,
        "shell",
        2,
        y,
        0.69,
        12,
    )
