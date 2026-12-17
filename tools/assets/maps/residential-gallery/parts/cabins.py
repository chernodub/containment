"""North watch-crew cabins (Cabins 1, 2 and 3) for Residential gallery:
1. Cutaway street-front cabin wall (`Y = -11.25..-10.375, Z <= 1.04 m`) with one corridor
   doorway per cabin:
   - Cabin 1 jammed-open sliding pocket door (`X = 19.375..24.375`) with recessed walkable
     track sill (`<= 11 mm`), west strike post, and canted pocket leaf tucked inside the west
     pocket of `SOLID_WALL_W`.
   - `SOLID_WALL_W` (`X = 24.375..30.00`): Cabin 1 cutaway composite wall, Cabin 2's intact
     latched corridor door (`X = 28.36..29.52`) with exterior pull bar / locked tab and
     interior deadbolt / brass lever bar, and the brood-cut west breach jaw (`X = 29.56..30.02`).
   - Cabin 2 wedged watch-desk chair and braced floor prop bar (`X ≈ 28.94, Y = -10.38..-9.56`)
     tilted backward underneath the interior door handle.
   - Cabin 2 brood-cut street exit breach sill (`X = 30.00..35.00, Z <= 11 mm`) with sheared
     U-channel floor track and low jamb-side resin suture collars.
   - `SOLID_WALL_E` (`X = 35.00..39.375`): matching brood-cut east breach jaw (`X = 34.98..36.00`),
     Cabin 3 cutaway composite wall, and east pocket holding Cabin 3's jammed-open steward
     sliding door leaf, paired with the `X = 39.375..44.375` recessed floor track and east strike.
2. Two brood-cut interior bedroom partition walls (`SOLID_PART12_N/S`, `SOLID_PART23_N/S`):
   full-height composite north piers (`Z <= 2.66 m`), cutaway south piers (`Z <= 1.04 m`),
   peeled outer skins, exposed honeycomb insulation, severed steel C-studs and conduits,
   sculpted dark-oxblood resin suture ribs, and continuous walkable `< 12 mm` severed floor
   wall-track sills across each `5.25 m` breach.
3. Built-in cabin furnishings (`SOLID_CABIN1_BERTH`, `SOLID_CABIN2_DESK`, `SOLID_CABIN3_BERTH`):
   - Cabin 1 hull-chamfered crew berth, angled footlocker, overhead kit locker, and reading sconce.
   - Cabin 2 watch desk with empty chair knee-well, blank watch folio, brass instruments,
     hooded banker lamp, overhead bookshelves, unmade bunk, open hollow half-packed canvas
     sea-bag with visible folded garments, folded shirt on the mattress, and crew locker.
   - Cabin 3 steward berth, bedside nightstand with warm brass lamp, and overhead cabin locker.
"""

import math
import sys
from pathlib import Path

import numpy as np
from mathutils import Matrix

_PARTS = str(Path(__file__).resolve().parent)
if _PARTS not in sys.path:
    sys.path.insert(0, _PARTS)

from kit import surface  # noqa: E402
from kit.shapes import channel, circle, outline, rect, round_bar, slot  # noqa: E402
from shared import (  # noqa: E402
    CABIN_EAST_X,
    CABIN_FRONT_N,
    CABIN_FRONT_S,
    CABIN_NORTH_Y,
    CABIN_WEST_X,
    SOLID_CABIN1_BERTH,
    SOLID_CABIN2_DESK,
    SOLID_CABIN3_BERTH,
    SOLID_PART12_N,
    SOLID_PART12_S,
    SOLID_PART23_N,
    SOLID_PART23_S,
    SOLID_WALL_E,
    SOLID_WALL_W,
    bar,
    box,
    box_xy,
    build_colony_trunk,
    darken,
)

FLAT = (90, 0, 0)  # stands a 2D XY shape upright facing south (-Y)
WALL_BODY_H = 0.96
WALL_CAP_H = 1.02
DOOR_JAMB_H = 1.04
TRACK_H = 0.011  # walkable floor track height cap (strictly < 12 mm)


def build(kit):
    kit.pivot("cabin-lamp", (31.35, -2.48, 1.15))

    _street_front_wall(kit)
    _cabin2_wedged_chair(kit)
    _partition_wall(kit, SOLID_PART12_N, SOLID_PART12_S, seed_name="part12")
    _partition_wall(kit, SOLID_PART23_N, SOLID_PART23_S, seed_name="part23")
    _cabin1_furnishings(kit)
    _cabin2_furnishings(kit)
    _cabin3_furnishings(kit)


# ------------------------------------------------------------------ 1. Cutaway Street-Front Wall

def _street_front_wall(kit):
    """Cutaway street-front cabin wall (`Y = -11.25..-10.375, Z <= 1.04 m`) and 3 corridor doors."""
    y_s, y_n = CABIN_FRONT_S, CABIN_FRONT_N  # -11.25, -10.375
    y_mid = 0.5 * (y_s + y_n)                # -10.8125

    # --- Cabin 1 jammed-open sliding pocket door (`X = 19.375..24.375`) ---
    _sliding_door_track(kit, 19.40, 24.40, y_mid)
    _sliding_strike_post(kit, x_wall=CABIN_WEST_X, facing=1, y_s=y_s, y_n=y_n)

    # --- SOLID_WALL_W (`X = 24.375..30.00`) ---
    # West pocket section (`24.375..25.60`) housing Cabin 1's jammed-open sliding door leaf.
    _pocket_wall_section(kit, x0=24.375, x1=25.62, mouth_x=24.375, mouth_dir=-1, y_s=y_s, y_n=y_n)
    _pocket_door_leaf(kit, x0=24.36, x1=25.48, y_mid=y_mid, pull_at_west=True, cant_deg=2.4)

    # Cabin 1 solid composite cutaway span (`25.58..27.32`, socketing into Partition 1/2).
    _composite_street_span(kit, x0=25.58, x1=27.32, y_s=y_s, y_n=y_n, stud_xs=(25.72, 26.52))
    # Partition 1/2 junction pier cap (`27.25..28.22`).
    _composite_street_span(kit, x0=27.25, x1=28.24, y_s=y_s, y_n=y_n, stud_xs=(27.68,), handrail=False)

    # Street-side vertical curb pilasters on SOLID_WALL_W west span & junction.
    for px in (24.46, 25.84, 27.34, 28.08):
        kit.plate(
            rect(0.11, 0.055, 0.010), WALL_BODY_H - 0.04, edge=0.008, finish="curb",
            at=(px, y_s - 0.014, 0.03), wear=0.72,
        )

    # Cabin 2 intact latched corridor door (`X = 28.36..29.52`, steel jambs `28.20..28.38` & `29.50..29.66`).
    _cabin2_latched_door(kit, x0=28.36, x1=29.52, y_s=y_s, y_n=y_n)

    # Torn east breach jaw (`X = 29.58..30.02`).
    _composite_street_span(kit, x0=29.58, x1=29.96, y_s=y_s, y_n=y_n, stud_xs=(), handrail=False)
    _street_breach_jaw(kit, cut_x=29.96, facing=1, y_s=y_s, y_n=y_n, seed_name="wall_w_jaw")

    # --- Cabin 2 brood-cut street exit breach sill (`X = 30.00..35.00`) ---
    _street_breach_sill(kit, x0=30.00, x1=35.00, y_s=y_s, y_n=y_n, seed_name="street_sill")

    # --- SOLID_WALL_E (`X = 35.00..39.375`) ---
    # Torn west breach jaw (`X = 34.98..36.04`, socketing into Partition 2/3).
    _composite_street_span(kit, x0=35.04, x1=36.06, y_s=y_s, y_n=y_n, stud_xs=(35.62,), handrail=True)
    _street_breach_jaw(kit, cut_x=35.04, facing=-1, y_s=y_s, y_n=y_n, seed_name="wall_e_jaw")

    # Partition 2/3 junction (`36.00..36.92`) & Cabin 3 solid composite cutaway span (`36.88..38.28`).
    _composite_street_span(kit, x0=36.00, x1=36.92, y_s=y_s, y_n=y_n, stud_xs=(36.44,), handrail=False)
    _composite_street_span(kit, x0=36.88, x1=38.30, y_s=y_s, y_n=y_n, stud_xs=(37.45, 38.18), handrail=True)
    for px in (36.08, 36.82, 38.18, 39.28):
        kit.plate(
            rect(0.11, 0.055, 0.010), WALL_BODY_H - 0.04, edge=0.008, finish="curb",
            at=(px, y_s - 0.014, 0.03), wear=0.72,
        )

    # East pocket section (`38.26..39.375`) housing Cabin 3's jammed-open steward sliding door leaf.
    _pocket_wall_section(kit, x0=38.26, x1=39.375, mouth_x=39.375, mouth_dir=1, y_s=y_s, y_n=y_n)
    _pocket_door_leaf(kit, x0=38.30, x1=39.42, y_mid=y_mid, pull_at_west=False, cant_deg=-2.1)

    # --- Cabin 3 jammed-open steward sliding door (`X = 39.375..44.375`) ---
    _sliding_door_track(kit, 39.36, 44.35, y_mid)
    _sliding_strike_post(kit, x_wall=CABIN_EAST_X, facing=-1, y_s=y_s, y_n=y_n)


def _sliding_door_track(kit, x0, x1, y_mid):
    """Flush walkable recessed sliding-door floor track sill (`Z = -0.012..+0.011 m`)."""
    cx = 0.5 * (x0 + x1)
    span = x1 - x0
    # Dark recessed floor channel tray socketed 12 mm below Z = 0.
    kit.plate(
        rect(span, 0.42, 0.008), 0.017, edge=0.002, finish="dark",
        at=(cx, y_mid, -0.012), cut=0.9, wear=0.4,
    )
    # Twin bevelled steel outer guide rails (`Z = -0.008..+0.011 m`).
    for dy in (-0.155, 0.155):
        kit.plate(
            rect(span - 0.02, 0.068, 0.006), 0.019, edge=0.004, finish="steel",
            at=(cx, y_mid + dy, -0.008), cut=0.9, wear=0.82,
        )
    # Central steel guide spline ridge (`Z = -0.006..+0.009 m`).
    kit.plate(
        rect(span - 0.04, 0.032, 0.004), 0.015, edge=0.003, finish="steel",
        at=(cx, y_mid, -0.006), wear=0.75,
    )


def _sliding_strike_post(kit, x_wall, facing, y_s, y_n):
    """Slim steel/rubber receiver strike post socketed into the cabin flank wall (`Z = 0..1.02 m`)."""
    y_mid = 0.5 * (y_s + y_n)
    # Post sockets 3.5 cm into the side wall and projects 8.5 cm into the opening.
    x_a = x_wall - facing * 0.035
    x_b = x_wall + facing * 0.085
    cx = 0.5 * (x_a + x_b)
    w = abs(x_b - x_a)
    post = kit.plate(
        rect(w, 0.68, 0.012), WALL_CAP_H + 0.018, edge=0.010, finish="steel",
        at=(cx, y_mid, -0.018), wear=0.78,
    )
    surface.grime(post, from_floor=0.35, under=0.25, amount=0.45)

    # Rubber bumper strike gasket & recessed brass keeper on the inward face.
    x_face = x_b
    kit.plate(
        rect(0.032, 0.24, 0.006), 0.96, edge=0.005, finish="rubber",
        at=(x_face - facing * 0.004, y_mid, 0.02), wear=0.35,
    )
    kit.plate(
        rect(0.028, 0.12, 0.005), 0.16, edge=0.004, finish="brass",
        at=(x_face + facing * 0.004, y_mid, 0.74), wear=0.88,
    )


def _pocket_wall_section(kit, x0, x1, mouth_x, mouth_dir, y_s, y_n):
    """Double-skin cutaway pocket wall flanking an open sliding-door slot (`Z <= 1.02 m`)."""
    cx = 0.5 * (x0 + x1)
    span = x1 - x0
    slot_s, slot_n = y_s + 0.30, y_n - 0.30  # -10.95 .. -10.675 (27.5 cm clear pocket cavity)

    with kit.collect() as wall_parts:
        # South corridor cheek (`bulkhead` skin + `rubber` cove + `brass` handrail).
        s_cy = 0.5 * (y_s + slot_s)
        s_d = slot_s - y_s
        kit.plate(
            rect(span, s_d, 0.010), WALL_BODY_H + 0.02, edge=0.008, finish="bulkhead",
            at=(cx, s_cy, -0.02), cut=0.6, wear=0.65,
        )
        kit.plate(
            rect(span, 0.048, 0.006), 0.11, edge=0.006, finish="rubber",
            at=(cx, y_s - 0.008, -0.01), wear=0.4,
        )
        # North cabin cheek (`wood` lower wainscot + `brass` chair rail + `ivory` upper panel).
        n_cy = 0.5 * (slot_n + y_n)
        n_d = y_n - slot_n
        kit.plate(
            rect(span, n_d, 0.010), 0.66, edge=0.008, finish="wood",
            at=(cx, n_cy, -0.02), cut=0.6, wear=0.6,
        )
        kit.plate(
            rect(span, n_d + 0.024, 0.008), 0.052, edge=0.006, finish="brass",
            at=(cx, n_cy + 0.006, 0.625), wear=0.85,
        )
        kit.plate(
            rect(span, n_d, 0.010), WALL_BODY_H - 0.64, edge=0.008, finish="ivory",
            at=(cx, n_cy, 0.64), cut=0.6, wear=0.5,
        )
        # Dark steel pocket liner floor & rear pocket stop block.
        kit.plate(
            rect(span, (slot_n - slot_s) + 0.04, 0.006), 0.032, edge=0.004, finish="dark",
            at=(cx, 0.5 * (slot_s + slot_n), -0.015), wear=0.4,
        )
    surface.grime(wall_parts, from_floor=0.36, under=0.25, amount=0.42)

    # Dark cutaway steel top caps on both pocket cheeks (`Z = 0.94..1.02 m`), subtly darkened.
    with kit.collect() as caps:
        for cy, d in ((s_cy, s_d + 0.012), (n_cy, n_d + 0.012)):
            kit.plate(
                rect(span + 0.01, d, 0.008), WALL_CAP_H - 0.94, edge=0.008, finish="dark",
                at=(cx, cy, 0.94), wear=0.6,
            )
    darken(caps, lambda p: 0.35 * np.clip((p[:, 2] - 0.86) / 0.16, 0, 1))

    # Machined steel pocket mouth frame cheeks (`Z = 0..1.03 m`).
    mx = mouth_x - mouth_dir * 0.035
    for cy, d in ((s_cy, s_d + 0.024), (n_cy, n_d + 0.024)):
        kit.plate(
            rect(0.085, d, 0.008), 1.045, edge=0.008, finish="steel",
            at=(mx, cy, -0.015), wear=0.8,
        )

    # South corridor brass handrail segment.
    _street_handrail(kit, x0 + 0.14, x1 - 0.14, y_s)


def _pocket_door_leaf(kit, x0, x1, y_mid, pull_at_west=True, cant_deg=2.4):
    """Heavy ivory/wood sliding pocket door leaf buckled/jammed open in its pocket slot."""
    cx = 0.5 * (x0 + x1)
    length = x1 - x0
    thick = 0.135
    lead_sign = -1.0 if pull_at_west else 1.0

    with kit.placed(at=(cx, y_mid, 0.012), turn=(0.0, 1.2 * lead_sign, cant_deg)):
        # Main ivory door slab (`Z = 0..0.985 m`, world Z <= 1.00 m).
        leaf = kit.plate(
            rect(length, thick, 0.012), 0.975, edge=0.008, finish="ivory",
            at=(0, 0, 0.0), wear=0.55,
        )
        surface.grime(leaf, from_floor=0.28, under=0.2, amount=0.35)

        # Warm wood lower wainscot panels on both faces.
        kit.plate(
            rect(length - 0.08, thick + 0.022, 0.010), 0.62, edge=0.008, finish="wood",
            at=(0, 0, 0.04), wear=0.65,
        )
        # Dark steel cutaway top trim strip & roller hanger shoe visible inside the pocket cutaway.
        kit.plate(
            rect(length + 0.008, thick + 0.014, 0.008), 0.042, edge=0.006, finish="dark",
            at=(0, 0, 0.945), wear=0.6,
        )
        for rx in (-length * 0.34, length * 0.34):
            kit.plate(
                rect(0.11, 0.075, 0.008), 0.045, edge=0.005, finish="steel",
                at=(rx, 0, 0.955), wear=0.8,
            )

        # Rubber leading-edge astragal seal strip.
        lead_x = lead_sign * (length * 0.5 - 0.006)
        kit.plate(
            rect(0.036, thick - 0.02, 0.006), 0.95, edge=0.005, finish="rubber",
            at=(lead_x, 0, 0.015), wear=0.35,
        )

        # Machined recessed brass edge pull handle right at the exposed pocket nose.
        pull_x = lead_sign * (length * 0.5 - 0.055)
        kit.plate(
            rect(0.095, thick + 0.034, 0.010), 0.22, edge=0.006, finish="brass",
            at=(pull_x, 0, 0.68), wear=0.9,
        )
        kit.plate(
            rect(0.048, thick + 0.044, 0.006), 0.14, edge=0.004, finish="dark",
            at=(pull_x, 0, 0.72), wear=0.4,
        )
        # Edge nose brass finger-pull loop projecting slightly at the leading edge.
        nose_x = lead_sign * (length * 0.5 + 0.016)
        kit.plate(
            rect(0.036, 0.068, 0.008), 0.15, edge=0.005, finish="brass",
            at=(nose_x, 0, 0.72), wear=0.92,
        )


def _composite_street_span(kit, x0, x1, y_s, y_n, stud_xs=(), handrail=True):
    """Double-skin cutaway composite street-front wall (`Z <= 1.02 m`):
    south `bulkhead` + `rubber` cove + `brass` handrail, north `wood`+`ivory` cabin panelling,
    exposed `insulation` honeycomb core, `steel` C-stud ribs, and `dark` cutaway caps."""
    cx = 0.5 * (x0 + x1)
    span = x1 - x0
    skin_t = 0.175
    s_cy = y_s + skin_t * 0.5
    n_cy = y_n - skin_t * 0.5
    core_s = y_s + skin_t - 0.02
    core_n = y_n - skin_t + 0.02
    core_cy = 0.5 * (core_s + core_n)
    core_d = core_n - core_s

    with kit.collect() as wall_skins:
        # South street bulkhead skin + rubber base cove.
        kit.plate(
            rect(span, skin_t, 0.010), WALL_BODY_H + 0.02, edge=0.008, finish="bulkhead",
            at=(cx, s_cy, -0.02), cut=0.65, wear=0.68,
        )
        kit.plate(
            rect(span, 0.048, 0.006), 0.11, edge=0.006, finish="rubber",
            at=(cx, y_s - 0.008, -0.01), wear=0.4,
        )
        # North cabin skin: wood wainscot, brass chair rail, ivory upper panelling.
        kit.plate(
            rect(span, skin_t, 0.010), 0.66, edge=0.008, finish="wood",
            at=(cx, n_cy, -0.02), cut=0.65, wear=0.62,
        )
        kit.plate(
            rect(span, skin_t + 0.024, 0.008), 0.052, edge=0.006, finish="brass",
            at=(cx, n_cy + 0.006, 0.625), wear=0.85,
        )
        kit.plate(
            rect(span, skin_t, 0.010), WALL_BODY_H - 0.64, edge=0.008, finish="ivory",
            at=(cx, n_cy, 0.64), cut=0.65, wear=0.52,
        )
        kit.plate(
            rect(span, 0.042, 0.006), 0.10, edge=0.006, finish="wood",
            at=(cx, y_n + 0.006, -0.01), wear=0.55,
        )
    surface.grime(wall_skins, from_floor=0.38, under=0.25, amount=0.42)

    # Exposed honeycomb thermal insulation core with recessed top cell pockets.
    recesses = []
    cell_step = 0.42
    n_cells = max(1, int(span / cell_step))
    if span > 0.34:
        cw = (span - 0.14) / n_cells
        for i in range(n_cells):
            rx = -0.5 * span + 0.07 + (i + 0.5) * cw
            if cw - 0.07 > 0.08:
                recesses.append((rect(cw - 0.07, core_d - 0.16, 0.015, x=rx, y=0), 0.036, 0.016))
    core = kit.plate(
        rect(span - 0.01, core_d, 0.008), 0.968, recesses=recesses,
        edge=0.008, finish="insulation", at=(cx, core_cy, -0.01), wear=0.35,
    )
    surface.grime(core, from_floor=0.25, under=0.3, amount=0.3)

    # Dark steel outer cutaway caps framing the insulation core (`Z = 0.94..1.02 m`).
    with kit.collect() as caps:
        for cy in (s_cy, n_cy):
            kit.plate(
                rect(span + 0.008, skin_t + 0.016, 0.008), WALL_CAP_H - 0.94, edge=0.008,
                finish="dark", at=(cx, cy, 0.94), wear=0.62,
            )
    darken(caps, lambda p: 0.35 * np.clip((p[:, 2] - 0.86) / 0.16, 0, 1))

    # Transverse steel C-stud cross-ribs bridging the insulation core (`Z = 0.84..1.00 m`).
    for sx in stud_xs:
        kit.sweep(
            channel(0.11, 0.065, 0.018),
            [(sx, core_s - 0.02, 0.945), (sx, core_n + 0.02, 0.945)],
            up=(0, 0, 1), chamfer=0, finish="steel", wear=0.82,
        )

    if handrail and span >= 0.70:
        _street_handrail(kit, x0 + 0.16, x1 - 0.16, y_s)


def _street_handrail(kit, x0, x1, y_s):
    """Tubular brass public corridor handrail at `Z = 0.88 m` with dark standoff brackets."""
    rail_y = y_s - 0.055
    rail_z = 0.865
    kit.sweep(
        round_bar(0.022, n=10),
        [(x0, y_s + 0.02, rail_z), (x0, rail_y, rail_z), (x1, rail_y, rail_z), (x1, y_s + 0.02, rail_z)],
        bend=0.04, chamfer=0, finish="brass", wear=0.88,
    )
    span = x1 - x0
    n_br = max(2, int(round(span / 0.95)) + 1)
    for bx in np.linspace(x0 + 0.08, x1 - 0.08, n_br):
        kit.plate(
            rect(0.058, 0.04, 0.008), 0.085, edge=0.005, finish="dark",
            at=(float(bx), y_s - 0.005, rail_z - 0.042), wear=0.5,
        )
        bar(kit, box(0.026, 0.026), (float(bx), y_s + 0.01, rail_z), (float(bx), rail_y, rail_z), "dark")


def _cabin2_latched_door(kit, x0, x1, y_s, y_n):
    """Cabin 2's intact latched corridor door (`X = 28.36..29.52, Z <= 1.04 m`):
    machined steel jambs, warm wood/ivory leaf recessed toward cabin interior, south brass pull
    bar + mechanical red locked-tab, and north interior brass deadbolt + horizontal lever bar."""
    cx = 0.5 * (x0 + x1)
    leaf_w = x1 - x0  # 1.16 m
    y_mid = 0.5 * (y_s + y_n)

    # Flush machined steel doorway threshold plate (`Z = -0.012..+0.022 m`).
    kit.plate(
        rect(leaf_w + 0.16, (y_n - y_s) + 0.02, 0.008), 0.034, edge=0.006, finish="steel",
        at=(cx, y_mid, -0.012), wear=0.82,
    )

    # Machined steel door jambs (`Z <= 1.04 m`) framing the opening and socketing into adjacent walls.
    for jx in (x0 - 0.075, x1 + 0.075):
        jamb = kit.plate(
            rect(0.18, (y_n - y_s) + 0.04, 0.012), DOOR_JAMB_H + 0.018, edge=0.010,
            finish="steel", at=(jx, y_mid, -0.018), wear=0.82,
        )
        surface.grime(jamb, from_floor=0.35, under=0.25, amount=0.4)
        # Recessed rubber door-stop gasket running vertically along the jamb rebate.
        side = 1 if jx < cx else -1
        kit.plate(
            rect(0.032, 0.075, 0.005), 0.96, edge=0.004, finish="rubber",
            at=(jx + side * 0.088, y_n - 0.14, 0.02), wear=0.35,
        )

    # Warm wood/ivory solid door leaf positioned flush toward the cabin interior (`Y = -10.60..-10.42`)
    # so the exterior has a deep corridor reveal and the interior brass handle sits at Y ≈ -10.30.
    leaf_ys, leaf_yn = y_n - 0.22, y_n - 0.04  # -10.595 .. -10.415
    leaf_cy = 0.5 * (leaf_ys + leaf_yn)
    leaf_d = leaf_yn - leaf_ys                  # 0.18 m
    leaf_h = 0.955                              # top at Z = 0.975 m so interior handle clears 54° ray

    leaf = kit.plate(
        rect(leaf_w + 0.02, leaf_d, 0.010), leaf_h, edge=0.008, finish="wood",
        at=(cx, leaf_cy, 0.020), wear=0.68,
    )
    surface.grime(leaf, from_floor=0.30, under=0.2, amount=0.36)

    # Upper warm ivory door panels inset on both corridor and cabin faces (`Z = 0.58..0.93 m`).
    kit.plate(
        rect(leaf_w - 0.16, leaf_d + 0.020, 0.012), 0.34, edge=0.008, finish="ivory",
        at=(cx, leaf_cy, 0.59), wear=0.52,
    )
    # Recessed lower wood coffer molding trim & dark cutaway top steel cap (`Z = 0.945..0.975 m`).
    kit.plate(
        rect(leaf_w - 0.20, leaf_d + 0.018, 0.010), 0.38, edge=0.008, finish="wood",
        at=(cx, leaf_cy, 0.14), wear=0.72,
    )
    top_cap = kit.plate(
        rect(leaf_w + 0.024, leaf_d + 0.014, 0.008), 0.036, edge=0.006, finish="dark",
        at=(cx, leaf_cy, 0.942), wear=0.55,
    )
    darken(top_cap, lambda p: np.full(len(p), 0.28))

    # --- South (street corridor) face: brass pull bar + curb/sealed mechanical locked-tab ---
    pull_x = x1 - 0.20  # 29.32
    kit.plate(
        rect(0.11, 0.036, 0.010), 0.34, edge=0.006, finish="curb",
        at=(pull_x, leaf_ys - 0.008, 0.56), wear=0.65,
    )
    kit.sweep(
        round_bar(0.016, n=10),
        [(pull_x, leaf_ys + 0.01, 0.62), (pull_x, leaf_ys - 0.075, 0.62),
         (pull_x, leaf_ys - 0.075, 0.86), (pull_x, leaf_ys + 0.01, 0.86)],
        bend=0.032, chamfer=0, finish="brass", wear=0.92,
    )
    # Mechanical locked-tab indicator housing (`curb`) with bright red `sealed` engaged indicator bar.
    kit.plate(
        rect(0.18, 0.044, 0.008), 0.085, edge=0.006, finish="curb",
        at=(pull_x - 0.04, leaf_ys - 0.012, 0.885), wear=0.6,
    )
    kit.plate(
        slot(0.10, 0.018), 0.032, edge=0.004, finish="sealed",
        at=(pull_x - 0.04, leaf_ys - 0.028, 0.928), turn=FLAT, wear=0,
    )

    # --- North (cabin interior) face: engaged brass deadbolt housing + 0.88 m brass lever bar ---
    # Heavy brass deadbolt lockcase on east lock stile (`X = 29.32, Y = -10.42..-10.35`).
    kit.plate(
        rect(0.16, 0.075, 0.012), 0.22, edge=0.008, finish="brass",
        at=(x1 - 0.16, leaf_yn + 0.026, 0.74), wear=0.90,
    )
    # Engaged deadbolt slide bar & steel strike mortise bridged into the east jamb (`X = 29.36..29.55`).
    kit.plate(
        rect(0.24, 0.042, 0.006), 0.048, edge=0.005, finish="steel",
        at=(x1 - 0.06, leaf_yn + 0.036, 0.895), wear=0.88,
    )
    kit.plate(
        rect(0.09, 0.065, 0.008), 0.12, edge=0.006, finish="curb",
        at=(x1 + 0.02, leaf_yn + 0.028, 0.86), wear=0.7,
    )
    # Horizontal shipboard brass latch lever bar at Z = 0.88 m (`X = 28.68..29.36, Y = -10.31`)
    # so both the wedged chair top rail and braced floor prop bar lock tightly underneath it!
    for ex in (28.72, 29.32):
        kit.plate(
            rect(0.085, 0.055, 0.010), 0.095, edge=0.006, finish="brass",
            at=(ex, leaf_yn + 0.018, 0.835), wear=0.88,
        )
    kit.sweep(
        round_bar(0.019, n=10),
        [(28.72, leaf_yn - 0.01, 0.88), (28.72, leaf_yn + 0.105, 0.88),
         (29.34, leaf_yn + 0.105, 0.88), (29.34, leaf_yn - 0.01, 0.88)],
        bend=0.035, chamfer=0, finish="brass", wear=0.94,
    )


def _cabin2_wedged_chair(kit):
    """Cabin 2 Connected Crew Trace (Part A) — Shipboard watch-desk chair tilted backward at ~26°
    directly behind Cabin 2's latched interior door (`X ≈ 28.86, Y = -10.38..-9.56`), with its
    top brass backrest rail jammed underneath the 0.88 m interior brass door handle, paired with
    an angled brass/steel prop bar braced from a dark floor chock (`Y ≈ -9.60`) under the latch."""
    # Rear feet planted on deck at Y = -9.96, Z = 0; tilt +26 deg around +X with slight -7 deg yaw
    # swings backrest top south under the 0.88 m handle while lifting both front legs clearly into
    # the 54° camera sightline (`Y ≈ -9.57, Z ≈ 0.19 m`).
    with kit.placed(at=(28.86, -10.005, 0.0), turn=(26, 0, -7)):
        half_w = 0.23
        for sx in (-1, 1):
            lx = sx * half_w
            # Continuous rear leg -> upright backrest post (`z = 0.015..0.955`).
            kit.sweep(
                round_bar(0.020, n=10),
                [(lx, 0.0, 0.015), (lx, 0.0, 0.48), (lx, -0.025, 0.955)],
                bend=0.05, chamfer=0, finish="steel", wear=0.84,
            )
            # Front leg splayed slightly forward past the seat lip (`y = +0.44`) so lifted legs pop from 54°.
            kit.sweep(
                round_bar(0.020, n=10),
                [(lx, 0.44, 0.015), (lx, 0.43, 0.47), (lx, -0.005, 0.47)],
                bend=0.045, chamfer=0, finish="steel", wear=0.84,
            )
            # Lower side stretcher tying rear and front legs cleanly.
            kit.sweep(
                round_bar(0.014, n=8),
                [(lx, 0.0, 0.17), (lx, 0.435, 0.17)],
                chamfer=0, finish="steel", wear=0.78,
            )
            # Brass ankle ferrules & dark rubber protective floor glides on all 4 feet.
            for fy in (0.0, 0.44):
                kit.drum(0.024, 0.036, flange=0, n=10, finish="brass", at=(lx, fy, 0.042), wear=0.9)
                kit.drum(0.026, 0.030, flange=0, n=10, finish="rubber", at=(lx, fy, 0.015), wear=0.35)

        # Transverse steel cross-stretchers under the seat and between lower legs.
        for cy, cz in ((0.0, 0.17), (0.22, 0.17), (0.42, 0.465), (0.02, 0.465)):
            kit.sweep(
                round_bar(0.014, n=8),
                [(-half_w, cy, cz), (half_w, cy, cz)],
                chamfer=0, finish="steel", wear=0.78,
            )

        # Sculpted wood seat pan (`0.48 x 0.41 m`, `z = 0.46..0.505`), inset slightly from front legs.
        kit.plate(
            rect(0.48, 0.41, 0.045), 0.045, edge=0.012, finish="wood",
            at=(0.0, 0.195, 0.46), wear=0.78,
        )
        # High-contrast upholstered `linen` seat cushion (`0.44 x 0.37 x 0.082 m`).
        kit.plate(
            rect(0.44, 0.37, 0.062), 0.082, edge=0.026, finish="linen",
            at=(0.0, 0.198, 0.492), wear=0.25,
        )

        # Curved twin sculpted wood backrest slats (`z = 0.65` and `z = 0.80`).
        for bz in (0.65, 0.80):
            slat_pts = [
                (-0.24, 0.020), (-0.12, -0.018), (0.0, -0.032), (0.12, -0.018), (0.24, 0.020),
                (0.24, -0.016), (0.12, -0.052), (0.0, -0.066), (-0.12, -0.052), (-0.24, -0.016),
            ]
            kit.plate(
                outline(slat_pts, 0.008), 0.095, edge=0.010, finish="wood",
                at=(0.0, 0.0, bz), wear=0.78,
            )

        # Prominent top brass tubular backrest rail (`z = 0.955`) jammed directly underneath the 0.88 m handle.
        kit.sweep(
            round_bar(0.023, n=10),
            [(-half_w - 0.025, -0.015, 0.955), (-0.11, -0.036, 0.965),
             (0.11, -0.036, 0.965), (half_w + 0.025, -0.015, 0.955)],
            bend=0.06, chamfer=0, finish="brass", wear=0.92,
        )
        for sx in (-1, 1):
            kit.drum(0.027, 0.055, flange=0, n=10, finish="brass", at=(sx * half_w, -0.024, 0.952), wear=0.9)

    # --- Angled brass/steel prop bar braced cleanly east of the chair (`X = 29.33 -> 29.26`) ---
    chock_x, chock_y = 29.33, -9.685
    chock_yz = [
        (0.085, 0.0), (-0.12, 0.0), (-0.12, 0.058), (-0.04, 0.105), (0.085, 0.105),
    ]
    kit.sweep(
        outline(chock_yz, 0.008), [(chock_x - 0.085, chock_y, 0), (chock_x + 0.085, chock_y, 0)],
        chamfer=0, finish="dark", wear=0.65,
    )
    kit.plate(
        rect(0.18, 0.21, 0.012), 0.022, edge=0.005, finish="rubber",
        at=(chock_x, chock_y - 0.015, -0.004), wear=0.35,
    )
    kit.plate(
        rect(0.11, 0.10, 0.008), 0.026, edge=0.005, finish="steel",
        at=(chock_x, chock_y + 0.01, 0.095), wear=0.82,
    )

    # Bold telescoping steel shaft + brass upper sleeve & forked saddle wedged under the 0.88 m lever.
    p0 = np.array([chock_x, chock_y - 0.01, 0.06])
    p1 = np.array([29.26, -10.31, 0.862])
    pmid = 0.44 * p0 + 0.56 * p1
    kit.sweep(round_bar(0.023, n=10), [p0, pmid + (p1 - p0) * 0.05], chamfer=0, finish="steel", wear=0.88)
    kit.sweep(round_bar(0.028, n=10), [pmid - (p1 - p0) * 0.03, p1], chamfer=0, finish="brass", wear=0.94)
    kit.sweep(
        round_bar(0.036, n=10),
        [pmid - (p1 - p0) * 0.05, pmid + (p1 - p0) * 0.05],
        chamfer=0.005, finish="brass", wear=0.94,
    )
    kit.plate(
        rect(0.088, 0.072, 0.010), 0.052, edge=0.006, finish="brass",
        at=(29.26, -10.31, 0.835), wear=0.94,
    )


def _street_breach_jaw(kit, cut_x, facing, y_s, y_n, seed_name):
    """Brood-cut composite wall jaw on the street-front breach (`X = 29.96` or `35.04`, `Z <= 1.02 m`):
    peeled outer skins, exposed honeycomb insulation, severed steel C-studs & conduits, and neat
    sculpted dark-oxblood resin suture ribs wrapping the cut face."""
    rng = kit.random(seed_name)
    y_mid = 0.5 * (y_s + y_n)
    skin_t = 0.16

    # Recessed exposed honeycomb thermal insulation face (`facing * 0.00..0.02`).
    ins_w = 0.12
    ins_cx = cut_x - facing * (ins_w * 0.5 - 0.02)
    kit.plate(
        rect(ins_w, (y_n - y_s) - 2 * skin_t + 0.04, 0.010), WALL_BODY_H - 0.02,
        edge=0.008, finish="insulation", at=(ins_cx, y_mid, 0.01), wear=0.35,
    )
    # Stepped insulation honeycomb lamellae projecting slightly unevenly across the cut face.
    for row_z in (0.14, 0.38, 0.62, 0.82):
        for dy in (-0.18, 0.0, 0.18):
            proj = 0.022 + rng.uniform(0.0, 0.020)
            kit.plate(
                rect(0.07 + proj, 0.14, 0.008), 0.16, edge=0.006, finish="insulation",
                at=(cut_x + facing * (proj * 0.5 - 0.02), y_mid + dy, row_z), wear=0.35,
            )

    # Peeled/curled solid wall skin flaps (`bulkhead` on south face, `wood`/`ivory` on north face).
    for is_south, base_y, finish_lo, finish_hi in (
        (True, y_s + 0.04, "bulkhead", "bulkhead"),
        (False, y_n - 0.04, "wood", "ivory"),
    ):
        out_y = -1.0 if is_south else 1.0
        for z0, z1, fin in ((0.06, 0.46, finish_lo), (0.48, 0.90, finish_hi)):
            flare = rng.uniform(0.032, 0.055)
            reach = rng.uniform(0.036, 0.058)
            flap_xy = [
                (cut_x - facing * 0.07, base_y - out_y * 0.025),
                (cut_x + facing * reach, base_y + out_y * flare),
                (cut_x + facing * (reach - 0.022), base_y + out_y * (flare + 0.028)),
                (cut_x - facing * 0.07, base_y + out_y * 0.015),
            ]
            kit.plate(
                outline(flap_xy, 0.006), z1 - z0, edge=0.005, finish=fin,
                at=(0, 0, z0), wear=0.72,
            )

    # Severed vertical steel C-studs & sheared horizontal conduit stubs protruding cleanly from core.
    for dy, bend_y in ((-0.20, -0.02), (0.19, 0.025)):
        sx = cut_x + facing * 0.025
        kit.sweep(
            channel(0.095, 0.055, 0.016),
            [(sx - facing * 0.04, y_mid + dy, 0.02),
             (sx + facing * 0.01, y_mid + dy, 0.50),
             (sx + facing * 0.032, y_mid + dy + bend_y, 0.94)],
            bend=0.08, up=(facing, 0, 0), chamfer=0, finish="steel", wear=0.88,
        )
    for cz, cy in ((0.30, -0.06), (0.72, 0.08)):
        kit.sweep(
            round_bar(0.019, n=8),
            [(cut_x - facing * 0.08, y_mid + cy, cz),
             (cut_x + facing * 0.058, y_mid + cy + rng.uniform(-0.02, 0.02), cz + rng.uniform(-0.015, 0.015))],
            chamfer=0, finish="steel", wear=0.85,
        )

    # Neat sculpted dark-oxblood resin suture ribs wrapping the cut face (`|x - cut_x| <= 0.09`).
    _resin_sutures_x(kit, cut_x, facing, y_s, y_n, z_top=0.97, rng=rng)


def _resin_sutures_x(kit, cut_x, facing, y_s, y_n, z_top, rng):
    """Organic sculpted dark-oxblood resin margin beads and chevron suture ribs sealing an X-normal cut."""
    y_mid = 0.5 * (y_s + y_n)
    # Organic scalloped margin beads hugging the peeled south and north wall skins.
    for ey, sign in ((y_s + 0.075, 1.0), (y_n - 0.075, -1.0)):
        pts = [
            (cut_x + facing * (0.024 + 0.018 * math.sin(i * 1.35 + sign)),
             ey + sign * (0.014 * math.cos(i * 1.2) + rng.uniform(-0.010, 0.010)),
             float(z))
            for i, z in enumerate(np.linspace(0.02, z_top, 7))
        ]
        kit.weld(pts, size=0.034, bend=0.04, finish="resin", wear=0.45)

    # Organic chevron/diagonal cross-suture tendons stitching across the exposed insulation core.
    n_ribs = max(3, int(round(z_top / 0.25)))
    zs = np.linspace(0.14, z_top - 0.12, n_ribs)
    for i, rz in enumerate(zs):
        skew = (0.085 if i % 2 == 0 else -0.075) + rng.uniform(-0.025, 0.025)
        arch = facing * (0.042 + rng.uniform(0.006, 0.020))
        rib_pts = [
            (cut_x - facing * 0.02, y_s + 0.06, float(np.clip(rz - skew, 0.05, z_top - 0.04))),
            (cut_x + arch * 0.82, y_s + 0.24, float(np.clip(rz - skew * 0.35 + 0.02, 0.06, z_top - 0.04))),
            (cut_x + arch, y_mid + rng.uniform(-0.04, 0.04), float(np.clip(rz + 0.025, 0.06, z_top - 0.04))),
            (cut_x + arch * 0.82, y_n - 0.24, float(np.clip(rz + skew * 0.35 + 0.01, 0.06, z_top - 0.04))),
            (cut_x - facing * 0.02, y_n - 0.06, float(np.clip(rz + skew, 0.05, z_top - 0.04))),
        ]
        kit.weld(rib_pts, size=rng.uniform(0.024, 0.034), bend=0.05, finish="resin", wear=0.5)


def _street_breach_sill(kit, x0, x1, y_s, y_n, seed_name):
    """Walkable severed composite wall-track sill (`X = 30.00..35.00, Z <= 0.011 m`) with
    sheared U-channel floor track, flush stud base-stubs, and low jamb-side resin collars."""
    rng = kit.random(seed_name)
    cx = 0.5 * (x0 + x1)
    span = x1 - x0
    y_mid = 0.5 * (y_s + y_n)

    # Recessed dark U-channel floor web (`Z = -0.012..+0.005 m`).
    kit.plate(
        rect(span + 0.06, 0.72, 0.008), 0.017, edge=0.002, finish="dark",
        at=(cx, y_mid, -0.012), cut=0.9, wear=0.45,
    )
    # Twin sheared steel outer wall-track flanges (`Z = -0.010..+0.011 m`, strictly <= 11 mm!).
    for dy in (-0.315, 0.315):
        kit.plate(
            rect(span + 0.04, 0.095, 0.006), 0.021, edge=0.003, finish="steel",
            at=(cx, y_mid + dy, -0.010), cut=0.9, wear=0.82,
        )
    # Flush cut stud base-stubs spaced along the track interior (`Z = 0.002..0.011 m`).
    for sx in np.linspace(x0 + 0.65, x1 - 0.65, 5):
        kit.plate(
            rect(0.085, 0.18, 0.005), 0.014, edge=0.002, finish="steel",
            at=(float(sx), y_mid, -0.003), wear=0.85,
        )

    # Low sculpted tapering resin suture collars strictly within 0.52 m of X = 30.00 and X = 35.00.
    for edge_x, facing in ((x0, 1.0), (x1, -1.0)):
        # Transverse base collar bead welding the cut wall bottom into the floor track.
        kit.weld(
            [(edge_x - facing * 0.02, y_s + 0.08, 0.045),
             (edge_x + facing * 0.075, y_mid - 0.14, 0.032),
             (edge_x + facing * 0.095, y_mid + 0.10, 0.028),
             (edge_x - facing * 0.02, y_n - 0.08, 0.044)],
            size=0.034, bend=0.05, finish="resin", wear=0.45,
        )
        # Organic curved tapering flank collars hugging the severed track flanges.
        for side_y in (-1.0, 1.0):
            reach = rng.uniform(0.36, 0.48)
            root_pts = [
                (edge_x - facing * 0.03, y_mid + side_y * 0.35, 0.068),
                (edge_x + facing * (reach * 0.35), y_mid + side_y * 0.32, 0.028),
                (edge_x + facing * (reach * 0.72), y_mid + side_y * 0.25, 0.012),
                (edge_x + facing * reach, y_mid + side_y * 0.21, 0.007),
            ]
            kit.weld(root_pts, size=0.030, bend=0.05, finish="resin", wear=0.45)


# ------------------------------------------------------------------ 2. Brood-Cut Interior Partitions

def _partition_wall(kit, north_rect, south_rect, seed_name):
    """Continuous composite bedroom partition wall cut open and sutured:
    - North pier (`Y = -3.625..-1.875, Z = -0.02..2.66 m`, socketed 4 cm into north wall)
    - South cutaway pier (`Y = -10.375..-8.875, Z <= 1.02 m`, socketed 5 cm into street wall)
    - Walkable severed floor wall-track sill (`Y = -8.875..-3.625, Z <= 0.011 m`)"""
    x0, x1, n_ys, n_yn = north_rect  # (27.25, 28.125, -3.625, -1.875) or (36.00, 36.875, ...)
    _, _, s_ys, s_yn = south_rect    # (..., -10.375, -8.875)
    cx = 0.5 * (x0 + x1)
    w = x1 - x0                      # 0.875 m
    rng = kit.random(seed_name)

    # --- North full-height composite pier (`Y = -3.625..-1.835, Z = -0.02..2.66 m`) ---
    _partition_north_pier(kit, x0, x1, n_ys, n_yn + 0.04, rng)

    # --- South cutaway composite pier (`Y = -10.425..-8.875, Z <= 1.02 m`) ---
    _partition_south_pier(kit, x0, x1, s_ys - 0.05, s_yn, rng)

    # --- Walkable severed floor wall-track sill (`Y = -8.875..-3.625, Z <= 0.011 m`) ---
    breach_len = n_ys - s_yn         # 5.25 m
    breach_cy = 0.5 * (n_ys + s_yn)  # -6.25 m
    # Dark bottom U-channel floor track web (`X` width `0.84 m`, `Z = -0.012..+0.005 m`).
    kit.plate(
        rect(0.84, breach_len + 0.06, 0.008), 0.017, edge=0.002, finish="dark",
        at=(cx, breach_cy, -0.012), cut=0.95, wear=0.45,
    )
    # Twin sheared steel outer track flanges along west and east margins (`Z = -0.010..+0.011 m`).
    for dx in (-0.365, 0.365):
        kit.plate(
            rect(0.095, breach_len + 0.04, 0.006), 0.021, edge=0.003, finish="steel",
            at=(cx + dx, breach_cy, -0.010), cut=0.95, wear=0.82,
        )
    # Sheared stud base-plates spaced along the channel floor (`Z = -0.003..+0.011 m`).
    for sy in np.linspace(s_yn + 0.72, n_ys - 0.72, 5):
        kit.plate(
            rect(0.18, 0.09, 0.005), 0.014, edge=0.002, finish="steel",
            at=(cx, float(sy), -0.003), wear=0.85,
        )

    # Low sculpted tapering resin suture collars strictly within 0.52 m of each jamb (`-3.625` and `-8.875`).
    for edge_y, facing in ((n_ys, -1.0), (s_yn, 1.0)):
        # Transverse base collar bead welding the cut partition foot cleanly to the floor track.
        kit.weld(
            [(x0 + 0.08, edge_y - facing * 0.02, 0.048),
             (cx - 0.14, edge_y + facing * 0.085, 0.034),
             (cx + 0.12, edge_y + facing * 0.095, 0.030),
             (x1 - 0.08, edge_y - facing * 0.02, 0.046)],
            size=0.036, bend=0.05, finish="resin", wear=0.45,
        )
        # Organic curved tapering flank collars hugging the severed track flanges.
        for side_x in (-1.0, 1.0):
            reach = rng.uniform(0.36, 0.49)
            pts = [
                (cx + side_x * 0.36, edge_y - facing * 0.03, 0.072),
                (cx + side_x * 0.33, edge_y + facing * (reach * 0.35), 0.028),
                (cx + side_x * 0.26, edge_y + facing * (reach * 0.72), 0.012),
                (cx + side_x * 0.22, edge_y + facing * reach, 0.007),
            ]
            kit.weld(pts, size=0.030, bend=0.05, finish="resin", wear=0.45)


def _partition_north_pier(kit, x0, x1, y_cut, y_wall, rng):
    """Full-height composite north partition pier (`Z = -0.02..2.66 m`) with hero south cut face."""
    cx = 0.5 * (x0 + x1)
    skin_t = 0.125
    depth = y_wall - y_cut
    cy = 0.5 * (y_cut + y_wall)
    w_cx = x0 + skin_t * 0.5
    e_cx = x1 - skin_t * 0.5
    core_w = (x1 - x0) - 2 * skin_t + 0.04  # sockets 2 cm into both skins

    with kit.collect() as pier_skins:
        for sx in (w_cx, e_cx):
            side = -1.0 if sx < cx else 1.0
            # Warm wood lower wainscot (`Z = -0.02..0.96 m`) + baseboard trim.
            kit.plate(
                rect(skin_t, depth, 0.010), 0.98, edge=0.008, finish="wood",
                at=(sx, cy, -0.02), cut=0.65, wear=0.62,
            )
            kit.plate(
                rect(0.036, depth - 0.02, 0.006), 0.11, edge=0.006, finish="wood",
                at=(sx + side * (skin_t * 0.5 + 0.004), cy, -0.01), wear=0.55,
            )
            # Brass chair rail (`Z = 0.94..0.99 m`).
            kit.plate(
                rect(skin_t + 0.026, depth + 0.006, 0.008), 0.052, edge=0.006, finish="brass",
                at=(sx + side * 0.006, cy, 0.94), wear=0.86,
            )
            # Warm ivory upper cabin panelling (`Z = 0.98..2.58 m`).
            kit.plate(
                rect(skin_t, depth, 0.010), 1.60, edge=0.008, finish="ivory",
                at=(sx, cy, 0.98), cut=0.7, wear=0.50,
            )
        # Top structural header beam (`curb` cornice + `dark` cap, `Z = 2.56..2.66 m`).
        kit.plate(
            rect((x1 - x0) + 0.04, depth + 0.02, 0.012), 0.075, edge=0.008, finish="curb",
            at=(cx, cy, 2.56), wear=0.65,
        )
        kit.plate(
            rect((x1 - x0) + 0.01, depth + 0.01, 0.008), 0.045, edge=0.006, finish="dark",
            at=(cx, cy, 2.615), wear=0.5,
        )
    surface.grime(pier_skins, from_floor=0.45, under=0.25, amount=0.42)

    # Recessed thermal insulation core spanning the interior of the north pier.
    kit.plate(
        rect(core_w, depth - 0.04, 0.008), 2.57, edge=0.008, finish="insulation",
        at=(cx, cy + 0.02, 0.0), wear=0.35,
    )

    # Hero south cut face (`Y = y_cut = -3.625`, facing directly at the 54° camera!).
    _partition_cut_face(kit, x0, x1, y_cut, facing=-1.0, z_top=2.56, chair_z=0.96, rng=rng)


def _partition_south_pier(kit, x0, x1, y_wall, y_cut, rng):
    """Cutaway composite south partition pier (`Z <= 1.02 m`, socketed into street wall)."""
    cx = 0.5 * (x0 + x1)
    skin_t = 0.125
    depth = y_cut - y_wall
    cy = 0.5 * (y_wall + y_cut)
    w_cx = x0 + skin_t * 0.5
    e_cx = x1 - skin_t * 0.5
    core_w = (x1 - x0) - 2 * skin_t + 0.04

    with kit.collect() as pier_skins:
        for sx in (w_cx, e_cx):
            side = -1.0 if sx < cx else 1.0
            kit.plate(
                rect(skin_t, depth, 0.010), 0.66, edge=0.008, finish="wood",
                at=(sx, cy, -0.02), cut=0.6, wear=0.62,
            )
            kit.plate(
                rect(skin_t + 0.026, depth, 0.008), 0.052, edge=0.006, finish="brass",
                at=(sx + side * 0.006, cy, 0.625), wear=0.85,
            )
            kit.plate(
                rect(skin_t, depth, 0.010), WALL_BODY_H - 0.64, edge=0.008, finish="ivory",
                at=(sx, cy, 0.64), cut=0.6, wear=0.52,
            )
    surface.grime(pier_skins, from_floor=0.38, under=0.25, amount=0.42)

    # Recessed honeycomb insulation core with top cell pockets visible from 54°.
    recesses = [
        (rect(core_w - 0.14, 0.42, 0.014, x=0, y=ry), 0.036, 0.016)
        for ry in (-0.36, 0.24)
    ]
    kit.plate(
        rect(core_w, depth - 0.03, 0.008), 0.968, recesses=recesses,
        edge=0.008, finish="insulation", at=(cx, cy - 0.015, -0.01), wear=0.35,
    )

    # Dark outer cutaway top caps (`Z = 0.94..1.02 m`) + transverse steel C-stud rib.
    with kit.collect() as caps:
        for sx in (w_cx, e_cx):
            kit.plate(
                rect(skin_t + 0.016, depth + 0.008, 0.008), WALL_CAP_H - 0.94, edge=0.008,
                finish="dark", at=(sx, cy, 0.94), wear=0.62,
            )
    darken(caps, lambda p: 0.35 * np.clip((p[:, 2] - 0.86) / 0.16, 0, 1))
    kit.sweep(
        channel(0.11, 0.065, 0.018),
        [(x0 + 0.08, cy, 0.945), (x1 - 0.08, cy, 0.945)],
        up=(0, 0, 1), chamfer=0, finish="steel", wear=0.82,
    )

    # Matching north cut face (`Y = y_cut = -8.875`, sutures strictly `Y <= -8.76`).
    _partition_cut_face(kit, x0, x1, y_cut, facing=1.0, z_top=0.97, chair_z=0.64, rng=rng)


def _partition_cut_face(kit, x0, x1, y_cut, facing, z_top, chair_z, rng):
    """Peeled skins, recessed honeycomb insulation, two severed steel C-studs, sheared conduits,
    and sculpted dark-oxblood resin suture ribs across a Y-normal bedroom partition cut face."""
    cx = 0.5 * (x0 + x1)

    # Layered recessed insulation core blocks so light catches horizontal/vertical honeycomb pockets.
    n_rows = max(3, int(round(z_top / 0.30)))
    row_h = (z_top - 0.10) / n_rows
    for i in range(n_rows):
        rz = 0.06 + i * row_h
        for dx in (-0.21, 0.0, 0.21):
            proj = 0.014 + rng.uniform(0.0, 0.022)
            kit.plate(
                rect(0.17, 0.08 + proj, 0.008), row_h - 0.03, edge=0.006, finish="insulation",
                at=(cx + dx, y_cut + facing * (proj * 0.5 - 0.025), rz), wear=0.35,
            )

    # Peeled/curled solid outer wall skins (`wood` below chair_z, `ivory` above) on west & east edges.
    for side_x, out_x in ((x0 + 0.035, -1.0), (x1 - 0.035, 1.0)):
        bands = [(0.06, chair_z - 0.04, "wood")]
        if z_top > 1.5:
            bands += [(chair_z + 0.04, 1.76, "ivory"), (1.80, z_top - 0.06, "ivory")]
        else:
            bands += [(chair_z + 0.04, z_top - 0.05, "ivory")]
        for z0, z1, fin in bands:
            flare = rng.uniform(0.032, 0.056)
            reach = rng.uniform(0.042, 0.068)
            flap_xy = [
                (side_x - out_x * 0.022, y_cut - facing * 0.07),
                (side_x + out_x * flare, y_cut + facing * reach),
                (side_x + out_x * (flare + 0.028), y_cut + facing * (reach - 0.024)),
                (side_x + out_x * 0.016, y_cut - facing * 0.07),
            ]
            kit.plate(
                outline(flap_xy, 0.006), z1 - z0, edge=0.005, finish=fin,
                at=(0, 0, z0), wear=0.72,
            )

    # Two severed vertical steel C-studs protruding slightly from the insulation core.
    for dx, bend_x in ((-0.21, -0.022), (0.21, 0.024)):
        sy = y_cut + facing * 0.026
        kit.sweep(
            channel(0.095, 0.055, 0.016),
            [(cx + dx, sy - facing * 0.035, 0.02),
             (cx + dx, sy + facing * 0.012, z_top * 0.52),
             (cx + dx + bend_x, sy + facing * 0.034, z_top - 0.03)],
            bend=0.10, up=(0, facing, 0), chamfer=0, finish="steel", wear=0.88,
        )

    # Sheared conduit pipes emerging from the partition cavity.
    conduit_zs = (0.40, 1.36, 2.18) if z_top > 1.5 else (0.34, 0.76)
    for cz in conduit_zs:
        dx = rng.uniform(-0.14, 0.14)
        kit.sweep(
            round_bar(0.020, n=8),
            [(cx + dx, y_cut - facing * 0.08, cz),
             (cx + dx + rng.uniform(-0.02, 0.02), y_cut + facing * 0.068, cz + rng.uniform(-0.018, 0.018))],
            chamfer=0, finish="steel", wear=0.85,
        )

    # Sculpted organic dark-oxblood resin margin beads & angled chevron sutures (`|y - y_cut| <= 0.105 m`).
    for ex, sign in ((x0 + 0.070, 1.0), (x1 - 0.070, -1.0)):
        n_pts = 11 if z_top > 1.5 else 6
        pts = [
            (ex + sign * (0.016 * math.cos(i * 1.15) + rng.uniform(-0.010, 0.010)),
             y_cut + facing * (0.028 + 0.020 * math.sin(i * 1.3 + sign)),
             float(z))
            for i, z in enumerate(np.linspace(0.02, z_top - 0.02, n_pts))
        ]
        kit.weld(pts, size=0.036, bend=0.04, finish="resin", wear=0.45)

    n_ribs = 6 if z_top > 1.5 else 3
    for i, rz in enumerate(np.linspace(0.22, z_top - 0.18, n_ribs)):
        skew = (0.14 if i % 2 == 0 else -0.13) + rng.uniform(-0.03, 0.03)
        if z_top <= 1.5:
            skew *= 0.6
        arch = facing * (0.050 + rng.uniform(0.008, 0.024))
        rib_pts = [
            (x0 + 0.05, y_cut - facing * 0.02, float(np.clip(rz - skew, 0.06, z_top - 0.05))),
            (x0 + 0.24, y_cut + arch * 0.80, float(np.clip(rz - skew * 0.35 + 0.03, 0.08, z_top - 0.05))),
            (cx + rng.uniform(-0.06, 0.06), y_cut + arch, float(np.clip(rz + 0.025, 0.08, z_top - 0.05))),
            (x1 - 0.24, y_cut + arch * 0.80, float(np.clip(rz + skew * 0.35 + 0.01, 0.08, z_top - 0.05))),
            (x1 - 0.05, y_cut - facing * 0.02, float(np.clip(rz + skew, 0.06, z_top - 0.05))),
        ]
        kit.weld(rib_pts, size=rng.uniform(0.025, 0.036), bend=0.05, finish="resin", wear=0.5)
    # Two secondary counter-diagonal tendon stitches on full-height north piers to break regularity.
    if z_top > 1.5:
        for rz, sgn in ((0.76, 1.0), (1.84, -1.0)):
            arch = facing * 0.064
            pts = [
                (x0 + 0.08, y_cut + facing * 0.01, rz - sgn * 0.22),
                (cx - 0.04, y_cut + arch, rz + 0.02),
                (x1 - 0.08, y_cut + facing * 0.01, rz + sgn * 0.22),
            ]
            kit.weld(pts, size=0.024, bend=0.06, finish="resin", wear=0.5)


# ------------------------------------------------------------------ 3. Built-In Cabin Furnishings

def _cabin1_furnishings(kit):
    """Cabin 1 (`SOLID_CABIN1_BERTH`: `X = 19.375..23.00, Y = -3.50..-1.875`):
    All vertices strictly satisfy `X - Y >= 23.18` and `Y <= -1.89` (clear of NW chamfer)."""
    # Hull-contoured built-in crew berth base (`(20.90, -3.46)..(22.96, -1.90)` with NW chamfer at X - Y = 23.22).
    berth_plan = [
        (20.90, -3.46), (22.96, -3.46), (22.96, -1.90),
        (21.32, -1.90), (20.90, -2.32),
    ]
    plinth_plan = [
        (20.94, -3.42), (22.93, -3.42), (22.93, -1.93),
        (21.34, -1.93), (20.94, -2.33),
    ]
    with kit.collect() as berth_wood:
        kit.plate(outline(plinth_plan, 0.015), 0.10, edge=0.008, finish="curb", at=(0, 0, -0.01), wear=0.6)
        kit.plate(outline(berth_plan, 0.020), 0.41, edge=0.012, finish="wood", at=(0, 0, 0.075), wear=0.68)
        # Raised bunk south lip rail & east/north wood headboard bolster.
        kit.plate(rect(2.04, 0.065, 0.010), 0.10, edge=0.008, finish="wood", at=(21.93, -3.425, 0.46), wear=0.72)
        kit.plate(rect(0.085, 1.54, 0.012), 0.44, edge=0.010, finish="wood", at=(22.915, -2.68, 0.46), wear=0.68)
        kit.plate(rect(1.60, 0.10, 0.012), 0.42, edge=0.010, finish="wood", at=(22.14, -1.95, 0.46), wear=0.65)
    surface.grime(berth_wood, from_floor=0.28, under=0.25, amount=0.38)

    # Three south-facing under-berth drawers with brass cup pulls.
    for dx in (21.26, 21.93, 22.60):
        kit.plate(rect(0.60, 0.042, 0.008), 0.28, edge=0.008, finish="wood", at=(dx, -3.465, 0.14), wear=0.75)
        kit.plate(rect(0.14, 0.036, 0.006), 0.044, edge=0.005, finish="brass", at=(dx, -3.492, 0.30), wear=0.9)

    # Crisp linen mattress (`X = 21.18..22.87, Y = -3.39..-2.02`, NW corner X - Y = 23.20 >= 23.18).
    kit.plate(
        rect(1.69, 1.37, 0.065), 0.18, edge=0.034, finish="linen",
        at=(22.025, -2.705, 0.465), wear=0.22,
    )
    # Plump linen pillow at east headboard.
    kit.plate(
        rect(0.42, 0.66, 0.085), 0.135, edge=0.042, finish="linen",
        at=(22.62, -2.68, 0.615), turn=-4, wear=0.2,
    )
    # Neat folded slate-blue blanket coverlet across west/center of the mattress.
    kit.plate(
        rect(0.96, 1.39, 0.055), 0.072, edge=0.024, finish="blanket",
        at=(21.68, -2.71, 0.595), wear=0.3,
    )
    kit.plate(
        rect(0.32, 1.41, 0.040), 0.058, edge=0.020, finish="blanket",
        at=(22.08, -2.71, 0.635), wear=0.32,
    )

    # Low trunk/cream_case footlocker tucked neatly along the NW chamfer at (20.42, -3.10), turned 45 deg
    # so it parallels the hull wall and stays strictly X - Y >= 23.20 and X <= 20.82!
    with kit.placed(at=(20.42, -3.10, 0.0), turn=45):
        build_colony_trunk(kit, 0.62, 0.42, 0.36, body_finish="trunk", lid_finish="cream_case", straps=2)

    # Overhead wood/ivory kit locker (`X = 21.34..22.92, Y = -2.40..-1.90, Z = 1.52..2.22`).
    _overhead_locker(kit, x0=21.34, x1=22.92, y_s=-2.40, y_n=-1.90, z0=1.52, z1=2.22, doors=2)

    # Warm brass/dark bulkhead reading sconce (`X = 21.95, Y = -1.96, Z = 1.28`) with glowing tungsten lens.
    _cabin1_reading_sconce(kit, x=21.95, y_wall=-1.90, z=1.28)


def _cabin1_reading_sconce(kit, x, y_wall, z):
    """Bulkhead-mounted brass/dark reading sconce with glowing `tungsten` diffuser in `cabin-lamp`."""
    # Wall mounting escutcheon plate.
    kit.plate(
        rect(0.14, 0.048, 0.014), 0.20, edge=0.008, finish="dark",
        at=(x, y_wall - 0.024, z - 0.09), wear=0.55,
    )
    kit.plate(
        rect(0.10, 0.036, 0.010), 0.14, edge=0.006, finish="brass",
        at=(x, y_wall - 0.042, z - 0.06), wear=0.88,
    )
    # Curved brass gooseneck arm projecting south over the berth.
    kit.sweep(
        round_bar(0.014, n=8),
        [(x, y_wall - 0.03, z + 0.01), (x, y_wall - 0.18, z + 0.06), (x, y_wall - 0.24, z + 0.01)],
        bend=0.05, chamfer=0, finish="brass", wear=0.9,
    )
    # Spun conical dark metal cowl aimed down-south so the warm tungsten bulb reads cleanly at 54°.
    with kit.placed(at=(x, y_wall - 0.24, z - 0.02), turn=(126, 0, 0)):
        shade = [
            (0.0, -0.025), (0.042, -0.025), (0.056, 0.012), (0.115, 0.088),
            (0.102, 0.095), (0.046, 0.022), (0.0, 0.018),
        ]
        kit.lathe([(*p, 0) for p in shade], sides=16, finish="dark", wear=0.45)
        rim = [(0.102, 0.082), (0.120, 0.082), (0.120, 0.098), (0.102, 0.098)]
        kit.lathe([(*p, 0) for p in rim], sides=16, r=0, finish="brass", wear=0.9)
        # Glowing tungsten diffuser dome protruding slightly past the rim (`group="cabin-lamp"`).
        bulb = [
            (0.0, 0.020), (0.048, 0.028), (0.078, 0.068), (0.072, 0.108),
            (0.042, 0.128), (0.0, 0.134),
        ]
        kit.lathe(bulb, sides=16, r=0, finish="tungsten", group="cabin-lamp", wear=0)


def _cabin2_furnishings(kit):
    """Cabin 2 (`SOLID_CABIN2_DESK`: `X = 28.75..35.25, Y = -3.50..-1.875`) — Connected Crew Trace (Part B):
    - West half (`X = 28.80..31.88`): Watch desk with clearly empty chair knee-well, blank watch folio,
      brass instruments, articulated hooded banker lamp (`cabin-lamp`), and two overhead bookshelves.
    - East half (`X = 31.96..35.20`): Unmade watch-crew bunk with genuinely hollow open-mouthed
      half-packed canvas sea-bag, folded garments inside + folded shirt beside it, and crew locker."""
    # --- West half: Built-in watch desk (`X = 28.80..31.88, Y = -3.42..-1.90, Z = 0..0.78 m`) ---
    with kit.collect() as desk_wood:
        # Twin side drawer pedestals framing the clearly empty central knee-well (`X = 29.66..31.02`).
        for px0, px1 in ((28.84, 29.66), (31.02, 31.84)):
            pcx = 0.5 * (px0 + px1)
            pw = px1 - px0
            kit.plate(rect(pw - 0.06, 1.42, 0.015), 0.09, edge=0.008, finish="curb", at=(pcx, -2.65, -0.01), wear=0.6)
            kit.plate(rect(pw, 1.48, 0.018), 0.66, edge=0.010, finish="wood", at=(pcx, -2.66, 0.075), wear=0.68)
            for dz in (0.12, 0.32, 0.52):
                kit.plate(rect(pw - 0.10, 0.042, 0.008), 0.165, edge=0.007, finish="wood", at=(pcx, -3.405, dz), wear=0.75)
                kit.plate(rect(0.14, 0.036, 0.006), 0.038, edge=0.004, finish="brass", at=(pcx, -3.432, dz + 0.08), wear=0.9)

        # Recessed modesty rear backpanel behind the empty knee-well (`Y = -2.14..-2.06`) + footrest bar.
        kit.plate(rect(1.42, 0.08, 0.008), 0.68, edge=0.006, finish="wood", at=(30.34, -2.10, 0.06), wear=0.55)
        bar(kit, box(0.05, 0.045), (29.62, -2.38, 0.15), (31.06, -2.38, 0.15), "dark")

        # Main watch desktop slab (`Z = 0.72..0.78 m`) + rear curb backsplash & brass edge molding.
        kit.plate(rect(3.08, 1.52, 0.024), 0.065, edge=0.012, finish="wood", at=(30.34, -2.66, 0.715), wear=0.75)
        kit.plate(rect(3.08, 0.09, 0.010), 0.16, edge=0.008, finish="curb", at=(30.34, -1.945, 0.765), wear=0.6)
        kit.plate(rect(3.10, 0.036, 0.008), 0.032, edge=0.006, finish="brass", at=(30.34, -3.42, 0.742), wear=0.88)
    surface.grime(desk_wood, from_floor=0.28, under=0.25, amount=0.38)

    # Desktop props: open blank linen watch folio + brass parallel ruler + chart dividers + log case.
    with kit.placed(at=(30.28, -2.86, 0.778), turn=-4):
        # Leather-bound dark/wood open folio cover (`0.68 x 0.44 m`).
        kit.plate(rect(0.68, 0.44, 0.012), 0.016, edge=0.004, finish="wood", at=(0, 0, 0.0), wear=0.7)
        kit.plate(rect(0.044, 0.445, 0.006), 0.022, edge=0.004, finish="brass", at=(0, 0, 0.002), wear=0.85)
        # Left & right blank linen pages (zero text, letters, or numbers!).
        kit.plate(rect(0.30, 0.40, 0.005), 0.018, edge=0.003, finish="linen", at=(-0.165, 0, 0.012), wear=0.1)
        kit.plate(rect(0.30, 0.40, 0.005), 0.022, edge=0.003, finish="linen", at=(0.165, 0, 0.012), wear=0.1)
    # Machined brass parallel ruler angled across the east side of the folio.
    with kit.placed(at=(30.78, -2.98, 0.782), turn=26):
        kit.plate(rect(0.36, 0.042, 0.004), 0.014, edge=0.003, finish="brass", at=(0, -0.048, 0), wear=0.92)
        kit.plate(rect(0.36, 0.042, 0.004), 0.014, edge=0.003, finish="brass", at=(0, 0.048, 0), wear=0.92)
        for lx in (-0.11, 0.11):
            bar(kit, box(0.014, 0.008), (lx - 0.02, -0.048, 0.016), (lx + 0.02, 0.048, 0.016), "brass")
    # Small brass chart dividers / compass resting west of the folio.
    with kit.placed(at=(29.74, -2.74, 0.782), turn=-32):
        kit.drum(0.022, 0.018, flange=0, n=10, finish="brass", at=(0, 0.08, 0.009), wear=0.9)
        bar(kit, box(0.014, 0.010), (0, 0.08, 0.009), (-0.055, -0.09, 0.008), "brass")
        bar(kit, box(0.014, 0.010), (0, 0.08, 0.009), (0.055, -0.09, 0.008), "brass")
    # Latched timber watch-log box on the west desk corner.
    with kit.placed(at=(29.18, -2.38, 0.778), turn=6):
        kit.plate(rect(0.42, 0.30, 0.018), 0.14, edge=0.010, finish="wood", at=(0, 0, 0), wear=0.72)
        kit.plate(rect(0.435, 0.315, 0.020), 0.036, edge=0.008, finish="trunk", at=(0, 0, 0.11), wear=0.75)
        kit.plate(rect(0.075, 0.028, 0.005), 0.056, edge=0.004, finish="brass", at=(0, -0.152, 0.085), wear=0.92)

    # Articulated brass/dark hooded banker/watch desk lamp (`X = 31.35, Y = -2.46, Z = 0.78..1.26 m`).
    _cabin2_banker_lamp(kit, x=31.35, y=-2.46, z=0.775)

    # Two overhead wood bookshelves (`Z = 1.56 m` and `Z = 2.06 m`) holding latched cases & blank binders.
    _cabin2_bookshelves(kit, x0=28.88, x1=31.80, y_wall=-1.90)

    # --- East half: Unmade watch-crew bunk (`X = 31.96..35.20, Y = -3.46..-1.90`) ---
    with kit.collect() as bunk2_wood:
        kit.plate(rect(3.16, 1.48, 0.018), 0.095, edge=0.008, finish="curb", at=(33.58, -2.67, -0.01), wear=0.6)
        kit.plate(rect(3.24, 1.56, 0.022), 0.41, edge=0.012, finish="wood", at=(33.58, -2.68, 0.075), wear=0.68)
        kit.plate(rect(3.22, 0.065, 0.010), 0.10, edge=0.008, finish="wood", at=(33.58, -3.425, 0.46), wear=0.72)
        kit.plate(rect(0.09, 1.54, 0.012), 0.44, edge=0.010, finish="wood", at=(35.155, -2.68, 0.46), wear=0.68)
        kit.plate(rect(3.22, 0.095, 0.012), 0.42, edge=0.010, finish="wood", at=(33.58, -1.948, 0.46), wear=0.65)
        for dx in (32.54, 33.58, 34.62):
            kit.plate(rect(0.90, 0.042, 0.008), 0.28, edge=0.008, finish="wood", at=(dx, -3.465, 0.14), wear=0.75)
            kit.plate(rect(0.16, 0.036, 0.006), 0.044, edge=0.005, finish="brass", at=(dx, -3.492, 0.30), wear=0.9)
    surface.grime(bunk2_wood, from_floor=0.28, under=0.25, amount=0.38)

    # Rumpled linen mattress (`X = 32.02..35.10, Y = -3.39..-1.99, Z = 0.465..0.645 m`).
    kit.plate(
        rect(3.08, 1.40, 0.070), 0.18, edge=0.036, finish="linen",
        at=(33.56, -2.69, 0.465), wear=0.22,
    )
    # Askew linen pillow tossed near the east headboard.
    kit.plate(
        rect(0.56, 0.44, 0.085), 0.14, edge=0.044, finish="linen",
        at=(34.64, -2.38, 0.62), turn=19, wear=0.2,
    )
    # Thrown-back rumpled blanket quilt bunched diagonally across the east/south corner of the bunk.
    _thrown_back_quilt(kit, x0=33.86, y0=-3.06, z_bed=0.625)

    # --- Open, genuinely hollow half-packed personal canvas sea-bag (`X ≈ 33.15, Y ≈ -2.70, Z ≈ 0.63..1.04 m`) ---
    _open_canvas_seabag(kit, at=(33.16, -2.70, 0.630))

    # Folded linen shirt resting on the mattress right beside the open sea-bag (frozen mid-pack).
    with kit.placed(at=(32.46, -2.88, 0.635), turn=-12):
        # Main folded linen shirt torso + collar yoke + tucked sleeve fold.
        kit.plate(rect(0.38, 0.30, 0.042), 0.056, edge=0.018, finish="linen", at=(0, 0, 0.0), wear=0.2)
        kit.plate(rect(0.24, 0.11, 0.024), 0.030, edge=0.010, finish="linen", at=(0, 0.095, 0.044), wear=0.2)
        kit.plate(rect(0.11, 0.24, 0.022), 0.024, edge=0.008, finish="linen", at=(0.145, -0.02, 0.042), turn=5, wear=0.2)
        # Small folded slate-blue neckerchief/cloth resting atop the shirt corner.
        kit.plate(rect(0.18, 0.14, 0.024), 0.028, edge=0.010, finish="blanket", at=(-0.08, -0.05, 0.050), turn=16, wear=0.3)

    # Overhead wood crew locker (`X = 32.10..35.10, Y = -2.42..-1.89, Z = 1.62..2.26 m`).
    _overhead_locker(kit, x0=32.10, x1=35.10, y_s=-2.42, y_n=-1.90, z0=1.62, z1=2.26, doors=3)


def _cabin2_banker_lamp(kit, x, y, z):
    """Articulated brass/dark hooded watch-desk banker lamp (`Z = 0.78..1.26 m`) with glowing
    `tungsten` bulb/diffuser assigned to `group="cabin-lamp"`."""
    with kit.placed(at=(x, y, z)):
        # Heavy stepped dark/brass weighted desk base (`Z_local = 0..0.065`).
        base_dark = [(0.0, 0.0), (0.125, 0.0), (0.125, 0.024), (0.105, 0.042), (0.0, 0.042)]
        kit.lathe(base_dark, sides=18, r=0.004, finish="dark", wear=0.55)
        base_brass = [(0.0, 0.036), (0.092, 0.036), (0.075, 0.062), (0.030, 0.082), (0.0, 0.082)]
        kit.lathe(base_brass, sides=16, r=0.003, finish="brass", wear=0.9)

        # Articulated twin-arm brass stanchion rising to Z_local = 0.46 m and canting toward the desk/bunk.
        kit.sweep(
            round_bar(0.014, n=10),
            [(0.0, 0.0, 0.072), (0.0, 0.04, 0.28), (0.04, -0.03, 0.45)],
            bend=0.04, chamfer=0, finish="brass", wear=0.92,
        )
        # Brass knuckle pivot joint at elbow and shade yoke.
        kit.drum(0.022, 0.048, flange=0, n=10, finish="brass", at=(0.0, 0.04, 0.28), turn=(0, 90, 0), wear=0.92)
        kit.drum(0.020, 0.056, flange=0, n=10, finish="brass", at=(0.04, -0.03, 0.45), turn=(0, 90, -18), wear=0.92)

        # Classic hooded dark banker lamp shade angled so its warm glowing tungsten diffuser reads at 54°.
        with kit.placed(at=(0.04, -0.03, 0.415), turn=(-22, -10, -16)):
            # Curved trough cowl extruded along local X (`0.34 m` wide).
            cowl_yz = [
                (-0.105, -0.032), (-0.095, 0.032), (-0.052, 0.070), (0.052, 0.070),
                (0.095, 0.032), (0.105, -0.032), (0.084, -0.032), (0.076, 0.022),
                (0.042, 0.052), (-0.042, 0.052), (-0.076, 0.022), (-0.084, -0.032),
            ]
            kit.sweep(
                outline(cowl_yz, 0.004), [(-0.17, 0, 0), (0.17, 0, 0)],
                chamfer=0, finish="dark", wear=0.45,
            )
            # Brass end-cap cheeks closing both ends of the hooded banker shade.
            for sx in (-0.17, 0.17):
                cap_yz = [
                    (-0.105, -0.032), (-0.095, 0.032), (-0.052, 0.070),
                    (0.052, 0.070), (0.095, 0.032), (0.105, -0.032),
                ]
                kit.sweep(
                    outline(cap_yz, 0.004), [(sx - 0.012, 0, 0), (sx + 0.012, 0, 0)],
                    chamfer=0, finish="brass", wear=0.9,
                )
            # Glowing warm tungsten glass diffuser cylinder tucked cleanly under the hood (`group="cabin-lamp"`).
            kit.drum(
                0.052, 0.30, flange=0, n=14, finish="tungsten", group="cabin-lamp",
                at=(0.0, -0.022, -0.028), turn=(0, 90, 0), wear=0,
            )


def _thrown_back_quilt(kit, x0, y0, z_bed):
    """Organic folded and rumpled thrown-back quilt resting on the east half of Cabin 2's bunk."""
    def quilt_fold(length, width, height, ripple, at, turn):
        n = 14
        xs = np.linspace(-length * 0.5, length * 0.5, 5)
        sections = []
        for k, lx in enumerate(xs):
            taper = 0.72 if k in (0, 4) else (0.96 if k in (1, 3) else 1.04)
            wave = ripple * math.sin(k * 1.4)
            ry = width * 0.5 * taper
            rz = height * 0.5 * (0.85 if k in (0, 4) else 1.0)
            ring = []
            for i in range(n):
                a = 2 * math.pi * i / n
                y = ry * math.cos(a) + wave
                z = rz * math.sin(a)
                if z < 0:
                    z *= 0.45
                ring.append((float(lx), y, z + rz * 0.48))
            sections.append(ring)
        kit.loft(sections, closed_ends=True, smooth=2, chamfer=0.018, finish="blanket", at=at, turn=turn, wear=0.3)

    # Diagonal layered quilt folds pushed back toward the east foot of the mattress.
    quilt_fold(1.18, 0.62, 0.11, 0.045, at=(x0 + 0.58, y0 + 0.06, z_bed), turn=-14)
    quilt_fold(0.98, 0.46, 0.125, -0.04, at=(x0 + 0.46, y0 - 0.14, z_bed + 0.045), turn=11)
    quilt_fold(0.84, 0.34, 0.105, 0.03, at=(x0 + 0.68, y0 - 0.24, z_bed + 0.070), turn=-22)
    # Soft corner drape spilling slightly over the south bunk frame rail.
    kit.plate(
        rect(0.56, 0.085, 0.032), 0.22, edge=0.022, finish="blanket",
        at=(x0 + 0.58, -3.46, 0.44), turn=-5, wear=0.3,
    )


def _cabin2_bookshelves(kit, x0, x1, y_wall):
    """Two overhead wood watch-desk bookshelves (`Z = 1.56` and `Z = 2.06 m`) with brass fiddle rails,
    latched storage cases, and blank vertical log binders."""
    cx = 0.5 * (x0 + x1)
    span = x1 - x0
    shelf_d = 0.44
    cy = y_wall - shelf_d * 0.5

    for sz in (1.56, 2.06):
        # Wood shelf plank + rear cleat + front brass sea-fiddle rail.
        kit.plate(rect(span, shelf_d, 0.012), 0.044, edge=0.008, finish="wood", at=(cx, cy, sz), wear=0.72)
        kit.plate(rect(span - 0.04, 0.045, 0.006), 0.09, edge=0.005, finish="dark", at=(cx, y_wall - 0.022, sz - 0.075), wear=0.5)
        kit.sweep(
            round_bar(0.010, n=8),
            [(x0 + 0.05, y_wall - shelf_d + 0.025, sz + 0.04),
             (x0 + 0.05, y_wall - shelf_d + 0.025, sz + 0.095),
             (x1 - 0.05, y_wall - shelf_d + 0.025, sz + 0.095),
             (x1 - 0.05, y_wall - shelf_d + 0.025, sz + 0.04)],
            bend=0.02, chamfer=0, finish="brass", wear=0.88,
        )
        # Heavy dark support angle brackets under each shelf.
        for bx in (x0 + 0.22, cx, x1 - 0.22):
            kit.bracket(width=0.055, reach=0.34, height=0.22, thickness=0.020, bolts=False,
                        finish="dark", at=(bx, y_wall, sz + 0.005), wear=0.55)

    # Lower shelf (`Z = 1.60`) props: latched cream_case & trunk storage boxes + vertical blank binders.
    kit.plate(rect(0.54, 0.34, 0.020), 0.22, edge=0.010, finish="cream_case", at=(29.26, cy, 1.60), wear=0.6)
    kit.plate(rect(0.06, 0.024, 0.004), 0.045, edge=0.003, finish="brass", at=(29.26, cy - 0.175, 1.71), wear=0.9)
    kit.plate(rect(0.46, 0.32, 0.018), 0.20, edge=0.010, finish="trunk", at=(29.88, cy, 1.60), wear=0.65)
    kit.plate(rect(0.06, 0.024, 0.004), 0.045, edge=0.003, finish="brass", at=(29.88, cy - 0.165, 1.70), wear=0.9)
    # Row of blank vertical log binders (`wood`, `blanket`, `linen`, `child_case`).
    for i, (bw, bh, fin) in enumerate((
        (0.068, 0.31, "blanket"), (0.062, 0.29, "wood"), (0.072, 0.32, "linen"),
        (0.058, 0.28, "child_case"), (0.066, 0.31, "blanket"), (0.064, 0.30, "wood"),
    )):
        bx = 30.42 + i * 0.078
        kit.plate(rect(bw, 0.28, 0.008), bh, edge=0.006, finish=fin, at=(bx, cy + 0.02, 1.60), wear=0.4)
    # Latched brass-trimmed case on east end of lower shelf.
    kit.plate(rect(0.48, 0.34, 0.018), 0.24, edge=0.010, finish="wood", at=(31.38, cy, 1.60), wear=0.7)
    kit.plate(rect(0.065, 0.026, 0.004), 0.05, edge=0.004, finish="brass", at=(31.38, cy - 0.175, 1.72), wear=0.9)

    # Upper shelf (`Z = 2.10`) props: colony equipment cases.
    kit.plate(rect(0.68, 0.35, 0.022), 0.25, edge=0.012, finish="trunk", at=(29.40, cy, 2.10), wear=0.65)
    kit.plate(rect(0.60, 0.34, 0.022), 0.22, edge=0.012, finish="cream_case", at=(30.28, cy, 2.10), wear=0.6)
    kit.plate(rect(0.64, 0.34, 0.022), 0.24, edge=0.012, finish="trunk", at=(31.22, cy, 2.10), wear=0.65)


def _open_canvas_seabag(kit, at):
    """Genuinely hollow, open-mouthed soft canvas sea-bag (`Z_local = 0..0.39 m`) tilted slightly
    south toward the 54° camera so its packed folded garments read crisply inside the open cavity."""
    # Tilt 15 deg south (`turn=(15, -5, 8)`) so the open mouth looks right at the camera!
    with kit.placed(at=at, turn=(15, -5, 8)):
        # Oval non-uniform scaling gives a relaxed slumped canvas kit-bag silhouette (`0.58 x 0.45 x 0.39 m`).
        oval = Matrix.Diagonal([1.18, 0.92, 1.0, 1.0])
        with kit.placed(matrix=oval):
            # Closed double-walled hollow canvas bag shell (`r = 0` outer base -> flared rim -> inner cavity -> `r = 0`).
            bag_profile = [
                (0.0, 0.0), (0.20, 0.0), (0.245, 0.055), (0.258, 0.145),
                (0.238, 0.245), (0.214, 0.310), (0.240, 0.365), (0.226, 0.390),
                (0.200, 0.388), (0.184, 0.355), (0.174, 0.295), (0.198, 0.220),
                (0.212, 0.135), (0.186, 0.052), (0.0, 0.044),
            ]
            kit.lathe(bag_profile, sides=22, r=0.008, finish="blanket", wear=0.35)

            # Reinforced chestnut `trunk` heavy canvas/leather base boot collar (`Z_local = -0.004..0.115`).
            boot_profile = [
                (0.195, -0.004), (0.215, -0.004), (0.258, 0.052), (0.266, 0.115),
                (0.248, 0.118), (0.236, 0.058), (0.195, 0.012),
            ]
            kit.lathe(boot_profile, sides=22, r=0.004, finish="trunk", wear=0.55)

            # Rubber cinch drawstring cord cinched around the upper waist (`Z_local = 0.305`).
            cord_r = 0.226
            cord_pts = [
                (cord_r * math.cos(a), cord_r * math.sin(a), 0.308 + 0.006 * math.sin(3 * a))
                for a in np.linspace(0, 2 * math.pi, 24, endpoint=False)
            ]
            kit.sweep(round_bar(0.012, n=8), cord_pts, closed=True, bend=0.02, finish="rubber", wear=0.35)

            # Loose cinch cord tail spilling down the visible south flank (`-Y`).
            kit.sweep(
                round_bar(0.010, n=8),
                [(0.02, -0.222, 0.308), (0.05, -0.265, 0.23), (0.09, -0.275, 0.13), (0.11, -0.255, 0.05)],
                bend=0.03, chamfer=0, finish="rubber", wear=0.35,
            )

            # Six machined brass grommet eyelets seated cleanly around the flared canvas mouth (`Z_local = 0.348`).
            for i in range(6):
                a = math.radians(i * 60 + 30)
                ca, sa = math.cos(a), math.sin(a)
                gx, gy = 0.228 * ca, 0.228 * sa
                grom = [(0.010, -0.012), (0.020, -0.012), (0.020, 0.012), (0.010, 0.012)]
                kit.lathe(
                    grom, sides=10, r=0, finish="brass",
                    at=(gx, gy, 0.348), turn=(90, 0, math.degrees(a) + 90), wear=0.9,
                )

            # Twin webbed `rubber` carry-handle loops anchored to the south and north flanks.
            for sy in (-1.0, 1.0):
                h_path = [
                    (-0.11, sy * 0.248, 0.16),
                    (-0.11, sy * 0.278, 0.27),
                    (-0.05, sy * 0.295, 0.33),
                    (0.05, sy * 0.295, 0.33),
                    (0.11, sy * 0.278, 0.27),
                    (0.11, sy * 0.248, 0.16),
                ]
                kit.sweep(
                    outline([(-0.008, -0.016), (0.008, -0.016), (0.008, 0.016), (-0.008, 0.016)], 0.003),
                    h_path, bend=0.035, chamfer=0, finish="rubber", wear=0.4,
                )

        # --- Visible folded garments packed INSIDE the hollow open mouth! ---
        # Lower folded `linen` clothing bundle nestled inside the cavity (`Z_local = 0.11..0.24`).
        kit.plate(
            rect(0.32, 0.24, 0.055), 0.125, edge=0.028, finish="linen",
            at=(-0.02, 0.01, 0.115), turn=6, wear=0.2,
        )
        # Upper folded terracotta `child_case` sweater/garment half-tucked into the open mouth (`Z_local = 0.22..0.345`).
        kit.plate(
            rect(0.28, 0.21, 0.050), 0.105, edge=0.026, finish="child_case",
            at=(0.04, -0.02, 0.225), turn=-14, wear=0.25,
        )
        # Second folded `linen` garment peeking up over the west/north side of the open rim (`Z_local = 0.27..0.385`).
        kit.plate(
            rect(0.24, 0.19, 0.046), 0.095, edge=0.024, finish="linen",
            at=(-0.06, 0.03, 0.280), turn=18, wear=0.2,
        )
        # Rolled terracotta wool garment tucked along the south-east inner rim so it pops at 54°.
        kit.drum(
            0.056, 0.24, flange=0, n=12, finish="child_case",
            at=(0.07, -0.08, 0.345), turn=(8, 80, -18), wear=0.25,
        )


def _cabin3_furnishings(kit):
    """Cabin 3 (`SOLID_CABIN3_BERTH`: `X = 40.375..42.50, Y = -3.50..-1.875`):
    All vertices strictly satisfy `X <= 42.48` and `Y <= -1.89` (clear of NE chamfer)."""
    # Steward berth (`X = 40.98..42.46, Y = -3.46..-1.90`).
    with kit.collect() as berth3_wood:
        kit.plate(rect(1.42, 1.48, 0.016), 0.095, edge=0.008, finish="curb", at=(41.72, -2.67, -0.01), wear=0.6)
        kit.plate(rect(1.48, 1.56, 0.020), 0.41, edge=0.012, finish="wood", at=(41.72, -2.68, 0.075), wear=0.68)
        kit.plate(rect(1.46, 0.065, 0.010), 0.10, edge=0.008, finish="wood", at=(41.72, -3.425, 0.46), wear=0.72)
        kit.plate(rect(0.085, 1.54, 0.012), 0.44, edge=0.010, finish="wood", at=(42.418, -2.68, 0.46), wear=0.68)
        kit.plate(rect(1.46, 0.095, 0.012), 0.42, edge=0.010, finish="wood", at=(41.72, -1.948, 0.46), wear=0.65)
        for dx in (41.35, 42.09):
            kit.plate(rect(0.64, 0.042, 0.008), 0.28, edge=0.008, finish="wood", at=(dx, -3.465, 0.14), wear=0.75)
            kit.plate(rect(0.14, 0.036, 0.006), 0.044, edge=0.005, finish="brass", at=(dx, -3.492, 0.30), wear=0.9)
    surface.grime(berth3_wood, from_floor=0.28, under=0.25, amount=0.38)

    # Crisp linen mattress, east headboard pillow, and neatly folded blanket throw.
    kit.plate(
        rect(1.36, 1.38, 0.065), 0.18, edge=0.034, finish="linen",
        at=(41.70, -2.69, 0.465), wear=0.22,
    )
    kit.plate(
        rect(0.40, 0.64, 0.080), 0.135, edge=0.042, finish="linen",
        at=(42.15, -2.68, 0.615), turn=3, wear=0.2,
    )
    kit.plate(
        rect(0.80, 1.40, 0.055), 0.072, edge=0.024, finish="blanket",
        at=(41.44, -2.69, 0.595), wear=0.3,
    )

    # Built-in wood bedside nightstand (`X = 40.40..40.96, Y = -2.66..-1.90, Z = 0..0.64 m`).
    with kit.collect() as stand_wood:
        kit.plate(rect(0.50, 0.70, 0.014), 0.09, edge=0.008, finish="curb", at=(40.68, -2.27, -0.01), wear=0.6)
        kit.plate(rect(0.56, 0.74, 0.016), 0.54, edge=0.010, finish="wood", at=(40.68, -2.28, 0.07), wear=0.68)
        kit.plate(rect(0.58, 0.76, 0.018), 0.048, edge=0.010, finish="wood", at=(40.68, -2.28, 0.592), wear=0.75)
        # Upper nightstand drawer + brass knob pull + lower recessed cubby panel.
        kit.plate(rect(0.46, 0.038, 0.008), 0.16, edge=0.007, finish="wood", at=(40.68, -2.655, 0.39), wear=0.75)
        kit.drum(0.020, 0.032, flange=0, n=10, finish="brass", at=(40.68, -2.682, 0.47), turn=(90, 0, 0), wear=0.92)
        kit.plate(rect(0.44, 0.030, 0.006), 0.22, edge=0.005, finish="dark", at=(40.68, -2.642, 0.13), wear=0.4)
    surface.grime(stand_wood, from_floor=0.26, under=0.25, amount=0.38)

    # Warm brass bedside lamp (`X = 40.68, Y = -2.28, Z = 0.64..1.08 m`) with glowing tungsten diffuser.
    _cabin3_bedside_lamp(kit, x=40.68, y=-2.28, z=0.638)

    # Overhead wood cabin locker (`X = 40.44..42.44, Y = -2.40..-1.89, Z = 1.62..2.24 m`).
    _overhead_locker(kit, x0=40.44, x1=42.44, y_s=-2.40, y_n=-1.90, z0=1.62, z1=2.24, doors=2)


def _cabin3_bedside_lamp(kit, x, y, z):
    """Turned brass bedside table lamp (`Z_local = 0..0.44 m`) with glowing `tungsten` diffuser in `cabin-lamp`."""
    with kit.placed(at=(x, y, z)):
        # Turned brass stepped base & fluted column stem.
        stem = [
            (0.0, 0.0), (0.095, 0.0), (0.095, 0.024), (0.074, 0.044),
            (0.034, 0.072), (0.024, 0.215), (0.042, 0.235), (0.032, 0.265), (0.0, 0.265),
        ]
        kit.lathe(stem, sides=16, r=0.003, finish="brass", wear=0.90)

        # Glowing cylindrical-tapered tungsten diffuser drum (`group="cabin-lamp"`, `Z_local = 0.24..0.40 m`).
        diffuser = [
            (0.0, 0.235), (0.088, 0.235), (0.076, 0.398), (0.0, 0.398),
        ]
        kit.lathe(diffuser, sides=18, r=0.004, finish="tungsten", group="cabin-lamp", wear=0)

        # Open brass-rimmed dark upper shade crown cap (`Z_local = 0.35..0.435 m`) leaving the glowing
        # warm diffuser skirt prominently visible from the 54° south camera!
        cap = [
            (0.0, 0.375), (0.112, 0.355), (0.120, 0.362), (0.082, 0.415),
            (0.032, 0.422), (0.018, 0.442), (0.0, 0.442),
        ]
        kit.lathe(cap, sides=18, r=0.003, finish="dark", wear=0.5)
        # Brass upper finial & lower shade gallery ring.
        ring_lo = [(0.084, 0.228), (0.100, 0.228), (0.100, 0.248), (0.084, 0.248)]
        kit.lathe(ring_lo, sides=18, r=0, finish="brass", wear=0.92)
        finial = [(0.0, 0.415), (0.024, 0.415), (0.018, 0.444), (0.0, 0.448)]
        kit.lathe(finial, sides=12, r=0, finish="brass", wear=0.92)


def _overhead_locker(kit, x0, x1, y_s, y_n, z0, z1, doors=2):
    """Wall-mounted shipboard wood/ivory overhead kit locker with brass handles & mounting rails."""
    cx = 0.5 * (x0 + x1)
    cy = 0.5 * (y_s + y_n)
    w = x1 - x0
    d = y_n - y_s
    h = z1 - z0

    # Wood locker carcass + top/bottom dark mounting cleats.
    kit.plate(rect(w, d, 0.018), h, edge=0.010, finish="wood", at=(cx, cy, z0), wear=0.68)
    kit.plate(rect(w + 0.02, d + 0.02, 0.016), 0.034, edge=0.006, finish="curb", at=(cx, cy, z1 - 0.024), wear=0.6)
    kit.plate(rect(w - 0.08, 0.055, 0.008), 0.045, edge=0.005, finish="dark", at=(cx, y_n - 0.03, z0 - 0.03), wear=0.5)

    # Recessed warm ivory locker doors on south face with vertical brass handles.
    gap = 0.045
    dw = (w - gap * (doors + 1)) / doors
    for i in range(doors):
        dx = x0 + gap + (i + 0.5) * dw + i * gap
        kit.plate(
            rect(dw, 0.036, 0.010), h - 0.11, edge=0.008, finish="ivory",
            at=(dx, y_s - 0.006, z0 + 0.055), wear=0.52,
        )
        # Brass vertical handle placed toward the inner meeting stile of each door.
        h_off = (dw * 0.34) if (i % 2 == 0) else (-dw * 0.34)
        kit.plate(
            rect(0.026, 0.038, 0.005), 0.15, edge=0.004, finish="brass",
            at=(dx + h_off, y_s - 0.028, z0 + 0.15), wear=0.9,
        )
