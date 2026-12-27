"""Small parts for the map workshops. All dimensions below are in metres."""

from .shapes import rect, round_bar


def footprint(kit, x, y, width, depth):
    """Work at the centre of one plan rectangle. Local +Y still points north."""
    return kit.placed(at=((x + width / 2) / 32, -(y + depth / 2) / 32, 0))


def pad(kit, finish, x, y, z, width, depth, height, corner=0, turn=0, wear=.4):
    """Machined plate standing on z. Leave small lugs square, bevel the top."""
    return kit.plate(rect(width, depth, corner), height, finish=finish, at=(x, y, z),
                     edge=min(.018, height * .21, width * .09, depth * .09), wear=wear, turn=turn)


def boss(kit, finish, x, y, z, radius, length, n=10, turn=0):
    """Short pin or boss, centred on its axis. Keep the end faces flat."""
    return kit.lathe([(0, -length/2), (radius, -length/2), (radius, length/2), (0, length/2)],
                     n, r=0, at=(x, y, z), turn=turn, finish=finish)


def tube(kit, finish, radius, path, bend=0, sides=8):
    """A closed tube. Socket both ends into the parts it connects."""
    return kit.sweep(round_bar(radius, n=sides), path, bend, chamfer=0, finish=finish)
