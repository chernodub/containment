"""A planted hook and four-beat gallop for the horned striker. MIT."""

import math

from mathutils import Quaternion

from heavy import HeavyAttack
from enemy_heavy import FWD, UP, SIDE, Keys, damped, minjerk, step


class GoreRam(HeavyAttack):
    # Frames 0..38 are compressed into the native warning. The brow reaches
    # the target on frame 38. The last seven frames hook the target upward.
    w, s, hit, r = 32, 13, 6, 37
    period = 60
    stride = 16.4

    def head(self, pitch, jaw, yaw=0.0, roll=0.0):
        self.face(pitch=pitch, yaw=yaw, roll=roll, jaw=jaw)
        # Protect the teeth, including the low recurved outer pair. Lift at
        # the neck, leaving the full weight of the animal on its shoulders.
        for _ in range(6):
            low = min(
                skin.height(joint, self.m[joint] @ self.rest[joint].inverted_safe())
                for joint in ("jaw", "head")
                for skin in self.skin.values()
            )
            if low > 0.305:
                break
            self.turn("neck", SIDE, -min(0.09, (0.317 - low) / 3.3))

    def strike(self, action, frame, boss):
        w, k = self.w, self.w + self.s
        f = frame + {"windup": 0, "strike": w, "recovery": k}[action.rsplit("-", 1)[-1]]
        contact, end = w + self.hit, k + self.r
        reach = 3.48 if "-elite-" in action else 5.10
        gather = Keys((0, 0.0), (9, 0.42), (23, 0.85), (w - 4, 1.0, "f"), (contact, 0.0, "x"), (end, 0.0))(
            f
        )
        advance = Keys(
            (0, 0.0),
            (w - 7, 0.0, "f"),
            (w, 0.26),
            (contact, 1.0, "x"),
            (k, 0.96),
            (k + 8, 0.83),
            (k + 26, 0.15),
            (end, 0.0),
        )(f)
        toss = Keys(
            (0, 0.0),
            (contact - 1, 0.0, "f"),
            (k, 0.93),
            (k + 3, 1.0, "f"),
            (k + 13, 0.43),
            (k + 21, -0.12),
            (end, 0.0),
        )(f)
        recoil = damped(f, contact, 5.5, 13.0, 0.056) * (1 - minjerk((f - k) / self.r))
        self.trunk(
            -0.56 * gather + reach * advance,
            -0.66 * gather - 0.37 * advance + 0.65 * toss,
            pitch=0.13 * gather + 0.14 * advance - 0.29 * toss + recoil,
            roll=0.10 * gather - 0.076 * toss,
            yaw=-0.061 * gather + 0.034 * toss,
        )
        self.head(
            0.123 * gather + 0.139 * advance - 0.35 * toss - recoil,
            0.052 * gather + 0.16 * toss,
            yaw=0.08 * gather - 0.16 * toss,
            roll=-0.063 * gather,
        )
        self.push_off(f, reach, 0.35)
        for i in range(2):
            s = 2 * i - 1
            rest = self.sole["arm", i]
            brace = rest - FWD * (0.63 - 0.23 * i) + SIDE * s * 0.51
            catch = rest + FWD * (reach + 0.26 - 0.42 * i) + SIDE * s * 0.16
            pad = step(f, 3 + 9 * i, 9, rest, brace, 0.41)
            start = w - 5 + i * 3
            if f >= start:
                pad = step(f, start, 12, brace, catch, 0.60, SIDE * s * 0.31)
            if f >= k + 7 + 11 * i:
                pad = step(f, k + 7 + 11 * i, 14, catch, rest, 0.42)
            self.goals["arm", i] = pad
            self.pad_rot[i] = Quaternion(UP, s * (gather * 0.26 + toss * 0.14))

    def paw(self, action, f, boss):
        # Paw twice with the leading hoof. Leave the opposite hoof loaded
        # until the very last weight transfer into the first bound.
        take = Keys((0, 0.0), (7, 0.71), (12, 0.81), (28, 0.87), (40, 1.0, "f"), (46, 0.92))(f)
        lurch = Keys(
            (0, 0.0), (10, -0.41), (19, -0.24), (25, -0.38), (32, -0.27), (42, -0.57, "f"), (46, -0.08)
        )(f)
        heel = 0.0
        for i in range(2):
            u = min(1.0, max(0.0, (f - 7 - 13 * i) / 13))
            if 0 < u < 1:
                high = math.sin(math.pi * min(1.0, u * 1.72)) ** 1.5
                claw = Keys((0.0, 0.0), (0.42, 1.16, "f"), (0.60, 0.95), (0.95, -0.29, "x"), (1.0, 0.0))(u)
                self.goals["arm", 0] += FWD * claw + UP * 0.58 * high
                self.pad_rot[0] = Quaternion(SIDE, -high * 0.29)
                heel = math.sin(math.pi * u)
        rear = 0.5 * math.sin(math.pi * minjerk((f - 31) / 12))
        self.goals["back", 1] += UP * 0.46 * rear - FWD * rear
        self.trunk(
            lurch,
            -0.52 * take + 0.075 * heel,
            0.13 * heel,
            pitch=0.137 * take,
            yaw=0.053 * heel,
            roll=-0.07 * heel,
        )
        self.head(0.11 * take + 0.016 * heel, 0.05 * take + 0.037 * heel, yaw=-0.08 * heel)

    def trot(self, a):
        # A low, side-to-side search between diagonal hoof strikes. Hold
        # the long horn clear of the deck while the shoulders dip below it.
        roll = math.cos(a - 0.831)
        turn = math.sin(a - 0.557)
        rise = 0.5 - 0.5 * math.cos(2 * a - 0.72)
        self.trunk(
            0.121 * math.sin(2 * a - 0.402),
            -0.45 + 0.258 * rise,
            -0.104 * roll,
            pitch=0.108 - 0.04 * rise,
            yaw=0.081 * turn,
            roll=0.073 * roll,
            pelvis=-0.079 * turn,
        )
        self.head(
            0.099 + 0.079 * math.sin(2 * a - 1.02),
            0.068 + 0.032 * rise,
            yaw=-0.143 * math.sin(a - 1.464),
            roll=-0.047 * roll,
        )

    def gallop(self, action, f, boss):
        # The hocks drive the bound, the leading pair take the load half a
        # cycle later. Each hoof has a short independent contact interval.
        p = f / self.period
        beat = math.tau * (p - 0.121)
        drive = math.cos(beat)
        rise = 0.5 - 0.5 * math.cos(beat * 2)
        shoulder = math.sin(beat)
        self.trunk(
            0.08 + 0.18 * shoulder,
            -0.62 + 0.415 * rise,
            -0.063 * drive,
            pitch=0.098 - 0.106 * drive,
            yaw=0.036 * shoulder,
            roll=0.036 * drive,
            pelvis=-0.067 * shoulder,
        )
        self.head(
            0.113 + 0.088 * drive + 0.064 * rise,
            0.04 + 0.035 * rise,
            yaw=-0.048 * shoulder,
            roll=-0.043 * drive,
        )
        for (kind, i), goal in self.goals.items():
            back = kind == "back"
            side = 2 * i - 1
            start = (0.0 if back else 0.479) + i * 0.109
            duty = 0.143 if back else 0.155
            phase = (p - start) % 1
            life = (phase - duty) / (1.0 - duty)
            # The captured support height is relative to the authored floor.
            # Register this bound to the fitted standing pads. The arm is
            # clear of the separate rolling-heel correction used for walking.
            goal -= UP * (0.024 if back else 0.086)
            goal += FWD * (0.015 if back else -0.44)
            if phase < duty:
                goal += FWD * (self.stride * (0.5 * duty - phase))
                continue

            # Brake the trailing toe over 6% of the cycle, then swing from
            # hip or shoulder. Arrive with full rearward speed at contact.
            ramp = 0.06
            behind = min(ramp, phase - duty)
            ahead = min(ramp, 1.0 - phase)
            carry = minjerk((phase - duty - ramp) / (1.0 - duty - 2 * ramp))
            reach = -0.5 * duty - behind * (1.0 - behind / (2 * ramp))
            reach += carry * (duty + ramp)
            reach -= 0.5 * (ramp - ahead) ** 2 / ramp
            lift = math.sin(math.pi * life) ** 1.37
            goal += FWD * (self.stride * reach) + UP * lift * (0.96 if back else 1.06)
            goal += SIDE * side * (0.21 if back else -0.37) * lift
            if not back:
                self.pad_rot[i] = Quaternion(SIDE, 0.39 * math.sin(math.tau * life) * lift)

    def brake(self, action, f, boss):
        coast = Keys((0, 0.13), (4, 0.77, "x"), (10, -0.48), (17, -0.16), (21, 0.0))(f)
        plant = Keys((0, 0.66), (3, 1.0, "x"), (11, 0.26), (16, -0.16), (21, 0.0))(f)
        swing = math.sin(math.pi * f / 21)
        self.trunk(
            coast, -0.73 * plant, 0.12 * swing, pitch=0.21 * plant - 0.12 * swing, roll=0.087 * swing
        )
        self.head(0.126 * plant - 0.26 * swing, 0.11 * swing, yaw=-0.12 * swing)
        for (kind, i), rest in self.sole.items():
            front = kind == "arm"
            toe = rest + FWD * (1.15 if front else -0.74) + SIDE * (2 * i - 1) * 0.27
            self.goals[kind, i] = step(f, (9 if front else 1) + i * 4, 8, toe, rest, 0.39)

    def rebound(self, action, f, boss):
        # A wall stalls the muzzle. Momentum folds the shoulders, then
        # kicks the skull up. Two catch steps steady the stunned animal.
        hit = Keys((0, 0.0), (3, 0.94, "x"), (6, 1.0), (15, 0.60), (34, 0.24), (60, 0.0))(f)
        rock = Keys((0, 0.0), (4, 0.86), (9, 1.0, "f"), (18, -0.21), (27, 0.17), (49, 0.04), (60, 0.0))(f)
        dazed = minjerk(f / 17) * (1 - minjerk((f - 42) / 18))
        bow = math.sin(0.219 * f) * dazed
        self.trunk(
            0.12 * (1 - hit) - 0.51 * hit - 0.45 * rock,
            -0.47 + 0.63 * rock - 0.23 * hit + 0.47 * minjerk((f - 33) / 27),
            pitch=0.12 * (1 - minjerk(f / 3)) - 0.25 * rock,
            roll=-0.17 * hit + 0.08 * bow,
        )
        self.head(
            0.11 * (1 - minjerk(f / 4)) - 0.39 * hit + 0.26 * dazed,
            0.28 * hit + 0.07 * dazed,
            yaw=0.12 * hit + 0.22 * bow,
            roll=0.16 * rock - 0.09 * bow,
        )
        for (kind, i), rest in self.sole.items():
            front = kind == "arm"
            s = 2 * i - 1
            brace = rest - FWD * (1.22 if front else 0.94) + SIDE * s * (0.37 if front else 0.21)
            pad = step(f, (2 if front else 4) + i * 5, 9, rest, brace, 0.74 if front else 0.32)
            late = (38 if front else 24) + i * 9
            if f >= late:
                pad = step(f, late, 11, brace, rest, 0.26)
            self.goals[kind, i] = pad
