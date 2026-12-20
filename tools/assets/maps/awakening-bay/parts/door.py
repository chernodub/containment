"""The exit: a two-leaf pressure door in the north wall of the recovery hall.

Door space: origin in the middle of the threshold, on the face of the wall. X along the wall,
Y into the wall (the room is at negative Y), Z up.

How it works: each leaf hangs from a carriage with two wheels. The wheels roll on a rail along the
top of the wall. A motor over the middle turns one long screw whose two halves are cut in opposite
directions, so a nut on each carriage pulls the leaves apart by the same amount.
"""

import numpy as np

from kit import surface
from kit.shapes import outline, rect, round_bar, slot

LEAF = 0.22           # the middle of the leaves, behind the face of the wall
TRAVEL = 1.4          # how far the game slides each leaf
RAIL_Y, RAIL_Z = 0.17, 3.71
WHEEL = 0.11
SCREW_Y, SCREW_Z = 0.0, 3.79
FLAT = (90, 0, 0)     # stands a drawing up, so that it faces the room
DARKER = (0.20, 0.36, 0.50)   # the frame's paint, kept blue under the hall's warm lamps
BLACK = np.array([0.0008, 0.0016, 0.003])


def bar(kit, section, path, finish, wear=0, **more):
    """A profile with sharp edges pushed along a path."""
    return kit.sweep(outline(section, 0), path, chamfer=0, finish=finish, wear=wear, **more)


def box(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def shade(pieces, keep):
    """Multiply the colour of these pieces: the same paint, in a darker batch."""
    for piece in pieces:
        piece.effects.append(lambda c: setattr(c, "color", c.color * np.array(keep)))


def build(kit):
    with kit.placed(at=(31.875, -0.31, 0)):
        door(kit)


def door(kit, width=2.95, height=3.0, leaf="cream", frame="petrol", shade_by=DARKER):
    """The whole door. The wall needs an opening of this size and a top 0.6 above it.

    `shade_by` multiplies the frame's paint (red, green, blue), so the frame stays darker than the wall.
    """
    half = width / 2
    with kit.collect() as dark:     # the frame has to stand out from a lit wall
        pressure_frame(kit, half, height, frame)
        with kit.placed(at=(0, 0, height - 3)), kit.collect() as top:   # drawn for an opening 3 m high
            lintel(kit, half, frame)
            track(kit, half, frame)
    shade([p for p in dark if p.finish == frame], shade_by)
    shade([p for p in top if p.finish == frame], (0.55, 0.66, 0.78))     # it faces the lamps
    sill(kit, half)
    for side, group in ((-1, "door-left"), (1, "door-right")):
        kit.pivot(group, (side * half / 2, LEAF, 0))
        with kit.mirrored() if side > 0 else kit.placed():
            one_leaf(kit, half, height, leaf, group)
            with kit.placed(at=(0, 0, height - 3)):
                carriage(kit, -half / 2, group, frame, shade_by)
        teeth(kit, side, height, group)
    vestibule(kit, half, height, frame)


# ------------------------------------------------------------------ what stands still

def pressure_frame(kit, half, height, finish):
    """One rolled profile from the deck, round both corners and back to the deck."""
    path = [(-half, 0, -0.02), (-half, 0, height), (half, 0, height), (half, 0, -0.02)]
    up = (0, -1, 0)   # profiles are drawn as (away from the opening, toward the room)
    body = [(-0.015, -0.01, 0), (-0.015, 0.09, 0), (0.04, 0.18), (0.15, 0.18), (0.20, 0.11, 0), (0.34, 0.09), (0.34, -0.01, 0)]
    kit.sweep(outline(body, 0.016), path, 0.34, chamfer=0, up=up, finish=finish, wear=0.75)
    # Rubber lines the cut through the wall. It ends short of the rib on the sliding leaves.
    bar(kit, box(-0.004, 0.017, -0.11, 0.02), path, "rubber", bend=0.32, up=up)
    for side in (-1, 1):      # cast shoes that carry the frame's weight into the deck
        shoe = [(0.0, -0.02), (-0.27, -0.02), (-0.27, 0.10), (-0.215, 0.24), (0.0, 0.30)]
        x = side * (half + 0.185)
        kit.sweep(outline(shoe, 0.02), [(x - 0.19, 0, 0), (x + 0.19, 0, 0)], finish=finish, wear=0.9)
    # The guide is bolted into deep socket castings. A second rolled
    # edge stands proud of the seal, leaving a dark channel for the dogs.
    kit.sweep(outline([(.16, .08), (.21, .29), (.26, .33), (.37, .33), (.44, .17), (.44, -.033), (.29, -.033)], .022),
              path, .37, up=up, chamfer=0, finish=finish, wear=.7)
    for side in (-1, 1):
        x = side * (half + .32)
        kit.plate(rect(.17, 1.94, .063), .083, finish="dark", at=(x, -.309, 1.47), turn=FLAT)
        kit.drum(.055, 1.96, at=(x, -.395, 1.465), finish="steel", n=10)
        for z in (.54, 2.40):
            kit.plate(rect(.376, .356, .069), .31, finish="enamel", at=(x, -.218, z), turn=FLAT)
            kit.drum(.109, .084, at=(x, -.533, z), turn=FLAT, finish="dark", n=12)
            kit.drum(.061, .041, at=(x, -.576, z), turn=FLAT, finish="steel", n=6)
        kit.drum(.089, .43, at=(x, -.394, 1.03), finish="cream", n=12)
        # Compressed air line into the upper ram.
        kit.sweep(round_bar(.054, n=8), [(x, -.37, 2.45), (x, -.29, 2.89),
                  (side * (half + .23), -.22, 3.19), (side * (half - .04), -.18, 3.25)],
                  .121, finish="primer", chamfer=0)
    # Opening it by hand: a lever on the right post.
    x = half + 0.10
    kit.plate(rect(0.17, 0.46, 0.05), 0.05, finish="dark", at=(x, -0.17, 1.22), turn=FLAT, wear=0.5)
    kit.lathe([(0, 0), (0.055, 0), (0.055, 0.07), (0, 0.07)], sides=10, finish="steel", at=(x, -0.215, 1.10), turn=FLAT)
    kit.sweep(round_bar(0.026, n=8), [(x, -0.26, 1.09), (x, -0.29, 1.20), (x, -0.29, 1.43)], 0.05, finish="leather", wear=0)


def brow(grow=0.0):
    """The lintel seen from its end, as (into the wall, up)."""
    g = grow
    return outline([(0.085, 3.50), (0.02, 3.06 - g), (-0.21, 3.06 - g), (-0.36 - g, 3.15), (-0.36 - g, 3.25), (-0.19 - g, 3.44 + g),
                    (-0.165 - g, 3.56), (-0.10, 3.63 + g), (0.085, 3.63 + g)], 0.022)


def lintel(kit, half, finish):
    """Housing of the drive. Its front leans back to face whoever walks up, and holds the lamp."""
    x = half + 0.06
    kit.sweep(brow(), [(-x, 0, 0), (x, 0, 0)], finish=finish, chamfer=0, wear=0.6)
    for side in (-1, 1):
        kit.sweep(brow(0.04), [(side * x - 0.07, 0, 0), (side * x + 0.07, 0, 0)], finish=finish, wear=0.8)
    lean = np.degrees(np.arctan2(0.19, 0.17))
    with kit.placed(at=(0, -0.275, 3.345), turn=(lean, 0, 0)):   # X along the lamp, Z out of the leaning face
        long = 0.74 * half
        kit.plate(slot(2 * long + 0.18, 0.095), 0.04, finish="dark", at=(0, 0, -0.012), wear=0.2)
        lens = outline([(-0.055, 0.0), (0.055, 0.0), (0.055, 0.03), (0.03, 0.055), (-0.03, 0.055), (-0.055, 0.03)], 0)
        kit.pivot("door-lamp", (0, 0, 0))
        kit.sweep(lens, [(-long, 0, 0.015), (long, 0, 0.015)], chamfer=0, finish="warm", group="door-lamp", wear=0)
        for side in (-1, 1):   # clamps that hold the lens
            kit.plate(rect(0.09, 0.17, 0), 0.085, edge=0.015, finish="steel", at=(side * long, 0, 0.005))


def sill(kit, half):
    """A worn step with a guide groove for the leaves and a rubber strip in front of it."""
    run = [(-half + 0.005, 0, 0), (half - 0.005, 0, 0)]
    nose = [(-0.36, -0.02), (-0.36, 0.02), (-0.27, 0.06), (0.10, 0.06), (0.10, -0.02)]
    plate = kit.sweep(outline(nose, 0.01), run, finish="steel", chamfer=0, cut=0.75, wear=0.8)
    middle = kit.matrix.translation.x
    surface.tint(plate, 0xE2E6E8, lambda p: np.clip(1.1 - np.abs(p[:, 0] - middle) / 1.5, 0.25, 1))   # polished by feet
    bar(kit, [(-0.10, 0.05), (-0.10, 0.068), (-0.08, 0.08), (0.0, 0.08), (0.02, 0.068), (0.02, 0.05)], run, "rubber")
    bar(kit, box(0.09, 0.36, -0.02, 0.018), [(-half - 0.02, 0, 0), (half + 0.02, 0, 0)], "dark")
    bar(kit, box(0.34, 0.46, -0.02, 0.06), [(-half - 0.02, 0, 0), (half + 0.02, 0, 0)], "steel")


def track(kit, half, finish):
    """Rail, screw, motor and end stops along the top of the wall."""
    end = half / 2 + 0.34 + TRAVEL + WHEEL + 0.14
    kit.sweep(outline([(0.07, 3.50), (0.07, 3.66), (0.09, 3.68), (0.25, 3.68), (0.25, 3.50)], 0), [(-end, 0, 0), (end, 0, 0)], finish=finish, wear=0.3)
    bar(kit, box(RAIL_Y - 0.035, RAIL_Y + 0.035, 3.67, RAIL_Z), [(-end + 0.03, 0, 0), (end - 0.03, 0, 0)], "steel")
    kit.sweep(round_bar(0.03, n=8), [(-end + 0.05, SCREW_Y, SCREW_Z), (end - 0.05, SCREW_Y, SCREW_Z)], chamfer=0, finish="steel", wear=0)
    for side in (-1, 1):
        # End stop: holds the end of the screw, and a rubber buffer for the wheel.
        kit.casting(rect(0.10, 0.34, 0.02), 0.28, draft=2, fillet=0.02, finish=finish, at=(side * (end - 0.05), 0.09, 3.64))
        x, z = side * (end - 0.12), RAIL_Z + WHEEL
        bar(kit, box(RAIL_Y - 0.045, RAIL_Y + 0.045, z - 0.045, z + 0.045), [(x - 0.04, 0, 0), (x + 0.04, 0, 0)], "rubber")
    # Gearbox in the middle, with the motor lying beside it on the lintel.
    kit.casting(rect(0.30, 0.34, 0.05), 0.30, fillet=0.05, finish=finish, at=(0, -0.03, 3.61), wear=0.8)
    motor = [(0, 0), (0.085, 0), (0.085, 0.05), (0.10, 0.07), (0.10, 0.40), (0.07, 0.46), (0, 0.46)]
    kit.lathe(motor, sides=12, r=0, finish="dark", at=(0.13, -0.115, 3.735), turn=(0, 90, 0), wear=0.5)
    kit.plate(rect(0.12, 0.17, 0), 0.07, edge=0, finish="dark", at=(0.40, -0.10, 3.61))


def vestibule(kit, half, height, finish):
    """The short passage behind the door. It sinks into the dark before it ends."""
    near, far = 0.44, 2.60
    with kit.collect() as made:
        floor = kit.sweep(outline(box(near, far, -0.06, 0.0), 0), [(-half - 0.1, 0, 0), (half + 0.1, 0, 0)], finish="primer", chamfer=0, cut=0.5, wear=0)
        for i in range(5):     # treads pressed into the floor plate
            y = near + 0.24 + i * 0.36
            kit.sweep(outline([(y, -0.01), (y + 0.03, 0.035), (y + 0.13, 0.035), (y + 0.16, -0.01)], 0), [(-half + 0.28, 0, 0), (half - 0.28, 0, 0)],
                      finish="steel", chamfer=0, wear=0)
        for side in (-1, 1):
            x = side * (half + 0.02)
            bar(kit, box(min(x, x + side * 0.08), max(x, x + side * 0.08), near - 0.04, far), [(0, 0, -0.05), (0, 0, height)], finish, up=(0, 1, 0))
            for y in (0.62, 1.34, 2.06):
                w = [(x + side * 0.03, -0.02), (x - side * 0.22, -0.02), (x - side * 0.20, 0.10), (x - side * 0.11, 0.34), (x - side * 0.11, height), (x + side * 0.03, height)]
                bar(kit, [(-u, z) for u, z in w], [(0, y, 0), (0, y + 0.15, 0)], finish)   # travelling north, left is west
        bar(kit, box(-half - 0.1, half + 0.1, far - 0.05, far + 0.05), [(0, 0, -0.05), (0, 0, height)], "dark", up=(0, 1, 0))
    front = kit.matrix.translation.y

    def drown(c):
        deep = np.clip((c.p[:, 1] - front - 0.35) / 1.35, 0, 1) ** 0.5
        c.color = surface._mix(c.color, BLACK, 0.45 + 0.545 * deep)
    for piece in made:
        piece.effects.append(drown)
    # A sleeper's light, low on the last frame, where the passenger vault begins.
    at = (-half + 0.17, 2.07, 0.17)
    kit.lathe([(0, 0), (0.065, 0), (0.065, 0.04), (0, 0.04)], sides=8, r=0, finish="dark", at=at, turn=FLAT, wear=0)
    kit.lathe([(0, 0), (0.042, 0), (0.042, 0.05), (0, 0.07)], sides=6, r=0, finish="life", at=at, turn=FLAT, wear=0)


# ------------------------------------------------------------------ what moves

def one_leaf(kit, half, height, finish, group):
    """The left leaf. Drawn from the meeting edge at X 0 outward to -half, facing the room."""
    back = LEAF + 0.06
    skin = 0.11                       # thickness of the panel; its face lies at `face`
    face = back - skin
    low, top = 0.085, height + 0.06
    out, mid = -half - 0.02, 1.36     # the leaf's outer edge, and the height of its middle
    more = dict(group=group, turn=FLAT)
    pull = rect(0.16, 0.44, 0.06, -0.33, 1.16)
    kit.plate(outline([(out, low), (-0.07, low), (-0.07, top), (out, top)], 0.012), skin, edge=0.012, recesses=[(pull, 0.045, 0.01)],
              finish=finish, at=(0, back, 0), wear=0.5, **more)
    kit.plate(rect(0.13, 0.41, 0.05, -0.33, 1.16), 0.02, edge=0, finish="rubber", at=(0, face + 0.05, 0), wear=0, **more)   # where fingers go
    # The stiffening rib. Both leaves together show one long ring, like the rim of a pod.
    reach, wide = 0.92, half - 0.435
    ring = [(-0.098, mid + reach), (-wide, mid + reach), (-wide, mid - reach), (-0.098, mid - reach)]
    kit.sweep(outline([(-0.09, -0.02, 0), (0.09, -0.02, 0), (0.05, 0.05, 0.04), (-0.05, 0.05, 0.04)]), [(x, face, z) for x, z in ring], 0.62,
              chamfer=0, up=(0, -1, 0), finish="enamel", group=group, wear=0)
    # Tinted vertical inspection ports follow the curvature of the rib.
    for scale, offset, depth, stock in ((1, .0, .057, "petrol"), (.77, .036, .045, "rubber"), (.63, .064, .035, "petrol")):
        pane = kit.plate(rect(.425 * scale, .884 * scale, .185 * scale), depth,
                         at=(-.706, face + .012 - offset, 1.497), finish=stock, **more)
        if stock == "petrol":
            shade([pane], (.09, .27, .45) if scale == 1 else (.04, .18, .38))
    kit.plate(rect(.149, .085, .021), .036, at=(-.706, face - .07, 1.65), finish="primer", **more)
    kit.sweep(round_bar(.035, n=8), [(-.4, face + .013, 1.37), (-.4, face - .085, 1.31),
              (-.4, face - .085, 1.02), (-.4, face + .013, .97)], .043, finish="steel", group=group, chamfer=0)
    # Kick plate.
    kick = kit.plate(outline([(out + 0.05, low + 0.02), (-0.098, low + 0.02), (-0.098, 0.40), (out + 0.05, 0.40)], 0.03), 0.035, finish="steel",
                     at=(0, face + 0.012, 0), wear=0.9, **more)
    surface.tint(kick, 0xE2E6E8, lambda p: np.full(len(p), 0.8))


def carriage(kit, x, group, finish, shade_by):
    """Two wheels on a side plate. The plate reaches down behind the rail and carries the leaf."""
    with kit.placed(at=(x, 0, 0)):
        for dx in (-0.34, 0.34):
            tread = [(0, -0.04), (WHEEL, -0.04), (WHEEL, 0.02), (WHEEL + 0.022, 0.03), (WHEEL + 0.022, 0.05), (0.06, 0.035), (0.04, 0.075), (0, 0.075)]
            kit.lathe(tread, sides=14, r=0, finish="steel", at=(dx, RAIL_Y, RAIL_Z + WHEEL), turn=FLAT, group=group, wear=0)
            bar(kit, box(dx - 0.07, dx + 0.07, 0.255, 0.275), [(0, 0, 3.0), (0, 0, 3.80)], "dark", up=(0, 1, 0), group=group)
        side = kit.plate(rect(0.90, 0.20, 0.06), 0.045, edge=0, finish=finish, at=(0, 0.27, RAIL_Z + WHEEL), turn=FLAT, group=group, wear=0)
        # The nut on the screw, bolted over the rail to the side plate.
        nut = kit.casting(rect(0.22, 0.34, 0.02), 0.16, fillet=0.02, finish=finish, at=(0, 0.08, RAIL_Z + 0.025), group=group)
        shade([side, nut], np.array(shade_by) * 0.7)


def teeth(kit, side, height, group):
    """Rubber along the meeting edge, cut into broad teeth that close into those of the other leaf."""
    low, top, deep, n = 0.10, height + 0.04, 0.055, 4
    pitch = (top - low) / n
    edge = [(-deep, low)]
    for i in range(n):
        z = low + i * pitch
        edge += [(-deep, z + 0.22 * pitch), (deep, z + 0.34 * pitch), (deep, z + 0.72 * pitch), (-deep, z + 0.84 * pitch)]
    edge.append((-deep, top))
    line = [(x + side * 0.005, z) for x, z in edge]
    kit.plate(outline(line + [(side * 0.10, top), (side * 0.10, low)], 0), 0.15, edge=0.008, finish="rubber" if side > 0 else "hose", at=(0, LEAF + 0.07, 0), turn=FLAT, group=group, wear=0.4)
