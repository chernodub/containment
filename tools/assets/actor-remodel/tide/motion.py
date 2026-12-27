"""Blender attack takes baked on the playable skins, in the M10 armature frame.
+X faces the target, -Y is up, and +Z is the animal's left. MIT.
"""

import math
from pathlib import Path
import sys

import bpy
from mathutils import Quaternion, Vector

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "m10-motion"))
from common import export_motion, import_existing, key_pose, new_action
from enemy_light import Light
from enemy_heavy import FWD, UP, SIDE, FPS, Keys

species, folder = sys.argv[-2:]
folder = Path(folder)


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
        if action == "m10-run":
            self.start()
            return (prowl if species == "reaper" else bound)(self, t)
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
if species == "ram":
    from gore import GoreRam

    actor = GoreRam(arm, species, folder)
    prefixes = ("m10-", "m10-elite-")
elif species in ("mauler", "bastion"):
    from heavy import HeavyAttack

    actor = HeavyAttack(arm, species, folder)
    prefixes = ("m10-", "m10-elite-")
elif species in ("skate", "leech", "needle", "blister"):
    from swarm import SwarmAttack

    actor = SwarmAttack(arm, species)
    prefixes = ("m10-",)
elif species in ("weaver", "choir", "bell"):
    from catch import Catch

    actor = Catch(arm, species)
    prefixes = ("m10-",)
    phases = (("channel", 180),)
elif species in ("spitter", "mortar", "quillback", "siren"):
    from artillery import Artillery

    actor = Artillery(arm, species)
    prefixes = ("m10-spit-",)
    phases = (("windup", actor.w), ("release", actor.r))
else:
    from pursuit import STRIDE, bound, prowl

    HunterAttack.w, HunterAttack.s, HunterAttack.hit, HunterAttack.r = (
        (29, 13, 6, 45) if species == "reaper" else (25, 10, 5, 33)
    )
    actor = HunterAttack(arm, "stalker")
    prefixes = ("m10-",)


def bake(name, method, frames, impact=None, stride=None, prepare=None):
    actor.TAKES[name] = method, frames
    if prepare:
        prepare(name, frames)
    new_action(arm, name, frames / FPS)
    if impact is not None:
        arm.animation_data.action["m10_impact_seconds"] = impact / FPS
    if stride is not None:
        arm.animation_data.action["m10_stride_units"] = stride
    for f in range(frames + 1):
        bpy.context.scene.frame_set(1 + f)
        actor.pose(name, f / frames, frames / FPS)
        key_pose(arm, 1 + f)


for prefix in prefixes:
    for stage, frames in phases or (("windup", actor.w), ("strike", actor.s), ("recovery", actor.r)):
        bake(
            prefix + stage,
            "channel" if stage == "channel" else "strike",
            frames,
            actor.hit if stage == "strike" else None,
        )

if species in ("weaver", "choir", "bell", "spitter", "mortar", "quillback", "siren"):
    w, s, r, hit = actor.counter_frames
    bake("m10-windup", "counter", w)
    bake("m10-strike", "counter", s, impact=hit)
    bake("m10-recovery", "counter", r)
if species in ("weaver", "bell", "choir", "mortar", "quillback", "siren"):
    from hexapod_motion import CYCLES

    bake("m10-run", "travel", 48, stride=CYCLES[species].stride)
if species in ("harrier", "reaper"):
    bake("m10-run", "travel", 48, stride=STRIDE[species])
if species in ("skate", "leech", "needle", "blister"):
    actor.register_tips()
    bake("m10-run", "travel", 36, stride=actor.stride)
if species in ("mauler", "bastion", "ram"):
    bake("m10-run", "travel", 48, stride=actor.WALK[species], prepare=actor.plant_hocks)
if species == "ram":
    bake("m10-ram-load", "paw", 46)
    bake("m10-ram-charge", "gallop", actor.period, stride=actor.stride)
    bake("m10-ram-brake", "brake", 21)
    bake("m10-wall-stun", "rebound", 60)

export_motion(arm, folder / "strikes.glb", list(actor.TAKES))
