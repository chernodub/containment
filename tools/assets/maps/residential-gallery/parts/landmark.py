"""Arrival bulkhead landmark and multi-rank boarding luggage queue for Residential gallery:
1. Sealed Arrival Bulkhead (`X = 9.20..15.68, Y = -19.25, Z <= 2.28 m`):
   - Splayed structural boarding portal with chamfered piers, cast deck shoes, hex bolt rows,
     rubber jamb seals and recessed pier red lock repeaters (`group="sealed-lamp"`).
   - Grooved machined steel disembarkation threshold ramp with worn cart wheel tracks.
   - Twin closed blast leaves with recessed armor coffers, brushed steel kick-plates, central
     rubber/dark meeting seam, 6-spoke forged brass/steel dogging handwheel, twin horizontal
     steel locking bars through 6 cast brass keeper brackets, and high thick-glass armoured
     boarding vision slits looking into a dim unpowered embarkation gangway spine.
   - Central sealed red lock strip (`group="sealed-lamp"`) and overhanging structural lintel
     brow (`Z = 1.98..2.28 m`) carrying three angled cast dark floodlight cowls with glowing
     `flood` lenses (`group="arrival-lamp"`).
2. Multi-rank boarding luggage queue matched 1:1 to `SOLID_WEST_CART`, `COVER_QUEUE_CART`,
   and `SOLID_MANIFEST`, including brass boarding stanchions with woven queue straps,
   loaded bellhop carts, the child's terracotta travel suitcase, the fluted wood arrival
   manifest podium (blank folio sheets — zero text), propped-open hollow family steamer
   trunk packed with folded clothes and a keepsake box, and stacked personal valises.
3. The AI's Eye (`X = 19.20, Y = -19.46, Z = 2.08 m`): bolted corner bracket at the
   Arrival Bulkhead / Cabin 1 junction, articulated gimbal yoke, armoured sensor pod aimed
   south-southeast down the public street, and recessed glowing `amber` lens (`group="ai-eye"`).
"""

import math
import sys
from pathlib import Path

import numpy as np

_PARTS = str(Path(__file__).resolve().parent)
if _PARTS not in sys.path:
    sys.path.insert(0, _PARTS)

from kit import surface  # noqa: E402
from kit.shapes import circle, outline, rect, round_bar, slot  # noqa: E402
from shared import (  # noqa: E402
    ARRIVAL_GATE_CX,
    ARRIVAL_GATE_X0,
    ARRIVAL_GATE_X1,
    ARRIVAL_WALL_Y,
    CABIN_WEST_X,
    COVER_QUEUE_CART,
    SOLID_MANIFEST,
    SOLID_WEST_CART,
    bar,
    box,
    box_xy,
    build_bellhop_cart,
    build_colony_trunk,
    build_duffel,
    build_suitcase,
    darken,
)

FLAT = (90, 0, 0)  # stands a 2D XY shape upright facing south (-Y)


def build(kit):
    arrival_bulkhead(kit)
    west_queued_cart_and_stanchion(kit)
    second_rank_queue_cart(kit)
    east_manifest_zone(kit)
    ai_eye(kit)


# ------------------------------------------------------------------ 1. Sealed Arrival Bulkhead

def arrival_bulkhead(kit):
    """Sealed disembarkation portal (`X = 9.20..15.68, Y = -19.15..-20.25, Z <= 1.84 m`),
    proportioned as a wide shipboard pressure hatchway so 100% of the lintel brow, cantilevered
    floodlights, red lock bar, armoured vision slits and dogging wheel fit inside Frame 1."""
    with kit.placed(at=(ARRIVAL_GATE_CX, ARRIVAL_WALL_Y - 0.24, 0.0)):
        kit.pivot("sealed-lamp", (0.0, -0.25, 1.53))
        kit.pivot("arrival-lamp", (0.0, -0.50, 1.69))

        _portal_piers(kit)
        _threshold_ramp(kit)
        _blast_leaves(kit)
        _dogging_mechanism(kit)
        _embarkation_gangway(kit)
        _lintel_and_lamps(kit)


def _portal_piers(kit):
    """Splayed west & east pressure piers (`X = ±2.48..±3.24`), deck shoes, seals and repeaters."""
    for side in (-1, 1):
        with kit.mirrored() if side > 0 else kit.placed():
            # Main splayed pier monolith socketing back to local Y = +0.34 (world -19.15, behind -19.25 wall).
            pier_plan = [
                (-3.24, 0.34), (-2.48, 0.34), (-2.48, -0.30),
                (-2.54, -0.42), (-3.16, -0.42), (-3.24, -0.30),
            ]
            pier = kit.plate(
                outline(pier_plan, 0.025), 1.70, edge=0.018, finish="bulkhead",
                at=(0, 0, -0.02), cut=0.55, wear=0.72,
            )
            surface.grime(pier, from_floor=0.48, under=0.35, amount=0.50)

            # Vertical dark-curb bumper pilaster socketed into the south face of the pier.
            pilaster_plan = [
                (-3.04, -0.36), (-2.66, -0.36), (-2.68, -0.45), (-3.02, -0.45),
            ]
            kit.plate(
                outline(pilaster_plan, 0.014), 1.36, edge=0.012, finish="curb",
                at=(0, 0, 0.24), wear=0.80,
            )

            # Heavy cast dark deck shoe anchoring the pier into the deck (`Z = -0.02..0.26`, toe to `Y = -0.51`).
            shoe_yz = [
                (0.30, -0.02), (-0.51, -0.02), (-0.51, 0.09),
                (-0.44, 0.22), (-0.34, 0.26), (0.30, 0.26),
            ]
            shoe = kit.sweep(
                outline(shoe_yz, 0.016), [(-3.26, 0, 0), (-2.46, 0, 0)],
                chamfer=0, finish="dark", wear=0.85,
            )
            surface.grime(shoe, from_floor=0.24, under=0.3, amount=0.55)

            # Steel hex fastener rows down the pier front face and deck shoe cap.
            bolt_pts = [
                (-2.96, -0.45, z) for z in (0.38, 0.68, 0.98, 1.48)
            ] + [
                (-2.74, -0.45, z) for z in (0.38, 0.68, 0.98, 1.48)
            ]
            kit.fasteners(bolt_pts, normal=(0, -1, 0), size=0.042, kind="hex", washer=True, finish="steel", wear=0.7)
            kit.fasteners(
                [(-3.08, -0.46, 0.15), (-2.64, -0.46, 0.15)],
                normal=(0, -0.5, 0.866), size=0.040, kind="hex", finish="steel", wear=0.7,
            )

            # Recessed inner door jamb rubber pressure gasket (`X = -2.50..-2.44`, `Y = -0.24..-0.05`).
            kit.plate(
                rect(0.06, 0.19, 0.012), 1.60, edge=0.008, finish="rubber",
                at=(-2.47, -0.145, 0.03), wear=0.35,
            )

            # Recessed red pier lock repeater at Z = 1.28 m (`group="sealed-lamp"`).
            kit.plate(
                rect(0.24, 0.13, 0.02), 0.055, edge=0.01, finish="dark",
                at=(-2.85, -0.425, 1.28), turn=FLAT, wear=0.45,
            )
            kit.plate(
                rect(0.26, 0.065, 0.01), 0.024, edge=0.006, finish="dark",
                at=(-2.85, -0.465, 1.335), wear=0.5,
            )
            kit.plate(
                slot(0.15, 0.024), 0.036, edge=0.006, finish="sealed",
                group="sealed-lamp", at=(-2.85, -0.458, 1.28), turn=FLAT, wear=0,
            )


def _threshold_ramp(kit):
    """Grooved steel disembarkation threshold ramp (`X = -2.64..+2.64, Y = -0.76..+0.28, Z = -0.02..0.046`)."""
    half_w = 2.64
    ramp_yz = [
        (-0.76, -0.02), (-0.76, 0.010), (-0.38, 0.046),
        (0.28, 0.046), (0.28, -0.02),
    ]
    ramp = kit.sweep(
        outline(ramp_yz, 0.008), [(-half_w, 0, 0), (half_w, 0, 0)],
        chamfer=0, finish="steel", cut=0.42, wear=0.82,
    )

    cx_world = ARRIVAL_GATE_CX

    def wheel_tracks(p):
        dx = np.abs(p[:, 0] - cx_world)
        track_a = np.exp(-((dx - 0.62) / 0.24) ** 2)
        track_b = np.exp(-((dx - 1.52) / 0.26) ** 2)
        on_top = np.clip((p[:, 2] - 0.005) / 0.03, 0, 1)
        return np.clip(np.maximum(track_a, track_b) * 0.72 * on_top, 0, 1)

    surface.tint(ramp, 0xDDE4E8, wheel_tracks, amount=0.85)
    surface.grime(ramp, from_floor=0.06, under=0.2, amount=0.38)

    tread_ys = (-0.66, -0.54, -0.42, -0.30, -0.18)
    for ty in tread_ys:
        if ty < -0.38:
            t = (ty - (-0.76)) / (-0.38 - (-0.76))
            z_surf = 0.010 + t * (0.046 - 0.010)
            pitch = -math.degrees(math.atan2(0.036, 0.38))
        else:
            z_surf = 0.046
            pitch = 0.0
        kit.plate(
            rect(4.78, 0.038, 0.006), 0.018, edge=0.004, finish="dark",
            at=(0.0, ty, z_surf - 0.009), turn=(pitch, 0, 0), wear=0.5,
        )

    for side in (-1, 1):
        cheek_yz = [
            (-0.76, -0.02), (-0.76, 0.022), (-0.38, 0.058),
            (-0.22, 0.058), (-0.22, -0.02),
        ]
        x0 = side * (half_w - 0.04)
        kit.sweep(
            outline(cheek_yz, 0.008), [(x0 - 0.045, 0, 0), (x0 + 0.045, 0, 0)],
            chamfer=0, finish="curb", wear=0.7,
        )


def _blast_leaves(kit):
    """Twin closed disembarkation blast leaves (`X = ±0.03..±2.52, south Y = -0.13, Z = 0.034..1.66`),
    with lower armor coffers, steel kick-plates, central meeting seam, and high armoured vision slits."""
    back_y = 0.03
    skin = 0.16
    face_y = back_y - skin  # -0.13 (world Y = -19.62)

    for side in (-1, 1):
        with kit.mirrored() if side > 0 else kit.placed():
            leaf_outline = outline([(-2.52, 0.034), (-0.03, 0.034), (-0.03, 1.66), (-2.52, 1.66)], 0.014)
            slit_hole = rect(1.60, 0.23, 0.032, x=-1.28, y=1.30)      # Z = 1.185..1.415
            coffer_recess = rect(1.94, 0.72, 0.048, x=-1.28, y=0.73)  # Z = 0.37..1.09
            leaf = kit.plate(
                leaf_outline, skin, holes=[slit_hole],
                recesses=[(coffer_recess, 0.044, 0.026)],
                edge=0.014, finish="bulkhead", at=(0, back_y, 0), turn=FLAT,
                cut=0.55, wear=0.68,
            )
            surface.grime(leaf, from_floor=0.40, under=0.25, amount=0.42)

            for rx in (-1.74, -0.82):
                kit.plate(
                    rect(0.075, 0.62, 0.016), 0.036, edge=0.008, finish="curb",
                    at=(rx, face_y + 0.058, 0.73), turn=FLAT, wear=0.65,
                )

            kick = kit.plate(
                rect(2.26, 0.255, 0.024), 0.032, edge=0.008, finish="steel",
                at=(-1.25, face_y + 0.014, 0.17), turn=FLAT, wear=0.88,
            )
            surface.tint(kick, 0xD8E0E4, lambda p: np.full(len(p), 0.55))
            kick_bolts = [(-2.22 + i * 0.48, face_y - 0.018, 0.265) for i in range(5)]
            kit.fasteners(kick_bolts, normal=(0, -1, 0), size=0.028, kind="dome", finish="dark", wear=0.4)

            _vision_slit_assembly(kit, cx=-1.28, cz=1.30)

    kit.plate(
        rect(0.11, 1.62, 0.01), 0.11, edge=0.006, finish="rubber",
        at=(0.0, -0.01, 0.844), turn=FLAT, wear=0.35,
    )
    kit.plate(
        rect(0.072, 1.58, 0.01), 0.048, edge=0.008, finish="dark",
        at=(0.0, -0.105, 0.83), turn=FLAT, wear=0.65,
    )


def _vision_slit_assembly(kit, cx, cz):
    """Deep chamfered armoured boarding vision slit frame, mullions & closed thick-glass pane."""
    kit.plate(
        rect(1.76, 0.36, 0.042), 0.18,
        holes=[rect(1.58, 0.21, 0.028)],
        edge=0.015, finish="curb", at=(cx, 0.01, cz), turn=FLAT, wear=0.78,
    )
    kit.plate(
        rect(1.62, 0.25, 0.030), 0.141,
        holes=[rect(1.53, 0.175, 0.020)],
        edge=0.008, finish="steel", at=(cx, -0.005, cz), turn=FLAT, wear=0.82,
    )

    for mx in (cx - 0.52, cx + 0.52):
        kit.plate(
            rect(0.042, 0.27, 0.006), 0.064, edge=0.006, finish="steel",
            at=(mx, -0.076, cz), turn=FLAT, wear=0.75,
        )

    kit.plate(
        rect(1.64, 0.27, 0.02), 0.024, edge=0.004, finish="glass",
        at=(cx, -0.038, cz), turn=FLAT, wear=0,
    )


def _dogging_mechanism(kit):
    """Central 6-spoke forged brass/steel dogging handwheel (`Z = 0.75, Y = -0.31`),
    twin horizontal steel locking bars (`Z = 0.54, 0.96, X = ±2.06`), and 6 cast brass keepers."""
    kit.plate(
        rect(0.32, 0.58, 0.04), 0.125, edge=0.016, finish="dark",
        at=(0.0, -0.105, 0.75), turn=FLAT, wear=0.65,
    )
    kit.fasteners(
        [(-0.11, -0.23, 0.51), (0.11, -0.23, 0.51), (-0.11, -0.23, 0.99), (0.11, -0.23, 0.99)],
        normal=(0, -1, 0), size=0.034, kind="hex", finish="steel", wear=0.7,
    )

    bar_y = -0.205
    for bz in (0.54, 0.96):
        bar_sec = outline([(-0.025, -0.028), (0.025, -0.028), (0.025, 0.028), (-0.025, 0.028)], 0.008)
        kit.sweep(bar_sec, [(-2.06, bar_y, bz), (2.06, bar_y, bz)], chamfer=0.012, finish="steel", wear=0.88)

        for sx in (-1, 1):
            kit.plate(
                rect(0.18, 0.13, 0.02), 0.14, edge=0.012, finish="curb",
                at=(sx * 2.12, -0.11, bz), turn=FLAT, wear=0.7,
            )

        for kx in (-1.56, 0.0, 1.56):
            _brass_keeper_bracket(kit, kx, bz, bar_y)

    with kit.placed(at=(0.0, -0.31, 0.75), turn=FLAT):
        hub_profile = [
            (0.0, -0.13), (0.054, -0.13), (0.054, -0.055),
            (0.070, -0.045), (0.070, 0.028), (0.048, 0.042),
            (0.042, 0.056), (0.024, 0.064), (0.0, 0.064),
        ]
        kit.lathe(hub_profile, sides=16, r=0.006, finish="steel", wear=0.85)

        r_maj, r_min = 0.24, 0.026
        rim_profile = [
            (r_maj + r_min * math.cos(a), r_min * math.sin(a))
            for a in np.linspace(0, 2 * math.pi, 10, endpoint=False)
        ]
        kit.lathe(rim_profile, sides=24, r=0, finish="brass", wear=0.92)

        for i in range(6):
            ang = math.radians(i * 60 + 30)
            ca, sa = math.cos(ang), math.sin(ang)
            kit.sweep(
                round_bar(0.016, n=8),
                [(0.046 * ca, 0.046 * sa, 0.010), (0.238 * ca, 0.238 * sa, 0.0)],
                chamfer=0, finish="steel", wear=0.85,
            )
            kit.drum(
                0.022, 0.034, flange=0, n=8, finish="brass",
                at=(0.202 * ca, 0.202 * sa, 0.002),
                turn=(0, 90, i * 60 + 30), wear=0.9,
            )


def _brass_keeper_bracket(kit, x, z, bar_y):
    """Heavy cast brass keeper saddle clamping a horizontal locking bar cleanly against the leaf."""
    kit.plate(
        rect(0.15, 0.17, 0.018), 0.05, edge=0.008, finish="brass",
        at=(x, -0.105, z), turn=FLAT, wear=0.88,
    )
    for sz in (-1, 1):
        kit.plate(
            rect(0.11, 0.145, 0.012), 0.032, edge=0.006, finish="brass",
            at=(x, bar_y + 0.025, z + sz * 0.042 - 0.016), wear=0.9,
        )
    kit.plate(
        rect(0.115, 0.12, 0.014), 0.030, edge=0.007, finish="brass",
        at=(x, bar_y - 0.022, z), turn=FLAT, wear=0.92,
    )
    kit.fasteners(
        [(x, -0.155, z + 0.064), (x, -0.155, z - 0.064)],
        normal=(0, -1, 0), size=0.025, kind="hex", finish="dark", wear=0.4,
    )


def _embarkation_gangway(kit):
    """Dim unpowered embarkation gangway spine behind the vision slits (`Y = +0.08..+3.55, Z = -0.05..1.80`)."""
    near_y, far_y = 0.08, 3.55
    half_w = 2.86
    roof_top = 1.80

    with kit.collect() as shell:
        kit.plate(
            box_xy(-half_w, half_w, near_y, far_y), 0.07, edge=0,
            finish="hull", at=(0, 0, -0.05), cut=0.7, wear=0,
        )
        for side in (-1, 1):
            wx = side * half_w
            kit.plate(
                box_xy(min(wx, wx + side * 0.12), max(wx, wx + side * 0.12), near_y, far_y),
                roof_top - 0.02, edge=0, finish="hull", at=(0, 0, -0.05), cut=0.7, wear=0,
            )
        kit.plate(
            box_xy(-half_w - 0.12, half_w + 0.12, near_y, far_y), 0.10, edge=0,
            finish="hull", at=(0, 0, roof_top - 0.10), cut=0.8, wear=0,
        )
        kit.plate(
            box_xy(-half_w - 0.12, half_w + 0.12, far_y - 0.10, far_y + 0.04),
            roof_top + 0.05, edge=0, finish="dark", at=(0, 0, -0.05), wear=0,
        )

    with kit.collect() as spine_ribs:
        for ry in np.linspace(near_y + 0.32, far_y - 0.35, 6):
            kit.plate(
                rect(half_w * 1.82, 0.10, 0.01), 0.042, edge=0.006,
                finish="steel", at=(0, float(ry), 0.014), wear=0.5,
            )

        # 4 curved brushed-steel gangway arch ribs + stowed handrails directly in the vision-slit sightline.
        arch_path = [
            (-half_w + 0.08, 0, -0.02),
            (-half_w + 0.08, 0, 1.26),
            (-half_w + 0.46, 0, 1.66),
            (half_w - 0.46, 0, 1.66),
            (half_w - 0.08, 0, 1.26),
            (half_w - 0.08, 0, -0.02),
        ]
        rib_sec = outline([(-0.085, -0.11), (0.085, -0.11), (0.065, 0.11), (-0.065, 0.11)], 0.012)
        for ay in (0.48, 1.18, 1.92, 2.70):
            kit.sweep(
                rib_sec, [(x, ay, z) for x, _, z in arch_path],
                bend=0.22, up=(0, -1, 0), chamfer=0, finish="steel", wear=0.75,
            )

        for side in (-1, 1):
            for hx in (side * 2.18, side * 1.16):
                kit.sweep(
                    round_bar(0.026, n=8),
                    [(hx, near_y + 0.18, 1.14), (hx, far_y - 0.25, 1.14)],
                    chamfer=0, finish="steel", wear=0.75,
                )
                kit.sweep(
                    round_bar(0.020, n=8),
                    [(hx, near_y + 0.18, 0.78), (hx, far_y - 0.25, 0.78)],
                    chamfer=0, finish="steel", wear=0.6,
                )
                for py in (0.48, 1.18, 1.92, 2.70):
                    kit.sweep(
                        round_bar(0.022, n=8),
                        [(hx, py, -0.02), (hx, py, 1.15)],
                        chamfer=0, finish="curb", wear=0.5,
                    )

    darken(
        shell,
        lambda p: 0.45 + 0.53 * np.clip((p[:, 1] - (ARRIVAL_WALL_Y - 0.16)) / 2.4, 0, 1) ** 0.65,
    )
    darken(
        spine_ribs,
        lambda p: 0.10 + 0.72 * np.clip((p[:, 1] - (ARRIVAL_WALL_Y - 0.16)) / 2.8, 0, 1) ** 0.75,
    )


def _lintel_and_lamps(kit):
    """Sealed red lock bar (`Z = 1.53`) and overhanging structural lintel brow (`Z = 1.63..1.84 m`)
    with three cantilevered cast dark floodlight cowls (`group="arrival-lamp"`)."""
    brow_yz = [
        (0.34, 1.63), (-0.18, 1.63), (-0.34, 1.68),
        (-0.34, 1.77), (-0.24, 1.825), (0.34, 1.825),
    ]
    brow = kit.sweep(
        outline(brow_yz, 0.016), [(-3.26, 0, 0), (3.26, 0, 0)],
        chamfer=0, finish="bulkhead", cut=0.65, wear=0.75,
    )
    surface.grime(brow, from_floor=0, under=0.45, amount=0.38)

    bolster_yz = [
        (0.34, 1.61), (-0.20, 1.61), (-0.36, 1.67),
        (-0.36, 1.79), (-0.26, 1.84), (0.34, 1.84),
    ]
    for bx in (-3.16, -1.76, 1.76, 3.16):
        kit.sweep(
            outline(bolster_yz, 0.014), [(bx - 0.09, 0, 0), (bx + 0.09, 0, 0)],
            chamfer=0, finish="curb", wear=0.82,
        )
    kit.plate(
        rect(6.16, 0.08, 0.012), 0.020, edge=0.005, finish="dark",
        at=(0.0, -0.10, 1.812), wear=0.5,
    )
    kit.fasteners(
        [(x, -0.10, 1.832) for x in (-2.60, -1.10, 0.0, 1.10, 2.60)],
        normal=(0, 0, 1), size=0.030, kind="hex", finish="steel", wear=0.7,
    )

    with kit.placed(at=(0.0, -0.25, 1.53), turn=(26, 0, 0)):
        kit.plate(
            rect(2.48, 0.13, 0.024), 0.14, edge=0.012, finish="dark",
            at=(0.0, 0.08, 0.0), turn=FLAT, wear=0.4,
        )
        kit.plate(
            slot(2.26, 0.032), 0.036, edge=0.006, finish="sealed",
            group="sealed-lamp", at=(0.0, -0.052, 0.0), turn=FLAT, wear=0,
        )
        for sx in (-1.16, 1.16):
            kit.plate(
                rect(0.085, 0.145, 0.01), 0.072, edge=0.008, finish="steel",
                at=(sx, -0.015, 0.0), turn=FLAT, wear=0.82,
            )

    for lx in (-1.76, 0.0, 1.76):
        _floodlight_cowl(kit, lx, -0.50, 1.69)


def _floodlight_cowl(kit, lx, ly, lz):
    """Single angled cast dark boarding floodlight cowl cantilevered from the lintel brow."""
    # Cantilevered dark-curb mounting boom projecting south from the lintel brow (`Y = -0.22..-0.51`).
    kit.sweep(
        outline(box(0.11, 0.075), 0.012),
        [(lx, -0.22, lz + 0.10), (lx, ly + 0.06, lz + 0.06), (lx, ly, lz + 0.01)],
        bend=0.05, chamfer=0, finish="curb", wear=0.65,
    )
    # Lamp head tilted 18 deg below horizontal facing south (-Y): local +Z = (0, -0.951, -0.309).
    with kit.placed(at=(lx, ly, lz), turn=(108, 0, 0)):
        # Closed revolved dark cast cowl with deep reflector cavity (CCW in (r, z)).
        cowl = [
            (0.0, -0.02), (0.056, -0.02), (0.072, 0.026), (0.126, 0.068),
            (0.136, 0.110), (0.118, 0.112), (0.108, 0.074), (0.066, 0.036), (0.0, 0.032),
        ]
        kit.lathe([(*p, 0) for p in cowl], sides=18, finish="dark", wear=0.45)

        # Machined steel front bezel ring framing the lens mouth (CCW in (r, z)).
        bezel = [
            (0.108, 0.092), (0.142, 0.092), (0.142, 0.118), (0.128, 0.130),
            (0.112, 0.130), (0.106, 0.116),
        ]
        kit.lathe([(*p, 0) for p in bezel], sides=18, finish="steel", wear=0.65)

        # Cast dark top glare-hood visor arching over the upper half of the bezel.
        visor_outer = [(-0.124, 0.02), (-0.104, 0.104), (-0.044, 0.144), (0.044, 0.144), (0.104, 0.104), (0.124, 0.02)]
        visor_poly = list(visor_outer) + [(x * 0.87, y * 0.87) for x, y in reversed(visor_outer)]
        kit.sweep(outline(visor_poly, 0), [(0, 0, 0.082), (0, 0, 0.148)], chamfer=0, finish="dark", wear=0.35)

        # Recessed convex glowing `flood` lens (`group="arrival-lamp"`).
        lens = [(0.0, 0.042), (0.072, 0.048), (0.106, 0.092), (0.094, 0.116), (0.052, 0.132), (0.0, 0.140)]
        kit.lathe(lens, sides=18, r=0, finish="flood", group="arrival-lamp", wear=0)


# ------------------------------------------------------------------ 2. Boarding Luggage Queue

def _boarding_stanchion(kit, post_xy, wall_xy):
    """Turned brass boarding queue stanchion post (`Z = 0..0.92 m`) + woven `blanket` queue strap to wall clip."""
    px, py = post_xy
    wx, wy = wall_xy

    # Weighted floor stanchion post.
    with kit.placed(at=(px, py, 0.0)):
        # Cast dark rubber-bumpered weighted floor base disc (`r = 0.17 m`, `Z = 0..0.048`).
        base = [
            (0.0, 0.0), (0.17, 0.0), (0.17, 0.026), (0.155, 0.048), (0.0, 0.048),
        ]
        kit.lathe(base, sides=18, r=0.004, finish="dark", wear=0.5)
        # Stepped brass domed collar + tapered post + top cassette crown (`Z = 0.038..0.92`).
        post = [
            (0.0, 0.038), (0.146, 0.038), (0.136, 0.072), (0.052, 0.115),
            (0.034, 0.135), (0.028, 0.785), (0.046, 0.805), (0.046, 0.895),
            (0.032, 0.920), (0.0, 0.920),
        ]
        kit.lathe(post, sides=16, r=0.004, finish="brass", wear=0.88)
        # Dark recessed belt-reel slot ring around the cassette head.
        reel = [(0.040, 0.818), (0.051, 0.818), (0.051, 0.878), (0.040, 0.878)]
        kit.lathe(reel, sides=16, r=0, finish="dark", wear=0.4)

    # Wall receiver clip bolted cleanly into the Arrival Bulkhead wall (`Y = ARRIVAL_WALL_Y = -19.25`).
    kit.plate(
        rect(0.095, 0.14, 0.015), 0.045, edge=0.006, finish="dark",
        at=(wx, ARRIVAL_WALL_Y + 0.02, 0.82), turn=FLAT, wear=0.5,
    )
    kit.sweep(
        outline(box(0.046, 0.068), 0.006),
        [(wx, ARRIVAL_WALL_Y + 0.01, 0.82), (wx, wy, 0.82)],
        chamfer=0, finish="brass", wear=0.85,
    )

    # Woven `blanket` retractable queue strap connecting post cassette `(px, py, 0.848)` to wall clip `(wx, wy, 0.82)`.
    mx, my = 0.5 * (px + wx), 0.5 * (py + wy)
    strap_path = [
        (px, py, 0.848),
        (0.75 * px + 0.25 * wx, 0.75 * py + 0.25 * wy, 0.825),
        (mx, my, 0.814),
        (0.25 * px + 0.75 * wx, 0.25 * py + 0.75 * wy, 0.814),
        (wx, wy + 0.015, 0.820),
    ]
    strap_sec = outline([(-0.011, -0.034), (0.011, -0.034), (0.011, 0.034), (-0.011, 0.034)], 0.003)
    kit.sweep(strap_sec, strap_path, bend=0.08, chamfer=0, finish="blanket", wear=0.35)


def west_queued_cart_and_stanchion(kit):
    """`SOLID_WEST_CART` (`5.875..9.125, -20.75..-19.25`): Front-rank brass baggage cart #1 + west stanchion."""
    with kit.placed(at=(7.22, -20.02, 0.0)):
        build_bellhop_cart(kit, 2.48, 1.32, rail_h=1.05)

        # Large `trunk`/`cream_case` steamer trunk on west half of cart (`Z = 0.30` socketed 1 cm into steel deck).
        with kit.placed(at=(-0.42, -0.02, 0.30), turn=2):
            build_colony_trunk(kit, 1.14, 0.86, 0.52, body_finish="trunk", lid_finish="cream_case", straps=2)

        # Two stacked family suitcases (`cream_case` bottom, `wood` top) on east half.
        with kit.placed(at=(0.58, -0.04, 0.30), turn=-4):
            build_suitcase(kit, 0.78, 0.62, 0.25, finish="cream_case", trim="wood")
        with kit.placed(at=(0.56, -0.06, 0.54), turn=5):
            build_suitcase(kit, 0.66, 0.52, 0.22, finish="wood", trim="cream_case")

        # Stuffed `blanket` canvas duffel resting atop the steamer trunk, cleanly south of the Y=0 ridge rail.
        with kit.placed(at=(-0.42, -0.23, 0.805), turn=-6):
            build_duffel(kit, 0.88, 0.145, finish="blanket")

    # West brass boarding queue stanchion + queue belt to arrival wall receiver clip.
    _boarding_stanchion(kit, post_xy=(8.86, -20.36), wall_xy=(9.12, -19.34))


def second_rank_queue_cart(kit):
    """`COVER_QUEUE_CART` (`5.50..10.25, -24.8125..-23.125`): Coupled two-cart second-rank boarding
    porter train (Cart #2 lead bellhop cart + forged brass tow hitch + Cart #3 trailing porter dolly),
    giving Frame 1 an unmistakable 3-cart multi-rank luggage queue."""
    # Lead brass bellhop cart #2 on the east half of `COVER_QUEUE_CART` (`X = 7.72..10.18`).
    with kit.placed(at=(8.95, -23.968, 0.0), turn=2):
        build_bellhop_cart(kit, 2.46, 1.48, rail_h=1.06)

        with kit.placed(at=(-0.54, -0.02, 0.30), turn=1):
            build_colony_trunk(kit, 1.08, 1.02, 0.56, body_finish="trunk", lid_finish="cream_case", straps=2)

        with kit.placed(at=(0.56, -0.03, 0.30), turn=-2):
            build_colony_trunk(kit, 0.92, 0.96, 0.52, body_finish="wood", lid_finish="cream_case", straps=1)

        with kit.placed(at=(0.54, -0.26, 0.81), turn=4):
            build_duffel(kit, 0.88, 0.19, finish="blanket")

        # The child's small terracotta travel suitcase perched securely on the lead trunk.
        with kit.placed(at=(-0.54, -0.28, 0.85), turn=-8):
            build_suitcase(kit, 0.56, 0.40, 0.20, finish="child_case", trim="cream_case")
            kit.plate(
                rect(0.052, 0.435, 0.008), 0.218, edge=0.005, finish="rubber",
                at=(0.0, 0.0, -0.006), wear=0.45,
            )
            kit.plate(
                rect(0.072, 0.078, 0.008), 0.022, edge=0.004, finish="brass",
                at=(0.0, -0.06, 0.202), wear=0.9,
            )

    # Forged dark-steel & brass tow coupling bar linking Cart #2 and Cart #3 (`X = 7.36..7.78`).
    bar(kit, box(0.065, 0.045), (7.36, -23.98, 0.215), (7.78, -23.97, 0.215), "dark")
    kit.plate(rect(0.11, 0.11, 0.018), 0.075, edge=0.008, finish="brass", at=(7.57, -23.975, 0.18), wear=0.9)
    kit.drum(0.022, 0.11, flange=0, n=10, finish="steel", at=(7.57, -23.975, 0.24), wear=0.85)

    # Trailing wheeled brass-rail porter dolly #3 on the west half (`X = 5.56..7.40`).
    with kit.placed(at=(6.48, -23.985, 0.0), turn=-3):
        build_bellhop_cart(kit, 1.84, 1.38, rail_h=0.96)

        with kit.placed(at=(-0.34, -0.02, 0.30), turn=-2):
            build_colony_trunk(kit, 0.82, 0.90, 0.48, body_finish="trunk", lid_finish="cream_case", straps=1)

        with kit.placed(at=(0.42, -0.04, 0.30), turn=4):
            build_suitcase(kit, 0.66, 0.56, 0.24, finish="cream_case", trim="wood")
        with kit.placed(at=(0.40, -0.05, 0.53), turn=-5):
            build_suitcase(kit, 0.56, 0.46, 0.20, finish="wood", trim="cream_case")

        with kit.placed(at=(-0.32, -0.24, 0.765), turn=5):
            build_duffel(kit, 0.76, 0.15, finish="blanket")


def east_manifest_zone(kit):
    """`SOLID_MANIFEST` (`15.75..19.125, -20.8125..-19.25`): East stanchion, arrival luggage manifest
    podium, propped-open hollow family steamer trunk, and stacked personal valises."""
    # Matching east brass boarding queue stanchion + queue belt to arrival wall receiver clip.
    _boarding_stanchion(kit, post_xy=(15.94, -20.36), wall_xy=(15.76, -19.34))

    # Arrival luggage manifest podium at (16.58, -20.06, 0).
    _manifest_podium(kit, at=(16.58, -20.06, 0.0))

    # Propped-open hollow family steamer trunk at (17.90, -20.08, 0).
    _open_family_trunk(kit, at=(17.90, -20.08, 0.0))

    # Stacked personal `cream_case` + `trunk` valises inside the eastern edge of `SOLID_MANIFEST` (`X <= 19.125`).
    with kit.placed(at=(18.87, -20.06, 0.0), turn=86):
        build_suitcase(kit, 0.74, 0.42, 0.24, finish="trunk", trim="cream_case")
    with kit.placed(at=(18.86, -20.08, 0.23), turn=94):
        build_suitcase(kit, 0.62, 0.36, 0.20, finish="cream_case", trim="trunk")


def _manifest_podium(kit, at):
    """Arrival luggage manifest check-in podium with fluted wood column, brass trim, clamped blank
    `linen` folio sheets (zero text!) and small brass tally stamp & lamp clip."""
    with kit.placed(at=at):
        # Heavy cast dark stepped plinth shoe (`0.62 x 0.56 m`, `Z = 0..0.095 m`).
        base = kit.plate(rect(0.62, 0.56, 0.035), 0.095, edge=0.014, finish="dark", at=(0, 0, 0.0), wear=0.6)
        surface.grime(base, from_floor=0.14, under=0.3, amount=0.5)
        # Machined steel mounting collar flange + 4 corner hex bolts (`Z = 0.082..0.145`).
        kit.plate(rect(0.50, 0.44, 0.025), 0.063, edge=0.010, finish="steel", at=(0, 0, 0.082), wear=0.75)
        kit.fasteners(
            [(sx * 0.20, sy * 0.17, 0.145) for sx in (-1, 1) for sy in (-1, 1)],
            normal=(0, 0, 1), size=0.030, kind="hex", finish="dark", wear=0.5,
        )

        # Fluted wood pedestal column (`0.40 x 0.34 m`, `Z = 0.13..0.98 m`).
        col = kit.plate(rect(0.40, 0.34, 0.028), 0.85, edge=0.012, finish="wood", at=(0, 0, 0.13), wear=0.7)
        surface.grime(col, from_floor=0.30, under=0.2, amount=0.35)
        # 4 crisp vertical fluting pilasters on the visible south face (-Y) and sides.
        for fx in (-0.13, -0.044, 0.044, 0.13):
            kit.plate(
                rect(0.046, 0.034, 0.008), 0.76, edge=0.006, finish="wood",
                at=(fx, -0.174, 0.175), wear=0.82,
            )
        # Brass waist trim band & upper neck collar.
        kit.plate(rect(0.435, 0.375, 0.03), 0.038, edge=0.008, finish="brass", at=(0, 0, 0.52), wear=0.88)
        kit.plate(rect(0.45, 0.39, 0.03), 0.042, edge=0.008, finish="brass", at=(0, 0, 0.90), wear=0.88)

        # Sloped check-in lectern desk top (`Z = 0.96..1.12 m`, tilting 16 deg toward south/-Y camera).
        with kit.placed(at=(0.0, 0.0, 1.04), turn=(16, 0, 0)):
            # Main wood lectern slab (`0.68 x 0.56 x 0.075 m`, centered around local Z = 0).
            kit.plate(rect(0.68, 0.56, 0.026), 0.075, edge=0.012, finish="wood", at=(0, 0, -0.045), wear=0.75)
            # Brass perimeter edge trim band & raised south page-stop lip rail.
            kit.plate(rect(0.704, 0.584, 0.028), 0.026, edge=0.006, finish="brass", at=(0, 0, -0.008), wear=0.9)
            kit.plate(rect(0.66, 0.032, 0.008), 0.044, edge=0.006, finish="brass", at=(0, -0.262, 0.012), wear=0.92)

            # Clamped blank `linen` manifest folio sheets (zero words, letters, or numbers!).
            kit.plate(rect(0.36, 0.40, 0.004), 0.016, edge=0.002, finish="linen", at=(-0.05, -0.01, 0.024), wear=0.1)
            kit.plate(rect(0.34, 0.38, 0.004), 0.014, edge=0.002, finish="linen", at=(-0.04, -0.02, 0.036), turn=3, wear=0.1)
            # Machined brass top folio clipboard clamp holding the blank sheets.
            kit.plate(rect(0.20, 0.056, 0.01), 0.028, edge=0.005, finish="brass", at=(-0.05, 0.185, 0.032), wear=0.9)

            # Small brass tally stamp resting on the east side of the lectern.
            kit.lathe(
                [(0, 0), (0.038, 0), (0.038, 0.016), (0.022, 0.026), (0.018, 0.078), (0.030, 0.095), (0.026, 0.112), (0, 0.112)],
                sides=12, r=0.003, finish="brass", at=(0.22, -0.06, 0.024), wear=0.9,
            )

            # Small brass gooseneck manifest-lamp clip clamped to the north-east lectern edge.
            kit.plate(rect(0.08, 0.075, 0.01), 0.036, edge=0.005, finish="brass", at=(0.24, 0.21, 0.020), wear=0.9)
            kit.sweep(
                round_bar(0.011, n=8),
                [(0.24, 0.21, 0.048), (0.24, 0.23, 0.19), (0.17, 0.16, 0.23), (0.12, 0.09, 0.20)],
                bend=0.04, chamfer=0, finish="brass", wear=0.85,
            )
            # Tiny hooded dark shade at the end of the clip neck (aimed at the blank folio).
            kit.lathe(
                [(0, 0), (0.034, 0), (0.056, 0.055), (0.044, 0.058), (0.024, 0.016), (0, 0.014)],
                sides=12, r=0, finish="dark", at=(0.12, 0.09, 0.20), turn=(145, 0, -25), wear=0.4,
            )


def _open_family_trunk(kit, at):
    """Propped-open hollow family steamer trunk (`1.44 x 0.88 x 0.48 m`) with wood divider tray,
    neatly folded `linen` & `blanket` clothing stacks, latched keepsake case, and hollow lid
    propped open at 72 deg along its north hinge held by twin brass lid-stay struts."""
    L, D, H = 1.44, 0.88, 0.48
    wall_t = 0.064

    with kit.placed(at=at):
        # Solid trunk floor slab (`Z = 0..0.08`) + interior wood liner (`Z = 0.07..0.105`).
        floor = kit.plate(rect(L, D, 0.036), 0.082, edge=0.014, finish="trunk", at=(0, 0, 0.0), wear=0.75)
        surface.grime(floor, from_floor=0.12, under=0.3, amount=0.45)
        kit.plate(rect(L - 2 * wall_t + 0.02, D - 2 * wall_t + 0.02, 0.015), 0.036, edge=0.004, finish="wood", at=(0, 0, 0.07), wear=0.4)

        # Hollow open trunk rim built as one clean closed plate with a through-cavity (`Z = 0.065..0.48`).
        outer_o = rect(L, D, 0.036)
        inner_o = rect(L - 2 * wall_t, D - 2 * wall_t, 0.018)
        body = kit.plate(outer_o, H - 0.065, holes=[inner_o], edge=0.012, finish="trunk", at=(0, 0, 0.065), wear=0.75)
        surface.grime(body, from_floor=0.22, under=0.2, amount=0.35)

        # Brass rim protective binding & corner plates on all 4 corners (base and upper rim).
        for sx in (-1, 1):
            for sy in (-1, 1):
                cx = sx * (L * 0.5 - 0.034)
                cy = sy * (D * 0.5 - 0.034)
                kit.plate(rect(0.095, 0.095, 0.016), 0.085, edge=0.008, finish="brass", at=(cx, cy, 0.005), wear=0.9)
                kit.plate(rect(0.095, 0.095, 0.016), 0.085, edge=0.008, finish="brass", at=(cx, cy, H - 0.078), wear=0.92)

        # Twin front leather straps & lower brass draw-latch catches on the visible south wall (-Y).
        for sx in (-L * 0.27, L * 0.27):
            kit.plate(rect(0.068, 0.032, 0.008), H - 0.02, edge=0.005, finish="rubber", at=(sx, -D * 0.5 - 0.006, 0.01), wear=0.45)
            kit.plate(rect(0.094, 0.038, 0.008), 0.092, edge=0.006, finish="brass", at=(sx, -D * 0.5 - 0.014, H - 0.115), wear=0.92)

        # Interior `wood` divider wall (`x = +0.14`) and raised east sliding tray shelf (`Z = 0.28..0.34`).
        kit.plate(rect(0.034, D - 2 * wall_t + 0.02, 0.005), 0.34, edge=0.005, finish="wood", at=(0.14, 0.0, 0.095), wear=0.5)
        kit.plate(rect(0.52, D - 2 * wall_t + 0.02, 0.008), 0.042, edge=0.005, finish="wood", at=(0.41, 0.0, 0.28), wear=0.55)
        # Raised tray side lip along west edge of the east tray.
        kit.plate(rect(0.028, D - 2 * wall_t + 0.02, 0.004), 0.085, edge=0.004, finish="wood", at=(0.165, 0.0, 0.31), wear=0.6)

        # Neatly folded `linen` and `blanket` clothing stacks packed inside the west bay (`X = -0.64..+0.12`).
        # West stack (3 neatly folded garments with slightly organic yaw offsets).
        kit.plate(rect(0.36, 0.54, 0.055), 0.11, edge=0.026, finish="blanket", at=(-0.44, 0.02, 0.095), turn=2, wear=0.3)
        kit.plate(rect(0.34, 0.50, 0.055), 0.105, edge=0.026, finish="linen", at=(-0.43, 0.00, 0.195), turn=-3, wear=0.25)
        kit.plate(rect(0.32, 0.46, 0.055), 0.095, edge=0.026, finish="linen", at=(-0.44, -0.02, 0.290), turn=4, wear=0.25)
        # Center-west stack (folded cream linen + woven blue-slate blanket + rolled wool sweater).
        kit.plate(rect(0.34, 0.50, 0.055), 0.11, edge=0.026, finish="linen", at=(-0.06, 0.04, 0.095), turn=-2, wear=0.25)
        kit.plate(rect(0.32, 0.44, 0.055), 0.105, edge=0.026, finish="blanket", at=(-0.06, 0.01, 0.195), turn=3, wear=0.3)
        kit.plate(rect(0.28, 0.40, 0.050), 0.085, edge=0.024, finish="linen", at=(-0.07, -0.02, 0.290), turn=-5, wear=0.25)
        # Rolled blanket cylinder tucked along the south inner wall of the west bay.
        kit.drum(0.068, 0.64, flange=0, n=12, finish="blanket", at=(-0.25, -0.29, 0.36), turn=(0, 90, 2), wear=0.35)

        # Small latched `wood`/`brass` keepsake case resting on the east divider tray (`Z = 0.312..0.462`).
        with kit.placed(at=(0.41, -0.02, 0.312), turn=-4):
            kit.plate(rect(0.38, 0.28, 0.022), 0.15, edge=0.012, finish="wood", at=(0, 0, 0.0), wear=0.75)
            kit.plate(rect(0.395, 0.295, 0.024), 0.036, edge=0.008, finish="wood", at=(0, 0, 0.115), wear=0.8)
            kit.plate(rect(0.068, 0.026, 0.005), 0.058, edge=0.004, finish="brass", at=(0.0, -0.145, 0.082), wear=0.92)
            for cx in (-0.175, 0.175):
                for cy in (-0.125, 0.125):
                    kit.plate(rect(0.046, 0.046, 0.008), 0.046, edge=0.004, finish="brass", at=(cx, cy, 0.112), wear=0.9)

        # Twin brass rear barrel hinges along the north hinge line (`Y = +0.44, Z = 0.475`).
        for hx in (-0.48, 0.48):
            kit.drum(0.022, 0.12, flange=0, n=10, finish="brass", at=(hx, D * 0.5, H - 0.005), turn=(0, 90, 0), wear=0.9)

        # Propped-open hollow/framed trunk lid hinged along north edge (`Y = +0.44, Z = 0.47`),
        # tilted open at 72 deg (turn=(-72, 0, 0) swings the south edge up to Z ~ 1.18..1.25 m,
        # leaning well clear of the -19.25 arrival wall!).
        lid_d = 0.76  # slight rear bevel collar keeps max Z ~ 1.19 m and leans cleanly clear of -19.25 wall!
        lid_h = 0.13
        with kit.placed(at=(0.0, D * 0.5 - 0.02, H - 0.01), turn=(-72, 0, 0)):
            # Outer cream_case lid cap plate (`Y_local = -lid_d..0`, `Z_local = 0.07..lid_h`).
            kit.plate(
                rect(L + 0.024, lid_d, 0.04), 0.055, edge=0.016, finish="cream_case",
                at=(0, -lid_d * 0.5, lid_h - 0.055), wear=0.72,
            )
            # Hollow framed lid skirt rim (`Z_local = 0..0.085`) so the open interior reads as genuinely hollow!
            kit.plate(
                rect(L + 0.024, lid_d, 0.04), 0.088,
                holes=[rect(L - 0.11, lid_d - 0.13, 0.02)],
                edge=0.010, finish="trunk", at=(0, -lid_d * 0.5, 0.0), wear=0.75,
            )
            # Brass lid corner bumpers & south lip hasps on the raised lid edge.
            for sx in (-1, 1):
                kit.plate(
                    rect(0.09, 0.09, 0.014), 0.08, edge=0.006, finish="brass",
                    at=(sx * (L * 0.5 - 0.02), -lid_d + 0.036, 0.045), wear=0.92,
                )
            for sx in (-L * 0.27, L * 0.27):
                kit.plate(
                    rect(0.088, 0.032, 0.008), 0.068, edge=0.006, finish="brass",
                    at=(sx, -lid_d - 0.008, 0.035), wear=0.92,
                )
            # Interior crisscross woven retaining ribbons + brass buckle inside the open lid cavity.
            for dy_sign in (-1, 1):
                kit.sweep(
                    outline([(-0.016, -0.008), (0.016, -0.008), (0.016, 0.008), (-0.016, 0.008)], 0.002),
                    [(-0.62, -lid_d * 0.5 - dy_sign * 0.24, 0.062), (0.62, -lid_d * 0.5 + dy_sign * 0.24, 0.062)],
                    chamfer=0, finish="rubber", wear=0.35,
                )
            kit.plate(
                rect(0.09, 0.09, 0.01), 0.024, edge=0.005, finish="brass",
                at=(0.0, -lid_d * 0.5, 0.050), wear=0.9,
            )

        # Two brass lid-stay struts supporting the propped-open lid on left and right inner walls.
        # Compute exact attachment point on the lid at local (sx * 0.65, -0.44, 0.04) rotated by -72 deg around hinge!
        rad = math.radians(-72)
        sy_lid, sz_lid = -0.44, 0.04
        attach_y = (D * 0.5 - 0.02) + (sy_lid * math.cos(rad) - sz_lid * math.sin(rad))
        attach_z = (H - 0.01) + (sy_lid * math.sin(rad) + sz_lid * math.cos(rad))
        for sx in (-1, 1):
            stx = sx * (L * 0.5 - wall_t - 0.015)
            kit.sweep(
                round_bar(0.013, n=8),
                [(stx, -0.06, H - 0.05), (stx, attach_y, attach_z)],
                chamfer=0, finish="brass", wear=0.9,
            )
            # Small brass pivot bosses at both ends of each stay strut.
            kit.drum(0.022, 0.032, flange=0, n=8, finish="brass", at=(stx, -0.06, H - 0.05), turn=(0, 90, 0), wear=0.9)
            kit.drum(0.022, 0.032, flange=0, n=8, finish="brass", at=(stx, attach_y, attach_z), turn=(0, 90, 0), wear=0.9)


# ------------------------------------------------------------------ 3. The AI's Eye

def ai_eye(kit):
    """Bolted corner security sensor bracket + articulated gimbal yoke + armoured camera pod
    at `(19.16, -19.62, 1.54)` (`Z = 1.40..1.68 m`), aimed south-southeast down the public street
    so 100% of the camera pod fits inside Frame 1 while all three north cabins lie behind its gaze."""
    ex, ey, ez = 19.16, -19.62, 1.54
    kit.pivot("ai-eye", (ex, ey, ez))

    # Heavy bolted `dark` steel L-corner mounting bracket anchored into BOTH walls:
    # Arrival Bulkhead (`Y = -19.25`) and Cabin 1 outer west wall (`X = 19.375`).
    kit.plate(
        box_xy(18.96, CABIN_WEST_X + 0.045, ARRIVAL_WALL_Y - 0.05, ARRIVAL_WALL_Y + 0.04),
        0.26, edge=0.010, finish="dark", at=(0, 0, 1.42), wear=0.6,
    )
    kit.plate(
        box_xy(CABIN_WEST_X - 0.05, CABIN_WEST_X + 0.045, -19.74, ARRIVAL_WALL_Y + 0.04),
        0.26, edge=0.010, finish="dark", at=(0, 0, 1.42), wear=0.6,
    )
    kit.fasteners(
        [(19.04, ARRIVAL_WALL_Y - 0.05, 1.47), (19.04, ARRIVAL_WALL_Y - 0.05, 1.63)],
        normal=(0, -1, 0), size=0.034, kind="hex", finish="steel", wear=0.75,
    )
    kit.fasteners(
        [(CABIN_WEST_X - 0.05, -19.66, 1.47), (CABIN_WEST_X - 0.05, -19.66, 1.63)],
        normal=(-1, 0, 0), size=0.034, kind="hex", finish="steel", wear=0.75,
    )

    # Diagonal heavy steel cantilever arm from wall corner to overhead gimbal pivot (`Z = 1.615`).
    kit.sweep(
        outline(box(0.08, 0.075), 0.010),
        [(19.36, -19.27, 1.615), (ex, ey, 1.615)],
        chamfer=0, finish="dark", wear=0.65,
    )
    kit.sweep(
        round_bar(0.016, n=8),
        [(ex - 0.04, ey + 0.04, ez + 0.01), (19.26, -19.44, 1.48), (CABIN_WEST_X + 0.02, -19.54, 1.48)],
        bend=0.05, chamfer=0, finish="rubber", wear=0.35,
    )

    # Articulated gimbal yoke + armoured sensor camera pod aimed south-southeast down the public street:
    # In `placement`: X-rot 100 deg tilts local +Z to south & 10 deg down `(0, -0.985, -0.174)`;
    # Z-rot +35 deg swings local +Z to south-southeast `(+0.565, -0.807, -0.174)`!
    with kit.placed(at=(ex, ey, ez), turn=35):
        # Vertical gimbal swivel turret collar & U-yoke arms straddling the sensor pod (`Z <= 2.22 m`).
        kit.drum(0.046, 0.065, flange=0, n=12, finish="steel", at=(0, 0, 0.105), wear=0.75)
        yoke_path = [
            (-0.088, 0.0, 0.0),
            (-0.088, 0.0, 0.095),
            (0.088, 0.0, 0.095),
            (0.088, 0.0, 0.0),
        ]
        kit.sweep(
            outline(box(0.024, 0.036), 0.005), yoke_path,
            bend=0.022, chamfer=0, finish="dark", wear=0.65,
        )
        # Side trunnion pivot pins (`steel`).
        kit.drum(0.024, 0.21, flange=0, n=10, finish="steel", at=(0, 0, 0), turn=(0, 90, 0), wear=0.8)

    # Armoured sensor pod body + glare hood + recessed glowing amber eye lens (`group="ai-eye"`).
    with kit.placed(at=(ex, ey, ez), turn=(100, 0, 35)):
        # Main octagonal armoured bulkhead camera shell (`local Z = -0.12..+0.09`).
        pod_profile = [
            (0.0, -0.125), (0.052, -0.125), (0.072, -0.095),
            (0.078, 0.055), (0.068, 0.088), (0.0, 0.088),
        ]
        kit.lathe(pod_profile, sides=8, r=0.006, finish="bulkhead", wear=0.72)

        # Dark cast front lens barrel & recessed optic bezel (CCW in (r, z)).
        barrel = [
            (0.044, 0.068), (0.074, 0.068), (0.074, 0.108),
            (0.058, 0.118), (0.046, 0.118), (0.042, 0.100),
        ]
        kit.lathe([(*p, 0) for p in barrel], sides=16, finish="dark", wear=0.5)

        # Protective upper glare hood visor shielding the amber optic (`local +Y` is UP!).
        hood_outer = [(-0.074, 0.01), (-0.064, 0.064), (-0.026, 0.086), (0.026, 0.086), (0.064, 0.064), (0.074, 0.01)]
        hood_poly = list(hood_outer) + [(x * 0.82, y * 0.82) for x, y in reversed(hood_outer)]
        kit.sweep(outline(hood_poly, 0), [(0, 0, 0.065), (0, 0, 0.142)], chamfer=0, finish="dark", wear=0.45)

        # Recessed glowing `amber` optic lens (`group="ai-eye"`).
        eye_lens = [
            (0.0, 0.074), (0.042, 0.078), (0.046, 0.104),
            (0.038, 0.122), (0.020, 0.132), (0.0, 0.134),
        ]
        kit.lathe(eye_lens, sides=16, r=0, finish="amber", group="ai-eye", wear=0)
