"""The brood's three channelled casts. One continuous curve with an equal
third for each native phase. The animator retimes the phases from snapshots.
Imported armature axes +X in front, -Y upright, +Z to the left. MIT.
"""

import math

from enemy_heavy import CarrierMotion, FWD, UP, SIDE, Keys, minjerk
from hexapod_motion import carry


class Channel(CarrierMotion):
    TAKES = {}

    def __init__(self, arm, species):
        self.species = species
        super().__init__(arm, "carrier")

    def travel(self, action, f, targets):
        carry(self, f / self.TAKES[action][1], targets)

    def channel(self, action, f, targets):
        # The previous idle has already settled on the pad patches. The
        # inherited six-leg solver keeps each patch there as the cage turns.
        getattr(self, self.species)(f)

    def weaver(self, f):
        # Tension crosses the thorax from one spindle to the other. The
        # second drop lands as the line goes taut. The long active section
        # has three small alternating pulls, never an extra strike.
        draw = Keys(
            (0, 0),
            (16, -0.21, "f"),
            (48, 1, "f"),
            (58, 0.94),
            (62, 0.49, "f"),
            (71, 0.79),
            (120, 0.71, "f"),
            (148, -0.08, "f"),
            (180, 0),
        )(f)
        lift = Keys(
            (0, 0),
            (15, -0.31, "f"),
            (46, 1, "f"),
            (60, 0.91),
            (62, -0.13, "f"),
            (66, 0.45),
            (85, 0.37),
            (120, 0.34),
            (139, -0.04),
            (180, 0),
        )(f)
        alive = minjerk((f - 60) / 6) * (1 - minjerk((f - 114) / 10))
        braid = math.sin((f - 63) * math.tau / 19) * alive
        pull = Keys((0, 0), (17, -0.76, "f"), (39, 0.89, "f"), (59, 0, "f"), (68, 0))(f) + 0.36 * braid
        self.body(
            FWD * (-0.68 * draw + 0.47 * alive) + SIDE * 0.42 * pull + UP * 1.04 * lift,
            pitch=-0.186 * lift,
            yaw=0.117 * pull,
            roll=-0.097 * pull,
        )
        self.sac(pitch=0.166 * draw, yaw=-0.252 * pull, tip=0.08 * braid)
        self.head(
            pitch=0.078 * draw, yaw=-0.137 * pull, jaw=0.36 * draw, mandible=0.40 * draw + 0.09 * braid
        )

    def choir(self, f):
        # Lower the face, lift the organ. The crown and the flexible pipes
        # counter-rotate. A pressure wave passes from the throat to the sac,
        # followed by one long exhalation on the heal.
        intake = Keys(
            (0, 0),
            (14, -0.17, "f"),
            (46, 1, "f"),
            (60, 0.93),
            (70, 0.32),
            (84, 0.49),
            (115, 0.17),
            (143, -0.06, "f"),
            (180, 0),
        )(f)
        exhale = Keys(
            (51, 0), (59, 0.08), (65, 1, "f"), (84, 0.5), (109, 0.33), (136, -0.11), (161, 0.03), (180, 0)
        )(f)
        breathe = 0.089 * math.sin(f * 0.37) * minjerk(f / 27) * (1 - minjerk((f - 107) / 39))
        self.body(
            UP * (0.65 * intake - 0.47 * exhale) + FWD * (0.67 * intake - 0.52 * exhale),
            pitch=0.187 * intake,
            roll=0.036 * intake + 0.35 * breathe,
        )
        self.sac(
            pitch=0.172 * intake - 0.19 * exhale + 0.61 * breathe,
            yaw=0.082 * intake,
            squash=-0.05 * intake + 0.092 * exhale,
            tip=-0.18 * intake,
        )
        self.head(
            pitch=-0.129 * intake - 0.31 * exhale,
            yaw=-0.045 * intake,
            jaw=0.196 * intake + 0.52 * exhale,
            mandible=0.15 * intake + 0.32 * exhale,
        )

    def bell(self, f):
        # Start low and fill the bell from the legs. Hold the full diameter
        # for the warning. At the ring, the skirt folds rapidly and the cage
        # drops between the knees. The four joints absorb the rebound.
        fill = Keys((0, 0), (12, -0.22, "f"), (42, 1, "f"), (57, 0.93), (60, 1, "f"), (114, 0))(f)
        rebound = Keys(
            (59, 0), (78, 0.7), (93, 1, "f"), (117, 0.63), (135, -0.34, "f"), (154, 0.08), (180, 0)
        )(f)
        self.body(UP * (1.43 * fill - 1.23 * rebound), pitch=-0.045 * fill, roll=0.017 * fill)
        self.head(pitch=0.04 * fill - 0.12 * rebound, jaw=0.15 * fill + 0.48 * rebound)
