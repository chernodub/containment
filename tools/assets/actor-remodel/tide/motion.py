"""Blender attack takes baked on the playable skins, in the M10 armature frame.
+X faces the target, -Y is up, and +Z is the animal's left. MIT.
"""

import math
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "m10-motion"))
from common import _hierarchy, _read_glb, export_motion, import_existing, key_pose, new_action
from enemy_light import Light
from enemy_heavy import BruteMotion, FWD, UP, SIDE, FPS, Keys, SkinSupport, damped, minjerk, step

species, folder = sys.argv[-2:]
folder = Path(folder)


class HeavyAttack(BruteMotion):
    """The strike trajectory is carried by the trunk, shoulder, elbow and
    wrist. Each pad has a fixed target during its weight-bearing phase.
    """

    TAKES = {}

    def setup(self):
        source, _ = _read_glb(folder / "skin.glb")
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

    # A single timeline crosses both native seams. The last approach frame
    # precedes contact. The remaining three strike frames carry compression.
    def strike(self, action, frame, boss):
        stage = action.rsplit("-", 1)[-1]
        f = frame + {"windup": 0, "strike": self.w, "recovery": self.w + self.s}[stage]
        elite = "-elite-" in action
        if species == "mauler":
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


class HunterAttack(Light):
    """Four ground contacts belong to the feet. The paired short hooks of
    the Harrier or one large cutting claw are posed independently of them.
    """

    TAKES = {}

    def _neutral_pose(self):
        # The temporary stand take includes the two folded forelimbs.
        # Applying the old carry again would twist each talon twice.
        self.reset()
        return {name: m.copy() for name, m in self.m.items()}

    def pose(self, action, t, seconds):
        if not self._ready:
            return super().pose(action, t, seconds)
        stage = action.rsplit("-", 1)[-1]
        f = t * self.TAKES[action][1] + {"windup": 0, "strike": self.w, "recovery": self.w + self.s}[stage]
        self.start()
        if species == "reaper":
            self.sweep(f)
        else:
            self.dive(f)

    def leg_pose(self, limb, goal):
        # Keep the ankle within reach of the actual three leg segments.
        # Let the foot sweep back under the hip while airborne instead of
        # stretching the calf to the full length of the leap.
        bones = limb["bones"]
        hip, thigh, knee, heel = [self.m[n].translation for n in bones[:4]]
        span = (thigh - hip).length + (knee - thigh).length + (heel - knee).length
        delta = goal + self.base_matrices[bones[3]].translation - limb["rest"] - hip
        if delta.length > span:
            ground = Vector((delta.x, 0, delta.z))
            reach = math.sqrt(max(0, span * span - delta.y * delta.y))
            goal = goal + ground.normalized() * (reach - ground.length)
        super().leg_pose(limb, goal)

    def hands(self, name, goal, yaw, pitch, roll, blend):
        # Pose the joint, not the centroid of its curved skin. Turning the
        # cutting plane about its chord lets the inside edge lead the hit.
        shoulder = self.m["arm_up." + name].translation
        direction = (FWD * math.cos(yaw) + SIDE * math.sin(yaw)) * math.cos(pitch) + UP * math.sin(pitch)
        bow = UP.cross(direction) * (1 if name == "L" else -1)
        keep = {n: self.m[n].copy() for n in self.children["arm_up." + name]}
        self.blade_pose(name, shoulder + goal, direction, Quaternion(direction, roll) @ bow)
        if blend < 1:
            for n, matrix in keep.items():
                self.m[n] = matrix.lerp(self.m[n], blend)

    def sweep(self, f):
        # The large left claw leads. Open out, turn the shoulder through
        # the bite, then drag the wrist back along the deck. The small
        # opposite claw tucks before the hook crosses the centre line.
        w, h, k, end = self.w, self.w + self.hit, self.w + self.s, self.w + self.s + self.r
        ready = Keys((0, 0.0), (w - 11, 1.0, "f"), (k + 7, 1.0, "f"), (end, 0.0))(f)
        lift = Keys((0, 0.0), (w - 14, 0.87), (w, 1.0, "f"), (h, 0.0, "x"), (end, 0.0))(f)
        thrust = Keys(
            (0, 0.0),
            (w - 10, 0.0, "f"),
            (w, 0.12),
            (h, 1.0, "x"),
            (k, 1.02, "f"),
            (k + 9, 0.91),
            (end, 0.0),
        )(f)
        turn = Keys(
            (0, 0.0), (w - 12, 0.39), (w, 0.54, "f"), (h, 0.05), (k, -0.57, "x"), (k + 8, -0.52), (end, 0.0)
        )(f)
        lunge = 3.19
        self.move(self.center, FWD * (lunge * thrust - 0.33 * lift) - UP * (0.26 * lift + 0.21 * thrust))
        self.rotate(self.center, UP, turn)
        self.rotate(self.center, SIDE, 0.162 * thrust - 0.11 * lift)
        self.rotate("neck_lo", UP, -turn * 0.81)
        self.rotate("big_butt", UP, -0.73 * turn)
        self.mandibles(0.56 * lift + 0.28 * thrust)
        angle = Keys(
            (0, 0.03),
            (w - 9, 1.30),
            (w, 1.39, "f"),
            (h - 1, 0.54),
            (h, -0.016),
            (k, -0.97, "x"),
            (k + 8, -0.9),
            (k + 23, 0.34),
            (end, 0.06),
        )(f)
        drive = Keys((0, 0.0), (w - 3, 0.0, "f"), (h, 1.0, "x"), (k, 0.75), (k + 16, 0.47), (end, 0.0))(f)
        arc = Keys(
            (0, 0.93), (w, 1.28, "f"), (h, 0.09), (k, -0.58), (k + 8, -0.62), (k + 21, 0.45), (end, 0.93)
        )(f)
        left = FWD * (0.05 + 0.99 * drive) + SIDE * arc + UP * (0.21 + 0.53 * lift - 0.73 * thrust)
        self.hands("L", left, angle, 0.41 * lift - 0.143 * thrust, -0.57 * lift + 0.43 * thrust, ready)
        self.hands(
            "R",
            FWD * (-0.64 + 0.41 * lift) - SIDE * (0.55 + 0.27 * lift) + UP * (0.22 + 0.35 * thrust),
            -0.72 - 0.34 * thrust,
            0.29 * thrust - 0.37,
            -0.31,
            ready,
        )
        targets = {}
        for limb in self.limbs:
            front = limb["index"] < 2
            left = limb["side"] > 0
            toe = limb["ground"]
            gather = toe + SIDE * limb["side"] * 0.25 - FWD * (0.31 if left else 0.09)
            catch = toe + FWD * (lunge * (1.12 if front else 0.86) + (0.21 if left else -0.21))
            start = w - (7 if left == front else 3)
            back = k + (7 if left == front else 22)
            step_at = 1 if left == front else 10
            point, dy, plant = self._step(
                f,
                toe,
                [
                    (step_at, step_at + 9, gather, 0.17),
                    (start, h + (0 if front else 2), catch, 0.38),
                    (back, back + 15, toe, 0.31),
                ],
            )
            targets[limb["name"]] = (point + UP * dy, plant)
        self.finish(targets)

    def dive(self, f):
        # A low compression, two unequal wingbeats, then a short ballistic
        # dive. Tuck both pairs of feet behind the basket until touchdown.
        w, h, k, end = self.w, self.w + self.hit, self.w + self.s, self.w + self.s + self.r
        launch = Keys(
            (0, 0.0), (6, 0.0, "f"), (14, 0.79), (20, 1.0, "f"), (w, 0.87), (h, 0.0, "x"), (end, 0.0)
        )(f)
        rise = Keys(
            (0, 0.0),
            (5, -0.29, "f"),
            (13, 0.91),
            (20, 1.33, "f"),
            (w, 1.21),
            (h, -0.23, "x"),
            (k, -0.25),
            (k + 8, 0.036),
            (end, 0.0),
        )(f)
        drive = Keys(
            (0, 0.0),
            (w - 8, 0.0, "f"),
            (w, 0.19),
            (h, 1.0, "x"),
            (k, 0.98, "f"),
            (k + 5, 0.88),
            (k + 16, 0.37),
            (end, 0.0),
        )(f)
        bank = 0.23 * math.sin(f * 0.258) * launch
        lunge = 3.08
        self.move(self.center, FWD * (lunge * drive - 0.44 * launch) + UP * rise)
        self.rotate(self.center, SIDE, 0.36 * drive - 0.19 * launch)
        self.rotate(self.center, FWD, bank)
        self.rotate("neck_lo", SIDE, 0.31 * launch - 0.17 * drive)
        self.rotate("big_butt", SIDE, 0.31 * launch - 0.21 * drive)
        self.rotate("mid_butt", UP, bank * 0.81)
        self.mandibles(0.7 * launch + 0.26 * drive)
        catch = Keys((0, 0.0), (12, 0.7), (w, 1.0), (k, 1.0, "f"), (end - 5, 0.0))(f)
        for side, name in ((1, "L"), (-1, "R")):
            goal = (
                FWD * (0.11 + 0.87 * drive)
                + SIDE * side * (0.81 - 0.44 * drive)
                - UP * (0.48 + 0.38 * drive)
            )
            self.hands(name, goal, side * (0.51 - 0.69 * drive), -0.21 - 0.28 * drive, -0.29 * side, catch)
        targets = {}
        for limb in self.limbs:
            toe = limb["ground"]
            front = limb["index"] < 2
            side = limb["side"]
            lag = 0 if (side > 0) == front else 12
            if f < h:
                fold = launch * (0.52 if front else 0.78)
                point = (
                    toe
                    + FWD * (drive * lunge - fold)
                    - SIDE * side * fold * 0.68
                    + UP * (1.48 * launch + fold * 0.72)
                )
                targets[limb["name"]] = (point, f <= 6)
            else:
                point, dy, plant = self._step(f, toe + FWD * lunge, [(k + lag, k + 12 + lag, toe, 0.28)])
                targets[limb["name"]] = (point + UP * dy, plant)
        self.finish(targets)


arm = import_existing(folder / "skin.glb")
sys.path.insert(0, str(Path(__file__).resolve().parent))
phases = None
if species in ("mauler", "bastion"):
    HeavyAttack.w, HeavyAttack.s, HeavyAttack.hit, HeavyAttack.r = (
        (37, 10, 6, 40) if species == "mauler" else (35, 10, 6, 44)
    )
    actor = HeavyAttack(arm, "brute")
    prefixes = ("m10-", "m10-elite-")
elif species in ("skate", "leech", "needle", "blister"):
    from swarm import SwarmAttack

    actor = SwarmAttack(arm, species)
    prefixes = ("m10-",)
elif species in ("weaver", "choir", "bell"):
    from channel import Channel

    actor = Channel(arm, species)
    prefixes = ("m10-",)
    phases = (("channel", 180),)
elif species in ("mortar", "quillback", "siren"):
    from artillery import Artillery

    actor = Artillery(arm, species)
    prefixes = ("m10-spit-",)
    phases = (("windup", actor.w), ("release", actor.r))
else:
    HunterAttack.w, HunterAttack.s, HunterAttack.hit, HunterAttack.r = (
        (29, 13, 6, 45) if species == "reaper" else (25, 10, 5, 33)
    )
    actor = HunterAttack(arm, "stalker")
    prefixes = ("m10-",)
for prefix in prefixes:
    for stage, frames in phases or (("windup", actor.w), ("strike", actor.s), ("recovery", actor.r)):
        name = prefix + stage
        actor.TAKES[name] = ("channel" if stage == "channel" else "strike"), frames
        new_action(arm, name, frames / FPS)
        if stage == "strike":
            arm.animation_data.action["m10_impact_seconds"] = actor.hit / FPS
        for f in range(frames + 1):
            bpy.context.scene.frame_set(1 + f)
            actor.pose(name, f / frames, frames / FPS)
            key_pose(arm, 1 + f)
export_motion(arm, folder / "strikes.glb", list(actor.TAKES))
