"""Street cover luggage carts, south-west porter staging rack, and working east airlock exit door
for Residential gallery:

1. Street Bend Luggage Cart (`COVER_BEND_CART`, `3.375 x 1.8125 m` at `(25.3125, -19.28, 0)`, `turn=-3`):
   - Brass-rail bellhop trolley carrying a heavy colony wardrobe trunk, family cabin chest,
     stacked cream personal valise, latched wood-and-brass instrument case, and canvas bedroll.
2. East Gallery Steward Luggage Cart (`COVER_EAST_CART`, `3.00 x 1.75 m` at `(39.00, -20.25, 0)`, `turn=2`):
   - Brass-rail bellhop trolley loaded with paired habitation transfer trunks, a strapped stack
     of folded cabin bedding parcels, a rolled linen bolster, and a strapped terracotta travel case.
3. South-West Porter Staging Rack (`SOLID_PORTER_RACK`, `1.50 x 2.375 m`, `Z <= 1.06 m`):
   - Heavy bolted two-tier steel-and-wood rack docked against the west cutaway wall (`X = 2.50`),
     holding spare trunks and suitcases below and folded canvas dust-tarps, coiled tie-down straps,
     and a horizontally stowed folded two-wheel porter hand-trolley above.
4. Working East Airlock Exit Door (`EXIT_DOOR = (45.75, -17.1875)` on East Wall `X = 45.75`):
   - Two-leaf sliding habitation airlock oriented with `turn=-90` so local +Y enters the east
     corridor vestibule and `slidingDoor(model, 1.35, 'z')` parts `door-left` (north) and
     `door-right` (south). Includes overhead rail/leadscrew/motor drive (`Z = 2.90..3.51 m`),
     sloped lintel `door-lamp`, twin hooded `exit-lamp` threshold work-lamps, grooved steel sill,
     and a dark ribbed receding vestibule with a distant warm atrium guide light.
"""

import math
import sys
from pathlib import Path

import numpy as np

_PARTS = str(Path(__file__).resolve().parent)
if _PARTS not in sys.path:
    sys.path.insert(0, _PARTS)

from kit import surface  # noqa: E402
from kit.shapes import outline, rect, round_bar, slot  # noqa: E402
from shared import (  # noqa: E402
    ABYSS,
    COVER_BEND_CART,
    COVER_EAST_CART,
    EXIT_DOOR,
    SOLID_PORTER_RACK,
    bar,
    box,
    box_xy,
    build_bellhop_cart,
    build_colony_trunk,
    build_duffel,
    build_suitcase,
    darken,
)

FLAT = (90, 0, 0)  # stands a 2D XY shape upright facing local -Y

# Working East Airlock Exit Door geometry constants (door-local coordinates, Z up).
DOOR_WIDTH = 2.80
DOOR_HEIGHT = 2.90
LEAF = 0.22
TRAVEL = 1.35
RAIL_Y, RAIL_Z = 0.17, 3.32
WHEEL = 0.082
SCREW_Y, SCREW_Z = 0.01, 3.39
FRAME_SHADE = (0.76, 0.80, 0.84)


def _extrude(kit, section, path, finish, wear=0, **more):
    """Extrude a closed 2D section with sharp edges along `path`."""
    return kit.sweep(outline(section, 0), path, chamfer=0, finish=finish, wear=wear, **more)


def _shade(pieces, keep):
    """Multiply linear vertex colors on a batch of pieces."""
    keep_arr = np.array(keep, float)
    for piece in pieces:
        piece.effects.append(lambda c, k=keep_arr: setattr(c, "color", c.color * k))


def build(kit):
    street_bend_cart(kit)
    east_steward_cart(kit)
    porter_staging_rack(kit)
    east_airlock_door(kit)


# ------------------------------------------------------------------ 1. Street Bend Luggage Cart

def _instrument_case(kit, length=0.54, depth=0.38, height=0.18):
    """Latched wood-and-brass keepsake / instrument case on local Z = 0 with corner clasps & handle."""
    body_h = height * 0.72
    lid_h = height * 0.34
    kit.plate(rect(length, depth, 0.024), body_h, edge=0.010, finish="wood", at=(0, 0, 0.0), wear=0.75)
    kit.plate(
        rect(length + 0.014, depth + 0.014, 0.026), lid_h, edge=0.012,
        finish="wood", at=(0, 0, body_h - 0.012), wear=0.8,
    )
    # Recessed brass lid trim inlay & 4 brass corner clasps on both base and lid rim.
    kit.plate(
        rect(length - 0.08, depth - 0.08, 0.016), 0.018, edge=0.004,
        finish="brass", at=(0, 0, height - 0.016), wear=0.88,
    )
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx = sx * (length * 0.5 - 0.020)
            cy = sy * (depth * 0.5 - 0.020)
            kit.plate(rect(0.056, 0.056, 0.008), 0.054, edge=0.005, finish="brass", at=(cx, cy, 0.004), wear=0.9)
            kit.plate(
                rect(0.058, 0.058, 0.008), 0.056, edge=0.005, finish="brass",
                at=(cx, cy, height - 0.058), wear=0.92,
            )
    # Twin front brass draw-latches and curved brass carry handle on the south face (-Y).
    for sx in (-length * 0.28, length * 0.28):
        kit.plate(
            rect(0.058, 0.028, 0.005), 0.068, edge=0.004, finish="brass",
            at=(sx, -depth * 0.5 - 0.008, body_h - 0.036), wear=0.92,
        )
    kit.sweep(
        round_bar(0.011, n=8),
        [(-0.075, -depth * 0.5 + 0.012, height * 0.46), (-0.075, -depth * 0.5 - 0.038, height * 0.46),
         (0.075, -depth * 0.5 - 0.038, height * 0.46), (0.075, -depth * 0.5 + 0.012, height * 0.46)],
        bend=0.02, finish="brass", wear=0.9,
    )


def _colony_trunk_strapped(kit, length, depth, height, body_finish="trunk", lid_finish="cream_case"):
    """Colony steamer trunk with clean proud rubber straps & brass latches (>= 1.2 cm above lid)."""
    build_colony_trunk(kit, length, depth, height, body_finish=body_finish, lid_finish=lid_finish, straps=0)
    body_h = height * 0.76
    lid_top = body_h - 0.02 + height * 0.30
    strap_h = lid_top + 0.016
    for sx in (-length * 0.27, length * 0.27):
        kit.plate(
            rect(0.068, depth + 0.042, 0.012), strap_h, edge=0.006,
            finish="rubber", at=(sx, 0, -0.004), wear=0.5,
        )
        kit.plate(
            rect(0.092, 0.036, 0.008), 0.095, edge=0.006,
            finish="brass", at=(sx, -depth * 0.5 - 0.012, body_h - 0.055), wear=0.9,
        )
        kit.plate(
            rect(0.088, 0.11, 0.008), 0.024, edge=0.005,
            finish="brass", at=(sx, -depth * 0.22, lid_top + 0.002), wear=0.85,
        )


def street_bend_cart(kit):
    """`COVER_BEND_CART` (`23.625..27.00, -20.1875..-18.375`): Street-bend passenger baggage cart."""
    _ = COVER_BEND_CART
    with kit.placed(at=(25.3125, -19.28, 0.0), turn=-3):
        build_bellhop_cart(kit, 3.12, 1.54, rail_h=1.07)

        # Heavy colony wardrobe trunk (`1.28 x 1.06 x 0.62 m`, 2 straps) on the west side.
        with kit.placed(at=(-0.62, -0.02, 0.30), turn=1):
            _colony_trunk_strapped(kit, 1.28, 1.06, 0.62, body_finish="trunk", lid_finish="cream_case")
            # Forged brass side lift bail on the exposed west end (`X = -0.64`).
            kit.sweep(
                round_bar(0.014, n=8),
                [(-0.625, -0.14, 0.32), (-0.675, -0.14, 0.32), (-0.675, 0.14, 0.32), (-0.625, 0.14, 0.32)],
                bend=0.024, finish="brass", wear=0.9,
            )

        # Family cabin chest (`1.12 x 0.98 x 0.54 m`, 2 straps) on the east side.
        with kit.placed(at=(0.66, -0.09, 0.30), turn=-2):
            _colony_trunk_strapped(kit, 1.12, 0.98, 0.54, body_finish="wood", lid_finish="cream_case")

        # Stacked bright cream personal valise (`0.72 x 0.52 x 0.22 m`) on the east chest,
        # positioned strictly south of the Y = 0 top brass ridge rail.
        with kit.placed(at=(0.66, -0.34, 0.852), turn=2):
            build_suitcase(kit, 0.72, 0.52, 0.22, finish="cream_case", trim="wood")
            kit.plate(
                rect(0.056, 0.546, 0.010), 0.232, edge=0.005, finish="rubber",
                at=(0.0, 0.0, -0.004), wear=0.45,
            )
            # Wood-and-brass latched instrument/keepsake case (`0.54 x 0.38 x 0.18 m`) strapped atop valise.
            with kit.placed(at=(-0.01, -0.01, 0.214), turn=-6):
                _instrument_case(kit, 0.54, 0.38, 0.18)
                kit.plate(
                    rect(0.052, 0.406, 0.008), 0.194, edge=0.004, finish="rubber",
                    at=(0.0, 0.0, -0.004), wear=0.45,
                )
                kit.plate(
                    rect(0.078, 0.088, 0.008), 0.022, edge=0.004, finish="brass",
                    at=(0.0, -0.04, 0.178), wear=0.92,
                )

        # Rolled canvas bedroll/duffel tucked cleanly south of the top brass ridge rail atop west trunk.
        with kit.placed(at=(-0.62, -0.32, 0.935), turn=-4):
            build_duffel(kit, 0.96, 0.155, finish="blanket")


# ------------------------------------------------------------------ 2. East Gallery Steward Luggage Cart

def _bedding_bundle(kit):
    """Strapped steward stack of folded `blanket` & `linen` habitation bedding parcels on local Z = 0."""
    # Three neatly folded, chamfered bedding parcels with organic slight yaw variation.
    kit.plate(rect(0.78, 0.42, 0.046), 0.110, edge=0.024, finish="blanket", at=(0.0, 0.0, 0.0), wear=0.35)
    kit.plate(rect(0.74, 0.40, 0.046), 0.110, edge=0.024, finish="linen", at=(0.0, 0.0, 0.098), turn=2, wear=0.25)
    kit.plate(rect(0.70, 0.38, 0.044), 0.100, edge=0.022, finish="linen", at=(0.0, -0.004, 0.196), turn=-2, wear=0.25)

    # Twin rubber cargo webbing straps & machined brass tension buckles clamping the bundle tight.
    for sx in (-0.21, 0.21):
        kit.plate(
            rect(0.054, 0.442, 0.012), 0.308, edge=0.005, finish="rubber",
            at=(sx, 0.0, -0.004), wear=0.45,
        )
        kit.plate(
            rect(0.078, 0.088, 0.008), 0.024, edge=0.004, finish="brass",
            at=(sx, -0.05, 0.292), wear=0.92,
        )
        kit.plate(
            rect(0.074, 0.028, 0.006), 0.074, edge=0.004, finish="brass",
            at=(sx, -0.218, 0.132), wear=0.9,
        )


def east_steward_cart(kit):
    """`COVER_EAST_CART` (`37.50..40.50, -21.125..-19.375`): East gallery steward transfer cart."""
    _ = COVER_EAST_CART
    with kit.placed(at=(39.00, -20.25, 0.0), turn=2):
        build_bellhop_cart(kit, 2.82, 1.50, rail_h=1.05)

        # Large `cream_case`/`trunk` cabin trunk (`1.10 x 1.00 x 0.54 m`) on the east half.
        with kit.placed(at=(0.56, -0.07, 0.30), turn=-2):
            _colony_trunk_strapped(kit, 1.10, 1.00, 0.54, body_finish="cream_case", lid_finish="trunk")

        # Paired `trunk`/`cream_case` cabin trunk (`0.96 x 0.94 x 0.50 m`) on the west half.
        with kit.placed(at=(-0.58, -0.06, 0.30), turn=3):
            _colony_trunk_strapped(kit, 0.96, 0.94, 0.50, body_finish="trunk", lid_finish="cream_case")

        # Neatly bundled stack of folded `linen` & `blanket` cabin bedding parcels on east trunk,
        # clearing the Y = 0 brass ridge rail.
        with kit.placed(at=(0.56, -0.34, 0.854), turn=-2):
            _bedding_bundle(kit)

        # Rolled `linen` steward sheet bolster tucked on the north half of the east trunk.
        with kit.placed(at=(0.56, 0.25, 0.854), turn=2):
            kit.drum(0.082, 0.78, flange=0, n=14, finish="linen", at=(0.0, 0.0, 0.072), turn=(0, 90, 0), wear=0.25)
            for sx in (-0.23, 0.23):
                kit.drum(0.089, 0.044, flange=0, n=14, finish="rubber", at=(sx, 0.0, 0.072), turn=(0, 90, 0), wear=0.4)

        # Terracotta `child_case` personal travel case strapped atop the bright cream west trunk lid.
        with kit.placed(at=(-0.58, -0.29, 0.812), turn=6):
            build_suitcase(kit, 0.60, 0.42, 0.21, finish="child_case", trim="cream_case")
            kit.plate(
                rect(0.052, 0.448, 0.008), 0.226, edge=0.005, finish="rubber",
                at=(0.0, 0.0, -0.006), wear=0.45,
            )
            kit.plate(
                rect(0.074, 0.082, 0.008), 0.022, edge=0.004, finish="brass",
                at=(0.0, -0.05, 0.210), wear=0.9,
            )


# ------------------------------------------------------------------ 3. South-West Porter Staging Rack

def _coiled_strap(kit, radius, height):
    """Flat-wound coil of `rubber` luggage tie-down webbing on local Z = 0 with a `brass` buckle."""
    inner = radius * 0.48
    profile = [
        (inner, 0.0), (radius, 0.0), (radius, height), (inner, height),
    ]
    kit.lathe(profile, sides=18, r=0.006, finish="rubber", wear=0.4)
    # Machined brass tension roller buckle clipped to the outer turn of the coil.
    kit.plate(
        rect(0.086, 0.068, 0.010), 0.024, holes=[rect(0.044, 0.036, 0.005)],
        edge=0.004, finish="brass", at=(radius * 0.68, -radius * 0.42, height - 0.010), turn=28, wear=0.92,
    )


def _folded_hand_trolley(kit):
    """Compact two-wheel `steel`/`rubber` porter hand-trolley stowed flat on local Z = 0 (max Z = 0.148 m)."""
    # Frame rails lie at Z = 0.034 (length along X = -0.48..+0.44, width along Y = -0.21..+0.21).
    z_rail = 0.034
    frame_path = [
        (0.42, -0.21, z_rail),
        (-0.46, -0.21, z_rail),
        (-0.46, 0.21, z_rail),
        (0.42, 0.21, z_rail),
    ]
    kit.sweep(round_bar(0.017, n=8), frame_path, bend=0.09, finish="steel", wear=0.8)

    # Rubber hand-grip sleeves on the curved handle end (`X = -0.46`).
    for sy in (-0.10, 0.10):
        kit.drum(0.024, 0.13, flange=0, n=10, finish="rubber", at=(-0.46, sy, z_rail), turn=(90, 0, 0), wear=0.45)

    # Three transverse steel ladder cross-rungs.
    for rx in (-0.24, -0.02, 0.20):
        kit.sweep(
            round_bar(0.014, n=8), [(rx, -0.215, z_rail), (rx, 0.215, z_rail)],
            chamfer=0, finish="steel", wear=0.75,
        )

    # Folded steel nose toe-plate hinged flat over the foot end (`X = 0.18..0.44, Z = 0.044..0.066`).
    kit.plate(rect(0.24, 0.40, 0.022), 0.022, edge=0.005, finish="steel", at=(0.31, 0.0, 0.044), wear=0.85)
    for sy in (-0.14, 0.14):
        kit.drum(0.014, 0.065, flange=0, n=8, finish="brass", at=(0.42, sy, 0.052), turn=(90, 0, 0), wear=0.9)

    # Transverse steel wheel axle (`X = 0.36, Z = 0.078`) and twin rubber wheels (`R = 0.070`, top `Z = 0.148`).
    z_axle = 0.078
    for sy in (-0.21, 0.21):
        kit.plate(rect(0.075, 0.026, 0.006), 0.068, edge=0.004, finish="dark", at=(0.36, sy, 0.024), wear=0.6)
    kit.sweep(
        round_bar(0.014, n=8), [(0.36, -0.29, z_axle), (0.36, 0.29, z_axle)],
        chamfer=0, finish="steel", wear=0.8,
    )
    for sy in (-0.26, 0.26):
        kit.drum(0.070, 0.044, flange=0, n=14, finish="rubber", at=(0.36, sy, z_axle), turn=(90, 0, 0), wear=0.4)
        kit.drum(0.034, 0.056, flange=0, n=10, finish="steel", at=(0.36, sy, z_axle), turn=(90, 0, 0), wear=0.75)


def porter_staging_rack(kit):
    """`SOLID_PORTER_RACK` (`2.50..4.00, -30.50..-28.125`, `Z <= 1.06 m`): Two-tier bolted staging rack
    docked cleanly against the 1.04 m west cutaway wall (`X = 2.50`)."""
    _ = SOLID_PORTER_RACK
    with kit.placed(at=(3.24, -29.31, 0.0)):
        px, py = 0.61, 1.03  # uprights at world X = 2.63, 3.85 and Y = -30.34, -29.31, -28.28

        # 6 cast dark deck feet + steel anchor hex bolts + 6 tubular steel uprights (`Z = 0.02..1.03`).
        with kit.collect() as feet:
            for sx in (-1, 1):
                for sy in (-1, 0, 1):
                    ux, uy = sx * px, sy * py
                    kit.casting(
                        rect(0.16, 0.16, 0.024), 0.055, draft=4, fillet=0.012,
                        finish="dark", at=(ux, uy, 0.0), wear=0.65,
                    )
                    kit.fasteners(
                        [(ux + dx, uy + dy, 0.052) for dx in (-0.048, 0.048) for dy in (-0.048, 0.048)],
                        normal=(0, 0, 1), size=0.026, kind="hex", finish="steel", wear=0.7,
                    )
                    kit.sweep(
                        round_bar(0.028, n=10), [(ux, uy, 0.02), (ux, uy, 1.03)],
                        chamfer=0, finish="steel", wear=0.78,
                    )
                    # Cast dark top finial cap (`Z = 1.015..1.045`, strictly `<= 1.06 m`).
                    kit.lathe(
                        [(0, 0), (0.038, 0), (0.038, 0.018), (0.028, 0.030), (0, 0.030)],
                        sides=10, r=0.003, finish="dark", at=(ux, uy, 1.015), wear=0.6,
                    )
        surface.grime(feet, from_floor=0.22, under=0.35, amount=0.50)

        # Two cast dark wall tie-back lugs docking the west uprights into the `X = 2.50` cutaway wall.
        for uy in (-0.84, 0.84):
            kit.plate(
                rect(0.16, 0.11, 0.012), 0.055, edge=0.006, finish="dark",
                at=(-0.67, uy, 0.835), wear=0.6,
            )
            kit.fasteners(
                [(-0.71, uy, 0.890)], normal=(0, 0, 1), size=0.028, kind="hex", finish="steel", wear=0.7,
            )

        # Heavy bolted dark perimeter frame beams and cross-bearers at lower (`Z = 0.16`) & upper (`Z = 0.86`) tiers.
        for tier_z in (0.16, 0.86):
            for sx in (-1, 1):
                bar(kit, box(0.064, 0.056), (sx * px, -py - 0.04, tier_z), (sx * px, py + 0.04, tier_z), "dark", wear=0.6)
            for sy in (-1, 0, 1):
                bar(kit, box(0.056, 0.052), (-px - 0.04, sy * py, tier_z), (px + 0.04, sy * py, tier_z), "dark", wear=0.6)
            # Intermediate timber-support cross-bearers.
            for cy in (-0.52, 0.52):
                bar(kit, box(0.042, 0.044), (-px, cy, tier_z), (px, cy, tier_z), "dark", wear=0.45)

        # Diagonal steel cross-bracing rods along the west wall-side frame (`X = -px`).
        for y0, y1 in ((-py, 0.0), (0.0, py)):
            kit.sweep(
                round_bar(0.013, n=8), [(-px, y0, 0.19), (-px, y1, 0.84)],
                chamfer=0, finish="steel", wear=0.65,
            )
            kit.sweep(
                round_bar(0.013, n=8), [(-px, y0, 0.84), (-px, y1, 0.19)],
                chamfer=0, finish="steel", wear=0.65,
            )

        # Slatted wood lower deck (`Z = 0.175..0.210`) & upper shelf (`Z = 0.875..0.910`).
        slat_xs = np.linspace(-0.51, 0.51, 6)
        for slat_z in (0.175, 0.875):
            for sx in slat_xs:
                kit.plate(
                    rect(0.155, 2.12, 0.012), 0.035, edge=0.006, finish="wood",
                    at=(float(sx), 0.0, slat_z), wear=0.72,
                )

        # Brass side retaining rail (`Z = 1.018`, `<= 1.04 m`) around west, south, and north edges + collars.
        rail_z = 1.018
        rail_path = [
            (px, -py, rail_z),
            (-px, -py, rail_z),
            (-px, py, rail_z),
            (px, py, rail_z),
        ]
        kit.sweep(round_bar(0.018, n=8), rail_path, bend=0.06, finish="brass", wear=0.88)
        for sx in (-1, 1):
            for sy in (-1, 0, 1):
                if sx == 1 and sy == 0:
                    continue
                kit.drum(0.038, 0.044, flange=0, n=10, finish="brass", at=(sx * px, sy * py, rail_z), wear=0.88)

        # Lower shelf load (`Z = 0.20..0.72`, comfortably below upper shelf beams at `Z = 0.835`):
        # South bay: stowed spare `trunk`/`cream_case` colony steamer trunk (`turn=88`).
        with kit.placed(at=(-0.02, -0.52, 0.20), turn=88):
            _colony_trunk_strapped(kit, 0.86, 0.96, 0.46, body_finish="trunk", lid_finish="cream_case")

        # North bay: stacked spare `cream_case` & `trunk` suitcases (`turn=93` / `86`).
        with kit.placed(at=(0.01, 0.52, 0.20), turn=93):
            build_suitcase(kit, 0.84, 0.82, 0.28, finish="cream_case", trim="trunk")
        with kit.placed(at=(0.00, 0.51, 0.47), turn=86):
            build_suitcase(kit, 0.72, 0.64, 0.22, finish="trunk", trim="cream_case")

        # Upper shelf load (`Z = 0.90..1.052 <= 1.06 m`):
        # South zone: folded `linen` canvas dust-tarps with rubber binding strap (`max Z = 1.045`).
        with kit.placed(at=(-0.04, -0.66, 0.90)):
            kit.plate(rect(0.82, 0.64, 0.044), 0.074, edge=0.020, finish="linen", at=(0.0, 0.0, 0.0), turn=3, wear=0.25)
            kit.plate(rect(0.74, 0.56, 0.042), 0.068, edge=0.020, finish="linen", at=(0.01, -0.01, 0.064), turn=-4, wear=0.25)
            kit.plate(rect(0.052, 0.662, 0.010), 0.144, edge=0.005, finish="rubber", at=(0.0, 0.0, -0.004), wear=0.4)
            kit.plate(rect(0.072, 0.082, 0.008), 0.020, edge=0.004, finish="brass", at=(0.0, -0.08, 0.128), wear=0.9)

        # Middle zone: coiled `rubber` luggage tie-down straps with machined `brass` buckles (`max Z = 1.015`).
        with kit.placed(at=(-0.18, -0.02, 0.90)):
            _coiled_strap(kit, 0.155, 0.062)
        with kit.placed(at=(0.18, -0.05, 0.90)):
            _coiled_strap(kit, 0.130, 0.058)
        with kit.placed(at=(-0.14, 0.03, 0.952)):
            _coiled_strap(kit, 0.112, 0.054)

        # North zone: compact folded two-wheel `steel`/`rubber` porter hand-trolley stowed horizontally
        # (`Z = 0.902..1.050 <= 1.06 m`).
        with kit.placed(at=(-0.02, 0.62, 0.902), turn=-4):
            _folded_hand_trolley(kit)


# ------------------------------------------------------------------ 4. Working East Airlock Exit Door

def east_airlock_door(kit):
    """Working two-leaf habitation airlock door at `EXIT_DOOR = (45.75, -17.1875)` on the east wall.

    `turn=-90` maps local +Y to world +X (east into the receding corridor vestibule), local -Y to
    world -X (west into the gallery), local -X to world +Y (north), and local +X to world -Y (south),
    matching `slidingDoor(model, 1.35, 'z')`.
    """
    half = DOOR_WIDTH / 2.0
    with kit.placed(at=(EXIT_DOOR[0], EXIT_DOOR[1], 0.0), turn=-90):
        with kit.collect() as frame_pieces:
            _pressure_frame(kit, half, DOOR_HEIGHT)
            _lintel_and_lamps(kit, half)
            _overhead_track(kit, half)
        _shade([p for p in frame_pieces if p.finish == "curb"], FRAME_SHADE)

        _threshold_sill(kit, half)

        for side, group in ((-1, "door-left"), (1, "door-right")):
            kit.pivot(group, (side * half / 2.0, LEAF, 0.0))
            with kit.mirrored() if side > 0 else kit.placed():
                _sliding_leaf(kit, half, DOOR_HEIGHT, group)
                _overhead_carriage(kit, -half / 2.0, group)
            _center_teeth(kit, side, DOOR_HEIGHT, group)

        _corridor_vestibule(kit, half, DOOR_HEIGHT)


def _pressure_frame(kit, half, height):
    """Rolled `curb` portal surround, `rubber` jamb seal, cast `dark` deck shoes & manual release handle."""
    path = [(-half, 0.0, -0.02), (-half, 0.0, height), (half, 0.0, height), (half, 0.0, -0.02)]
    up = (0, -1, 0)
    body = [
        (-0.015, -0.01, 0), (-0.015, 0.085, 0), (0.04, 0.175), (0.14, 0.175),
        (0.19, 0.105, 0), (0.30, 0.085), (0.30, -0.01, 0),
    ]
    kit.sweep(outline(body, 0.016), path, 0.30, chamfer=0, up=up, finish="curb", wear=0.75)
    _extrude(kit, box_xy(-0.004, 0.017, -0.105, 0.02), path, "rubber", bend=0.28, up=up)

    # Cast dark deck shoes anchoring both jambs to the deck (`Z = -0.02..0.28`).
    for side in (-1, 1):
        shoe = [(0.0, -0.02), (-0.25, -0.02), (-0.25, 0.09), (-0.20, 0.22), (0.0, 0.28)]
        x = side * (half + 0.165)
        s = kit.sweep(outline(shoe, 0.018), [(x - 0.16, 0, 0), (x + 0.16, 0, 0)], finish="dark", wear=0.85)
        surface.grime(s, from_floor=0.24, under=0.3, amount=0.45)

    # Compact pneumatic manual release handle on the south jamb (`local +X = half + 0.10`, visible from camera).
    rx = half + 0.10
    kit.plate(rect(0.16, 0.42, 0.04), 0.05, finish="dark", at=(rx, -0.16, 1.16), turn=FLAT, wear=0.5)
    kit.lathe([(0, 0), (0.048, 0), (0.048, 0.068), (0, 0.068)], sides=10, finish="brass", at=(rx, -0.205, 1.05), turn=FLAT, wear=0.88)
    kit.sweep(round_bar(0.024, n=8), [(rx, -0.25, 1.04), (rx, -0.28, 1.15), (rx, -0.28, 1.36)], 0.045, finish="rubber", wear=0.3)


def _brow_section(grow=0.0):
    """Lintel cross-section in (local Y into wall, local Z up), spanning `Z = 2.88..3.28 m`."""
    g = grow
    return outline([
        (0.09, 3.22), (0.02, 2.88 - g), (-0.20, 2.88 - g), (-0.34 - g, 2.96), (-0.34 - g, 3.06),
        (-0.18 - g, 3.22 + g), (-0.11, 3.28 + g), (0.09, 3.28 + g),
    ], 0.020)


def _lintel_and_lamps(kit, half):
    """Structural lintel brow (`Z = 2.88..3.28 m`) with sloped `door-lamp` and twin hooded `exit-lamp` units."""
    x_span = half + 0.08
    kit.sweep(_brow_section(), [(-x_span, 0, 0), (x_span, 0, 0)], finish="curb", chamfer=0, wear=0.65)
    for side in (-1, 1):
        kit.sweep(
            _brow_section(0.035), [(side * x_span - 0.065, 0, 0), (side * x_span + 0.065, 0, 0)],
            finish="curb", wear=0.82,
        )

    # Central `door-lamp` status strip angled 45 deg west-and-up on the sloped brow face
    # so `slidingDoor` turns it clearly locked-red -> unlocked-green from the 54 deg camera.
    with kit.placed(at=(0.0, -0.255, 3.145), turn=(45, 0, 0)):
        half_len = 0.54
        kit.plate(slot(2 * half_len + 0.18, 0.088), 0.040, finish="dark", at=(0, 0, -0.014), wear=0.3)
        lens_sec = outline([(-0.050, 0.0), (0.050, 0.0), (0.050, 0.028), (0.026, 0.052), (-0.026, 0.052), (-0.050, 0.028)], 0)
        kit.pivot("door-lamp", (0.0, 0.0, 0.0))
        kit.sweep(
            lens_sec, [(-half_len, 0, 0.014), (half_len, 0, 0.014)],
            chamfer=0, finish="door_status", group="door-lamp", wear=0,
        )
        for side in (-1, 1):
            kit.plate(
                rect(0.085, 0.16, 0.010), 0.078, edge=0.012,
                finish="brass", at=(side * half_len, 0, 0.004), wear=0.88,
            )

    # Twin industrial hooded warm threshold lamps (`group="exit-lamp"`) cantilevered west (`local -Y`)
    # from the lintel brow (`Z = 3.06 m`) and tilted downward toward the threshold floor pool.
    kit.pivot("exit-lamp", (0.0, -0.42, 3.06))
    for side in (-1, 1):
        lx = side * 0.92
        kit.sweep(
            outline(box_xy(-0.065, 0.065, -0.050, 0.050), 0.012),
            [(lx, -0.26, 3.06), (lx, -0.41, 3.06)],
            chamfer=0, finish="curb", wear=0.55,
        )
        # Tilted 16 deg below horizontal facing local -Y (west into the room): local +Z = (0, -0.961, -0.276).
        with kit.placed(at=(lx, -0.42, 3.06), turn=(106, 0, 0)):
            cowl = [
                (0.0, -0.02), (0.056, -0.02), (0.070, 0.024), (0.124, 0.066),
                (0.136, 0.108), (0.118, 0.110), (0.108, 0.072), (0.066, 0.036), (0.0, 0.032),
            ]
            kit.lathe([(*p, 0) for p in cowl], sides=18, finish="dark", wear=0.45)

            bezel = [
                (0.108, 0.092), (0.140, 0.092), (0.140, 0.118), (0.126, 0.130),
                (0.110, 0.130), (0.106, 0.116),
            ]
            kit.lathe([(*p, 0) for p in bezel], sides=18, finish="brass", wear=0.82)

            visor_outer = [(-0.122, 0.02), (-0.102, 0.102), (-0.044, 0.142), (0.044, 0.142), (0.102, 0.102), (0.122, 0.02)]
            visor_poly = list(visor_outer) + [(x * 0.87, y * 0.87) for x, y in reversed(visor_outer)]
            kit.sweep(outline(visor_poly, 0), [(0, 0, 0.082), (0, 0, 0.146)], chamfer=0, finish="dark", wear=0.35)

            lens = [(0.0, 0.042), (0.072, 0.048), (0.106, 0.092), (0.094, 0.114), (0.052, 0.130), (0.0, 0.138)]
            kit.lathe(lens, sides=18, r=0, finish="exit_beam", group="exit-lamp", wear=0)


def _overhead_track(kit, half):
    """Overhead rail, steel leadscrew, end-stops, and central drive motor (`Z = 3.16..3.51 m`)."""
    end = half / 2.0 + 0.32 + TRAVEL + WHEEL + 0.14
    kit.sweep(
        outline([(0.07, 3.16), (0.07, 3.27), (0.09, 3.29), (0.25, 3.29), (0.25, 3.16)], 0),
        [(-end, 0, 0), (end, 0, 0)], finish="curb", wear=0.35,
    )
    _extrude(kit, box_xy(RAIL_Y - 0.034, RAIL_Y + 0.034, 3.275, RAIL_Z), [(-end + 0.03, 0, 0), (end - 0.03, 0, 0)], "steel", wear=0.7)
    kit.sweep(
        round_bar(0.024, n=8), [(-end + 0.05, SCREW_Y, SCREW_Z), (end - 0.05, SCREW_Y, SCREW_Z)],
        chamfer=0, finish="steel", wear=0.5,
    )

    # End-stop stanchions and rubber travel bumpers.
    for side in (-1, 1):
        kit.casting(
            rect(0.10, 0.32, 0.02), 0.24, draft=2, fillet=0.018,
            finish="curb", at=(side * (end - 0.05), 0.09, 3.26), wear=0.6,
        )
        bx, bz = side * (end - 0.115), RAIL_Z + WHEEL
        _extrude(
            kit, box_xy(RAIL_Y - 0.042, RAIL_Y + 0.042, bz - 0.040, bz + 0.040),
            [(bx - 0.035, 0, 0), (bx + 0.035, 0, 0)], "rubber",
        )

    # Central gearbox housing, horizontal drive motor cylinder, and terminal junction box (`Z <= 3.51 m`).
    kit.casting(rect(0.28, 0.32, 0.045), 0.25, fillet=0.04, finish="curb", at=(0.0, -0.02, 3.26), wear=0.8)
    motor = [(0, 0), (0.076, 0), (0.076, 0.045), (0.090, 0.065), (0.090, 0.36), (0.064, 0.42), (0, 0.42)]
    kit.lathe(motor, sides=12, r=0, finish="dark", at=(0.12, -0.105, 3.385), turn=(0, 90, 0), wear=0.55)
    kit.plate(rect(0.11, 0.15, 0), 0.065, edge=0, finish="dark", at=(0.36, -0.09, 3.265), wear=0.4)


def _threshold_sill(kit, half):
    """Grooved `steel` threshold sill plate (`local Y = -0.34..+0.44, Z = -0.02..0.055`) with wear tint."""
    run = [(-half + 0.005, 0, 0), (half - 0.005, 0, 0)]
    nose = [(-0.34, -0.02), (-0.34, 0.014), (-0.24, 0.055), (0.10, 0.055), (0.10, -0.02)]
    plate = kit.sweep(outline(nose, 0.008), run, finish="steel", chamfer=0, cut=0.65, wear=0.82)
    # Centerline foot-traffic polish along world Y (local X runs along world Y after turn=-90).
    mid_y = EXIT_DOOR[1]
    surface.tint(plate, 0xE2E6E8, lambda p: np.clip(1.05 - np.abs(p[:, 1] - mid_y) / 1.4, 0.22, 1.0))

    # Recessed rubber threshold bumper strip, dark leaf track channel, and rear steel lip.
    _extrude(kit, [(-0.08, 0.043), (-0.08, 0.060), (-0.06, 0.072), (0.01, 0.072), (0.03, 0.060), (0.03, 0.043)], run, "rubber")
    _extrude(kit, box_xy(0.08, 0.36, -0.02, 0.018), [(-half - 0.02, 0, 0), (half + 0.02, 0, 0)], "dark")
    _extrude(kit, box_xy(0.34, 0.44, -0.02, 0.055), [(-half - 0.02, 0, 0), (half + 0.02, 0, 0)], "steel", wear=0.75)


def _sliding_leaf(kit, half, height, group):
    """Left sliding leaf (mirrored for right): sleek warm `ivory` panel, brass/rubber pull & steel kick-plate."""
    back = LEAF + 0.06
    skin = 0.11
    face = back - skin
    low, top = 0.065, height + 0.05
    out = -half - 0.02
    more = dict(group=group, turn=FLAT)

    # Warm ivory habitation leaf with recessed upper architectural panel and vertical pocket grip recess.
    pull_recess = rect(0.16, 0.44, 0.05, -0.30, 1.14)
    upper_panel = rect(half - 0.34, 0.96, 0.045, -(half + 0.08) * 0.5, 2.16)
    leaf = kit.plate(
        outline([(out, low), (-0.065, low), (-0.065, top), (out, top)], 0.012), skin, edge=0.012,
        recesses=[(pull_recess, 0.044, 0.010), (upper_panel, 0.026, 0.016)],
        finish="ivory", at=(0, back, 0), cut=0.65, wear=0.45, **more,
    )
    surface.grime(leaf, from_floor=0.38, under=0.2, amount=0.32)

    # Rubber pocket lining + vertical brass grab handle bar inside the pull recess.
    kit.plate(
        rect(0.13, 0.40, 0.04, -0.30, 1.14), 0.024, edge=0,
        finish="rubber", at=(0, face + 0.056, 0), wear=0.2, **more,
    )
    kit.sweep(
        round_bar(0.015, n=8),
        [(-0.30, face + 0.046, 0.98), (-0.30, face + 0.008, 0.98),
         (-0.30, face + 0.008, 1.30), (-0.30, face + 0.046, 1.30)],
        bend=0.024, finish="brass", group=group, wear=0.92,
    )

    # Horizontal brushed brass habitation dado trim band (`Z = 1.50..1.57 m`).
    kit.plate(
        outline([(out + 0.05, 1.50), (-0.095, 1.50), (-0.095, 1.57), (out + 0.05, 1.57)], 0.014),
        0.026, edge=0.006, finish="brass", at=(0, face + 0.013, 0), wear=0.88, **more,
    )

    # Lower brushed steel kick-plate with dome rivets (`Z = 0.08..0.42 m`).
    kick = kit.plate(
        outline([(out + 0.05, low + 0.018), (-0.095, low + 0.018), (-0.095, 0.42), (out + 0.05, 0.42)], 0.024),
        0.032, edge=0.008, finish="steel", at=(0, face + 0.014, 0), wear=0.88, **more,
    )
    surface.tint(kick, 0xE0E5E8, lambda p: np.full(len(p), 0.72))
    kit.fasteners(
        [(x, face - 0.018, 0.375) for x in (-1.22, -0.84, -0.46, -0.18)],
        normal=(0, -1, 0), size=0.024, kind="dome", finish="dark", group=group, wear=0.4,
    )


def _overhead_carriage(kit, x, group):
    """Dual-wheel overhead carriage suspending a leaf from the steel rail & leadscrew (`Z <= 3.51 m`)."""
    with kit.placed(at=(x, 0.0, 0.0)):
        for dx in (-0.32, 0.32):
            tread = [
                (0, -0.036), (WHEEL, -0.036), (WHEEL, 0.018), (WHEEL + 0.018, 0.028),
                (WHEEL + 0.018, 0.046), (0.048, 0.032), (0.032, 0.068), (0, 0.068),
            ]
            kit.lathe(tread, sides=14, r=0, finish="steel", at=(dx, RAIL_Y, RAIL_Z + WHEEL), turn=FLAT, group=group, wear=0.5)
            _extrude(
                kit, box_xy(dx - 0.065, dx + 0.065, 0.248, 0.270),
                [(0, 0, DOOR_HEIGHT - 0.02), (0, 0, RAIL_Z + WHEEL + 0.04)],
                "dark", up=(0, 1, 0), group=group,
            )
        side = kit.plate(
            rect(0.84, 0.165, 0.048), 0.042, edge=0,
            finish="curb", at=(0, 0.265, RAIL_Z + WHEEL), turn=FLAT, group=group, wear=0.3,
        )
        nut = kit.casting(
            rect(0.20, 0.30, 0.02), 0.135, fillet=0.018,
            finish="curb", at=(0, 0.075, RAIL_Z + 0.012), group=group, wear=0.4,
        )
        _shade([side, nut], np.array(FRAME_SHADE) * 0.78)


def _center_teeth(kit, side, height, group):
    """Interlocking `rubber` center meeting gasket teeth along the vertical seam."""
    low, top, deep, n = 0.08, height + 0.03, 0.052, 4
    pitch = (top - low) / n
    edge = [(-deep, low)]
    for i in range(n):
        z = low + i * pitch
        edge += [
            (-deep, z + 0.22 * pitch), (deep, z + 0.34 * pitch),
            (deep, z + 0.72 * pitch), (-deep, z + 0.84 * pitch),
        ]
    edge.append((-deep, top))
    line = [(x + side * 0.005, z) for x, z in edge]
    kit.plate(
        outline(line + [(side * 0.10, top), (side * 0.10, low)], 0), 0.145, edge=0.008,
        finish="rubber", at=(0, LEAF + 0.07, 0), turn=FLAT, group=group, wear=0.4,
    )


def _corridor_vestibule(kit, half, height):
    """Dark receding east airlock corridor (`local Y = +0.42..+2.55`) with ribs & distant atrium light."""
    near, far = 0.42, 2.55
    with kit.collect() as made:
        # Corridor deck floor (`hull`) & five transverse steel tread ribs.
        kit.sweep(
            outline(box_xy(near, far, -0.06, 0.0), 0), [(-half - 0.12, 0, 0), (half + 0.12, 0, 0)],
            finish="hull", chamfer=0, cut=0.5, wear=0,
        )
        for i in range(5):
            y = near + 0.22 + i * 0.36
            kit.sweep(
                outline([(y, -0.01), (y + 0.03, 0.034), (y + 0.12, 0.034), (y + 0.15, -0.01)], 0),
                [(-half + 0.24, 0, 0), (half - 0.24, 0, 0)], finish="steel", chamfer=0, wear=0.3,
            )

        # Side corridor walls (`curb`) and three structural rib frames per side.
        for side in (-1, 1):
            x = side * (half + 0.02)
            _extrude(
                kit, box_xy(min(x, x + side * 0.10), max(x, x + side * 0.10), near - 0.04, far),
                [(0, 0, -0.05), (0, 0, height + 0.04)], "curb", up=(0, 1, 0),
            )
            for y in (0.62, 1.32, 2.02):
                rib_pts = [
                    (x + side * 0.03, -0.02), (x - side * 0.20, -0.02), (x - side * 0.18, 0.10),
                    (x - side * 0.10, 0.32), (x - side * 0.10, height), (x + side * 0.03, height),
                ]
                _extrude(kit, [(-u, z) for u, z in rib_pts], [(0, y, 0), (0, y + 0.14, 0)], "curb")

        # Corridor ceiling slab & dark far bulkhead closing the vestibule cleanly.
        kit.sweep(
            outline(box_xy(near - 0.04, far + 0.04, height - 0.02, height + 0.10), 0),
            [(-half - 0.12, 0, 0), (half + 0.12, 0, 0)], finish="hull", chamfer=0, cut=0.6, wear=0,
        )
        _extrude(
            kit, box_xy(-half - 0.12, half + 0.12, far - 0.05, far + 0.05),
            [(0, 0, -0.05), (0, 0, height + 0.10)], "dark", up=(0, 1, 0),
        )

    # Fade vestibule surfaces smoothly toward near-black as world +X deepens east of EXIT_DOOR[0].
    front_x = EXIT_DOOR[0]
    darken(made, lambda p: 0.42 + 0.56 * np.clip((p[:, 0] - front_x - 0.35) / 1.45, 0, 1) ** 0.55, to=ABYSS)

    # Subtle warm `tungsten` distant atrium guide light glinting deep inside the east corridor.
    guide_at = (-half + 0.18, 2.04, 0.32)
    kit.lathe([(0, 0), (0.068, 0), (0.068, 0.042), (0, 0.042)], sides=10, r=0, finish="dark", at=guide_at, turn=FLAT, wear=0)
    kit.lathe([(0, 0), (0.044, 0), (0.044, 0.052), (0, 0.072)], sides=8, r=0, finish="tungsten", at=guide_at, turn=FLAT, wear=0)
