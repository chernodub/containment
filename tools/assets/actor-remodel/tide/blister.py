"""Blister. Nine lobed septa hold a pressurised orange bladder. Each corbel
uncurls about its own tangential axis to expose the luminous fissures."""

from math import cos, sin, pi
from kit import V, up, side, front, sides, elite, hinge, sweep, rib, hood, fang, hook, bulb, sucker
from anatomy import mouth
from tarsi import legs

legs("bronze", thickness=0.91, stance=1.19, rear=0.06, blades=False)
bulb("chest", (0.05, 0, 0.473), (0.53, 0.471, 0.266), "pitch", 1, 16)
# Keep the petal bases around a solid fused abdominal wall. A slightly
# flattened dome looks round in plan and still leaves air beneath the belly.
centre = V((-0.094, 0, 0.731))
sweep(
    "chest",
    [
        (-0.094, 0, 0.271, 0.11, 0.11),
        (-0.094, 0, 0.434, 0.456, 0.483),
        (-0.094, 0, 0.729, 0.532, 0.54),
        (-0.094, 0, 0.998, 0.47, 0.451),
        (-0.094, 0, 1.204, 0.316, 0.329),
        (-0.094, 0, 1.278, 0.121, 0.149),
    ],
    "yolk",
    7,
    front,
    26,
    3,
    0.04,
    0.021,
    0.99,
)
for i in range(9):
    a = 2 * pi * (i + 0.5) / 9
    d = front * cos(a) + side * sin(a)
    w = up.cross(d)
    f = centre + d * 0.354 - up * 0.238
    k = hinge("sepal" + str(i), "chest", f, w, 3.8, 5.5, 58, 42, i * 0.023)
    r = 0.053 * cos(4 * a)
    book = [
        (f - d * 0.134, 0.103, 0.08),
        (centre + d * 0.49 - up * 0.064, 0.182, 0.129),
        (centre + d * 0.531 + up * 0.112, 0.179, 0.119),
        (centre + d * 0.487 + up * 0.31, 0.148, 0.108),
        (centre + d * 0.29 + up * (0.52 + r), 0.106, 0.054),
    ]
    outer = sweep(
        k, [(*p, q, u) for p, q, u in book], "carmine" if i % 3 == 1 else "bronze", 6, d, 14, 2, 0.48, 0.12
    )
    rib(k, [outer(0.51 + 0.39 * j, 0.02) for j in range(9)], 0.041, "pitch", 6, d)
    rib(k, [outer(1.11 + 0.42 * j, 0.77) for j in range(7)], 0.027, "bone", 6, d)
    # A radial barb is already visible in a closed bud. At full spread
    # every barb points out. No untelegraphed spikes grow on release.
    p = centre + d * 0.532 + up * 0.145
    fang(
        k,
        p,
        p + d * 0.317 + up * 0.16,
        p + d * (0.367 + r) + up * (0.326 + r),
        0.101,
        "ivory",
        6,
        d,
        0.82,
        10,
    )
    if elite:
        # On the second molt three gas sacs herniate through the shutters.
        # Each follows the existing hinge and clears the floor at full bloom.
        if i % 3 == 1:
            pod = sweep(
                k,
                [
                    (*(p - d * 0.216 - up * 0.127), 0.108, 0.073),
                    (*(p + d * 0.036 + w * 0.021), 0.197, 0.242),
                    (*(p + d * 0.245 + w * 0.058 + up * 0.179), 0.276, 0.292),
                    (*(p + d * 0.411 + w * 0.047 + up * 0.308), 0.228, 0.24),
                    (*(p + d * 0.532 + up * 0.421), 0.045, 0.067),
                ],
                "carmine",
                7,
                (up + d * 0.47).normalized(),
                16,
                2,
                0.167,
                0.08,
            )
            for u in (-0.83, -0.27, 0.56):
                rib(
                    k,
                    [pod(0.361 + 0.274 * j, u) for j in range(14)],
                    0.031,
                    "bronze" if u < 0 else "gum",
                    6,
                    up,
                    7,
                )
            bulb(k, p + d * 0.512 + up * 0.397, (0.059, 0.086, 0.092), "furnace", 7, 10, d)
        # Split outer rays for the larger thorn-crown.
        hook(
            k,
            6,
            p - w * 0.072,
            p + d * 0.326 - w * 0.182 + up * 0.036,
            p + d * 0.452 - w * 0.347 + up * 0.222,
            0.084,
            "bone",
            9,
        )
    # Compression sacs seated BETWEEN the mobile shields.
    d = front * cos(a + pi / 9) + side * sin(a + pi / 9)
    hood(
        "chest",
        centre + d * 0.36 - up * 0.11,
        centre + d * 0.382 + up * 0.428,
        0.122,
        0.151,
        "furnace",
        d,
        0.34,
        7,
        12,
    )

sucker("chest", centre + up * 0.553, up, 0.274, "gum", 7, 26, 0, "furnace")
bulb("chest", centre + up * 0.576, (0.11, 0.139, 0.138), "pollen", 7, 14, up)
for i in range(6):
    a = 2 * pi * i / 6
    d = front * cos(a) + side * sin(a)
    q = centre + d * 0.164 + up * 0.495
    hook(
        "chest",
        7,
        q,
        q + d * 0.187 + up * 0.193,
        q + d * 0.037 + up * (0.323 if elite else 0.178),
        0.074,
        "pitch" if not elite else "shell",
        9,
    )
# Small underslung head faces forward. The large bladder owns the silhouette.
mouth("chest", "chest", (0.667, 0, 0.414), 0.209, 5)
hood("chest", (0.739, 0, 0.524), (0.309, 0, 0.608), 0.224, 0.106, "slate", arch=0.44, n=16, region=2)
for s, suffix in sides:
    y = side * s
    hook(
        "chest",
        2,
        (0.414, 0.236 * s, 0.479),
        (0.769, 0.41 * s, 0.354),
        (0.806, 0.148 * s, 0.417),
        0.086,
        "shell",
    )
    hood("chest", (0.27, 0.296 * s, 0.441), (0.645, 0.23 * s, 0.517), 0.114, 0.089, "pitch", y, 0.36, 2, 12)
