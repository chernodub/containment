"""Gooseneck barnacle. Five opposed hinged lips fold around a fleshy siphon."""

from math import cos, pi, sin

from anatomy import V, bulb, hook, loft, scale, seam, up

loft(
    "socket_floor",
    1,
    "hide",
    [
        (0, 0, 0.001, 0.27, 0.25),
        (0, 0, 0.022, 0.456, 0.433),
        (0, 0, 0.07, 0.364, 0.326),
        (0, 0, 0.121, 0.22, 0.209),
    ],
    30,
    V((1, 0, 0)),
    0.94,
    axial=up,
)
bulb("siphon", (0, 0, 0.153), (0.106, 0.176, 0.173), "sac", 7, 18, up)
for i in range(5):
    bone = f"valve_{i}"
    a = 2 * pi * i / 5
    radial = V((cos(a), sin(a), 0))
    tangent = up.cross(radial)

    def pt(r, h, offset=0):
        return radial * r + up * h + tangent * offset

    # The valve is a single convex outer leaflet over a crimson inner lip.
    for tissue, delta, span in [("gum", -0.061, 0.90), ("shell", 0, 0.949)]:
        rows = [
            (*pt(r + delta, h), w * span, d)
            for r, h, w, d in [
                (0.225, 0.053, 0.101, 0.054),
                (0.278, 0.164, 0.196, 0.081),
                (0.301, 0.308, 0.22, 0.087),
                (0.274, 0.481, 0.197, 0.082),
                (0.202, 0.592, 0.142, 0.054),
                (0.119, 0.674, 0.082, 0.041),
                (0.046, 0.711, 0.024, 0.021),
            ]
        ]
        loft(bone, 6, tissue, rows, 16, radial, 0.86, 0.021, up)
    scale(bone, pt(0.346, 0.078), pt(0.322, 0.51), 0.204, 0.082, radial, 0.096, "ink")
    hook(bone, 6, pt(0.244, 0.523), pt(0.119, 0.782), pt(0.029, 0.847), 0.061, "claw")
    for s in (-1, 1):
        seam(
            bone,
            [
                pt(0.401, 0.221, 0.065 * s),
                pt(0.417, 0.389, 0.072 * s),
                pt(0.318, 0.543, 0.089 * s),
                pt(0.184, 0.671, 0.059 * s),
            ],
            0.022,
            "sac",
            7,
        )
    seam(
        bone,
        [pt(0.37, 0.198), pt(0.402, 0.312), pt(0.369, 0.473), pt(0.275, 0.586), pt(0.147, 0.675)],
        0.021,
        "bone",
    )
    for s in (-1, 1):
        hook(
            bone,
            2,
            pt(0.131, 0.517, 0.077 * s),
            pt(0.055, 0.561, 0.039 * s),
            pt(0.024, 0.627, 0.019 * s),
            0.029,
            "ivory",
        )
        seam(
            "socket_floor",
            [
                pt(0.135, 0.076),
                pt(0.341, 0.065, 0.044 * s),
                pt(0.446, 0.03, 0.107 * s),
                pt(0.515, 0.015, 0.136 * s),
            ],
            0.033,
            "gum",
        )
    hook(bone, 6, pt(0.284, 0.098), pt(0.496, 0.196), pt(0.388, 0.371), 0.062, "claw")
