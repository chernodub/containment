"""Spitter. A pleated warning frill surrounds the pharynx. A cage of
successively shorter ivory ribs cradles a luminous posterior reservoir."""

from math import sin, cos
from kit import V, up, side, front, sides, elite, hinge, sweep, rib, hood, fang, hook, bulb
from anatomy import mouth
from hexapod import walk, spine

walk("jade" if not elite else "bronze", 1.046, splayed=True)
spine()
colour = "amber" if elite else "lichen"
reservoir = sweep(
    "bum",
    [
        (0.341, 0, 3.349, 0.646, 0.579),
        (-0.31, 0, 3.407, 1.027, 1.212),
        (-1.333, 0, 3.437, 1.527, 1.528),
        (-2.436, 0, 3.436, 1.368, 1.39),
        (-3.377, 0, 3.46, 0.771, 0.762),
        (-3.747, 0, 3.52, 0.083, 0.061),
    ],
    "acid",
    7,
    up,
    26,
    3,
    0.18,
    0.16,
    0.88,
)
for i in range(5):
    q = 0.719 + 0.739 * i
    p = reservoir(q, 0)
    hood(
        "bum",
        p - front * 0.071 - up * 0.292,
        p - front * 1.351 + up * (0.513 - 0.092 * i),
        0.957 - 0.062 * i,
        0.434,
        "jade" if i % 2 else "slate",
        arch=0.69,
        n=14,
    )
    for s, suffix in sides:
        y = s * side
        arc = [reservoir(q + 0.037 * j, -s * (0.171 + 0.083 * j)) for j in range(11)]
        arc.extend(
            [
                arc[-1] - up * 0.408 - front * 0.119 - y * 0.082,
                arc[-1] - up * 1.084 - front * 0.347 - y * 0.313,
            ]
        )
        rib("bum", arc, 0.163, "bone", 6, y, 9)
        if elite:
            hook(
                "bum",
                6,
                arc[4],
                arc[6] + y * 0.433 + up * 0.613,
                arc[6] + y * 0.729 + up * 0.473 - front * 0.775,
                0.166,
                "shell",
                9,
            )
if elite:
    # Paired rear reservoirs taper to a pair of dry lips surrounding the
    # main sac. Keep an open notch between the two horn-shaped lobes.
    for s, suffix in sides:
        y = side * s
        lobe = sweep(
            "bum",
            [
                (-0.77, 0.67 * s, 3.32, 0.37, 0.45),
                (-1.84, 1.38 * s, 3.54, 0.61, 0.69),
                (-2.67, 1.68 * s, 3.79, 0.65, 0.76),
                (-3.82, 1.81 * s, 4.19, 0.47, 0.59),
                (-4.65, 2.23 * s, 4.51, 0.19, 0.28),
                (-5.21, 2.62 * s, 4.59, 0.015, 0.022),
            ],
            "acid",
            7,
            (up + y * 0.39).normalized(),
            16,
            2,
            0.14,
            0.08,
        )
        for k in range(4):
            q = 1.22 + 0.672 * k
            a = lobe(q, 0)
            rib(
                "bum",
                [lobe(q + 0.045 * j, -0.97 + 0.19 * j) for j in range(11)],
                0.127 - 0.014 * k,
                "bronze",
                6,
                y,
                8,
            )
            hood(
                "bum",
                a + front * 0.35 - up * 0.19,
                a - front * 0.91 + y * 0.23 + up * 0.17,
                0.43 - 0.069 * k,
                0.23,
                "jade",
                up,
                0.37,
                6,
                12,
            )
        fang(
            "bum",
            lobe(3.08, 0.23),
            lobe(4.08, 0.24) + up * 0.14,
            (-5.41, 2.71 * s, 4.79),
            0.252,
            "ivory",
            6,
            up,
            n=10,
        )
for i, b in enumerate(["spine", "spine1", "spine2"]):
    x = 0.421 + i * 0.725
    hood(
        b,
        (x + 0.589, 0, 3.544),
        (x - 0.738, 0, 4.282),
        1.153 - i * 0.139,
        0.517,
        "bronze" if elite else "jade",
        up,
        0.661,
        n=14,
    )
bulb("neck", (2.233, 0, 2.733), (0.899, 0.956, 0.962), "acid", 7, 18)
brow = sweep(
    "head",
    [
        (1.836, 0, 3.492, 0.264, 0.316),
        (2.263, 0, 3.542, 0.776, 0.521),
        (2.919, 0, 3.424, 0.928, 0.612),
        (3.451, 0, 3.253, 0.741, 0.496),
        (3.882, 0, 3.021, 0.544, 0.351),
        (4.211, 0, 2.794, 0.145, 0.116),
    ],
    "shell",
    2,
    up,
    22,
    3,
    0.439,
    0.132,
)
rib("head", [brow(0.312 + 0.326 * i, 0) for i in range(15)], 0.11, "jade", 2)
hood("jaw", (2.703, 0, 2.551), (4.028, 0, 2.11), 0.687, 0.312, "slate", -up, 0.43, 2)
mouth("head", "jaw", (3.811, 0, 2.571), 0.715, 7)
bulb("jaw", (3.817, 0, 2.477), (0.237, 0.339, 0.157), "acid", 7, 12)
for s, suffix in sides:
    y = side * s
    # Fold the complete fan into its natural pleats, then splay the outer
    # struts around individual pivots. A dark ochre vein divides each leaf.
    fan = hinge("frond" + suffix, "neck", (2.43, 0.507 * s, 3.18), (0, 0, -s), 3, 5, 27, -4, 0.09)
    for i in range(7):
        a = -0.669 + i * 0.337
        d = y * cos(a) + up * sin(a)
        # The lower lappet folds back above the wrist. The three cheeks
        # open beyond the abdomen, especially on the adult's serrated fan.
        r = (
            [2.23, 3.54, 4.76, 4.24, 4.33, 3.19, 2.77]
            if elite
            else [1.85, 2.46, 3.10, 3.18, 2.88, 2.35, 2.23]
        )[i]
        base = V((2.72, 0, 3.169)) + d * 0.452
        end = V((1.399 + 0.312 * sin(a), 0, 3.196)) + d * r
        g = (front + d * 0.34).normalized()
        leaf = hood(
            fan, base, end, max(0.52, 0.202 * r), 0.191, "web" if elite else "acid", g, 0.671, 7, 14
        )
        if elite and i in (1, 2, 3, 4, 5):
            # Two ribs in each broad leaf. The darker lower lip rolls back
            # into the crease so that the tissue catches light in strips.
            rib(fan, [leaf(1.13 + 0.28 * j, -0.58 * s) for j in range(13)], 0.079, "claw", 6, g, 7)
        rib(
            fan,
            [leaf(0.027 + 0.44 * j, 0.261 * s) for j in range(12)],
            0.081,
            "bronze" if i % 2 else "jade",
            6,
            g,
            7,
        )
        hook(
            fan,
            6,
            leaf(2, 0),
            leaf(4, 0) + g * 0.154,
            end + d * (0.65 if elite and i in (2, 4) else 0.39) - front * 0.282,
            0.139,
            "ivory" if i % 2 else colour,
            8,
        )
    hood(
        "head",
        (3.971, 0.392 * s, 2.918),
        (2.05, 1.138 * s, 3.697),
        0.42,
        0.352,
        colour,
        (up + y).normalized(),
        0.552,
        2,
    )
    rib("head", [brow(0.535 + 0.369 * i, 0.692 * s) for i in range(12)], 0.103, "slate", 2)
    hook(
        "jaw",
        2,
        (3.24, 0.388 * s, 2.229),
        (3.642, 1.046 * s, 2.144),
        (4.244, 0.534 * s, 2.883),
        0.181,
        "ivory",
        10,
    )
    fang(
        "head",
        (3.544, 0.487 * s, 3.028),
        (4.119, 0.747 * s, 2.632),
        (3.913, 0.515 * s, 2.314),
        0.141,
        "ivory",
        2,
        y,
        n=10,
    )
