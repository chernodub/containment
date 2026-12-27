"""Launches for the Spitter and its three descendants.
+X is horizontal fire, -Y is up. Solve all six pads on the final skin. MIT.
"""

import math

from enemy_heavy import FWD, SIDE, UP, Keys, minjerk
from enemy_light import Light
from snap import Snap
from hexapod_motion import scuttle


class Artillery(Snap, Light):
    TAKES = {}

    def __init__(self, arm, species):
        self.species = species
        # The warning is normalized to the simulation clock. The release
        # runs at 60 keys per second, with peak recoil inside the first six.
        self.w, self.r = {
            "spitter": (30, 29),
            "mortar": (41, 32),
            "quillback": (47, 29),
            "siren": (52, 33),
        }[species]
        super().__init__(arm, "spitter")

    def pose(self, action, t, seconds):
        if not self._ready:
            return super().pose(action, t, seconds)
        f = t * self.TAKES[action][1]
        self.start()
        self.targets = {leg["name"]: (leg["ground"].copy(), True) for leg in self.limbs}
        if action == "m10-run":
            scuttle(self, t)
        elif self.TAKES[action][0] == "counter":
            self.counter(action, f)
        else:
            getattr(self, self.species)(f + (self.w if action.endswith("release") else 0))
        self.finish(self.targets)

    def center_of_mass(self, x, height, pitch, roll=0):
        """Keep the shell rigid. Roll about the middle hips, never about a hoof."""
        pivot = self.m["leg_m.R"].translation.lerp(self.m["leg_m.L"].translation, 0.5)
        self.rot_about(self.center, pivot, FWD, roll)
        self.rot_about(self.center, pivot, SIDE, pitch)
        self.move(self.center, UP * height + FWD * x)

    def spread(self, f, reach, width, lift, length, start, end):
        """Step out, lock the forelegs as outriggers, and walk them home.
        Offset the two plants so at least five feet always carry the load.
        """
        for i, side in enumerate(("R", "L")):
            name = "hand." + side
            origin = self.limb[name]["ground"]
            out = minjerk((f - start - i * length) / length)
            back = minjerk((f - end + i * length) / length)
            extension = out - back
            h = lift * math.sin(math.pi * extension)
            lateral = SIDE * ((-1 if i == 0 else 1) * width)
            self.targets[name] = (origin + (FWD * reach + lateral) * extension + UP * h, h <= 0.001)

    def spitter(self, f):
        # The enlarged frill needs space above the forearms. Plant each
        # hand outside the fan. Transfer pressure from the posterior sac
        # through the throat, then cough over both hands on the release.
        lift = Keys(
            (0, 0),
            (7, -0.163, "f"),
            (18, 1, "f"),
            (27, 0.88),
            (30, 0.83, "f"),
            (34, 0.31),
            (39, -0.27, "f"),
            (49, 0.057),
            (59, 0),
        )(f)
        gather = Keys(
            (0, 0),
            (11, 1, "f"),
            (19, 1.04),
            (28, 0.71),
            (30, 0.48),
            (33, -0.74, "f"),
            (40, 0.257, "f"),
            (46, -0.082),
            (52, 0.018),
            (59, 0),
        )(f)
        throw = Keys(
            (0, 0),
            (9, -0.26),
            (24, -0.62, "f"),
            (28, -0.48),
            (30, 0.27),
            (32, 1, "f"),
            (36, 0.31),
            (41, -0.159, "f"),
            (51, 0.023),
            (59, 0),
        )(f)
        recoil = Keys((30, 0), (34, 1, "f"), (42, 0.18), (47, -0.049, "f"), (59, 0))(f)
        self.center_of_mass(
            0.26 * throw - 0.339 * recoil, 0.25 * lift - 0.13 * recoil, -0.152 * lift + 0.066 * recoil
        )
        self.local_scale("bum", 1 + 0.158 * gather, 1 + 0.152 * gather, 1 - 0.045 * gather)
        self.rotate("bum", SIDE, 0.129 * gather)
        for i, joint in enumerate(("spine", "spine1", "spine2", "neck")):
            pump = math.exp(-(((f - 12 - i * 4.68) / 3.06) ** 2))
            self.local_scale(joint, 1 + 0.167 * pump, 1 + 0.154 * pump, 1)
        self.move("spine2", FWD * (0.179 * throw))
        self.move("neck", FWD * (0.491 * throw))
        self.move("head", FWD * (0.237 * throw))
        self.rotate("neck", SIDE, 0.035 * lift + 0.125 * throw)
        self.rotate("head", SIDE, 0.091 * lift - 0.043 * throw)
        self.mandibles(
            Keys((0, 0), (15, 0.17), (26, 0.51), (31, 1.12, "f"), (35, 0.91), (41, 0.175), (54, 0))(f)
        )
        self.spread(f, 0.314, 0.537, 0.602, 6, 3, 52)

    def mortar(self, f):
        # The chamber settles aft on the first beat. The siphon elevates
        # separately at the hinge. Recoil goes down the bore, into the deck,
        # followed by a much smaller counter-rock as the whorl catches up.
        seat = Keys(
            (0, 0),
            (12, 1, "f"),
            (25, 0.84),
            (41, 0.91, "f"),
            (45, 1.42, "f"),
            (53, 0.39),
            (62, 0.08),
            (73, 0),
        )(f)
        tilt = Keys(
            (0, 0),
            (9, -0.08),
            (29, 1, "f"),
            (41, 1, "f"),
            (44, 1.22, "f"),
            (54, -0.22, "f"),
            (65, 0.08),
            (73, 0),
        )(f)
        kick = Keys((41, 0), (44, 1, "f"), (49, 0.52), (56, -0.11, "f"), (65, 0.04), (73, 0))(f)
        self.center_of_mass(-0.18 * seat - 0.413 * kick, -0.41 * seat - 0.23 * kick, -0.137 * tilt)
        self.rotate("neck", SIDE, -0.166 * tilt)
        self.move("neck", FWD * (0.135 * tilt - 0.17 * kick))
        self.rotate("head", SIDE, 0.129 * tilt)
        self.mandibles(0.08 * tilt + 0.37 * kick)
        self.spread(f, 0.253, 0.715, 0.473, 8, 3, 64)

    def quillback(self, f):
        # A low, broad brace. Lower the sight line while the dorsal battery
        # opens. The ribs rock back once for the volley and settle in sequence.
        brace = Keys(
            (0, 0),
            (12, 0.16),
            (25, 1, "f"),
            (39, 0.94),
            (47, 1, "f"),
            (50, 1.18, "f"),
            (56, 0.71),
            (68, 0.09),
            (76, 0),
        )(f)
        cock = Keys((0, 0), (22, 0.32), (36, 1, "f"), (47, 1, "f"), (51, -0.14, "f"), (58, 0.08), (76, 0))(
            f
        )
        recoil = Keys((47, 0), (49, 1, "f"), (52, 0.67), (58, -0.12, "f"), (64, 0.05), (76, 0))(f)
        weight = Keys((0, 0), (7, 1, "f"), (16, -1, "f"), (24, 0, "f"))(f)
        self.center_of_mass(
            0.24 * brace - 0.555 * recoil, -0.70 * brace, 0.112 * brace - 0.09 * recoil, -0.061 * weight
        )
        self.rotate("spine1", SIDE, -0.09 * brace)
        self.rotate("neck", SIDE, -0.072 * brace + 0.1 * recoil)
        self.move("spine2", FWD * (0.28 * cock - 0.136 * recoil))
        self.mandibles(0.19 * cock + 0.31 * recoil)
        self.spread(f, 0.29, 1.08, 0.58, 9, 2, 67)

    def siren(self, f):
        # Draw breath, lift both hands clear and cup the horn. At emission
        # the throat unfurls forward through the hands, level with the lane.
        rise = Keys(
            (0, 0),
            (9, -0.25, "f"),
            (27, 0.87),
            (38, 1, "f"),
            (50, 0.93),
            (56, 0.38),
            (66, -0.16, "f"),
            (78, 0.04),
            (85, 0),
        )(f)
        draw = Keys(
            (0, 0),
            (10, 0.06),
            (29, 1, "f"),
            (44, 0.88),
            (49, 0.94, "f"),
            (53, -0.51, "f"),
            (60, -0.41),
            (73, 0.07),
            (85, 0),
        )(f)
        voice = minjerk((f - 39) / 10) * (1 - minjerk((f - 60) / 9))
        wave = voice * math.sin((f - 43) * 1.11)
        self.center_of_mass(-0.309 * draw, 0.36 * rise, -0.194 * rise + 0.016 * wave)
        self.rotate("spine1", SIDE, 0.083 * rise)
        self.rotate("neck", SIDE, 0.121 * rise + 0.106 * voice)
        self.move("neck", FWD * (0.176 * voice - 0.224 * draw))
        self.move("head", FWD * (0.102 * voice - 0.164 * draw))
        self.mandibles(0.26 * rise + 0.51 * voice)
        for side, sign in (("R", -1), ("L", 1)):
            name = "hand." + side
            reach = Keys((6, 0), (23, 0.84), (36, 1, "f"), (52, 0.83), (58, 0.92, "f"), (67, 0))(
                f + sign * 0.85
            )
            width = Keys((6, 0), (21, 0.71, "f"), (37, -0.24, "f"), (49, -0.13), (55, 1.17, "f"), (66, 0))(
                f
            )
            target = self.limb[name]["ground"] + SIDE * sign * width
            target += UP * (reach * 2.34) + FWD * (0.367 * reach - 0.26 * draw * reach)
            self.targets[name] = (target, reach < 0.0001)
