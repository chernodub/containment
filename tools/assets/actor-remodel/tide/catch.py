"""Short-range responses for the three brood wardens. MIT.
The committed step along the attack bearing belongs to the simulation.
Metric targets below are local to the moving thorax in armature units.
"""

from enemy_heavy import FWD, SIDE, UP, Keys, minjerk
from channel import Channel


class Catch(Channel):
    """The shoulder and head lead. Each body catches the landing differently."""

    def __init__(self, arm, species):
        super().__init__(arm, species)
        # Frames in the anticipation, contact, and recovery sections and
        # the contact key. Each section is retimed to its own game clock.
        self.counter_frames = {
            "weaver": (28, 12, 31, 6),
            "choir": (32, 12, 35, 5),
            "bell": (34, 15, 35, 7),
        }[species]

    def counter(self, action, frame, targets):
        w, s, _, _ = self.counter_frames
        if action.endswith("recovery"):
            frame += w + s
        elif action.endswith("strike"):
            frame += w
        getattr(self, self.species + "_catch")(frame, targets)

    def weaver_catch(self, f, targets):
        # A low cast of both wrists. The thin inner needles descend
        # between the high arches, rake inward, then open to disengage.
        load = Keys((0, 0), (9, 0.34), (22, 1, "f"), (29, 0.75), (34, 0, "x"))(f)
        flight = Keys((0, 0), (21, 0, "f"), (25, 0.48), (28, 1, "f"), (34, 0, "x"))(f)
        drive = Keys((0, 0), (23, 0, "f"), (31, 0.54), (34, 1, "x"), (39, 0.87), (57, 0))(f)
        land = Keys((0, 0), (30, 0, "f"), (35, 1, "x"), (42, -0.14), (55, 0))(f)
        twist = Keys((0, 0), (12, -0.46), (24, 1, "f"), (34, -0.15), (41, -0.43), (55, 0.14), (68, 0))(f)
        self.body(
            FWD * (-1.13 * load + 2.45 * drive) + UP * (-0.94 * load + 2.26 * flight - 0.91 * land),
            pitch=-0.162 * load + 0.096 * drive,
            yaw=0.084 * twist,
            roll=0.127 * twist,
        )
        self.sac(pitch=0.214 * load - 0.235 * drive, yaw=0.149 * twist, tip=-0.22 * land)
        self.head(pitch=0.137 * load - 0.173 * drive, jaw=0.36 * load, mandible=0.17 * load)
        claws = self.rest_claws()
        for i, side in ((0, -1), (1, 1)):
            handed = f - i * (1 - minjerk((f - 24) / 10))
            raised = FWD * 5.38 + SIDE * side * 5.69 + UP * (8.58 + side * 0.76)
            high = FWD * 8.19 + SIDE * side * 5.32 + UP * (9.13 + side * 0.68)
            through = FWD * (15.36 + 0.41 * side) + SIDE * side * 1.28 + UP * (4.39 + side * 1.14)
            back = FWD * 10.77 + SIDE * side * 4.93 + UP * 3.35
            claws[i] = Keys(
                (0, claws[i]),
                (21, raised, "f"),
                (28, high),
                (34, through, "x"),
                (38, through - FWD * 0.31),
                (49, back),
                (64 + i * 4, claws[i]),
            )(handed)
        self.claws(claws)
        for leg in self.legs:
            j = leg["index"]
            row = j // 2
            s = self.side_of[j]
            lifted = minjerk((f - (19 + row * 2)) / 5) * (1 - minjerk((f - 28 - row) / 6))
            targets[j] = (
                leg["rest"]
                + FWD * ((2 - row) * 0.73 * lifted)
                + UP * (lifted * (2.61 - row * 0.45))
                - SIDE * (s * 0.79 * lifted)
            )

    def choir_catch(self, f, targets):
        # The choir draws in a breath, folds its pipes back, then dips
        # the beak between two wide-set front feet. Close on contact.
        inhale = Keys((0, 0), (14, 0.28), (27, 1, "f"), (34, 0.56), (37, 0, "x"))(f)
        lunge = Keys((0, 0), (24, 0, "f"), (32, 0.28), (37, 1, "x"), (43, 0.94), (55, 0.18), (70, 0))(f)
        recoil = Keys((0, 0), (37, 0, "f"), (43, 1), (55, -0.37), (71, 0))(f)
        gape = Keys((0, 0), (13, 0.17), (30, 0.92), (35, 1), (37, -0.08, "x"), (45, 0.16), (58, 0))(f)
        self.body(
            FWD * (-0.827 * inhale + 3.179 * lunge) + UP * (1.12 * inhale - 0.286 * lunge + 0.72 * recoil),
            pitch=-0.126 * inhale + 0.105 * lunge,
            roll=0.129 * inhale - 0.09 * recoil,
        )
        self.sac(pitch=-0.132 * inhale + 0.129 * lunge, squash=0.048 * recoil)
        self.head(
            pitch=-0.187 * inhale - 0.164 * lunge - 0.143 * recoil,
            yaw=0.066 * inhale,
            jaw=0.558 * gape,
            mandible=0.542 * gape,
        )
        for leg in self.legs:
            j = leg["index"]
            lag = (j % 2) * 2
            reach = 3.8 if j < 2 else 1.9 if j < 4 else 0.61
            lift = Keys(
                (0, 0),
                (22 + lag, 0, "f"),
                (29 + lag, 1),
                (36 + lag, 0, "x"),
                (46 + lag, 0, "f"),
                (52 + lag, 0.64),
                (60 + lag, 0),
            )(f)
            step = minjerk((f - 24 - lag) / 11) * (1 - minjerk((f - 46 - lag) / 14))
            targets[j] = leg["rest"] + FWD * reach * step + UP * lift * (1.72 if j < 2 else 0.81)

    def bell_catch(self, f, targets):
        # A lateral scything fold of the bell. The tendrils unfurl on
        # the way down and the mantle counter-swings on the return.
        sweep = Keys(
            (0, 0),
            (12, 0.16),
            (31, 1, "f"),
            (37, 0.67),
            (42, -0.45, "x"),
            (47, -0.91, "f"),
            (60, 0.159),
            (77, 0),
        )(f)
        raise_bell = Keys(
            (0, 0), (9, -0.31), (27, 1, "f"), (36, 0.66), (42, -0.31, "x"), (54, 0.14), (71, 0)
        )(f)
        drive = Keys((0, 0), (23, -0.27), (32, -0.17), (41, 1, "x"), (48, 0.82), (60, 0.28), (79, 0))(f)
        self.body(
            FWD * (3.018 * drive) + SIDE * (0.67 * sweep) + UP * (1.82 * raise_bell),
            pitch=-0.176 * raise_bell,
            yaw=0.403 * sweep,
            roll=0.235 * sweep,
        )
        self.sac(pitch=0.072 * raise_bell, yaw=-0.257 * sweep)
        self.head(pitch=-0.519 * drive, yaw=0.21 * sweep, jaw=0.28 * raise_bell)
        for leg in self.legs:
            j = leg["index"]
            lag = (j // 2) * 2
            swing = minjerk((f - 25 - lag) / 6) * (1 - minjerk((f - 36 - lag) / 6))
            side = self.side_of[j]
            targets[j] = (
                leg["rest"] + UP * swing * (1.58 + 0.61 * side) + FWD * swing * (1.31 + side * 0.61)
            )
