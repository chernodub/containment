"""Viper. A continuous weight-painted spine runs all the way from a low
sliding S to the raised neck. The dorsal fan is folded until a strike."""

from math import atan2, cos, degrees, floor, hypot, radians, sin, tau
from kit import V, up, side, front, sides, elite, hinge, sweep, rib, hood, fang, hook, ease
from anatomy import mouth

colour = "tide" if elite else "lichen"
spine = [
    (0.7, 0, 2.185, 0.184, 0.174),
    (0.536, 0, 1.975, 0.239, 0.237),
    (0.307, 0, 1.713, 0.303, 0.266),
    (-0.109, 0.021, 1.457, 0.34, 0.323),
    (-0.319, 0.096, 1.169, 0.375, 0.327),
    (-0.274, 0.201, 0.801, 0.394, 0.364),
    (0.024, 0.358, 0.497, 0.412, 0.357),
    (0.106, 0.401, 0.349, 0.385, 0.339),
    (-0.227, 0.476, 0.32, 0.335, 0.329),
    (-0.785, 0.265, 0.279, 0.304, 0.286),
    (-1.107, -0.253, 0.258, 0.28, 0.234),
    (-1.521, -0.525, 0.216, 0.259, 0.203),
    (-1.966, -0.423, 0.159, 0.189, 0.154),
    (-2.234, -0.048, 0.19, 0.146, 0.119),
    (-2.309, 0.386, 0.283, 0.091, 0.092),
    (-2.623, 0.739, 0.44, 0.023, 0.039),
]
# An anchored, articulated fork. The borrowed stalker bank translates its
# torso through a full leap. This animal keeps a continuous coil on the deck.
# Bend over one complete wavelength from the throat to the rattle. The
# leading point slides sideways, and the head turns only a fraction of
# the tail angle so the eyes stay on the marine.
wavelength = 3.74
swing = 0.72
k = tau / wavelength
# Project the travelling curve onto the direction of travel (mean cosine
# of the tangent). Cycle distance is measured in armature units.
advance = wavelength * (1 - swing**2 / 4 + swing**4 / 64)
weave = dict(axis=(0, 1, 0), radius=(swing - swing**3 / 8) / k, advance=advance)
axis = hinge("vertebra", "origin", (0.006, 0.347, 0.324), (0, 0, 1), 2, 8, 4, -2, 0.09, slide=weave)
# Wind the elevated trunk to either side without rotating the planted
# coil. The atlas countersteers the snout until the neck straightens.
sway = hinge("sway", axis, (0, 0.301, 0.469), (0, 0, 1), 4, 3, 0, 0, 0.136, sway=36)
pelvis = hinge("girdle", sway, (0, 0.301, 0.469), (0, 1, 0), 2, 4, -22, 56, 0.19)
trunk = hinge("chord", pelvis, (-0.302, 0.152, 1.016), (0, 1, 0), 2, 6, 6, -9, 0.346)
neck = hinge("nape", trunk, (0.276, 0, 1.694), (0, 1, 0), 4, 5, -8, -5, 0.39)
atlas = hinge("atlas", neck, (0.481, 0.0, 1.953), (0, 0, 1), -5, -4, 0, 0, 0.193, sway=-41)
skull = hinge("headCrest", atlas, (0.704, 0, 2.185), (0, 1, 0), 2, 4, 6, -48, 0.512)
bite = hinge("jawLatch", skull, (0.827, 0, 2.017), (0, 1, 0), 3, 4, 29, -5, 0.62)
# Solve a travelling bend along the actual curve. For each segment, turn
# the tangent towards the next position of the head. Subtract the upstream
# harmonic so a local hinge never repeats the parent's yaw. Store the
# result as a single sine and a constant trim per segment.
joints = [skull, neck, trunk, trunk, pelvis, pelvis, axis, axis]
markers = ("coil", "bend", "whip", "keel", "rattle", "tip", "barb")
rest, previous = 0.0, radians(8) * complex(cos(tau * 0.09), -sin(tau * 0.09))
distance = 0.0
for n, name in enumerate(markers):
    j = n + 8
    pt = V(spine[j][:3])
    link = pt - V(spine[j + 1][:3])
    length = hypot(link.x, link.y)
    tangent = atan2(link.y, link.x)
    phase = k * (distance + length * 0.5)
    amplitude = swing * complex(cos(phase), -sin(phase))
    wave = amplitude - previous
    previous = amplitude
    distance += length
    # Retain part of the S in the running pose. At rest or just before
    # a strike the whole animal settles back to the original coil.
    bias = -0.79 * tangent
    trim, rest = degrees(bias - rest), bias
    idle = (4, 2, 6, 3, 5, 6, 9)[n]
    load = (-13, -3, 11, 6, -8, -9, 3)[n]
    snap = (12, -3, -15, -7, 9, 13, -6)[n]
    joint = hinge(
        name,
        joints[-1],
        pt,
        (0, 0, 1),
        idle,
        degrees(abs(wave)),
        load,
        snap,
        -atan2(wave.imag, wave.real) / tau,
        trim=trim,
    )
    joints.append(joint)
joints.append(joints[-1])
end = joints[-1]


def flex(p, t, u):
    x = t * (len(joints) - 1)
    # Centre the blend on the pivot so each flexible cross-section
    # shares the motion of the vertebra immediately ahead and behind.
    if x > 7:
        x -= 0.5 * ease(x - 7)
    lo = floor(x)
    a = joints[lo]
    b = joints[min(lo + 1, len(joints) - 1)]
    f = ease(x - lo)
    return {a: 1 - f, b: f} if a != b else {a: 1}


snake = sweep(flex, spine, "jade" if elite else "pitch", 1, front, 26, 4, 0.063, 0.029, 0.93)
for j in range(1, len(spine) - 1):
    p = V(spine[j][:3])
    r = spine[j][3]
    b = joints[j]
    # Ventral scutes wrap around the sternal bend and under the coil.
    if j <= 5:
        g = (front - up * (0.16 * j)).normalized()
        hood(
            b,
            p + g * r * 0.61 + up * 0.243,
            p + g * r * 0.97 - up * 0.362,
            r * 0.78,
            r * 0.27,
            "shell",
            g,
            0.27,
            1,
            14,
        )
        for s in (-1, 1):
            guide = (side * s - front * 0.26).normalized()
            hood(
                b,
                p + guide * 0.53 * r + up * 0.27,
                p + guide * r - up * 0.292,
                r * 0.88,
                r * 0.39,
                colour,
                guide,
                0.42,
                1,
                12,
            )
    if j >= 6:
        v = V(spine[j + 1][:3]) - V(spine[j - 1][:3])
        v.z = 0
        v.normalize()
        g = up.cross(v)
        cap = hood(
            b,
            p - v * 0.319 + up * (r * 0.61),
            p + v * 0.412 + up * (r * 0.71),
            r * 1.036,
            r * 0.339,
            colour if j % 3 != 0 else "bone",
            up,
            0.37,
            6,
            14,
        )
        rib(b, [cap(0.56 + 0.351 * k, 0) for k in range(12)], r * 0.097, "slate")
        for s in (-1, 1):
            hook(
                b,
                6,
                p + g * s * r * 0.59,
                p + g * s * r * 1.14 + up * 0.141,
                p + g * s * r * 0.9 + v * 0.289,
                r * 0.236,
                "bronze",
                7,
            )
fang(end, (-2.248, 0.231, 0.251), (-2.479, 0.826, 0.324), (-2.933, 0.9, 0.721), 0.129, "ivory", 6)
# Skull, expandable cheeks, hinge jaw and a split sensory tongue.
sweep(
    skull,
    [
        (0.33, 0, 2.31, 0.119, 0.122),
        (0.573, 0, 2.344, 0.333, 0.244),
        (0.836, 0, 2.292, 0.404, 0.22),
        (1.108, 0, 2.195, 0.299, 0.142),
        (1.331, 0, 2.094, 0.211, 0.116),
        (1.386, 0, 2.061, 0.144, 0.069),
    ],
    colour,
    2,
    up,
    22,
    3,
    0.44,
    0.12,
)
mouth(skull, bite, (1.121, 0, 1.956), 0.312, 7)
hood(bite, (0.711, 0, 1.968), (1.338, 0, 1.772), 0.233, 0.13, "slate", -up, 0.43, 2)
tongue = hinge("fork", bite, (0.911, 0, 1.89), (0, -1, 0), 7, 13, -13, 15, 0.063, 2.6, retract=0.876)
rib(tongue, [(0.943, 0, 1.876), (1.23, 0, 1.841), (1.448, 0, 1.779), (1.619, 0, 1.718)], 0.046, "gum", 2)
for s, suffix in sides:
    y = side * s
    # A cantilevered hood with inset alternating chevrons, no paired eyes.
    k = hinge("hood" + suffix, trunk, (0.423, 0.158 * s, 1.715), (0.4 * s, 0, -s), 3, 7, -24, 8, 0.087)
    d = (up + front * 0.68).normalized()
    leaf = sweep(
        k,
        [
            (0.412, 0.116 * s, 1.801, 0.253, 0.194),
            (0.305, 0.356 * s, 1.902, 0.562, 0.209),
            (0.062, 0.631 * s, 1.971, 0.556, 0.181),
            (-0.281, 0.88 * s, 2.053, 0.438, 0.116),
            (-0.676, 1.007 * s, 2.223, 0.281, 0.079),
            (-1.016, 1.006 * s, 2.414, 0.021, 0.017),
        ],
        colour,
        6,
        d,
        22,
        3,
        0.27,
        0.15,
    )
    for i in range(4):
        t = 0.77 + i * 0.802
        rib(
            k,
            [leaf(t + 0.089 * m, s * (-0.83 + 0.214 * m)) for m in range(9)],
            0.068 - i * 0.008,
            "pitch" if i % 2 == 0 else "ivory",
            6,
            d,
        )
    rib(k, [leaf(0.6 + 0.31 * i, -0.91 * s) for i in range(14)], 0.04, "pollen", 7, d)
    hood(
        skull,
        (1.244, 0.159 * s, 2.114),
        (0.141, 0.417 * s, 2.505),
        0.151,
        0.123,
        "pitch",
        (y + up).normalized(),
        0.91,
        2,
    )
    fang(
        skull,
        (1.026, 0.155 * s, 2.101),
        (1.442, 0.35 * s, 1.926),
        (1.369, 0.219 * s, 1.461),
        0.114,
        "ivory",
        2,
        y,
        0.87,
        12,
    )
    fang(
        tongue,
        (1.461, 0, 1.783),
        (1.699, 0.063 * s, 1.68),
        (1.892, 0.213 * s, 1.724),
        0.034,
        "gill",
        2,
        up,
        0.73,
        8,
    )
    if elite:
        for i in range(3):
            p = leaf(1.63 + i * 0.87, s * 0.721)
            fang(
                k,
                p,
                p - front * 0.796 + up * 0.2 + y * 0.36,
                p - front * 0.901 + y * 0.645 + up * (0.514 + 0.119 * i),
                0.111,
                "shell",
                6,
                y,
                0.92,
                10,
            )
