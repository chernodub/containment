"""Gaits for the six-legged frames and the four-legged Bell. Articulate the loads separately from each support polygon.
All distances in the native bind frame. +X forward, -Y upright, +Z left. MIT.
"""

import math
from typing import NamedTuple
from enemy_heavy import FWD, UP, SIDE, lift_profile


class Step(NamedTuple):
    stride: float
    stance: float
    # Contact times for front R/L, middle R/L, and rear R/L.
    land: tuple
    # Lift of each pair. The legs can peel away from the floor at
    # different times while the pads share one forward speed.
    lift: tuple
    spread: float


CYCLES = {
    # Two reaching diagonal tripods, leading with a light stilt.
    "weaver": Step(11.84, 0.568, (0, 0.5, 0.458, 0.958, 0.926, 0.426), (2.12, 1.64, 1.28), 0.574),
    # Four contacts overlap under the organ. Footfalls roll back to front.
    "choir": Step(12.36, 0.712, (0.328, 0.828, 0.16, 0.66, 0, 0.5), (1.36, 1.61, 1.423), 0.377),
    # Larger, slower steps with a catch on the two rear feet.
    # The Bell has just two pairs, so its middle tracks carry no skin.
    "bell": Step(15.15, 0.611, (0, 0.5, 0.552, 0.052, 0.153, 0.653), (1.52, 1.76, 1.982), 0.324),
    # The gun rests over the hind pair. Avoid lifting both pads together.
    "mortar": Step(5.306, 0.762, (0.364, 0.864, 0.176, 0.676, 0, 0.5), (0.739, 0.428, 0.303), 0.209),
    # A low scuttle, with the planted hands taking the sideways roll.
    "quillback": Step(7.84, 0.558, (0.068, 0.568, 0.5, 0, 0.935, 0.435), (0.572, 0.746, 0.694), 0.348),
    # A probing forefoot reaches well before the supporting middle pair.
    "siren": Step(6.81, 0.649, (0, 0.5, 0.606, 0.106, 0.19, 0.69), (1.184, 0.672, 0.571), 0.213),
}


def offset(cycle, index, t):
    p = (t - cycle.land[index]) % 1
    x = cycle.stride * (0.5 * cycle.stance - p)
    if p <= cycle.stance:
        return FWD * x, True
    # Cubic return with matching velocity at both ends.
    u = (p - cycle.stance) / (1 - cycle.stance)
    x += cycle.stride * u * u * (3 - 2 * u)
    y = cycle.lift[index // 2] * lift_profile(u)
    z = (1 if index % 2 else -1) * cycle.spread * math.sin(math.pi * u) ** 2
    return FWD * x + UP * y + SIDE * z, False


def carry(a, t, targets):
    """Keep the contact patch in place as the upper body swings around it."""
    cycle = CYCLES[a.species]
    for leg in a.legs:
        delta, _ = offset(cycle, leg["index"], t)
        targets[leg["index"]] = leg["rest"] + delta

    w = math.tau * t
    claws = a.rest_claws()
    if a.species == "weaver":
        # Plant wide, then reach across the body and draw in the needle.
        pull = math.cos(w - 0.73)
        tuck = math.sin(w - 1.08)
        a.body(
            SIDE * (0.473 * pull) - UP * (0.62 + 0.187 * math.cos(2 * w - 0.671)),
            pitch=0.081,
            yaw=0.104 * tuck,
            roll=-0.065 * pull,
        )
        a.head(pitch=-0.074, yaw=-0.078 * tuck, roll=0.043 * pull, jaw=0.075, mandible=0.098)
        a.sac(pitch=0.093 * math.sin(2 * w - 1.11), yaw=-0.147 * math.sin(w - 2.14))
        for i, s in ((0, -1), (1, 1)):
            claws[i] += (
                FWD * (0.954 * s * tuck - 0.451)
                + UP * (1.46 + 0.593 * s * pull)
                + SIDE * (0.453 * tuck - 0.383 * s)
            )
        a.claws(claws, (0.18 + 0.13 * tuck, 0.18 - 0.13 * tuck))
    elif a.species == "choir":
        # A long intake through the beak. Pitch the pipes a fraction later
        # and carry their mass through the turn before the next breath.
        rise = math.cos(w - 1.148)
        swing = math.sin(w - 1.723)
        a.body(
            UP * (-0.211 + 0.317 * rise) + SIDE * (0.327 * swing),
            pitch=-0.052 * rise,
            roll=0.079 * swing,
            yaw=0.038 * rise,
        )
        a.sac(
            pitch=0.115 * math.sin(w - 1.734),
            yaw=-0.142 * math.sin(w - 2.61),
            squash=-0.027 * rise,
            tip=0.063 * swing,
        )
        a.head(
            pitch=0.074 * math.sin(w),
            roll=-0.048 * swing,
            jaw=0.114 + 0.081 * swing,
            mandible=0.061 + 0.048 * swing,
        )
        for i, s in ((0, -1), (1, 1)):
            claws[i] += UP * (0.992 + 0.388 * rise) + FWD * (0.432 * s * swing) - SIDE * (0.506 * s)
        a.claws(claws, (0.151, 0.151))
    else:
        # The bell recoils vertically twice per stride. The tuck under
        # each downbeat is smaller than the full pulse warning.
        drop = math.cos(2 * w - 1.094)
        rebound = math.sin(2 * w - 1.76)
        tilt = math.sin(w - 0.841)
        a.body(
            UP * (-0.138 - 0.579 * drop) + FWD * (0.173 * rebound), pitch=0.043 * rebound, roll=0.052 * tilt
        )
        a.head(pitch=-0.038 * rebound, jaw=0.092 - 0.043 * drop)
        a.sac(pitch=-0.052 * rebound, squash=0.038 * math.sin(2 * w - 0.31))
        for i, s in ((0, -1), (1, 1)):
            claws[i] += (
                UP * (0.886 - 0.377 * drop) + SIDE * s * (0.742 * rebound) + FWD * (0.321 * s * tilt)
            )
        a.claws(claws, (0.213 - 0.084 * drop, 0.213 - 0.084 * drop))


def scuttle(a, t):
    """The firing families walk on four legs and two long front hands.
    Guard their reach when the shell pitches or the sights change bearing."""
    cycle = CYCLES[a.species]
    for leg in a.limbs:
        # The armature's joint order is middle, rear and finally the hands.
        index = (leg["index"] + 2) % 6
        delta, planted = offset(cycle, index, t)
        if index < 2:
            delta -= FWD * (cycle.stride * cycle.stance * 0.112)
        if a.species == "quillback":
            delta += SIDE * leg["side"] * (0.332 if index < 2 else 0.178)
        a.targets[leg["name"]] = (leg["ground"] + delta, planted)

    w = math.tau * t
    if a.species == "mortar":
        # Shift the weight of the rigid whorl across planted hind legs.
        # The siphon stays level until the ballistic warning.
        roll = 0.087 * math.sin(w - 0.818)
        tip = 0.044 * math.sin(2 * w - 0.476)
        a.center_of_mass(
            0.126 * math.cos(2 * w), -0.296 + 0.094 * math.cos(2 * w - 0.637), -0.053 + tip, roll
        )
        a.rotate("neck", FWD, -0.87 * roll)
        a.rotate("neck", SIDE, 0.07 - tip)
        a.rotate("head", UP, 0.076 * math.sin(w - 2.057))
        a.mandibles(0.14 + 0.082 * math.cos(2 * w - 1.42))
    elif a.species == "quillback":
        # A courier's low alternating run. The rack pitches forward a little
        # on each plant and rolls back in time with the paired hands.
        drive = math.sin(2 * w - 1.1)
        shift = 0.092 * math.sin(w - 0.921)
        a.center_of_mass(
            0.162 * drive, -0.401 - 0.143 * math.cos(2 * w - 1.07), 0.108 + 0.046 * drive, shift
        )
        a.rotate("spine1", SIDE, -0.071 * math.sin(2 * w - 1.864))
        a.rotate("spine2", UP, 0.089 * math.cos(w - 1.33))
        a.rotate("neck", SIDE, -0.095)
        a.rotate("neck", FWD, -0.68 * shift)
        a.mandibles(0.11 + 0.075 * math.sin(2 * w))
    else:
        # Scan left and right with the horn. The chambers behind it
        # recoil in the opposite direction to keep the centre of mass low.
        aim = 0.214 * math.sin(w - 0.68)
        tip = 0.043 * math.sin(w - 1.222)
        a.center_of_mass(
            0.037 * math.cos(2 * w),
            0.026 + 0.131 * math.cos(2 * w - 0.706),
            -0.104 + tip,
            0.036 * math.cos(w),
        )
        a.rotate("bum", UP, -0.541 * aim)
        a.rotate("spine1", SIDE, 0.047)
        a.rotate("neck", UP, 0.654 * aim)
        a.rotate("head", UP, 0.346 * aim)
        a.rotate("neck", SIDE, 0.017 - tip)
        a.mandibles(0.117 + 0.087 * math.sin(w - 1.652))
