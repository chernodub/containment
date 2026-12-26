"""Smashing mantis shrimp. Two bulbous impact clubs undercut at the wrist.
The sacrificial shoulder cuticle covers a bank of red, distended gills."""

from math import sin, cos
from kit import V, up, side, front, elite, sweep, hood, fang, bulb, hinge, rib
from strider import cheeks, arms, trunk, rear, forelimb

trunk(0.883, 0.316, 0.257)
colour = "amber" if elite else "carmine"
# The long tail makes a counterweight to the two pneumatic striking clubs.
sweep(
    "tail",
    [
        (-2.01, 0, 2.966, 1.167, 0.914),
        (-2.896, 0, 2.816, 1.086, 0.874),
        (-3.799, 0, 2.612, 0.764, 0.586),
        (-4.938, 0, 2.373, 0.371, 0.211),
    ],
    "hide",
    1,
    n=18,
    keel=0.191,
)
for i in range(6):
    x = -0.817 - 0.591 * i
    z = [4.847, 4.522, 4.193, 3.713, 3.351, 2.998][i]
    b = "tail" if i > 1 else "chest"
    hood(
        b,
        (x + 0.341, 0, z - 0.479),
        (x - 1.081, 0, z + 0.191),
        1.376 - 0.119 * i,
        0.371,
        colour if i % 2 else "pitch",
        up,
        0.791,
        n=14,
    )
if elite:
    # Paired uropods flatten on the backswing. Their broad outer scoops
    # counterbalance the clubs when both fists come off the ground.
    for s, suffix in arms:
        y = s * side
        root = V((-3.291, 0.31 * s, 2.699))
        fin = hinge("fan" + suffix, "tail", root, (0, -0.644, s * 0.637), 5, 12, -16, 19, 0.23)
        wing = sweep(
            fin,
            [
                (*root, 0.339, 0.342),
                (-4.084, 1.043 * s, 2.986, 0.681, 0.488),
                (-4.801, 2.107 * s, 3.376, 0.994, 0.417),
                (-5.691, 2.714 * s, 3.838, 1.136, 0.343),
                (-6.623, 2.887 * s, 4.373, 0.825, 0.248),
                (-7.074, 2.541 * s, 4.978, 0.192, 0.12),
                (-7.149, 2.164 * s, 5.282, 0.021, 0.023),
            ],
            "tide",
            6,
            up,
            16,
            2,
            0.271,
            0.111,
        )
        for u in (-0.81, -0.24, 0.49, 0.855):
            rib(
                fin,
                [wing(0.441 + i * 0.344, u) for i in range(16)],
                0.093 if u > 0 else 0.128,
                "bone" if u > 0.6 else "bronze",
                6,
                up,
                8,
            )
        hood(fin, root, (-6.486, 0.939 * s, 4.123), 0.786, 0.431, "amber", up, 0.83, 6, 14)

bulb("head", (2.224, 0, 4.013), (1.121, 0.873, 0.951), "hide", 2)
cheeks((3.074, 0, 3.739), 0.87, colour)
# The animal feeds through a squid-like two-part beak. Each cusp
# overlaps the other jaw instead of carrying a row of exposed teeth.
bulb("head", (2.911, 0, 3.682), (0.571, 0.763, 0.749), "throat", 2, 14)
for upper in (True, False):
    owner = "head" if upper else "jaw"
    sign = 1 if upper else -1
    sweep(
        owner,
        [
            (1.686, 0, 4.027 + 0.291 * sign, 0.514, 0.457),
            (2.326, 0, 3.921 + 0.493 * sign, 0.766, 0.382),
            (3.071, 0, 3.681 + 0.586 * sign, 0.659, 0.349),
            (3.533 + 0.09 * sign, 0, 3.611 + 0.397 * sign, 0.436, 0.247),
            (3.779 + 0.09 * sign, 0, 3.589 + 0.129 * sign, 0.239, 0.168),
            (3.652 + 0.059 * sign, 0, 3.549 - 0.198 * sign, 0.036, 0.034),
        ],
        "pitch" if upper else "bronze",
        2,
        up * sign,
        18,
        3,
        0.52,
        0.064,
        0.713,
    )
crest = hood("head", (3.677, 0, 4.128), (1.087, 0, 4.858), 0.776, 0.376, colour, up, 0.531, 2, 18)
rib("head", [crest(0.09 + 0.33 * j, 0) for j in range(15)], 0.123, "bone", 2)
for s, suffix in arms:
    rear(s, suffix, 0.93, "pitch")
    y = side * s
    upper, fore, hand, region = forelimb(s, suffix, 1.012)
    # Club-bearing mantis shrimp have independently scanning eyes. The
    # pair dips behind the cheeks in the windup, then snaps forwards.
    stalk = hinge(
        "ocular" + suffix,
        "head",
        (2.171, 0.433 * s, 4.121),
        (0.154 * s, 1, 0.46 * s),
        5,
        7,
        -15,
        11,
        0.17 + 0.069 * s,
        0.69 + 0.13 * s,
    )
    sweep(
        stalk,
        [
            (2.049, 0.324 * s, 4.078, 0.174, 0.19),
            (2.496, 0.694 * s, 4.244, 0.312, 0.329),
            (2.866, 0.902 * s, 4.456, 0.277, 0.261),
            (3.271, 0.997 * s, 4.681, 0.209, 0.191),
        ],
        "slate",
        2,
        up,
        12,
        2,
        0.119,
    )
    origin = V((3.213, 1.015 * s, 4.679))
    axis = (up + y * 0.236 - front * 0.31).normalized()
    bulb(stalk, origin, (0.592, 0.446, 0.423), "cornea", 2, 18, axis)
    for j in (-1, 1):
        # Paired calcified brows flank the wide, exposed transverse band.
        brow = origin + axis * 0.377 * j
        bulb(stalk, brow - front * 0.087, (0.274, 0.434, 0.414), "tide" if j > 0 else "pitch", 2, 16, axis)
    rib(
        stalk,
        [
            origin + axis * 0.139 + front * (0.436 * cos(i * 0.266)) + y * (0.441 * sin(i * 0.266))
            for i in range(-5, 9)
        ],
        0.043,
        "pearl",
        2,
        axis,
        7,
    )
    hood(
        "head",
        (2.397, 0.681 * s, 4.477),
        (1.284, 1.713 * s, 5.336),
        0.499,
        0.313,
        "tide",
        (y + up).normalized(),
        0.842,
        2,
        14,
    )

    # A pair of jointed maxillipeds pulls the prey into the black beak.
    feeder = hinge(
        "maxilla" + suffix, "jaw", (2.246, 0.436 * s, 3.154), (0.22 * s, -0.013, s), 3.7, 6, 24, -14, 0.13
    )
    curve = sweep(
        feeder,
        [
            (2.112, 0.321 * s, 3.283, 0.21, 0.23),
            (2.609, 0.832 * s, 3.156, 0.309, 0.295),
            (3.114, 1.126 * s, 3.134, 0.304, 0.317),
            (3.569, 1.142 * s, 3.287, 0.34, 0.211),
            (4.063, 0.946 * s, 3.664, 0.237, 0.136),
            (4.247, 0.392 * s, 3.86, 0.049, 0.043),
        ],
        "bone",
        2,
        y,
        13,
        3,
        0.47,
        0.133,
        0.76,
    )
    rib(feeder, [curve(0.583 + 0.359 * i, 0) for i in range(11)], 0.127, colour, 2, y)
    for i in range(3):
        q = curve(2.38 + 0.436 * i, -0.909 * s) - 0.061 * y
        fang(
            feeder,
            q,
            q - y * 0.356 + up * 0.248,
            q - y * (0.537 - 0.084 * i) + up * 0.37 - front * 0.126,
            0.133,
            "ivory",
            2,
            y,
            n=8,
        )
    fang(
        "jaw",
        (2.473, 0.36 * s, 3.272),
        (3.202, 0.682 * s, 2.664),
        (3.972, 0.413 * s, 3.317),
        0.192,
        "tide",
        2,
        y,
        n=10,
    )
    fang(
        "tail",
        (-3.611, 0.411 * s, 2.569),
        (-4.811, 1.373 * s, 2.586),
        (-5.267, 1.562 * s, 3.297),
        0.41,
        "bone",
        1,
        up,
        n=10,
    )
    for i in range(4):
        p = V((1.118 - 0.446 * i, 1.482 * s, 4.043 - 0.036 * i))
        hood(
            upper,
            p + y * 0.184,
            p + y * 1.35 + up * 0.813 - front * 0.413,
            0.398,
            0.321,
            "furnace" if i % 2 else "gum",
            up,
            0.739,
            7,
            12,
        )
        hood(
            upper,
            p - front * 0.071,
            p + up * 1.441 + y * 1.762 - front * 0.476,
            0.396,
            0.364,
            "pitch" if i % 2 else colour,
            (up + y).normalized(),
            0.821,
            n=14,
        )
    hood(
        "chest",
        (1.2, 0.23 * s, 4.683),
        (-1.782, 0.628 * s, 5.878),
        0.674,
        0.404,
        colour,
        (up + y * 0.39).normalized(),
        0.871,
        n=16,
    )
    # A saddle over the radioulnar flexor houses a set of peacock-coloured
    # spring lamellae. Their overlap changes as the humerus comes forward.
    hood(
        fore,
        (1.916, 2.873 * s, 1.532),
        (-0.593, 3.491 * s, 3.491),
        1.091,
        0.592,
        "tide",
        (front + y + up).normalized(),
        0.837,
        region,
        16,
    )
    for i in range(3):
        q = V((1.082 - 0.411 * i, 3.393 * s, 2.172 + 0.364 * i))
        hood(
            fore,
            q,
            q + y * 0.769 - front * 0.732 + up * 0.652,
            0.464,
            0.338,
            "cobalt" if i % 2 else "slate",
            y,
            0.617,
            region,
            12,
        )
    # Impact cap. A broad, almost flat sole plants at the retained plane.
    c = V((2.663, 2.914 * s, 1.766))
    sweep(
        hand,
        [
            (1.063, 2.911 * s, 1.623, 0.391, 0.394),
            (1.741, 2.941 * s, 1.791, 0.981, 0.956),
            (2.491, 2.968 * s, 1.807, 1.338, 1.121),
            (3.041, 2.998 * s, 1.816, 1.292, 1.093),
            (3.488, 2.997 * s, 1.904, 0.963, 0.826),
            (3.861, 2.932 * s, 1.919, 0.214, 0.234),
        ],
        "maul",
        region,
        up,
        22,
        3,
        0.43,
        0.117,
        0.782,
    )
    # Three grinding teeth meet at a raised cusp. Shorter side teeth
    # continue the cap past the seam and leave a groove down either side.
    for j in (-1, 0, 1):
        reach = 3.91 - 0.27 * abs(j)
        dz = -0.12 * abs(j)
        mid = s * (2.976 + 0.571 * j)
        rows = []
        for x, z, width, depth in [
            (-0.75, 2.719, 0.131, 0.161),
            (-0.305, 2.447, 0.228, 0.284),
            (-0.089, 2.067, 0.316, 0.271),
            (-0.097, 1.736, 0.32, 0.261),
            (-0.261, 1.397, 0.257, 0.263),
            (-0.765, 1.178, 0.172, 0.147),
        ]:
            rows.append((reach + x, mid + s * (z - 1.885) * 0.074, z + dz, width, depth))
        sweep(hand, rows, "knuckle" if j else "bone", region, front, 14, 2, 0.317, 0.081, 0.687)
    for i in range(7):
        a = -0.04 + i * 0.449
        d = y * cos(a) + up * sin(a)
        p = c + d * 1.377
        hood(
            hand,
            p - front * 0.968 - d * 0.387,
            p + front * 0.986 - d * 0.326,
            0.341,
            0.241,
            colour if i % 2 else "knuckle",
            d,
            0.672,
            region,
            12,
        )
    fang(
        hand,
        c + y * 0.382 + up * 0.602,
        c + y * 0.866 + up * 1.834,
        c + y * 1.104 - front * 0.691 + up * 2.091,
        0.369,
        "ivory",
        region,
        y,
        0.83,
        12,
    )
    if elite:
        # A bony recurved collar seats the lateral edge in the club.
        # Run the seam back towards its own elbow.
        fin = sweep(
            hand,
            [
                (*(c + front * 0.278 + y * 0.779 + up * 0.199), 0.52, 0.419),
                (*(c + front * 0.126 + y * 1.171 + up * 0.367), 0.672, 0.631),
                (*(c - front * 0.168 + y * 1.836 + up * 0.828), 0.686, 0.627),
                (*(c - front * 0.984 + y * 2.347 + up * 1.517), 0.551, 0.423),
                (*(c - front * 1.725 + y * 2.719 + up * 2.412), 0.261, 0.184),
                (*(c - front * 2.614 + y * 2.612 + up * 2.893), 0.027, 0.049),
            ],
            "knuckle",
            region,
            (y + up).normalized(),
            14,
            2,
            0.62,
            0.173,
        )
        for i in range(3):
            rib(
                hand,
                [fin(1.47 + 0.873 * i + 0.029 * j, -0.97 + 0.19 * j) for j in range(11)],
                0.089,
                "shell",
                region,
                up,
                8,
            )
        # Lateral blades make each club visibly forked in plan.
        fang(
            hand,
            c + y * 0.764,
            c + y * 2.098 + up * 0.711 - front * 0.349,
            c + y * 2.592 + up * 1.493 - front * 1.017,
            0.406,
            "bone",
            region,
            up,
            n=12,
        )
        fang(
            upper,
            (0.591, 2.371 * s, 4.421),
            (0.718, 3.241 * s, 5.713),
            (-0.975, 4.123 * s, 6.278),
            0.393,
            "amber",
            6,
            y,
            n=12,
        )
