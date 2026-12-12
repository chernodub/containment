"""Bathys, a salvage exosuit built on the K10 contact skeleton. Original MIT."""

import kit
import materials as M
from helmet import Helmet
from mathutils import Vector as V
from salvage import Salvage


class BathysHelmet(Helmet):
    # Pressure hull for the projecting face bowl.
    profile = [
        (-0.166, 0.072, 0.088, -0.005),
        (-0.143, 0.112, 0.127, 0.002),
        (-0.083, 0.143, 0.162, 0.013),
        (-0.035, 0.151, 0.169, 0.014),
        (0.038, 0.152, 0.173, 0.013),
        (0.091, 0.141, 0.151, 0.006),
        (0.134, 0.117, 0.127, -0.003),
        (0.16, 0.075, 0.081, -0.009),
        (0.172, 0.015, 0.017, -0.008),
    ]

    def build(self):
        hull = self.skull()
        hull.data.materials[0] = M.get("marine_blue")
        hull["k12Role"] = "marine_blue"
        # One uninterrupted smoke-glass aperture wraps below the cheek line.
        aperture = [
            (-74, 1),
            (-63, -14),
            (-38, -31),
            (-21, -37),
            (21, -37),
            (38, -31),
            (63, -14),
            (74, 1),
            (69, 19),
            (53, 30),
            (24, 34),
            (-24, 34),
            (-53, 30),
            (-69, 19),
        ]
        self.add(
            kit.lens(
                "deep glass",
                aperture,
                self.front,
                self.bvh,
                0.016,
                count=92 if self.high else 42,
                rings=8 if self.high else 4,
                collection=self.col,
            ),
            "visor",
        )
        for label, lift, width, depth, role in [
            ("aperture gasket", 0.013, 0.024, 0.016, "graphite"),
            ("bronze retaining band", 0.022, 0.009, 0.009, "copper"),
        ]:
            path = kit.surface_path(self.bvh, self.front, aperture, lift, samples=92 if self.high else 44)
            self.add(kit.ribbon(label, path, width, depth, collection=self.col), role)
        self.plate(
            "brow lintel",
            [
                (-82, 16),
                (-59, 28),
                (-26, 33),
                (26, 33),
                (59, 28),
                (82, 16),
                (86, 31),
                (49, 47),
                (-49, 47),
                (-86, 31),
            ],
            "ceramic",
            standoff=0.028,
            thickness=0.021,
            profile="lip",
            samples=36,
        )
        self.plate(
            "pressure dome",
            [
                (-53, 34),
                (-68, 5),
                (-56, -36),
                (-29, -66),
                (29, -66),
                (56, -36),
                (68, 5),
                (53, 34),
                (23, 50),
                (-23, 50),
            ],
            "ceramic",
            self.top,
            0.017,
            0.017,
            0.005,
            samples=44,
        )
        self.plate(
            "rescue blaze",
            [(-16, 47), (-17, 5), (-8, -11), (-8, -59), (8, -59), (8, -11), (17, 5), (16, 47)],
            "fuel",
            self.top,
            0.029,
            0.012,
            0.002,
            "plain",
            3,
            samples=32,
        )
        self.plate(
            "crown marker",
            [(-7, 38), (-8, 12), (8, 12), (7, 38)],
            "glow",
            self.top,
            0.036,
            0.008,
            0.001,
            "plain",
            2,
        )
        for s in (-1, 1):

            def face(label, coords, role, lift=0.025, d=0.014):
                self.plate(
                    label,
                    [(x * s, y) for x, y in coords],
                    role,
                    standoff=lift,
                    thickness=d,
                    crown=0.002,
                    profile="plain",
                    fil=2.2,
                    samples=22,
                )

            face(
                "jaw outrigger",
                [(20, -42), (47, -31), (76, 1), (107, -9), (96, -44), (52, -60), (21, -58)],
                "ceramic",
            )
            face(
                "temple outrigger",
                [(73, 8), (75, 31), (114, 48), (135, 27), (117, -12), (83, -12)],
                "graphite",
                0.018,
            )
            face("visor readout", [(16, 23), (45, 19), (58, 15), (49, 22), (17, 28)], "glow", 0.024, 0.007)
            face("seal inset", [(36, -43), (66, -29), (86, -25), (75, -36), (42, -52)], "gunmetal", 0.035, 0.01)
            self.hub(
                "lockwheel",
                s * 97,
                3,
                0.069,
                [
                    (1.18, 0.023, "gunmetal"),
                    (0.96, 0.017, "ceramic"),
                    (0.68, 0.009, "fuel"),
                    (0.41, 0.01, "graphite"),
                ],
            )
            self.hub(
                "dive lamp",
                s * 68,
                26,
                0.031,
                [(1.3, 0.02, "graphite"), (1.05, 0.016, "steel"), (0.78, 0.005, "glow")],
            )
        self.plate(
            "jaw beam",
            [(-34, -42), (0, -38), (34, -42), (37, -58), (0, -70), (-37, -58)],
            "gunmetal",
            standoff=0.028,
        )
        self.plate(
            "aft ceramic",
            [(116, 25), (136, -39), (180, -49), (224, -39), (244, 25), (205, 42), (155, 42)],
            "ceramic",
            standoff=0.015,
            samples=32,
        )
        self.plate("aft vent", [(139, 9), (145, -19), (215, -19), (221, 9)], "graphite", standoff=0.026)
        for h in (-12, 0):
            self.plate(
                "locator",
                [(152, h), (208, h), (208, h + 5), (152, h + 5)],
                "glow" if h == 0 else "steel",
                standoff=0.034,
                thickness=0.009,
                profile="plain",
                crown=0,
                fil=1,
            )
        return self.parts


class Bathys(Salvage):
    """Reuse the fitting utilities and the articulated glove interface."""

    def build_body(self):
        self.group = "body"
        rows = [
            (0.815, 0.096, 0.081),
            (0.901, 0.154, 0.107),
            (1.023, 0.196, 0.137),
            (1.092, 0.179, 0.121),
            (1.139, 0.169, 0.11),
            (1.213, 0.169, 0.124),
            (1.296, 0.19, 0.139),
            (1.37, 0.216, 0.148),
            (1.48, 0.247, 0.165),
            (1.587, 0.251, 0.151),
            (1.662, 0.185, 0.127),
            (1.721, 0.085, 0.081),
        ]
        sections = []
        for z, w, d in rows:
            skin = (
                {"hips": 1}
                if z < 1.114
                else {"hips": 0.28, "spine": 0.72}
                if z < 1.24
                else {"spine": 0.45, "ribs": 0.55}
                if z < 1.36
                else {"ribs": 1}
            )
            sections.append(((0, 0.009, z), w, d, skin))
        self.loft("torso", sections, segments=32 if self.high else 18)
        self.loft(
            "collar liner",
            [
                ((0, 0, z), r, r * 0.92, {"ribs": 1 - f, "neck": f})
                for z, r, f in [
                    (1.592, 0.129, 0.15),
                    (1.681, 0.131, 0.49),
                    (1.731, 0.101, 0.81),
                    (1.784, 0.086, 0.94),
                ]
            ],
            "rubber",
        )
        for h, r, d, role in [
            (1.66, 0.182, 0.047, "marine_blue"),
            (1.694, 0.176, 0.024, "ceramic"),
            (1.714, 0.146, 0.016, "copper"),
        ]:
            self.ring("locking collar", (0, 0, h), (0, 0, 1), r, d, role, "ribs")
        for side in ("R", "L"):
            self.arm(side)
            self.leg(side)
            self.glove(side)
            self.boot(side)
        self.breastplate()

    def breastplate(self):
        for i in range(3):
            z = 1.114 + i * 0.071
            self.torso_plate(
                "floating rib",
                [
                    (-66, z + 0.034),
                    (-30, z),
                    (30, z),
                    (66, z + 0.034),
                    (66, z + 0.104),
                    (16, z + 0.061),
                    (-16, z + 0.061),
                    (-66, z + 0.104),
                ],
                "marine_blue",
                "hips" if i == 0 else "spine",
                0.018,
                0.014,
                0.005,
                fil=3,
            )
        for s in (-1, 1):

            def plate(label, coords, role, offset=0.025):
                self.torso_plate(
                    label,
                    [(s * x, z) for x, z in coords],
                    role,
                    standoff=offset,
                    thickness=0.017,
                    crown=0.004,
                    fil=3,
                )

            plate(
                "cuirass",
                [(2, 1.31), (34, 1.342), (67, 1.428), (75, 1.534), (46, 1.622), (3, 1.571)],
                "marine_blue",
            )
            plate(
                "shoulder yoke",
                [(9, 1.42), (52, 1.498), (73, 1.607), (55, 1.66), (29, 1.617), (8, 1.544)],
                "ceramic",
                0.042,
            )
            plate("yoke flash", [(20, 1.473), (52, 1.527), (54, 1.565), (20, 1.521)], "fuel", 0.054)
            plate(
                "lateral gusset", [(65, 1.284), (109, 1.328), (125, 1.508), (91, 1.61), (73, 1.454)], "gunmetal"
            )
            self.box(
                "hip locker",
                (s * 0.161, 0.085, 1.005),
                0.116,
                0.174,
                0.102,
                0.018,
                "marine_blue",
                "hips",
                normal=(s * 0.77, 0.66, 0),
                edge=0.007,
            )
            self.box(
                "lid latch",
                (s * 0.196, 0.116, 1.045),
                0.092,
                0.036,
                0.027,
                0.009,
                "steel",
                "hips",
                normal=(s * 0.77, 0.66, 0),
            )
        for r, h, d, role in [
            (0.084, 0.178, 0.038, "graphite"),
            (0.07, 0.207, 0.026, "steel"),
            (0.057, 0.227, 0.013, "graphite"),
            (0.043, 0.237, 0.008, "glow"),
        ]:
            self.turned(
                "chest beacon",
                (0, h, 1.479),
                [(0, 0), (r, 0), (r, d * 0.72), (0.91 * r, d), (0, d)],
                role,
                (0, 1, 0),
                sides=18,
            )
        # Belt follows the garment ellipse. The rear lumbar guard stays
        # on the pelvis so the battery can rotate independently with the ribs.
        self.loft(
            "rescue belt",
            [
                ((0, 0.009, z), w, d, {"hips": 1})
                for z, w, d in [
                    (1.003, 0.202, 0.149),
                    (1.017, 0.209, 0.154),
                    (1.085, 0.202, 0.146),
                    (1.101, 0.186, 0.139),
                ]
            ],
            "webbing",
            segments=32 if self.high else 18,
        )
        self.box("lumbar pad", (0, -0.127, 1.067), 0.296, 0.151, 0.093, 0.027, "marine_blue", "hips", edge=0.009)
        for s in (-1, 1):
            self.box(
                "field pouch",
                (s * 0.092, -0.163, 1.012),
                0.148,
                0.154,
                0.071,
                0.019,
                "webbing",
                "hips",
                normal=(s * 0.28, -1, 0),
                edge=0.009,
            )
            self.box(
                "flap",
                (s * 0.096, -0.199, 1.052),
                0.134,
                0.057,
                0.024,
                0.014,
                "gunmetal",
                "hips",
                normal=(s * 0.28, -1, 0),
            )
            self.box("flap catch", (s * 0.096, -0.21, 1.028), 0.037, 0.051, 0.023, 0.005, "copper", "hips")
            self.tube(
                "umbilical",
                [
                    (s * 0.148, -0.178, 1.417),
                    (s * 0.188, -0.171, 1.328),
                    (s * 0.154, -0.146, 1.216),
                    (s * 0.116, -0.113, 1.119),
                ],
                0.021,
                "gunmetal",
                smooth=3,
            )
            self.box(
                "tether cleat",
                (s * 0.105, 0.171, 1.389),
                0.053,
                0.081,
                0.037,
                0.011,
                "steel",
                normal=(s * 0.32, 1, 0),
            )
            self.box(
                "tether strap",
                (s * 0.106, 0.188, 1.389),
                0.03,
                0.051,
                0.018,
                0.006,
                "graphite",
                normal=(s * 0.32, 1, 0),
            )
        self.box("clasp", (0, 0.159, 1.058), 0.153, 0.076, 0.059, 0.013, "steel", "hips", normal=(0, 1, 0))
        self.box(
            "clasp insert", (0, 0.189, 1.058), 0.095, 0.043, 0.015, 0.008, "graphite", "hips", normal=(0, 1, 0)
        )

    def arm(self, side):
        s = 1 if side == "R" else -1
        upper, fore, hand = [n + "." + side for n in ("upper_arm", "forearm", "hand")]
        a, b, c = [self.j[k] for k in (upper, fore, hand)]
        name = "arm " + side
        rows = [
            (a - V((s * 0.083, 0, 0)), 0.088, 0.089, {"ribs": 0.7, upper: 0.3}),
            (a, 0.108, 0.107, {upper: 1}),
            (a.lerp(b, 0.34), 0.097, 0.099, {upper: 1}),
            (a.lerp(b, 0.73), 0.082, 0.084, {upper: 1}),
            (a.lerp(b, 0.94), 0.077, 0.074, {upper: 0.71, fore: 0.29}),
            (b, 0.071, 0.071, {upper: 0.45, fore: 0.55}),
            (b.lerp(c, 0.13), 0.082, 0.082, {fore: 1}),
            (b.lerp(c, 0.32), 0.091, 0.082, {fore: 1}),
            (b.lerp(c, 0.78), 0.063, 0.061, {fore: 1}),
            (c, 0.052, 0.054, {fore: 0.6, hand: 0.4}),
        ]
        self.loft(name, rows)
        self.limb_plate(
            "humeral shield",
            name,
            a,
            b,
            side,
            [(-62, 0.065), (92, 0.064), (129, 0.108), (132, 0.202), (55, 0.266), (-45, 0.208)],
            "marine_blue",
            upper,
            0.021,
            0.015,
            0.005,
            radius=0.101,
        )
        self.limb_plate(
            "forearm shell",
            name,
            b,
            c,
            side,
            [(-89, 0.063), (-42, 0.025), (26, 0.04), (98, 0.087), (112, 0.221), (64, 0.273), (-76, 0.231)],
            "ceramic",
            fore,
            0.022,
            0.014,
            0.005,
        )
        self.limb_plate(
            "cuff inset",
            name,
            b,
            c,
            side,
            [(-56, 0.077), (33, 0.072), (42, 0.116), (21, 0.226), (-48, 0.202)],
            "marine_blue",
            fore,
            0.034,
            0.013,
            0.002,
        )
        for f, r, role in [(0.80, 0.094, "gunmetal"), (0.865, 0.089, "steel")]:
            self.ring("upper coupling", a.lerp(b, f), b - a, r, 0.021, role, upper)
        for f, r, role in [(0.72, 0.074, "fuel"), (0.82, 0.071, "graphite"), (0.9, 0.066, "steel")]:
            self.ring("wrist lock", b.lerp(c, f), c - b, r, 0.023, role, fore)
        self.box(
            "elbow joint",
            b + V((0.066 * s, 0, 0)),
            0.106,
            0.108,
            0.046,
            0.039,
            "gunmetal",
            fore,
            normal=(s, 0, 0),
        )

    def leg(self, side):
        th, sh = "thigh." + side, "shin." + side
        a, b, c = self.j[th], self.j[sh], self.t[sh]
        name = "leg " + side
        self.loft(
            name,
            [
                (a + V((0, 0, 0.048)), 0.112, 0.105, {"hips": 0.61, th: 0.39}),
                (a.lerp(b, 0.128), 0.128, 0.134, {th: 1}),
                (a.lerp(b, 0.41), 0.116, 0.124, {th: 1}),
                (a.lerp(b, 0.76), 0.092, 0.101, {th: 1}),
                (a.lerp(b, 0.932), 0.089, 0.09, {th: 0.82, sh: 0.18}),
                (b, 0.081, 0.084, {th: 0.5, sh: 0.5}),
                (b.lerp(c, 0.11), 0.093, 0.091, {sh: 1}),
                (b.lerp(c, 0.34), 0.103, 0.116, {sh: 1}),
                (b.lerp(c, 0.71), 0.079, 0.081, {sh: 1}),
                (b.lerp(c, 0.97), 0.065, 0.068, {sh: 1}),
            ],
        )
        self.limb_plate(
            "thigh saddle",
            name,
            a,
            b,
            side,
            [(-53, 0.108), (12, 0.059), (112, 0.131), (135, 0.269), (73, 0.366), (-39, 0.289)],
            "marine_blue",
            th,
            0.019,
            0.016,
            0.005,
            radius=0.12,
        )
        self.limb_plate(
            "thigh shell",
            name,
            a,
            b,
            side,
            [(-46, 0.133), (14, 0.104), (54, 0.155), (41, 0.278), (22, 0.321), (-38, 0.269)],
            "ceramic",
            th,
            0.033,
            0.016,
            0.003,
            radius=0.12,
        )
        self.limb_plate(
            "thigh band",
            name,
            a,
            b,
            side,
            [(-44, 0.166), (45, 0.192), (41, 0.224), (-44, 0.198)],
            "fuel",
            th,
            0.046,
            0.01,
            0.001,
            radius=0.12,
            fil=2,
        )
        self.limb_plate(
            "knee shield",
            name,
            b,
            c,
            side,
            [(15, -0.032), (78, -0.079), (145, -0.046), (154, 0.033), (100, 0.107), (25, 0.075)],
            "gunmetal",
            sh,
            0.026,
            0.016,
            0.007,
        )
        self.limb_plate(
            "tibial shell",
            name,
            b,
            c,
            side,
            [(-24, 0.127), (48, 0.066), (121, 0.109), (130, 0.228), (78, 0.392), (31, 0.346), (-29, 0.222)],
            "ceramic",
            sh,
            0.022,
            0.016,
            0.006,
        )
        self.limb_plate(
            "instep",
            name,
            b,
            c,
            side,
            [(45, 0.133), (97, 0.13), (90, 0.322), (64, 0.34)],
            "marine_blue",
            sh,
            0.036,
            0.014,
            0.003,
        )
        self.limb_plate(
            "heel guard",
            name,
            b,
            c,
            side,
            [(-127, 0.238), (-75, 0.217), (-13, 0.27), (-25, 0.395), (-89, 0.415), (-137, 0.35)],
            "marine_blue",
            sh,
            0.019,
            0.016,
            0.004,
        )
        self.limb_plate(
            "heel reflective",
            name,
            b,
            c,
            side,
            [(-123, 0.294), (-37, 0.292), (-39, 0.314), (-122, 0.32)],
            "fuel",
            sh,
            0.031,
            0.011,
            0.002,
            fil=2,
        )
        for f, r in [(0.695, 0.105), (0.76, 0.099)]:
            self.ring("thigh seal", a.lerp(b, f), b - a, r, 0.026, "webbing", th)

    def build_rig(self, rig):
        self.group = rig
        color = M.RIG_COLOUR.get(rig, "fuel")
        lamp = M.RIG_GLOW.get(rig, "glow")
        self.box("power spine", (0, -0.183, 1.472), 0.286, 0.352, 0.141, 0.057, "marine_blue", edge=0.014)
        self.box("aft bumper", (0, -0.259, 1.484), 0.174, 0.297, 0.053, 0.038, "ceramic", edge=0.008)
        self.box("diagnostics", (0, -0.281, 1.51), 0.126, 0.196, 0.033, 0.021, "graphite", edge=0.007)
        for j in range(3):
            self.box(
                "status bar",
                (0, -0.301, 1.549 - j * 0.041),
                0.092,
                0.022,
                0.013,
                0.006,
                lamp if j == 0 else "steel",
            )
        for side, s in [("L", -1), ("R", 1)]:
            bone = "shoulder." + side
            a = self.j["upper_arm." + side]
            normal = V((s * 0.804, -0.159, 0.579)).normalized()
            center = a + V((s * 0.074, -0.021, 0.052))
            self.box("shoulder damper", center, 0.292, 0.235, 0.127, 0.073, "graphite", bone, normal, edge=0.021)
            for j in range(2):
                anchor = center + normal * (0.069 - 0.02 * j) + V((0, 0, 0.048 - 0.094 * j))
                self.box(
                    "floating shoulder leaf",
                    anchor,
                    0.294 - 0.025 * j,
                    0.144,
                    0.082,
                    0.041,
                    color if not j else "marine_blue",
                    bone,
                    normal,
                    edge=0.014,
                    paint=not j,
                )
            self.box(
                "rescue stripe",
                center + normal * 0.118 + V((0, 0, 0.061)),
                0.072,
                0.128,
                0.018,
                0.009,
                "ceramic",
                bone,
                normal,
            )
            self.box(
                "shoulder light",
                center + normal * 0.099 + V((0, 0.003, -0.036)),
                0.135,
                0.024,
                0.024,
                0.009,
                lamp,
                bone,
                normal,
            )
            for sign in (-1, 1):
                self.box(
                    "shoulder inlay",
                    center + normal * 0.114 + V((0, sign * 0.074, 0.049)),
                    0.019,
                    0.084,
                    0.013,
                    0.005,
                    "graphite",
                    bone,
                    normal,
                    edge=0.002,
                )
            p = V((s * 0.131, -0.225, 1.462))
            axis = V((s * 0.18, -0.19, 1)).normalized()
            if rig == "breacher":
                self.box(
                    "shock housing",
                    p,
                    0.132,
                    0.359,
                    0.181,
                    0.036,
                    "amber",
                    normal=(s * 0.48, -1, 0.19),
                    edge=0.014,
                )
                for j in range(3):
                    self.box(
                        "roll guard",
                        p + V((s * 0.021, -0.078, 0.097 - j * 0.093)),
                        0.138,
                        0.038,
                        0.063,
                        0.008,
                        "gunmetal",
                        normal=(s * 0.44, -1, 0.14),
                    )
            elif rig == "arc":
                self.turned(
                    "coil spine",
                    p,
                    [(0, -0.134), (0.042, -0.13), (0.044, 0.276), (0.022, 0.31), (0, 0.31)],
                    "steel",
                    axis,
                )
                for j in range(5):
                    self.ring(
                        "inductor",
                        p + axis * (0.029 + j * 0.048),
                        axis,
                        0.068,
                        0.025,
                        "violet" if j % 2 == 0 else lamp,
                        "ribs",
                    )
            else:
                h = 0.212 if rig == "pyro" else 0.155
                self.turned(
                    "pressure cell",
                    p,
                    [
                        (0, -0.17),
                        (0.055, -0.164),
                        (0.079, -0.112),
                        (0.079, h - 0.057),
                        (0.056, h),
                        (0.039, h + 0.012),
                        (0, h + 0.012),
                    ],
                    color if rig != "base" else "gunmetal",
                    axis,
                )
                for k in (-0.08, 0.063):
                    self.ring("clamp", p + axis * k, axis, 0.084, 0.031, "steel", "ribs")
                if rig == "cryo":
                    for j in range(4):
                        self.box(
                            "chiller fin",
                            p + V((s * 0.012, -0.066, 0.118 - 0.052 * j)),
                            0.127,
                            0.023,
                            0.083,
                            0.01,
                            "ceramic",
                            normal=(s * 0.4, -1, 0.35),
                        )
                elif rig == "pyro":
                    self.turned(
                        "exhaust",
                        p + axis * h,
                        [
                            (0, 0),
                            (0.058, 0),
                            (0.059, 0.068),
                            (0.049, 0.081),
                            (0.04, 0.081),
                            (0.032, 0.042),
                            (0, 0.042),
                        ],
                        "heat",
                        axis,
                    )
                    self.ring("heat gauge", p + axis * (h + 0.034), axis, 0.061, 0.018, lamp, "ribs")
        self.group = "body"
