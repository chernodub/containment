"""Sample for the toolkit: one leg of a travelling gantry, standing on its rail.

Not part of the map. It shows how the kit is meant to be used. The rail runs along X,
the side people see faces south (-Y).
"""

import numpy as np

from kit import shapes, surface
from kit.shapes import Matrix, box_tube, channel, outline, pipe_clamp, rail, rect, ring_points, slot

FRONT = (90, 0, 0)  # stands a flat shape up, so its top faces south
WHEEL_X, WHEEL_R, RAIL_H = 0.78, 0.21, 0.17
AXLE = RAIL_H + WHEEL_R - 0.002


def track(kit):
    """Rail on bolted sole plates."""
    kit.sweep(rail(RAIL_H, 0.17, 0.085), [(-1.75, 0, 0.03), (1.75, 0, 0.03)], finish="steel", wear=0.9)
    for x in (-1.35, -0.45, 0.45, 1.35):
        kit.plate(rect(0.26, 0.46, 0.03), 0.045, finish="dark", at=(x, 0, 0))
        for side in (-1, 1):
            kit.casting(rect(0.13, 0.1, 0.02), 0.075, draft=12, fillet=0.02, finish="dark", at=(x, side * 0.115, 0.03))
            kit.fasteners([(x, side * 0.125, 0.1)], finish="steel", size=0.05)


def bogie(kit):
    """Two flanged wheels between cast side frames."""
    lift = 0.03  # the rail sits on its plates
    for x in (-WHEEL_X, WHEEL_X):
        kit.wheel(WHEEL_R, 0.15, 0.04, finish="steel", at=(x, 0, AXLE + lift), turn=FRONT, wear=1)
        kit.drum(0.045, 0.56, finish="dark", at=(x, 0, AXLE + lift), turn=FRONT)
    # Side frame: deep in the middle where the load lands, thin over the wheels.
    half = [(0.3, 0.14, .08), (0.52, 0.24, .06), (1.02, 0.24, .07), (1.1, 0.34, .06), (1.06, 0.5, .08), (0.86, 0.56, .08), (0.36, 0.78, .12)]
    frame = outline(half + [(-x, y, r) for x, y, r in half[::-1]])
    pockets = [(outline([(s * 0.2, 0.28, .04), (s * 0.5, 0.32, .04), (s * 0.5, 0.56, .04), (s * 0.2, 0.66, .04)]), 0.035, 0.012) for s in (-1, 1)]
    for y, turn in ((-0.14, FRONT), (0.14, Matrix.Rotation(3.14159265, 4, "Z") @ Matrix.Rotation(1.5707963, 4, "X"))):
        kit.casting(frame, 0.085, draft=8, fillet=0.028, recesses=pockets, finish="petrol", at=(0, y, lift), turn=turn)
    # Bearing housings with a bolted cap, and the pin the leg rocks on.
    for x in (-WHEEL_X, WHEEL_X):
        kit.lathe([(0, 0), (0.15, 0), (0.15, 0.05), (0.105, 0.075), (0.075, 0.075), (0.06, 0.1), (0, 0.1)],
                  finish="petrol", at=(x, -0.21, AXLE + lift), turn=FRONT)
        kit.fasteners(ring_points(6, 0.125, 0.048), finish="steel", size=0.038, at=(x, -0.21, AXLE + lift), turn=FRONT)
    kit.lathe([(0, 0), (0.13, 0), (0.13, 0.06), (0.09, 0.085), (0, 0.085)], finish="steel", at=(0, -0.21, 0.6 + lift), turn=FRONT, wear=0.9)
    kit.plate(rect(0.34, 0.07, 0.03), 0.03, finish="steel", at=(0, -0.222, 0.475), turn=FRONT)
    kit.fasteners([(x, -0.252, 0.475) for x in (-0.13, 0.13)], (0, -1, 0), finish="dark")
    # Cross beams and rail sweeps that push rubble off the track.
    for x in (-0.3, 0.3):
        kit.sweep(box_tube(0.16, 0.2), [(x, -0.15, 0.4), (x, 0.15, 0.4)], finish="petrol")
    for s in (-1, 1):
        kit.fold([(-0.19, -0.11), (0.19, -0.11), (0.19, 0.11), (-0.19, 0.11)], 0.05, "nsew", finish="dark",
                 at=(s * 1.14, 0, 0.36), turn=Matrix.Rotation(s * 1.5707963, 4, "Z") @ Matrix.Rotation(1.35, 4, "X"))


def leg(kit):
    """Two box-section posts leaning together into a cast head."""
    z0, z1, x0, x1 = 0.86, 3.2, 0.42, 0.19
    # Saddle: a deep box beam across the bogie.
    kit.sweep(box_tube(0.42, 0.26), [(-0.64, 0, 0.9), (0.64, 0, 0.9)], finish="ceramic")
    kit.casting(rect(0.42, 0.34, 0.06), 0.2, draft=7, finish="petrol", at=(0, 0, 0.64))
    for s in (-1, 1):
        foot, top = (s * x0, 0, 1.0), (s * x1, 0, z1)
        kit.sweep(box_tube(0.2, 0.26), [foot, top], finish="ceramic", up=(0, 1, 0))
        # Base flange, stiffeners and the weld that holds them.
        kit.plate(rect(0.36, 0.38, 0.03), 0.035, finish="ceramic", at=(s * x0, 0, 1.02))
        kit.fasteners([(s * x0 + x, y, 1.055) for x in (-0.15, 0.15) for y in (-0.15, 0.15)], finish="steel")
        for side in (-1, 1):
            kit.gusset(0.07, 0.22, 0.026, finish="ceramic", at=(s * 0.415 + side * 0.09, 0.0, 1.05), turn=0 if side > 0 else 180)
        # Splice where the post was bolted together on site.
        with kit.placed(at=foot, turn=(0, s * -6.0, 0)):
            for z in (1.28, 1.325):
                kit.plate(rect(0.3, 0.36, 0.03), 0.035, finish="ceramic", at=(0, 0, z))
            kit.fasteners([(x, y, 1.36) for x in (-0.122, 0.122) for y in (-0.152, 0.152)], finish="steel", size=0.04)
    # Cross ties, each ending on a welded pad.
    kit.sweep(box_tube(0.13, 0.13), [(-0.36, 0, 1.95), (0.36, 0, 1.95)], finish="ceramic")
    kit.sweep(box_tube(0.1, 0.1), [(-0.28, 0, 2.62), (0.28, 0, 2.62)], finish="ceramic")
    # Head: cast block with a bolted landing for the main beam.
    kit.casting(outline([(-0.4, -0.2, .07), (0.4, -0.2, .07), (0.4, 0.2, .07), (-0.4, 0.2, .07)]), 0.26, draft=-0.01, fillet=0.03,
                finish="petrol", at=(0, 0, 3.08))
    kit.plate(rect(0.98, 0.56, 0.05), 0.05, holes=[slot(0.4, 0.07)], finish="steel", at=(0, 0, 3.32))
    kit.fasteners([(x, y, 3.37) for x in (-0.4, -0.2, 0.2, 0.4) for y in (-0.21, 0.21)], finish="dark", size=0.06)
    under = Matrix(((0, -1, 0, 0), (-1, 0, 0, 0), (0, 0, -1, 0), (0, 0, 0, 1)))  # gusset hangs down and points south
    for x in (-0.3, 0.0, 0.3):
        kit.gusset(0.08, 0.2, 0.035, finish="petrol", at=(x, -0.185, 3.325), turn=under)


def services(kit):
    """What feeds the machine: cabinet, pipe, hose and cable chain."""
    # Folded cover over the drive, leaning on the saddle.
    kit.fold(rect(0.46, 0.5, 0.03), 0.09, "nsew", finish="petrol", at=(0, -0.25, 1.36), turn=FRONT)
    kit.plate(rect(0.3, 0.3, 0.03), 0.02, finish="petrol", at=(0, -0.24, 1.37), turn=FRONT)
    kit.sweep(box_tube(0.38, 0.42), [(0, -0.17, 1.36), (0, 0.1, 1.36)], finish="dark")
    kit.fasteners([(x, -0.25, 1.36 + z) for x in (-0.19, 0.19) for z in (-0.21, 0.21)], (0, -1, 0), 0.042, "dome", finish="steel")
    kit.sweep(box_tube(0.03, 0.02), [(-0.09, -0.25, 1.3), (-0.09, -0.31, 1.3), (0.09, -0.31, 1.3), (0.09, -0.25, 1.3)], 0.03, finish="steel")

    # Hydraulic pipe: out of the cover, round the corner, up the east post.
    foot, lean = np.array([0.42, 0, 1.0]), shapes._unit([-0.23, 0, 2.2])
    on_post = lambda up, off: tuple(foot + lean * up + [0, -off, 0])
    end = on_post(1.75, 0.2)
    kit.pipe([(0.2, -0.2, 1.46), (0.37, -0.2, 1.46), end], 0.04, 0.12, ends=("swage", "flange"), finish="steel", detail="dark")
    side = np.cross([0, -1, 0], lean)  # clamps: x along the pipe, z away from the post
    turn = Matrix([[*row, 0] for row in np.column_stack([lean, side, [0, -1, 0]])] + [[0, 0, 0, 1]])
    for up in (0.75, 1.4):
        kit.add(pipe_clamp(0.04, 0.035), finish="dark", detail="steel", at=on_post(up, 0.125), turn=turn)

    # Hose from the top of that pipe across to a block on the west post.
    block = (-0.33, -0.19, 1.72)
    kit.casting(rect(0.15, 0.17, 0.03), 0.1, finish="dark", at=(-0.34, -0.115, 1.74), turn=FRONT)
    kit.hose([end, block], 0.034, 0.12, leave=(lean + [-0.2, -0.35, 0], (0.35, -1, -0.25)), finish="hose", detail="steel")

    # Cable chain: lies in a tray by the rail, rolls over and comes back to an arm on the saddle.
    kit.sweep(channel(0.28, 0.07, 0.016), [(0.3, -0.6, 0.0), (-1.75, -0.6, 0.0)], finish="primer", up=(0, 1, 0))
    kit.cable_chain([(0.2, -0.6, 0.068), (-1.4, -0.6, 0.068), (-1.4, -0.6, 0.6), (-0.5, -0.6, 0.6)], 0.2, 0.1, 0.15, 0.262, finish="rubber", detail="dark")
    kit.sweep(box_tube(0.1, 0.1), [(-0.5, -0.1, 0.88), (-0.5, -0.6, 0.88), (-0.5, -0.6, 0.56)], 0.0, finish="petrol")


def build(kit):
    with kit.collect() as all_of_it:
        track(kit)
        bogie(kit)
        leg(kit)
        services(kit)
    surface.grime(all_of_it, from_floor=1.1)
    surface.frost(all_of_it, [(0.75, -0.1, 3.3), (0.6, -0.1, 2.4)], radius=0.9)
    surface.streaks(all_of_it, [(-0.2, -0.2, 3.2), (0.15, -0.2, 3.2), (-0.36, -0.13, 1.6)], 0.5)
