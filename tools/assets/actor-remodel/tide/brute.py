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
        h = [1.792, 2.073, 1.938, 1.441, 0.976][i]
        w = [2.479, 2.518, 2.208, 1.932, 1.477][i]
        shingle = sweep(
            b,
            [
                (*(p + front * 0.37 - up * 0.642), 0.469, 0.364),
                (*(p + y * 0.373), 0.997, 0.631),
                (*(p + y * (w * 0.464) - front * 0.691 + up * 0.438 * h), 1.147, 0.731),
                (*(p + y * (w * 0.731) - front * 1.13 + up * 0.742 * h), 1.028, 0.621),
                (*(p + y * (w * 0.931) - front * 1.611 + up * 0.919 * h), 0.619, 0.323),
                (*(p + y * w - front * 2.347 + up * h), 0.077, 0.041),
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
            p - front * 1.744 + y * (w * 0.864) + up * (h + 0.637),
            0.403,
            "claw",
            6,
            y,
            0.71,
            12,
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


def arm_guard(s, upper, fore, hand, region):
    y = side * s
    if elite and s < 0:
        hammer(upper, fore, hand, region)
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
    else:
        collar(s, suffix)
    arm_guard(s, upper, fore, hand, region)

finish()
