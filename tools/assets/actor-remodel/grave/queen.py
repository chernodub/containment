"""The legacy Queen has a wide, low walking crown and an exposed heart."""

from anatomy import V, bulb, front, hook, loft, mouth, scale, seam, segment, side, up

bulb("chest", (0.23, 0, 2.944), (2.667, 1.971, 1.635), "hide", 1, 22)
bulb("tail", (-2.328, 0, 2.998), (1.485, 1.553, 1.271), "sac", 7, 20)
for j in range(5):
    x = 1.746 - j * 0.864
    h = 4.319 - 0.086 * j
    scale(
        "chest" if j < 3 else "tail",
        (x, 0, h - 0.391),
        (x - 1.6, 0, h + 0.164),
        1.366,
        0.541,
        up,
        0.417,
        "bronze",
    )
loft(
    "head",
    2,
    "shell",
    [
        (1.18, 0, 3.825, 0.624, 0.472),
        (1.942, 0, 3.935, 1.432, 0.764),
        (2.611, 0, 3.838, 1.537, 0.912),
        (3.22, 0, 3.696, 1.258, 0.713),
        (3.99, 0, 3.591, 0.727, 0.43),
        (4.39, 0, 3.234, 0.252, 0.232),
    ],
    24,
    up,
    0.82,
    0.22,
    front,
)
bulb("jaw", (3.515, 0, 2.401), (0.984, 0.968, 0.431), "ink", 2, 18)
mouth("head", "jaw", (3.834, 0, 2.887), 1.066, 7)
bulb("chest", (2.426, 0, 2.169), (0.512, 1.076, 0.851), "furnace", 7, 18)
for s, suffix in [(-1, ".r"), (1, ".l")]:
    y = side * s
    for j in range(4):
        hook(
            "head",
            6,
            (2.869 - j * 0.238, 0.751 * s, 4.027 - j * 0.151),
            (1.934 - j * 0.592, (1.646 + 0.35 * j) * s, 4.283),
            (1.364 - j * 0.773, (1.77 + 0.499 * j) * s, 5.656 - 0.271 * j),
            0.427,
            "ivory" if j % 2 == 0 else "bronze",
            14,
        )
        seam(
            "chest",
            [
                (2.564, 0.211 * s, 1.674 + 0.251 * j),
                (2.613, 0.814 * s, 1.768 + 0.271 * j),
                (1.251, 1.664 * s, 2.362 + 0.39 * j),
            ],
            0.143,
            "claw",
        )
    hook("jaw", 2, (3.113, 0.728 * s, 2.235), (4.717, 1.832 * s, 2.014), (4.941, 0.83 * s, 3.463), 0.342)
    for end, pts in [
        ("back", [(-1.521, 0.92, 2.829), (-1.321, 1.845, 2.131), (-2.931, 2.052, 0.61), (-2.593, 2.11, 0.055)]),
        ("front", [(0.67, 1.26, 3.533), (0.831, 2.49, 2.545), (2.22, 3.091, 0.848), (3.355, 3.413, 0.48)]),
    ]:
        a, b, c, d = [V((x, y * s, z)) for x, y, z in pts]
        u, l = "leg." + end + suffix, "foot." + end + suffix
        segment(u, a, b, 1.114, "hide", n=16)
        segment(l, b, c, 0.749, "hide", tip=0.704, n=14)
        scale(l, c + up * 0.253, b + 0.31 * up, 0.917, 0.519, (y + front).normalized(), 0.414, "ink")
        bulb(l, c, (0.704, 0.651, 0.536), "slate", 5)
        for i in (-1, 0, 1):
            hook(
                l,
                5,
                c + y * 0.33 * i,
                c.lerp(d, 0.66) + front * 0.523 + y * 0.512 * i,
                d + y * 0.619 * i,
                0.271,
                "ivory",
            )
        for j in range(3):
            scale(
                u,
                a + up * 0.281 - front * 0.336 * j,
                b + up * (1.412 - j * 0.229) - front * 0.847 * j,
                0.899,
                0.411,
                (y + up).normalized(),
                0.478,
                "ink",
            )
