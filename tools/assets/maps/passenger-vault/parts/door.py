"""North airlock exit door for Passenger vault: a sliding two-leaf pressure bulkhead door
with warm ivory-ceramic leaves, shaded dark petrol frame, receding corridor vestibule,
and twin hooded warm exit work-lamps on the lintel brow (`group="exit-lamp"`).

Door space: origin at the middle of the threshold on the inner face of the north airlock wall
(`EXIT_DOOR = (17.50, -0.75, 0)`). +X east along the wall, +Y north into the wall, -Y south
into the vault, +Z up.

Moving / illuminated groups:
  - `door-left`, `door-right`: sliding leaves and overhead carriages (`src/render/maps/door.ts`)
  - `door-lamp`: central lintel status lens (`warm` finish; turns red -> green when exit unlocks)
  - `exit-lamp`: twin hooded warm work-lamp lenses (`beam` finish; boosted by `shine(model, "exit-lamp", 5)`)
"""

import sys
from pathlib import Path

import numpy as np

_PARTS = str(Path(__file__).resolve().parent)
if _PARTS not in sys.path:
    sys.path.insert(0, _PARTS)

from kit import surface  # noqa: E402
from kit.shapes import outline, rect, round_bar, slot  # noqa: E402
from shared import EXIT_DOOR  # noqa: E402

LEAF = 0.22                         # centre of sliding leaves behind the wall face
TRAVEL = 1.4                        # how far the game slides each leaf
RAIL_Y, RAIL_Z = 0.17, 3.71
WHEEL = 0.11
SCREW_Y, SCREW_Z = 0.0, 3.79
FLAT = (90, 0, 0)                   # stands a 2D profile upright facing south (-Y)
DARKER = (0.36, 0.48, 0.58)         # keeps the petrol frame crisp and dark under cool vault lighting
BLACK = np.array([0.0008, 0.0016, 0.003])


def bar(kit, section, path, finish, wear=0, **more):
    """Extrude a closed 2D section with sharp edges along `path`."""
    return kit.sweep(outline(section, 0), path, chamfer=0, finish=finish, wear=wear, **more)


def box(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def shade(pieces, keep):
    """Tint a batch of pieces by multiplying their linear vertex colors."""
    keep_arr = np.array(keep, float)
    for piece in pieces:
        piece.effects.append(lambda c, k=keep_arr: setattr(c, "color", c.color * k))


def build(kit):
    with kit.placed(at=(EXIT_DOOR[0], EXIT_DOOR[1], 0.0)):
        door(kit)


def door(kit, width=2.95, height=3.0, leaf="console", frame="petrol", shade_by=DARKER):
    """Complete two-leaf sliding airlock door for a 2.95 x 3.0 m north wall opening."""
    half = width / 2
    with kit.collect() as dark:
        pressure_frame(kit, half, height, frame)
        with kit.placed(at=(0, 0, height - 3.0)), kit.collect() as top:
            lintel(kit, half, frame)
            track(kit, half, frame)
    shade([p for p in dark if p.finish == frame], shade_by)
    shade([p for p in top if p.finish == frame], (0.64, 0.74, 0.84))
    sill(kit, half)
    for side, group in ((-1, "door-left"), (1, "door-right")):
        kit.pivot(group, (side * half / 2, LEAF, 0))
        with kit.mirrored() if side > 0 else kit.placed():
            one_leaf(kit, half, height, leaf, group)
            with kit.placed(at=(0, 0, height - 3.0)):
                carriage(kit, -half / 2, group, frame, shade_by)
        teeth(kit, side, height, group)
    vestibule(kit, half, height, frame)


# ------------------------------------------------------------------ static frame, lintel & exit work-lamps

def pressure_frame(kit, half, height, finish):
    """Rolled pressure bulkhead surround, rubber jamb seal, cast deck shoes and manual override lever."""
    path = [(-half, 0, -0.02), (-half, 0, height), (half, 0, height), (half, 0, -0.02)]
    up = (0, -1, 0)
    body = [(-0.015, -0.01, 0), (-0.015, 0.09, 0), (0.04, 0.18), (0.15, 0.18),
            (0.20, 0.11, 0), (0.34, 0.09), (0.34, -0.01, 0)]
    kit.sweep(outline(body, 0.016), path, 0.34, chamfer=0, up=up, finish=finish, wear=0.75)
    bar(kit, box(-0.004, 0.017, -0.11, 0.02), path, "rubber", bend=0.32, up=up)
    for side in (-1, 1):
        shoe = [(0.0, -0.02), (-0.27, -0.02), (-0.27, 0.10), (-0.215, 0.24), (0.0, 0.30)]
        x = side * (half + 0.185)
        kit.sweep(outline(shoe, 0.02), [(x - 0.19, 0, 0), (x + 0.19, 0, 0)], finish=finish, wear=0.9)
    # Manual bulkhead release lever on the right jamb (rubber grip, Map 2 palette).
    x = half + 0.10
    kit.plate(rect(0.17, 0.46, 0.05), 0.05, finish="dark", at=(x, -0.17, 1.22), turn=FLAT, wear=0.5)
    kit.lathe([(0, 0), (0.055, 0), (0.055, 0.07), (0, 0.07)], sides=10, finish="steel", at=(x, -0.215, 1.10), turn=FLAT)
    kit.sweep(round_bar(0.026, n=8), [(x, -0.26, 1.09), (x, -0.29, 1.20), (x, -0.29, 1.43)], 0.05, finish="rubber", wear=0)


def brow(grow=0.0):
    """Lintel cross-section in (Y into wall, Z up)."""
    g = grow
    return outline([
        (0.085, 3.50), (0.02, 3.06 - g), (-0.21, 3.06 - g), (-0.36 - g, 3.15), (-0.36 - g, 3.25),
        (-0.19 - g, 3.44 + g), (-0.165 - g, 3.56), (-0.10, 3.63 + g), (0.085, 3.63 + g),
    ], 0.022)


def exit_work_lamps(kit, frame_finish):
    """Twin industrial hooded warm work-lamps on the lintel brow (`X = ±0.95, Y = -0.44, Z = 3.22`).

    Angled down and south toward the threshold floor pool so both the dark cast hoods,
    steel bezels, and glowing `beam` lenses (`group="exit-lamp"`) read crisply from the 54 deg camera.
    """
    kit.pivot("exit-lamp", (0.0, -0.44, 3.22))
    for side in (-1, 1):
        lx = side * 0.95
        # Heavy petrol mounting collar & arm socketed cleanly into the lintel brow front nose.
        kit.sweep(
            outline(box(-0.07, 0.07, -0.055, 0.055), 0.012),
            [(lx, -0.30, 3.22), (lx, -0.43, 3.22)],
            chamfer=0, finish=frame_finish, wear=0.5,
        )
        # Lamp head tilted 14 deg below horizontal facing south (-Y): local +Z points (0, -0.970, -0.242),
        # so the 54 deg downward game camera sees both the dark cast hood visor and the glowing `beam` lens.
        with kit.placed(at=(lx, -0.44, 3.22), turn=(104, 0, 0)):
            # Solid lamp body behind the diffuser and a single turned bezel.
            kit.lathe([(0, -0.02), (0.06, -0.02), (0.135, 0.07), (0.135, 0.105), (0, 0.105)],
                      sides=12, r=0, finish="dark", wear=0.4)
            kit.lathe([(0.096, 0.09), (0.145, 0.09), (0.145, 0.13), (0.096, 0.13)],
                      sides=12, r=0, finish="steel", wear=0.6)
            # Cast dark top glare-hood visor arching over the upper half of the bezel without masking the lens.
            visor = [(-0.125, 0.02), (-0.105, 0.105), (-0.045, 0.145), (0.045, 0.145), (0.105, 0.105), (0.125, 0.02)]
            visor_thick = (
                [(x, y) for x, y in visor]
                + [(x * 0.88, y * 0.88) for x, y in reversed(visor)]
            )
            kit.sweep(outline(visor_thick, 0), [(0, 0, 0.085), (0, 0, 0.148)], chamfer=0, finish="dark", wear=0.3)
            # Recessed convex glowing warm lens assigned to `exit-lamp` for `shine(model, "exit-lamp", 5)`.
            lens = [(0, 0.08), (0.11, 0.08), (0.11, 0.12), (0.075, 0.14), (0, 0.145)]
            kit.lathe(lens, sides=12, r=0, finish="beam", group="exit-lamp", wear=0)


def lintel(kit, half, finish):
    """Drive housing brow holding the central red/green `door-lamp` and twin hooded `exit-lamp` fixtures."""
    x = half + 0.06
    kit.sweep(brow(), [(-x, 0, 0), (x, 0, 0)], finish=finish, chamfer=0, wear=0.6)
    for side in (-1, 1):
        kit.sweep(brow(0.04), [(side * x - 0.07, 0, 0), (side * x + 0.07, 0, 0)], finish=finish, wear=0.8)
    lean = np.degrees(np.arctan2(0.19, 0.17))
    with kit.placed(at=(0, -0.275, 3.345), turn=(lean, 0, 0)):
        # Sized cleanly inside the twin exit work-lamps at X = ±0.95 m.
        long = 0.46 * half
        kit.plate(slot(2 * long + 0.18, 0.095), 0.04, finish="dark", at=(0, 0, -0.012), wear=0.2)
        lens = outline([(-0.055, 0.0), (0.055, 0.0), (0.055, 0.03), (0.03, 0.055), (-0.03, 0.055), (-0.055, 0.03)], 0)
        kit.pivot("door-lamp", (0, 0, 0))
        kit.sweep(lens, [(-long, 0, 0.015), (long, 0, 0.015)], chamfer=0, finish="warm", group="door-lamp", wear=0)
        for side in (-1, 1):
            kit.plate(rect(0.09, 0.17, 0), 0.085, edge=0.015, finish="steel", at=(side * long, 0, 0.005))
    exit_work_lamps(kit, finish)


def sill(kit, half):
    """Worn steel threshold plate with guide groove for the sliding leaves and a rubber bumper strip."""
    run = [(-half + 0.005, 0, 0), (half - 0.005, 0, 0)]
    nose = [(-0.36, -0.02), (-0.36, 0.02), (-0.27, 0.06), (0.10, 0.06), (0.10, -0.02)]
    plate = kit.sweep(outline(nose, 0.01), run, finish="steel", chamfer=0, cut=0.75, wear=0.8)
    middle = kit.matrix.translation.x
    surface.tint(plate, 0xE2E6E8, lambda p: np.clip(1.1 - np.abs(p[:, 0] - middle) / 1.5, 0.25, 1))
    bar(kit, [(-0.10, 0.05), (-0.10, 0.068), (-0.08, 0.08), (0.0, 0.08), (0.02, 0.068), (0.02, 0.05)], run, "rubber")
    bar(kit, box(0.09, 0.36, -0.02, 0.018), [(-half - 0.02, 0, 0), (half + 0.02, 0, 0)], "dark")
    bar(kit, box(0.34, 0.46, -0.02, 0.06), [(-half - 0.02, 0, 0), (half + 0.02, 0, 0)], "steel")


def track(kit, half, finish):
    """Overhead rail, lead screw, central gearbox/motor and rubber end-stops above the lintel."""
    end = half / 2 + 0.34 + TRAVEL + WHEEL + 0.14
    kit.sweep(outline([(0.07, 3.50), (0.07, 3.66), (0.09, 3.68), (0.25, 3.68), (0.25, 3.50)], 0),
              [(-end, 0, 0), (end, 0, 0)], finish=finish, wear=0.3)
    bar(kit, box(RAIL_Y - 0.035, RAIL_Y + 0.035, 3.67, RAIL_Z), [(-end + 0.03, 0, 0), (end - 0.03, 0, 0)], "steel")
    kit.sweep(round_bar(0.03, n=8), [(-end + 0.05, SCREW_Y, SCREW_Z), (end - 0.05, SCREW_Y, SCREW_Z)],
              chamfer=0, finish="steel", wear=0)
    for side in (-1, 1):
        kit.casting(rect(0.10, 0.34, 0.02), 0.28, draft=2, fillet=0.02, finish=finish, at=(side * (end - 0.05), 0.09, 3.64))
        x, z = side * (end - 0.12), RAIL_Z + WHEEL
        bar(kit, box(RAIL_Y - 0.045, RAIL_Y + 0.045, z - 0.045, z + 0.045), [(x - 0.04, 0, 0), (x + 0.04, 0, 0)], "rubber")
    kit.casting(rect(0.30, 0.34, 0.05), 0.30, fillet=0.05, finish=finish, at=(0, -0.03, 3.61), wear=0.8)
    motor = [(0, 0), (0.085, 0), (0.085, 0.05), (0.10, 0.07), (0.10, 0.40), (0.07, 0.46), (0, 0.46)]
    kit.lathe(motor, sides=12, r=0, finish="dark", at=(0.13, -0.115, 3.735), turn=(0, 90, 0), wear=0.5)
    kit.plate(rect(0.12, 0.17, 0), 0.07, edge=0, finish="dark", at=(0.40, -0.10, 3.61))


def vestibule(kit, half, height, finish):
    """Dark receding airlock corridor beyond the leaves (`Y = +0.44..+2.60`) with a distant sleeper light."""
    near, far = 0.44, 2.60
    with kit.collect() as made:
        kit.sweep(outline(box(near, far, -0.06, 0.0), 0), [(-half - 0.1, 0, 0), (half + 0.1, 0, 0)],
                  finish="primer", chamfer=0, cut=0.5, wear=0)
        for i in range(5):
            y = near + 0.24 + i * 0.36
            kit.sweep(outline([(y, -0.01), (y + 0.03, 0.035), (y + 0.13, 0.035), (y + 0.16, -0.01)], 0),
                      [(-half + 0.28, 0, 0), (half - 0.28, 0, 0)], finish="steel", chamfer=0, wear=0)
        for side in (-1, 1):
            x = side * (half + 0.02)
            bar(kit, box(min(x, x + side * 0.08), max(x, x + side * 0.08), near - 0.04, far),
                [(0, 0, -0.05), (0, 0, height)], finish, up=(0, 1, 0))
            for y in (0.62, 1.34, 2.06):
                w = [(x + side * 0.03, -0.02), (x - side * 0.22, -0.02), (x - side * 0.20, 0.10),
                     (x - side * 0.11, 0.34), (x - side * 0.11, height), (x + side * 0.03, height)]
                bar(kit, [(-u, z) for u, z in w], [(0, y, 0), (0, y + 0.15, 0)], finish)
        bar(kit, box(-half - 0.1, half + 0.1, far - 0.05, far + 0.05),
            [(0, 0, -0.05), (0, 0, height)], "dark", up=(0, 1, 0))
    front = kit.matrix.translation.y

    def drown(c):
        deep = np.clip((c.p[:, 1] - front - 0.35) / 1.35, 0, 1) ** 0.5
        c.color = surface._mix(c.color, BLACK, 0.45 + 0.545 * deep)
    for piece in made:
        piece.effects.append(drown)

    # Small cyan sleeper life-status light glinting deep inside the northern corridor beyond.
    at = (-half + 0.17, 2.07, 0.17)
    kit.lathe([(0, 0), (0.065, 0), (0.065, 0.04), (0, 0.04)], sides=8, r=0, finish="dark", at=at, turn=FLAT, wear=0)
    kit.lathe([(0, 0), (0.042, 0), (0.042, 0.05), (0, 0.07)], sides=6, r=0, finish="life", at=at, turn=FLAT, wear=0)


# ------------------------------------------------------------------ sliding leaves & carriages

def one_leaf(kit, half, height, finish, group):
    """Left sliding leaf (mirrored for right): warm ivory-ceramic shell, stiffening ring, pull & kick plate."""
    back = LEAF + 0.06
    skin = 0.11
    face = back - skin
    low, top = 0.085, height + 0.06
    out, mid = -half - 0.02, 1.36
    more = dict(group=group, turn=FLAT)
    pull = rect(0.16, 0.44, 0.06, -0.33, 1.16)
    kit.plate(outline([(out, low), (-0.07, low), (-0.07, top), (out, top)], 0.012), skin, edge=0.012,
              recesses=[(pull, 0.045, 0.01)], finish=finish, at=(0, back, 0), wear=0.5, **more)
    kit.plate(rect(0.13, 0.41, 0.05, -0.33, 1.16), 0.02, edge=0, finish="rubber", at=(0, face + 0.05, 0), wear=0, **more)
    reach, wide = 0.92, half - 0.435
    ring = [(-0.098, mid + reach), (-wide, mid + reach), (-wide, mid - reach), (-0.098, mid - reach)]
    kit.sweep(outline([(-0.09, -0.02, 0), (0.09, -0.02, 0), (0.05, 0.05, 0), (-0.05, 0.05, 0)]),
              [(x, face, z) for x, z in ring], 0.62, chamfer=0, up=(0, -1, 0), finish=finish, group=group, wear=0)
    # Armoured inspection port and paired latch shoes travel with each leaf.
    # Keep the outermost bezel behind the jamb seal when the panel retracts.
    port = [(-0.88, 1.65), (-0.29, 1.65), (-0.21, 1.73), (-0.21, 2.10),
            (-0.74, 2.10), (-0.88, 1.96)]
    kit.plate(outline(port, 0), 0.055, edge=0.014, finish="rubber",
              at=(0, face + 0.02, 0), wear=0.5, **more)
    pane = [(-0.80, 1.73), (-0.33, 1.73), (-0.29, 1.77), (-0.29, 2.02),
            (-0.70, 2.02), (-0.80, 1.92)]
    kit.plate(outline(pane, 0), 0.035, edge=0.007, finish="petrol",
              at=(0, face - 0.015, 0), wear=0, **more)
    for z in (0.72, 2.57):
        kit.plate(rect(0.44, 0.18, 0, -0.31, z), 0.055, edge=0.015,
                  finish="steel", at=(0, face + 0.02, 0), wear=0.8, **more)
        kit.plate(rect(0.17, 0.12, 0, -0.19, z), 0.035, edge=0,
                  finish="petrol", at=(0, face - 0.015, 0), wear=0.5, **more)
    kick = kit.plate(outline([(out + 0.05, low + 0.02), (-0.098, low + 0.02), (-0.098, 0.40), (out + 0.05, 0.40)], 0.03),
                     0.035, finish="steel", at=(0, face + 0.012, 0), wear=0.9, **more)
    surface.tint(kick, 0xE2E6E8, lambda p: np.full(len(p), 0.8))


def carriage(kit, x, group, finish, shade_by):
    """Overhead dual-wheel carriage suspending the leaf from the rail and lead screw."""
    with kit.placed(at=(x, 0, 0)):
        for dx in (-0.34, 0.34):
            tread = [(0, -0.04), (WHEEL, -0.04), (WHEEL, 0.02), (WHEEL + 0.022, 0.03),
                     (WHEEL + 0.022, 0.05), (0.06, 0.035), (0.04, 0.075), (0, 0.075)]
            kit.lathe(tread, sides=10, r=0, finish="steel", at=(dx, RAIL_Y, RAIL_Z + WHEEL), turn=FLAT, group=group, wear=0)
            bar(kit, box(dx - 0.07, dx + 0.07, 0.255, 0.275), [(0, 0, 3.0), (0, 0, 3.80)], "dark", up=(0, 1, 0), group=group)
        side = kit.plate(rect(0.90, 0.20, 0.06), 0.045, edge=0, finish=finish, at=(0, 0.27, RAIL_Z + WHEEL), turn=FLAT, group=group, wear=0)
        nut = kit.casting(rect(0.22, 0.34, 0.02), 0.16, fillet=0.02, finish=finish, at=(0, 0.08, RAIL_Z + 0.025), group=group)
        shade([side, nut], np.array(shade_by) * 0.7)


def teeth(kit, side, height, group):
    """Interlocking rubber meeting gaskets along the centreline seam."""
    low, top, deep, n = 0.10, height + 0.04, 0.055, 4
    pitch = (top - low) / n
    edge = [(-deep, low)]
    for i in range(n):
        z = low + i * pitch
        edge += [(-deep, z + 0.22 * pitch), (deep, z + 0.34 * pitch), (deep, z + 0.72 * pitch), (-deep, z + 0.84 * pitch)]
    edge.append((-deep, top))
    line = [(x + side * 0.005, z) for x, z in edge]
    kit.plate(outline(line + [(side * 0.10, top), (side * 0.10, low)], 0), 0.15, edge=0.008,
              finish="rubber" if side > 0 else "hose", at=(0, LEAF + 0.07, 0), turn=FLAT, group=group, wear=0.4)
