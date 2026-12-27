"""Two- and three-link limbs fitted to the Tide armoured animals. MIT."""

import math

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

from common import _hierarchy, _read_glb
from enemy_heavy import BruteMotion, FPS, FWD, UP, SIDE, Keys, SkinSupport, damped, minjerk, step


class HeavyAttack(BruteMotion):
    """The strike trajectory is carried by the trunk, shoulder, elbow and
    wrist. Each pad has a fixed target during its weight-bearing phase.
    """

    TAKES = {}

    def __init__(self, arm, species, folder):
        self.species, self.folder = species, folder
        if species in ("mauler", "bastion"):
            self.w, self.s, self.hit, self.r = (37, 10, 6, 40) if species == "mauler" else (35, 10, 6, 44)
        super().__init__(arm, "brute")

    def setup(self):
        source, _ = _read_glb(self.folder / "skin.glb")
        _, _, world = _hierarchy(source["nodes"])
        to_arm = self.arm.matrix_world.inverted() @ Matrix.Rotation(math.pi / 2, 4, "X")
        sockets = {}
        for i, node in enumerate(source["nodes"]):
            extra = node.get("extras", {})
            if "k11HeavyPivot" in extra:
                sockets[node["name"]] = to_arm @ world[i] @ Vector(extra["k11HeavyPivot"])
        self.base_matrices = {name: m.copy() for name, m in self.rest.items()}
        self.reset()
        self.skin = {
            rank: SkinSupport(self.arm, bpy.data.objects["k11-brute-" + rank]) for rank in ("base", "elite")
        }
        self.chains = []
        self.sole = {}
        for i, arm in enumerate(self.arms):
            self.fit_tip(arm, "base")
            self.add_chain(
                "arm",
                i,
                arm,
                sockets[arm["bones"][0]],
                sockets[arm["bones"][1]],
                arm["rest"],
                sockets[arm["bones"][2]],
            )
            leg = self.legs[i + 2]
            self.fit_tip(leg, "base")
            s = 2 * i - 1
            self.add_chain(
                "back",
                i,
                leg,
                Vector((-1.63, -2.77, s * 1.03)),
                Vector((-1.26, -2.06, s * 1.96)),
                leg["rest"],
            )
            self.sole["back", i].y = -0.052

    # A stride is the distance from one footfall to the next by the same
    # foot. The long, airborne charge uses a separate timing and distance.
    WALK = {"mauler": 4.65, "bastion": 3.55, "ram": 5.14}

    # Phase, fraction of stance, clearance for the hind and front pairs.
    PADS = {
        "mauler": ((0.431, 0.552, 0.591), (0, 0.48, 1.337)),
        "bastion": ((0.742, 0.747, 0.314), (0, 0.714, 0.491)),
        "ram": ((0.463, 0.543, 0.565), (0, 0.528, 0.649)),
    }

    def plant_hocks(self, name, frames):
        """Correct the IK goal for a rolling contact. A broad heel and
        three nails touch in turn. Match the speed of the supporting nail
        at each interval, then return the accumulated drift during swing.
        """
        delay, duty, _ = self.PADS[self.species][0]
        stride = self.WALK[self.species]
        keys = [chain["bones"][1] for (kind, _), chain, *_ in self.chains if kind == "back"]
        self.roll_offset = np.zeros((2, frames, 3))
        for _ in range(3):
            tracks = [[], []]
            for f in range(frames):
                self.pose(name, f / frames, frames / FPS)
                for i, key in enumerate(keys):
                    delta = np.asarray(self.m[key] @ self.rest[key].inverted_safe())
                    points = self.skin["base"].by_joint[key]
                    tracks[i].append(points @ delta[:3, :3].T + delta[:3, 3])

            for i, track in enumerate(tracks):
                start = round((delay + i * 0.5) * frames)
                steps = round(duty * frames)
                drift = np.zeros((frames, 3))
                for f in range(steps):
                    a, b = track[(start + f) % frames], track[(start + f + 1) % frames]
                    # Up is -Y. Carry one point across the interval so
                    # switching to the next nail never adds a false step.
                    toe = np.argmax(a[:, 1] + b[:, 1])
                    drift[f + 1] = drift[f] + a[toe] - b[toe]
                    drift[f + 1, 0] -= stride / frames
                drift[:, 1] = 0
                for f in range(steps + 1, frames):
                    drift[f] = drift[steps] * minjerk((frames - f) / (frames - steps))
                drift -= drift.mean(axis=0)
                self.roll_offset[i] += 0.827 * np.roll(drift, start, axis=0)

    def travel(self, action, frame, boss):
        p = frame / self.TAKES[action][1]
        a = math.tau * p
        knuckles = self.species == "mauler"
        shield = self.species == "bastion"
        if knuckles:
            # Drop the shoulder onto the planted club and swing the other
            # one up past the ribs. The pelvis turns against the shoulders.
            sway = math.cos(a - 0.81)
            turn = math.sin(a - 0.57)
            rise = 0.5 - 0.5 * math.cos(2 * a - 1.13)
            self.trunk(
                0.103 * math.sin(2 * a),
                -0.389 + 0.334 * rise,
                -0.156 * sway,
                pitch=0.078 - 0.051 * rise,
                yaw=0.148 * turn,
                roll=0.108 * sway,
                pelvis=-0.176 * turn,
            )
            self.face(pitch=-0.044, yaw=-0.121 * turn, roll=-0.062 * sway, jaw=0.095 + 0.07 * rise)
        elif shield:
            # Four even beats keep the shield level. Let the body shuttle
            # between the supporting feet under a steady, forward gaze.
            settle = math.cos(4 * a - 1.31)
            shift = math.sin(a - 0.41)
            turn = math.cos(a - 0.6)
            self.trunk(
                0.04 * settle,
                -0.368 - 0.052 * settle,
                -0.123 * shift,
                pitch=0.081,
                yaw=-0.058 * turn,
                roll=0.047 * shift,
                pelvis=0.069 * turn,
            )
            self.face(pitch=-0.068, yaw=0.054 * turn, roll=-0.031 * shift, jaw=0.048)
        else:
            self.trot(a)

        for (kind, i), foot in self.goals.items():
            back = kind == "back"
            side = 2 * i - 1
            delay, duty, lift = self.PADS[self.species][0 if back else 1]
            phase = (p - i * 0.5 - delay) % 1
            foot += self.cycle(phase, self.WALK[self.species], duty, lift)
            # Fit the support patch to the palm plane. The rear heel and
            # the wrists do not carry the same amount of soft tissue.
            foot -= UP * (0.024 if back else 0.086)
            if back:
                foot += Vector(self.roll_offset[i, round(frame) % self.TAKES[action][1]])
            else:
                foot -= FWD * (0.233 if shield else 0.421)
            if phase <= duty:
                continue
            u = (phase - duty) / (1 - duty)
            curl = math.sin(math.pi * u) ** 2
            if back:
                foot += SIDE * side * 0.126 * curl
            elif knuckles:
                foot += SIDE * side * 0.393 * curl - FWD * 0.487 * curl
                self.pad_rot[i] = Quaternion(FWD, side * 0.432 * curl) @ Quaternion(SIDE, -0.366 * curl)
            else:
                foot += SIDE * side * (0.078 if shield else -0.183) * curl
                self.pad_rot[i] = Quaternion(
                    SIDE, (0.162 if shield else 0.28) * math.sin(math.tau * u) * curl
                )

    # A single timeline crosses both native seams. The last approach frame
    # precedes contact. The remaining three strike frames carry compression.
    def strike(self, action, frame, boss):
        stage = action.rsplit("-", 1)[-1]
        f = frame + {"windup": 0, "strike": self.w, "recovery": self.w + self.s}[stage]
        elite = "-elite-" in action
        if self.species == "mauler":
            self.clubs(f, 0.625 if elite else 1.0)
        else:
            self.guard(f, 0.755 if elite else 1.0)

    def push_off(self, f, reach, spread):
        # The hocks spread, push off in sequence, then catch the landing.
        w, k = self.w, self.w + self.s
        for i in range(2):
            key = "back", i
            rest = self.sole[key]
            side = 2 * i - 1
            takeoff = rest + SIDE * side * spread - FWD * (0.38 + 0.13 * i)
            catch = rest + FWD * reach * (0.83 + 0.1 * i) + SIDE * side * spread * 0.5
            toe = step(f, 2 + 5 * i, 8, rest, takeoff, 0.34)
            start = w - 5 + 4 * i
            if f >= start:
                toe = step(f, start, 10, takeoff, catch, 0.48)
            if f >= k + 8 + i * 12:
                toe = step(f, k + 8 + i * 12, 12, catch, rest, 0.34)
            self.goals[key] = toe

    def clubs(self, f, strength):
        w, impact, k, end = self.w, self.w + self.hit, self.w + self.s, self.w + self.s + self.r
        load = Keys(
            (0, 0.0),
            (8, 0.14),
            (w - 15, 0.91),
            (w - 6, 0.89),
            (w, 1.0, "f"),
            (impact, 0.0, "x"),
            (end, 0.0),
        )(f)
        push = Keys(
            (0, 0.0),
            (w - 8, 0.0, "f"),
            (w, 0.20),
            (impact, 1.0, "x"),
            (k, 1.05, "f"),
            (k + 6, 1.01),
            (k + 22, 0.43),
            (end, 0.0),
        )(f)
        rattle = damped(f, impact, 8.0, 9.0, 0.061) * (1 - minjerk((f - k) / self.r))
        belly = math.sin(math.pi * minjerk((f - 1) / (w - 5)))
        reach = 4.77 * strength
        self.push_off(f, reach, 0.52)
        # Both striking arms go back together. The eyes stay trained on the
        # opening between the clubs as the body rocks up onto its heels.
        self.trunk(
            -0.59 * load + reach * push,
            0.22 * load - 0.44 * belly - 0.61 * push,
            pitch=-0.186 * load + 0.22 * push + rattle,
            roll=0.043 * belly,
            pelvis=0.09 * load,
        )
        self.face(
            pitch=0.072 * load - 0.18 * push,
            jaw=0.36 * load + 0.14 * push,
            yaw=damped(f, impact + 2, 4.6, 7.0, 0.13),
        )
        for i in range(2):
            s = 2 * i - 1
            key = "arm", i
            rest = self.sole[key]
            # Coil by the upper arm. Sweep the club under the elbow and
            # straighten it through the last few frames, like a spring latch.
            cock = Vector((1.28, -3.39, 4.69 * s))
            pad = Vector((reach + 4.65, -1.03, 1.10 * s))
            settle = Vector((reach + 3.33, -0.21, 1.71 * s))
            if f <= w:
                u = Keys((0, 0.0), (4 + 4 * i, 0.0, "f"), (w - 13, 0.92), (w - 5, 0.895), (w, 1.0))(f)
                goal = (
                    rest.lerp(cock, u)
                    + (SIDE * s * 0.81 - FWD * 0.87) * math.sin(math.pi * u)
                    + FWD * (reach * push)
                )
            elif f <= impact:
                u = minjerk((f - w) / self.hit)
                goal = (cock + FWD * (0.20 * reach)).lerp(pad, u) + (
                    FWD * 1.13 + SIDE * s * 0.56
                ) * math.sin(math.pi * u)
            elif f <= k:
                goal = pad.lerp(settle, minjerk((f - impact) / (k - impact)))
            else:
                goal = step(f, k + 6 + 9 * i, 20 - i * 2, settle, rest, 0.63, SIDE * s * 0.74)
            self.goals[key] = goal
            self.pad_rot[i] = Quaternion(UP, s * (0.42 * load - 0.23 * push)) @ Quaternion(
                SIDE, -0.78 * load - 0.17 * push
            )

    def guard(self, f, strength):
        w, impact, k, end = self.w, self.w + self.hit, self.w + self.s, self.w + self.s + self.r
        load = Keys(
            (0, 0.0), (w - 21, 0.66), (w - 7, 0.85), (w - 2, 1.0, "f"), (impact, 0.0, "x"), (end, 0.0)
        )(f)
        drive = Keys(
            (0, 0.0),
            (w - 9, 0.0, "f"),
            (w, 0.31),
            (impact, 1.0, "x"),
            (k, 0.96),
            (k + 9, 0.84),
            (k + 19, 0.31),
            (end, 0.0),
        )(f)
        reach = 5.29 * strength
        self.push_off(f, reach, 0.33)
        tremor = damped(f, impact, 6.1, 10.0, 0.082) * (1 - minjerk((f - k) / self.r))
        # Fold the head into the fan, set the shell at the chin, then shove
        # through it with four planted limbs. Keep the guard facing forward.
        self.trunk(
            -0.38 * load + reach * drive,
            -0.49 * load - 0.70 * drive,
            pitch=0.07 * load + 0.16 * drive + tremor,
            yaw=0.08 * load - 0.10 * drive,
            roll=-0.09 * load + 0.058 * drive,
        )
        self.face(
            pitch=0.21 * load - 0.08 * drive,
            yaw=-0.06 * load + 0.126 * drive,
            jaw=0.095 * load + 0.16 * drive,
        )
        for i in range(2):
            s = 2 * i - 1
            key = "arm", i
            rest = self.sole[key]
            wide = rest + SIDE * s * 0.74 - FWD * 0.49
            brace = rest + FWD * (reach - 0.36 * i - 0.89) + SIDE * s * 0.53
            goal = step(f, 3 + i * 8, 9, rest, wide, 0.39)
            start = w - 9 + 6 * i
            if f >= start:
                goal = step(f, start, 13, wide, brace, 0.49)
            if f >= k + 6 + i * 11:
                goal = step(f, k + 6 + i * 11, 14, brace, rest, 0.35)
            self.goals[key] = goal
            self.pad_rot[i] = Quaternion(UP, s * (0.33 * load + 0.18 * drive))
