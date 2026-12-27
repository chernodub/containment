"""Close quarters for the four artillery species. MIT.
All coordinates are in the imported armature frame, +X forward and -Y up.
"""

from enemy_heavy import FWD, SIDE, UP, Keys, minjerk


class Snap:
    @property
    def counter_frames(self):
        # Windup, active, recovery and first contact, at 60 keys/sec.
        return {
            "spitter": (20, 9, 25, 4),
            "mortar": (27, 11, 30, 5),
            "quillback": (18, 9, 26, 5),
            "siren": (25, 11, 38, 6),
        }[self.species]

    def counter(self, action, frame):
        w, s, _, _ = self.counter_frames
        if action.endswith("recovery"):
            frame += w + s
        elif action.endswith("strike"):
            frame += w
        getattr(self, self.species + "_bite")(frame)

    def hands(self, lift, reach, width=0, rake=0):
        for side, sign in (("R", -1), ("L", 1)):
            name = "hand." + side
            toe = self.limb[name]["ground"]
            target = toe + UP * lift + FWD * (reach + sign * rake) + SIDE * (width * sign)
            self.targets[name] = (target, lift < 0.001)

    def push_off(self, f, frame, stride):
        # The folded legs release in diagonal pairs. They unload in
        # the last fifth of the warning, push off and land under the
        # moving shell. The second pair steps back as the neck retracts.
        for limb in self.limbs:
            name = limb["name"]
            if name.startswith("hand"):
                continue
            fore = name.startswith("m")
            stagger = 2 if fore == name.endswith("L") else 0
            start = frame - 8 + stagger
            withdrawal = frame + (5 if fore else 2) + stagger
            weight = minjerk((f - start) / 9) - minjerk((f - withdrawal) / 12)
            toe = limb["ground"] + FWD * ((stride if fore else 0.74 * stride) * weight)
            lift = weight * (1 - weight) * 2.46
            self.targets[name] = (toe + UP * lift, lift <= 0.001)

    def spitter_bite(self, f):
        # Hunch, then peck under the barrel. The soft acid sacs swing
        # through slightly after the jaw arrests.
        load = Keys((0, 0), (7, -0.12), (15, 1, "f"), (20, 0.84), (24, 0, "x"))(f)
        bite = Keys((0, 0), (16, 0, "f"), (20, 0.19), (24, 1, "x"), (28, 0.82), (38, -0.16), (51, 0))(f)
        gape = Keys((0, 0), (11, 0.28), (21, 1, "f"), (24, 0.03, "x"), (33, 0.32), (45, 0))(f)
        step = minjerk((f - 13) / 6) * (1 - minjerk((f - 24) / 4))
        self.center_of_mass(
            -0.38 * load + 3.516 * bite, 0.37 * load - 0.091 * bite, -0.264 * load + 0.086 * bite
        )
        self.rotate("neck", SIDE, 0.141 * load - 0.149 * bite)
        self.move("neck", FWD * (0.534 * bite - 0.14 * load))
        self.rotate("head", SIDE, 0.117 * bite)
        self.mandibles(0.512 * gape)
        self.hands(0.88 * step, 0.94 * step + 3.09 * bite, 0.46 * step)
        self.push_off(f, 24, 3.42)

    def mortar_bite(self, f):
        # The whorl is a heavy flywheel. Let it roll over the middle
        # hips as the small jaw reaches out from underneath the bore.
        draw = Keys((0, 0), (8, 0.37), (23, 1, "f"), (28, 0.6), (32, 0, "x"))(f)
        bite = Keys((0, 0), (21, 0, "f"), (27, 0.34), (32, 1, "x"), (38, 0.92), (48, 0.27), (65, 0))(f)
        roll = Keys((0, 0), (14, -0.27), (24, 0.11), (31, 0.71), (36, 1, "f"), (51, -0.22), (66, 0))(f)
        hands = Keys((0, 0), (18, 0, "f"), (25, 1, "f"), (28, 0.93), (33, 0, "x"))(f)
        gape = Keys((0, 0), (14, 0.52), (29, 1), (32, 0.013, "x"), (46, 0.18), (59, 0))(f)
        self.center_of_mass(
            -0.41 * draw + 3.341 * bite, -0.29 * draw + 0.223 * hands, 0.238 * roll - 0.113 * draw
        )
        self.rotate("neck", SIDE, -0.28 * roll)
        self.move("spine2", FWD * (0.245 * bite))
        self.move("neck", FWD * (0.621 * bite - 0.18 * draw))
        self.mandibles(0.51 * gape)
        self.hands(1.33 * hands, 0.93 * hands + 3.31 * bite, 0.88 * hands + 0.384 * bite)
        self.push_off(f, 32, 3.04)

    def quillback_bite(self, f):
        # Brace the comb flat. A narrow, level thrust is followed by
        # the jaws closing across the lane and a delayed lift at the tail.
        crouch = Keys((0, 0), (13, 1, "f"), (19, 0.68), (23, 0.47), (30, 0.52), (47, 0))(f)
        snap = Keys((0, 0), (15, 0, "f"), (19, 0.36), (23, 1, "x"), (26, 0.96), (38, -0.123), (50, 0))(f)
        flare = Keys((0, 0), (8, 0.29), (18, 0.96), (21, 1), (23, 0, "x"), (32, 0.17), (49, 0))(f)
        gather = minjerk((f - 11) / 6) * (1 - minjerk((f - 23) / 4))
        self.center_of_mass(
            -0.47 * crouch + 3.493 * snap, -0.45 * crouch + 0.38 * gather, 0.102 * crouch - 0.08 * snap
        )
        self.rotate("spine1", SIDE, -0.171 * snap)
        self.rotate("neck", SIDE, 0.228 * snap)
        self.move("neck", FWD * 0.455 * snap)
        self.mandibles(0.667 * flare)
        self.hands(0.76 * gather, 0.65 * gather + 3.46 * snap, 0.413 * crouch - 0.25 * snap)
        self.push_off(f, 23, 3.54)

    def siren_bite(self, f):
        # Sweep the flared rim inward like a shield. The feet on the
        # leading side catch the weight first, then the opposite wrist.
        curl = Keys(
            (0, 0), (9, 0.36), (22, 1, "f"), (28, 0.36), (31, -0.17), (37, -0.697), (52, 0.173), (69, 0)
        )(f)
        shove = Keys(
            (0, 0), (16, -0.285), (24, -0.191), (27, 0.29), (31, 1, "x"), (36, 0.97), (53, -0.154), (69, 0)
        )(f)
        lift = Keys((0, 0), (12, -0.31), (24, 1, "f"), (29, 0.72), (34, -0.16, "f"), (44, 0.24), (61, 0))(f)
        hands = minjerk((f - 17) / 8) * (1 - minjerk((f - 29) / 7))
        self.center_of_mass(2.068 * shove, 0.63 * lift, -0.216 * lift, -0.265 * curl)
        self.rotate("spine1", UP, 0.318 * curl)
        self.rotate("neck", UP, 0.316 * curl)
        self.rotate("neck", SIDE, 0.154 * lift - 0.124 * shove)
        self.move("neck", FWD * (0.319 * shove))
        self.mandibles(0.39 * lift)
        self.hands(1.2 * hands, 0.39 * hands + 1.83 * shove, 0.66 * hands, 0.66 * curl)
        self.push_off(f, 31, 1.86)
