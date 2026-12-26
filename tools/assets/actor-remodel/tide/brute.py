"""Bonecrusher, Siegebreaker and Graveback.

The younger pair have a pale forked collar and carry the weight at the
wrists. On Graveback the collar has grown over the spine. Only the leading
edge of its ram vents light, directly beneath the two converging vaults."""

from kit import V, up, front, side, hinge, sweep, hood, rib, fang, hook, rank, elite
from strider import trunk, rear, forelimb, palm, arms
from grave.brute import knuckles, hammer, finish

boss = rank == "boss"
trunk(1.11 if boss else 1.03, 1.121 if boss else 0.663, 0.216)


def vault(s, suffix):
    y = side * s
    # The mantle is supported by the chest, independently of the forelimbs.
    # Bury both roots well inside the back in the fully extended pose.
    for i, (x, z) in enumerate(
        [(1.236, 5.392), (0.271, 5.717), (-0.704, 5.619), (-1.62, 5.066), (-2.39, 4.369)]
    ):
        p = V((x, 0.274 * s, z))
        b = hinge(
            "mantle" + str(i) + suffix,
            "chest",
            p - up * 0.46,
            (-s, 0.27, 0),
            1.13,
            1.97,
            11.3,
            -4.76,
            i * 0.075,
        )
        h = [1.341, 1.826, 1.943, 1.289, 0.871][i]
        w = [5.084, 4.161, 2.92, 1.932, 1.477][i]
        # The leading pair opens like two heavy wedges. Spread the
        # tips on load to expose the furnace without hiding the head.
        sweepback = [2.274, 3.281, 3.491, 3.172, 2.61][i]
        shingle = sweep(
            b,
            [
                (*(p + front * 0.37 - up * 0.642), 0.469, 0.364),
                (*(p + y * 0.373), 0.997, 0.631),
                (*(p + y * (w * 0.464) - front * 0.691 + up * 0.438 * h), 1.147, 0.731),
                (*(p + y * (w * 0.731) - front * (0.448 * sweepback) + up * 0.742 * h), 0.956, 0.493),
                (*(p + y * (w * 0.911) - front * (0.716 * sweepback) + up * 0.896 * h), 0.476, 0.249),
                (*(p + y * (w * 1.1) - front * sweepback + up * h * 1.136), 0.077, 0.041),
            ],
            "slate" if i % 2 else "pitch",
            6,
            (up + y * 0.871).normalized(),
            20,
            3,
            0.779,
            0.154,
            0.753,
        )
        # Horn sheath follows the load-bearing rib to its tip, leaving the
        # cutting faces dark. Two thinner mineral steps show scale from above.
        rib(b, [shingle(0.061 + 0.241 * j, 0) for j in range(21)], 0.189, "bronze", 6, y, 9)
        for edge in (-1, 1):
            rib(b, [shingle(0.28 + 0.33 * j, 0.718 * edge) for j in range(14)], 0.071, "shell", 6, y, 7)
        fang(
            b,
            p - front * 0.63 + y * 0.941 + up * 0.679,
            p - front * 0.75 + y * 1.329 + up * h * 0.867,
            p - front * (0.853 * sweepback) + y * (w * 0.864) + up * (h + 0.637),
            0.403,
            "claw",
            6,
            y,
            0.71,
            12,
        )


def keel():
    # A third, taller vault locks the dorsal shingles together. The
    # pale seam continues the line of the brow over a black cutting edge.
    prow = sweep(
        "chest",
        [
            (1.486, 0, 4.821, 0.63, 0.34),
            (1.765, 0, 5.689, 1.346, 0.677),
            (1.47, 0, 6.647, 1.672, 0.817),
            (0.756, 0, 7.656, 1.334, 0.811),
            (-0.328, 0, 8.41, 0.959, 0.712),
            (-1.932, 0, 8.764, 0.473, 0.414),
            (-3.421, 0, 8.536, 0.05, 0.036),
        ],
        "pitch",
        6,
        front,
        22,
        3,
        0.70,
        0.153,
        0.764,
    )
    rib("chest", [prow(i * 0.215 + 0.138, 0) for i in range(28)], 0.176, "ivory", 6, side, 10)
    for s in (-1, 1):
        for i in range(2):
            u = s * (0.47 + 0.304 * i)
            rib(
                "chest",
                [prow(0.6 + i * 0.29 + j * 0.228, u) for j in range(21)],
                0.097,
                "bronze",
                6,
                side,
                8,
            )
        fang(
            "chest",
            (1.273, 1.03 * s, 5.541),
            (1.783, 2.216 * s, 7.958),
            (-1.018, 2.731 * s, 8.512),
            0.693,
            "claw",
            6,
            up,
            0.893,
            16,
        )


def visor(s, suffix):
    # A pair of pitted load-bearing cheeks rises out of the blind brow.
    # Their ends open out behind the impact face while the mandible drops.
    # The runner in the middle stays exposed and remains the leading light.
    y = side * s
    cheek = hinge(
        "brow" + suffix, "head", (3.733, 0.494 * s, 4.782), (-s, 0, 0), 0.931, 1.36, 10.1, -3.1, 0.06
    )
    g = (front + up * 0.703).normalized()
    sweep(
        cheek,
        [
            (3.628, 0.198 * s, 4.709, 0.27, 0.16),
            (3.538, 0.722 * s, 4.84, 0.602, 0.32),
            (3.396, 1.421 * s, 4.73, 0.715, 0.389),
            (3.042, 2.009 * s, 4.713, 0.548, 0.351),
            (2.745, 2.445 * s, 4.922, 0.445, 0.274),
            (2.017, 2.528 * s, 5.257, 0.266, 0.161),
            (1.131, 2.369 * s, 6.091, 0.037, 0.027),
        ],
        "slate",
        2,
        g,
        18,
        3,
        0.608,
        0.18,
        0.68,
    )
    # Three tapering ridges transfer the load from the jaw to the crown.
    # Each is rooted in the dark guard. The outer left splint has lost its tip.
    for i, (x, y0, width) in enumerate(
        [(4.116, 0.514, 0.404), (3.884, 1.127, 0.381), (3.58, 1.668, 0.318)]
    ):
        p = V((x, s * y0, 4.742 - 0.058 * i))
        outer = 1 if i == 2 and s > 0 else 0
        splint = sweep(
            cheek,
            [
                (*(p - front * 1.742 + y * 0.52 + up * (0.667 + 0.052 * i)), width * 0.39, 0.153),
                (*(p - front * 1.16 + y * 0.281 + up * 0.862), width * 0.803, 0.225),
                (*(p - front * 0.532 + y * 0.128 + up * (0.617 + i * 0.018)), width * 1.121, 0.31),
                (*(p - front * 0.087 + up * 0.204), width * 0.934, 0.251),
                (*(p + front * 0.025 - y * 0.083 - up * 0.219), width * 0.683, 0.19),
                (
                    *(p - front * 0.067 - y * 0.137 - up * (0.504 - 0.071 * outer)),
                    width * (0.417 + outer * 0.2),
                    0.125,
                ),
                (
                    *(p - front * 0.011 - y * 0.064 - up * (0.699 + 0.09 * i - 0.364 * outer)),
                    width * (0.056 + outer * 0.38),
                    0.024 + outer * 0.051,
                ),
            ],
            "shell" if i != 1 else "bone",
            2,
            up,
            14,
            3,
            0.467,
            0.171,
            0.739,
        )
        rib(cheek, [splint(0.313 + 0.318 * j, 0.53 * s) for j in range(16)], 0.066, "claw", 2, up, 7)
    # Keratin thins towards uneven mineral edges on a worn ram.
    fang(
        cheek,
        (2.686, 1.03 * s, 4.909),
        (3.616, 1.36 * s, 5.881),
        (2.171, 1.47 * s, 6.626),
        0.553,
        "ivory",
        2,
        up,
        0.748,
        14,
    )
    ridge = sweep(
        cheek,
        [
            (2.28, 0.61 * s, 4.14, 0.16, 0.183),
            (2.707, 1.167 * s, 4.098, 0.481, 0.366),
            (3.355, 1.51 * s, 4.147, 0.476, 0.458),
            (3.92, 1.687 * s, 4.211, 0.46, 0.342),
            (4.248, 1.815 * s, 4.381, 0.37, 0.183),
            (4.376, 1.819 * s, 4.719, 0.137, 0.067),
        ],
        "pitch",
        2,
        up,
        16,
        3,
        0.519,
        0.171,
        0.765,
    )
    rib(cheek, [ridge(0.34 + 0.312 * i, -s * 0.613) for i in range(15)], 0.097, "bronze", 2, up, 8)
    fang(
        cheek,
        (2.671, 1.319 * s, 4.16),
        (3.561, 2.028 * s, 3.236),
        (4.382, 1.629 * s, 3.952),
        0.336,
        "ivory",
        2,
        y,
        0.751,
        14,
    )


def collar(s, suffix):
    # Three descending ribs cradle the neck. Each ends in a recurved ivory
    # hook above bare muscle, a broken chevron when seen from overhead.
    y = side * s
    p = V((1.179, 0.637 * s, 4.681))
    b = hinge("mantle.collar" + suffix, "chest", p, (s, 0, 0), 1.617, 2.871, 12, -7, 0.14)
    for i in range(3):
        q = p - front * i * 0.859 - up * 0.446 * i
        vane = sweep(
            b,
            [
                (*(q + front * 0.243 - up * 0.51), 0.264, 0.351),
                (*(q + y * 0.496), 0.619, 0.479),
                (*(q + y * 0.98 - front * 0.377 + up * 0.382), 0.546, 0.476),
                (*(q + y * 1.313 - front * 0.969 + up * 0.726), 0.377, 0.378),
                (*(q + y * 1.276 - front * 1.669 + up * 1.018), 0.146, 0.217),
                (*(q + y * 0.988 - front * 2.061 + up * 1.361), 0.021, 0.029),
            ],
            "bronze" if elite else "shell",
            6,
            (up + y * 0.69).normalized(),
            17,
            2,
            0.56,
            0.117,
        )
        rib(b, [vane(0.118 + 0.358 * j, -0.49 * s) for j in range(14)], 0.104, "slate")
        hook(
            b,
            6,
            q + y * 0.37,
            q + y * 0.741 - front * 0.32 + up * 0.781,
            q + y * 0.511 - front * 1.734 + up * 1.096,
            0.338,
            "claw",
            10,
        )


def breaker(upper, fore):
    # The collar breaks away with the right shoulder, independently of
    # the hammer and the arm underneath. Keep each rib on that shell.
    region = 6
    # A single broad pry bar grows out of the collar on the hammer side.
    # It runs back over the elbow, exposing the long edge to the deck camera.
    flange = sweep(
        upper,
        [
            (1.01, -1.89, 4.32, 0.42, 0.29),
            (0.84, -2.61, 4.79, 0.94, 0.61),
            (0.37, -3.39, 5.25, 1.14, 0.718),
            (-0.32, -4.32, 5.72, 0.918, 0.629),
            (-1.239, -5.012, 6.08, 0.674, 0.582),
            (-2.03, -5.21, 6.67, 0.355, 0.413),
            (-2.69, -5.13, 7.44, 0.086, 0.117),
            (-2.84, -5.08, 7.61, 0.011, 0.014),
        ],
        "bronze",
        region,
        (up + front * 0.51).normalized(),
        20,
        3,
        0.371,
        0.181,
        0.722,
    )
    # Graduated fossil rings wrap around the outside. A pale chisel edge
    # remains when the oldest material on the shoulder has spalled away.
    for j in range(6):
        q = 0.98 + j * 0.733
        rib(
            upper,
            [flange(q + 0.021 * i, -0.98 + 0.149 * i) for i in range(14)],
            0.158 - 0.011 * j,
            "shell" if j % 2 else "slate",
            region,
            up,
            8,
        )
    rib(upper, [flange(0.64 + j * 0.287, 0.842) for j in range(21)], 0.165, "claw", region, up, 11)
    rib(upper, [flange(0.51 + j * 0.304, -0.779) for j in range(20)], 0.089, "pitch", region, up, 8)
    fang(
        upper,
        flange(3.84, 0.591) - up * 0.31,
        (-2.024, -5.431, 6.24),
        (-2.899, -5.26, 7.683),
        0.359,
        "ivory",
        region,
        up,
        0.72,
        12,
    )
    # Smaller teeth lead the eye from the elbow to the end of the bar.
    for j in range(2):
        a = V((0.467 - j * 0.754, -2.511, 4.05 - j * 0.47))
        end = a - front * (2.661 - j * 0.376) - side * (2.311 - 0.318 * j) + up * (1.231 - j * 0.21)
        fin = hood(
            upper,
            a,
            end,
            1.086 - j * 0.219,
            0.579 - 0.116 * j,
            "slate",
            (up - side).normalized(),
            0.83,
            region,
            16,
        )
        rib(upper, [fin(0.23 + 0.295 * i, 0.23) for i in range(16)], 0.093, "knuckle", region, up, 8)
    # Open space between the shoulder and outer edge of the arm.
    hood(
        fore,
        (1.451, -3.26, 2.14),
        (-0.85, -4.89, 3.98),
        0.893,
        0.425,
        "bronze",
        (front - side + up).normalized(),
        0.673,
        region,
        16,
    )


def arm_guard(s, upper, fore, hand, region):
    y = side * s
    if elite and s < 0:
        hammer(upper, fore, hand, region)
        breaker(upper, fore)
        # One chisel, worn through in steps. Overlapping reinforcements
        # run from the top of the wedge down to a single continuous lip.
        for j in (-1, 0, 1):
            cy = -3.1 + 0.632 * j
            inset = 0.062 * abs(j)
            sweep(
                hand,
                [
                    (1.824, cy, 2.537, 0.154, 0.18),
                    (2.481, cy, 2.497 - inset, 0.331, 0.273),
                    (2.981 - inset, cy, 2.168, 0.327, 0.235),
                    (3.3 - inset, cy, 1.725 + 0.115 * j, 0.279, 0.163),
                    (3.383 - inset, cy, 1.448 + 0.121 * j, 0.091, 0.112),
                ],
                "bronze" if j else "slate",
                region,
                up,
                12,
                2,
                0.56,
            )
        sweep(
            hand,
            [
                (3.188, -4.108, 1.015, 0.078, 0.069),
                (3.35, -3.854, 1.151, 0.327, 0.186),
                (3.396, -3.32, 1.139, 0.306, 0.194),
                (3.366, -2.943, 1.083, 0.272, 0.197),
                (3.382, -2.51, 1.117, 0.311, 0.166),
                (3.161, -2.119, 1.132, 0.166, 0.092),
            ],
            "knuckle",
            region,
            front,
            14,
            2,
            0.62,
            0.137,
            0.55,
        )
        return
    if boss:
        palm(hand, s, region, "claw", 1.148)
    else:
        knuckles(s, hand, region)
    for i in range(3 if boss else 2):
        q = V((1.369 - 0.563 * i, 1.734 * s, 4.171 - 0.293 * i))
        tip = q - front * (1.983 + 0.239 * i) + y * (2.697 if boss else 2.094) + up * (1.19 - 0.26 * i)
        plate = hood(
            upper,
            q,
            tip,
            1.241 - 0.143 * i,
            0.706 - 0.06 * i,
            "slate" if boss or i else "bronze" if elite else "shell",
            (up + y * 0.932).normalized(),
            0.643,
            n=18,
        )
        rib(
            upper,
            [plate(0.24 + 0.32 * j, 0) for j in range(15)],
            0.167,
            "bronze" if boss else "claw",
            6,
            y,
            8,
        )
        if not boss and not i:
            # One long scratch crosses two raised lips. Preserve the broad
            # enamel plane between them even on the distance skin.
            for j in (-1, 1):
                rib(
                    upper,
                    [plate(0.721 + 0.292 * k, j * (0.59 + 0.097 * (k / 11))) for k in range(12)],
                    0.079,
                    "claw",
                    6,
                    y,
                    8,
                )
            for k in range(3):
                q = plate(1.919 + 0.711 * k, -s * 0.456)
                fang(
                    upper,
                    q - y * 0.219,
                    q + y * 0.328 + up * 0.253,
                    q + y * 0.394 - front * 0.347 + up * 0.431,
                    0.169,
                    "claw",
                    6,
                    y,
                    n=9,
                )
        if boss:
            fang(
                upper,
                q + y * 0.633,
                q + y * 2.392 + up * 1.671,
                tip - front * 0.373 + y * 0.663 + up * 0.432,
                0.472,
                "bone",
                6,
                y,
                n=12,
            )
    # A ridged elbow and exposed tendons leave a red channel to each finger.
    p = V((1.923, 3.257 * s, 1.396))
    for j in range(3):
        q = p - front * (0.478 * j) + up * (0.54 * j)
        hood(
            fore,
            q - y * 0.581,
            q + y * 0.841 - front * 1.212 + up * 0.924,
            0.694 - 0.07 * j,
            0.384,
            "pitch" if boss or j % 2 else "crest",
            (up * 0.69 + front * 0.43 + y).normalized(),
            0.706,
            region,
            14,
        )
    fang(
        fore,
        (0.471, 3.263 * s, 2.684),
        (-0.611, 4.098 * s, 3.471),
        (-1.763, 4.199 * s, 3.641),
        0.374,
        "ivory",
        region,
        y,
        n=12,
    )
    if boss:
        for i in (-1, 0, 1):
            q = V((2.989, (2.931 + 0.69 * i) * s, 1.337))
            fang(
                hand,
                q - front * 0.746,
                q + up * 0.268,
                q + front * 0.767 - up * 0.552,
                0.336,
                "ivory",
                region,
                y,
                0.697,
                12,
            )


for i, (x, z) in enumerate(
    [(1.062, 5.318), (0.166, 5.322), (-0.831, 5.104), (-1.728, 4.697), (-2.536, 4.194)]
):
    z += 0.461 if boss else 0
    b = "chest" if i < 4 else "tail"
    hood(
        b,
        (x + 0.368, 0, z - 0.692),
        (x - 1.446, 0, z + 0.461),
        1.166 - i * 0.073,
        0.586,
        "bronze" if elite else "pitch",
        up,
        0.83,
        n=16,
    )
for s, suffix in arms:
    rear(s, suffix, 1.113 if boss else 1.032, "slate")
    upper, fore, hand, region = forelimb(s, suffix, 1.191 if boss else 1.057)
    if boss:
        vault(s, suffix)
        visor(s, suffix)
    else:
        collar(s, suffix)
    arm_guard(s, upper, fore, hand, region)

if boss:
    keel()
finish()
