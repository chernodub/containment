"""Hunter locomotion in the M10 armature frame (+X forward, -Y up). MIT."""

import math
from enemy_heavy import FWD, UP, SIDE, Keys
from enemy_light import K, bump


STRIDE = {"harrier": 7.68, "reaper": 4.36}


def cycle(p, stride, stance, lift, peak, tuck):
    # The tip keeps ground speed through both boundaries of its stance.
    # It comes back under the thigh before reaching for the next landing.
    half = stance * stride * 0.5
    if p < stance:
        return half - stride * p, 0, True
    u = (p - stance) / (1 - stance)
    dy = lift * bump(u, peak) ** 1.43
    speed = -stride * (1 - stance)
    x = K(u, [(0, -half, speed), (0.26, -tuck * half), (0.86, 1.16 * half, "f"), (1, half, speed)])
    return x, dy, False


def bound(a, t):
    """The forefeet catch the landing. The hind pair follows under the
    breast for a push into two wingbeats, timed in BroodHinges.advance."""
    wave = math.tau * t
    height = Keys(
        (0, -0.035),
        (0.134, -0.285, "f"),
        (0.306, -0.136),
        (0.486, 0.378),
        (0.655, 0.641, "f"),
        (0.86, 0.338),
        (1, -0.035),
        loop=1,
    )(t)
    pitch = 0.187 * math.cos(wave + 0.29)
    roll = 0.064 * math.cos(wave - 1.09)
    a.move(a.center, UP * height + FWD * (0.086 * math.sin(wave)))
    a.rotate(a.center, SIDE, pitch)
    a.rotate(a.center, FWD, roll)
    a.rotate("neck_lo", SIDE, -0.84 * pitch)
    a.rotate("neck_hi", FWD, -0.79 * roll)
    # Lift the abdomen before the legs compress. Its trailing sting is
    # a counterweight, never a fifth foot under the landing stroke.
    a.rotate("big_butt", SIDE, 0.122 + 0.124 * math.cos(wave - 1.668))
    a.rotate("mid_butt", SIDE, -0.114 * math.cos(wave - 1.904))
    a.rotate("mid_butt", UP, 0.083 * math.sin(wave - 1.414))
    a.mandibles(0.132 + 0.097 * math.sin(wave - 2.64))
    # Fold the catch basket beneath the jaw during suspension. The
    # contrasting open reach belongs exclusively to the attack warning.
    reach = math.cos(wave - 0.849)
    for s, suffix in ((1, "L"), (-1, "R")):
        wrist = -FWD * (0.18 + 0.24 * reach) + SIDE * s * (0.62 + 0.09 * reach) - UP * (0.59 + 0.17 * reach)
        a.hands(suffix, wrist, s * (0.19 + 0.16 * reach), -0.33 + 0.261 * reach, -0.61 * s, 0.84)
    targets = {}
    for limb in a.limbs:
        front = limb["index"] < 2
        s = limb["side"]
        p = (t - (0.0 if front else 0.166) - 0.029 * s) % 1
        x, h, planted = cycle(
            p,
            STRIDE["harrier"],
            0.267 if front else 0.279,
            1.34 if front else 1.53,
            0.512 if front else 0.411,
            0.872,
        )
        toe = limb["ground"]
        shift = (limb["hip"].x - toe.x) * 0.423
        tuck = 0.276 if front else 0.351
        target = toe + FWD * (shift + x) + UP * h - SIDE * s * tuck * h
        targets[limb["name"]] = (target, planted)
    a.finish(targets)


def prowl(a, t):
    """Keep weight on the cutting side for longer. Let the body crab
    around the claw, with the head and the light arm counterbalancing."""
    wave = math.tau * t
    load = math.cos(wave - 1.15)
    roll = 0.046 + 0.071 * load
    side = -0.173 + 0.089 * math.sin(wave - 0.52)
    drop = 0.172 + 0.089 * math.cos(2 * wave - 1.05) + 0.057 * load
    a.move(a.center, -UP * drop + SIDE * (0.093 * load))
    a.rotate(a.center, UP, side)
    a.rotate(a.center, FWD, roll)
    a.rotate(a.center, SIDE, 0.047 * math.cos(2 * wave - 1.462))
    a.rotate("neck_lo", UP, -0.644 * side)
    a.rotate("neck_hi", FWD, -0.772 * roll)
    a.rotate("big_butt", UP, -0.131 * math.sin(wave - 0.557))
    a.rotate("mid_butt", SIDE, 0.093 * math.sin(2 * wave - 0.621))
    a.mandibles(0.121 + 0.089 * math.cos(2 * wave - 2.393))
    swing = math.sin(wave - 1.323)
    a.hands(
        "L",
        FWD * (0.208 + 0.17 * swing) + SIDE * (0.997 + 0.088 * load) + UP * (0.233 + 0.133 * load),
        0.142 - 0.086 * load,
        0.103 + 0.11 * swing,
        -0.301 + 0.098 * swing,
        0.824,
    )
    a.hands(
        "R",
        FWD * (-0.316 - 0.261 * swing) - SIDE * (0.585 - 0.067 * load) - UP * (0.124 + 0.113 * load),
        -0.451 - 0.103 * load,
        -0.166 - 0.112 * swing,
        -0.16,
        0.661,
    )
    targets = {}
    for limb in a.limbs:
        i, s = limb["index"], limb["side"]
        p = (t - (0.528, 0, 0.083, 0.598)[i]) % 1
        x, h, planted = cycle(
            p, STRIDE["reaper"], 0.567 if s > 0 else 0.516, 0.326 if s > 0 else 0.428, 0.442, 0.536
        )
        toe = limb["ground"]
        shift = (limb["hip"].x - toe.x) * 0.294 + s * 0.088
        target = toe + FWD * (x + shift) + UP * h + SIDE * s * (0.126 + 0.24 * h)
        targets[limb["name"]] = (target, planted)
    a.finish(targets)
