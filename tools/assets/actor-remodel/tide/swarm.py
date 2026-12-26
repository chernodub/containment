"""Short attacks for the small bodies. Armature space, +X faces the victim. MIT."""

import math
from enemy_heavy import FWD, UP, SIDE, Keys
from enemy_light import K, Light, bump
from mathutils import Vector


class SwarmAttack(Light):
    """Plant against the actual toe patches. Two species can share a bank
    without sharing a take, stride length, number of feet or release pose.
    """

    TAKES = {}

    def __init__(self, arm, species):
        self.species = species
        self.w, self.s, self.hit, self.r = {
            "needle": (25, 9, 5, 33),
            "leech": (16, 9, 4, 17),
            "skate": (17, 9, 4, 22),
            "blister": (34, 8, 4, 25),
        }[species]
        # Distances in bind units. The same take scales to the fitted foot
        # spacing of an elite, a full-sized combatant and a vent hatchling.
        self.stride = {"skate": 2.25, "leech": 1.92, "blister": 1.78, "needle": 2.32}[species]
        super().__init__(arm, "crawler")

    def pose(self, action, t, seconds):
        if not self._ready:
            return super().pose(action, t, seconds)
        if action == "m10-run":
            return self.travel(t)
        stage = action.rsplit("-", 1)[-1]
        f = t * self.TAKES[action][1] + {"windup": 0, "strike": self.w, "recovery": self.w + self.s}[stage]
        self.start()
        self.contact = self.w + self.hit
        self.after = self.w + self.s
        self.end = self.after + self.r
        if self.species == "blister":
            self.inflate(f)
        elif self.species == "skate":
            self.cut(f)
        elif self.species == "needle":
            self.drill(f)
        else:
            self.feed(f)

    def register_tips(self):
        # The lowest 3% patch used by the broad attack pose includes
        # part of the angled shin. Track only the actual contact point
        # while a walking pad rolls. Each foot keeps its original bones.
        height = self.stand_skin[:, 1]
        for limb in self.limbs:
            low = height[limb["verts"]].max()
            patch = limb["verts"] & (height >= low - 0.004)
            toe = Vector(self.stand_skin[patch].mean(0))
            limb["tip_local"] = self.base_matrices[limb["bones"][-1]].inverted_safe() @ toe
            limb["rest"] = toe.copy()
            limb["ground"] = toe - UP * (self.deck - low)
            limb["patch"] = patch

    def travel(self, t):
        self.start()
        waist = self.center
        wave = math.tau * t
        if self.species == "skate":
            # Low diagonal skate. The outer paddle carries the body across
            # the planted pair and the tail countersteers the next stroke.
            phase, stance, lift = (0, 0, 0.435, 0.935, 0, 0.5), 0.515, 0.133
            lean = math.cos(wave - 0.64)
            self.move(waist, SIDE * (0.069 * lean) - UP * (0.036 + 0.023 * math.sin(2 * wave)))
            self.rotate(waist, FWD, 0.135 * lean)
            self.rotate(waist, UP, 0.085 * math.sin(wave - 0.9))
            self.rotate("tail", UP, -0.185 * math.sin(wave - 1.6))
            self.rotate("tail", FWD, -0.09 * lean)
        elif self.species == "needle":
            # Hocks fire just before the opposite front leg. Keep the
            # lance close to horizontal through the two vaults.
            phase, stance, lift = (0, 0, 0.392, 0.892, 0, 0.5), 0.426, 0.205
            vault = math.cos(2 * (wave - 0.51))
            self.move(waist, UP * (0.031 - 0.061 * vault))
            self.rotate(waist, FWD, 0.059 * math.sin(wave))
            self.rotate(waist, SIDE, -0.014 + 0.025 * math.cos(2 * wave))
            self.rotate("tail", UP, 0.12 * math.sin(wave - 0.34))
            self.rotate("tail", SIDE, 0.11 * math.sin(2 * wave - 0.62))
        elif self.species == "leech":
            # Pull with the mouth end, compress the crop, then drive the
            # head forward as the pads under the crop catch up.
            phase, stance, lift = (0, 0, 0.29, 0.79, 0, 0.5), 0.551, 0.123
            pull = math.cos(2 * (wave - 0.27))
            self.move(waist, FWD * 0.047 * pull - UP * (0.034 + 0.029 * math.sin(2 * wave)))
            self.rotate(waist, UP, 0.074 * math.sin(wave))
            self.rotate(waist, SIDE, 0.085 * pull)
            self.rotate("tail", SIDE, -0.13 * math.cos(2 * wave - 1.29))
            self.local_scale("tail", 1 + 0.094 * pull, 1 + 0.067 * pull, 1 - 0.10 * pull)
        else:
            # Three contacts per side, in two overlapping waves. Let the
            # full sack bob a few frames later than the stance change.
            phase, stance, lift = (0, 0.545, 0.09, 0.59, 0.045, 0.5), 0.598, 0.15
            lag = math.sin(2 * wave - 0.97)
            self.move(waist, UP * (0.018 - 0.036 * lag) + SIDE * 0.033 * math.sin(wave))
            self.rotate(waist, FWD, 0.085 * math.cos(wave - 1.59))
            self.rotate(waist, UP, 0.062 * math.sin(wave - 0.31))
            self.rotate(waist, SIDE, -0.059 * math.sin(2 * wave))
            self.local_scale(waist, 1 - 0.034 * lag, 1 + 0.024 * lag)

        targets = {}
        for limb in self.limbs:
            i = limb["index"]
            p = (t - phase[i]) % 1
            base = limb["ground"]
            # Shift the sweep in towards the hip so that the last
            # load-bearing frame still has some bend in the knee.
            bias = (limb["hip"].x - base.x) * 0.39
            # The Leech rolls from its bulbous heel onto either of two
            # nails. Compensate for the measured travel of that contact
            # across the pad; the other three species land on a point.
            rear_pad = self.species == "leech" and i in (2, 3)
            sweep = self.stride
            if self.species == "leech":
                sweep *= 1.064 if rear_pad else 0.977
            half = sweep * stance * 0.5
            out = 0.0
            if p < stance:
                x, h = half - sweep * p, 0.0
            else:
                u = (p - stance) / (1 - stance)
                v = -sweep * (1 - stance)
                x = K(u, [(0, -half, v), (0.8, half * 1.11, "f"), (1, half, v)])
                h = lift * bump(u, 0.51)
                out = (0.079 if self.species == "skate" else 0.042) * bump(u)
            if rear_pad:
                out -= 0.019 * x
            target = base + FWD * (bias + x) + UP * h + SIDE * limb["side"] * out
            targets[limb["name"]] = (target, p < stance)
        self.finish(targets)

    def push(self, f, reach, draw, width, raise_front, step_height):
        """Short rear push, forefeet fold under the breast, then a diagonal
        catch step and two separate weight transfers to regain the stance.
        """
        targets = {}
        h, k, end = self.contact, self.after, self.end
        for limb in self.limbs:
            i, side = limb["index"], limb["side"]
            toe = limb["ground"]
            front = i in (0, 5)
            first = (side > 0) == front
            set_at = 1 if first else 5
            tuck = toe - FWD * (draw if front else 0.07) + SIDE * side * width
            land = toe + FWD * (reach - draw if front else reach * 0.86) + SIDE * side * width * 0.81
            no = 0 if first else 1
            release = k + (self.r - 2) * (0.17 + 0.40 * no)
            moves = [
                (set_at, set_at + 4, tuck, 0.084),
                (self.w - (4 if front else 1), h + (0 if front else 2), land, step_height),
                (release, min(end - 1, release + self.r * 0.37), toe, 0.12),
            ]
            point, dy, plant = self._step(f, toe, moves)
            lift = raise_front if front else 0
            targets[limb["name"]] = (point + UP * (lift + dy), plant and lift < 0.005)
        self.finish(targets)

    def inflate(self, f):
        # The bladder rises while the legs spread to hold their ground.
        # Alternate tripods so that a vertical expansion never reads as a hop.
        w, h, k, end = self.w, self.contact, self.after, self.end
        swell = Keys(
            (0, 0.0),
            (9, 0.31),
            (17, 0.47),
            (21, 0.40),
            (w, 0.83),
            (h, 1.0, "x"),
            (k, 0.28),
            (k + 8, 0.12),
            (end, 0.0),
        )(f)
        lift = Keys(
            (0, 0.0), (7, -0.102, "f"), (22, 0.13), (w, 0.18), (h, 0.25, "x"), (k, -0.08), (end, 0.0)
        )(f)
        self.move(self.center, UP * lift)
        self.scale(self.center, 1 + 0.21 * swell)
        self.rotate(self.center, UP, 0.16 * math.sin(f * 0.26) * swell)
        targets = {}
        for limb in self.limbs:
            i, side = limb["index"], limb["side"]
            toe = limb["ground"]
            spread = (
                toe + SIDE * side * 0.155 + FWD * (0.12 if i in (0, 5) else -0.13 if i in (2, 3) else 0)
            )
            a, b = 1 + (i % 2) * 7, k + 3 + (i % 2) * 10
            point, dy, plant = self._step(f, toe, [(a, a + 7, spread, 0.092), (b, b + 9, toe, 0.117)])
            targets[limb["name"]] = (point + UP * dy, plant)
        self.finish(targets)

    def cut(self, f):
        w, h, k, end = self.w, self.contact, self.after, self.end
        # The left foil climbs first. The shoulder turns through the bite
        # while the tail countersteers to keep the belly over the feet.
        turn = Keys(
            (0, 0.0), (w - 7, 0.39), (w, 0.52, "f"), (h, 0.02), (k, -0.42, "f"), (k + 8, -0.25), (end, 0.0)
        )(f)
        drive = Keys(
            (0, 0.0),
            (w - 5, -0.106, "f"),
            (w, 0.24),
            (h, 1.0, "x"),
            (k, 1.04, "f"),
            (k + 7, 0.78),
            (end, 0.0),
        )(f)
        bank = Keys(
            (0, 0.0),
            (w - 6, -0.31),
            (w, -0.46, "f"),
            (h, 0.09),
            (k, 0.43, "f"),
            (k + 10, -0.08),
            (end, 0.0),
        )(f)
        lift = Keys(
            (0, 0.0), (w - 9, -0.08, "f"), (w, 0.237), (h, 0.095), (k, 0.136), (k + 9, -0.03), (end, 0.0)
        )(f)
        self.move(self.center, FWD * drive + SIDE * turn * 0.29 + UP * lift)
        self.rotate(self.center, UP, turn)
        self.rotate(self.center, FWD, bank)
        self.rotate("tail", UP, -1.31 * turn)
        self.rotate("tail", FWD, -bank * 0.63)
        self.push(f, 1.015, 0.105, 0.04, 0.12 * abs(turn), 0.154)

    def drill(self, f):
        # Wind one side of the chest under the rostrum. Keep the point in
        # the narrow channel through the entire launch, then lever it free.
        w, h, k, end = self.w, self.contact, self.after, self.end
        load = Keys((0, 0.0), (w - 11, 0.92), (w - 4, 0.87), (w, 1.0, "f"), (h, 0.0, "x"), (end, 0.0))(f)
        drive = Keys(
            (0, 0.0), (w - 6, 0.0, "f"), (w, 0.14), (h, 1.0, "x"), (k, 1.01, "f"), (k + 6, 0.91), (end, 0.0)
        )(f)
        roll = Keys(
            (0, 0.0),
            (w - 9, -0.44),
            (w, -0.51, "f"),
            (h, 0.36),
            (k, 0.56, "f"),
            (k + 13, -0.09),
            (end, 0.0),
        )(f)
        self.move(self.center, FWD * (0.968 * drive - 0.226 * load) + UP * (-0.112 * load + 0.066 * drive))
        self.rotate(self.center, FWD, roll)
        self.rotate(self.center, SIDE, 0.152 * load - 0.026 * drive)
        self.rotate("tail", SIDE, 0.245 * load - 0.16 * drive)
        self.rotate("tail", FWD, -0.79 * roll)
        self.push(f, 0.968, 0.031, 0.072, 0.0, 0.122)

    def feed(self, f):
        # A shortening wave pulls the crop under the abdomen. Keep the
        # feet behind the disc as it bites, then peel the lip up to release.
        w, h, k, end = self.w, self.contact, self.after, self.end
        fold = Keys((0, 0.0), (w - 6, 0.84), (w, 1.0, "f"), (h, 0.08), (k, 0.0), (end, 0.0))(f)
        grip = Keys(
            (0, 0.0), (w - 3, 0.0, "f"), (w, 0.17), (h, 1.0, "x"), (k, 1.02, "f"), (k + 6, 0.89), (end, 0.0)
        )(f)
        peel = Keys((0, 0.0), (k, 0.0, "f"), (k + 7, 1.0, "f"), (end, 0.0))(f)
        self.move(
            self.center,
            FWD * (1.15 * grip - 0.129 * fold) + UP * (0.12 * fold + 0.117 * grip + 0.082 * peel),
        )
        self.rotate(self.center, SIDE, -0.077 * fold - 0.118 * grip - 0.25 * peel)
        self.rotate("tail", SIDE, -0.51 * fold + 0.172 * grip - 0.081 * peel)
        self.rotate("tail", UP, -0.57 * fold + 0.273 * grip)
        self.push(f, 0.975, 0.22, 0.036, 0.113 * fold, 0.098)
