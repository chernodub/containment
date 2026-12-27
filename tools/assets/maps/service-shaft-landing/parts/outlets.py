"""Sectioned relief slots at the foot of the gallery walls."""

from kit.shapes import rect


def build(k):
    # A strip of the tread lifts straight out of its frame. Each of the
    # pins and ribs bites into that plate. Keep every crown below 22 mm.
    # The oil return already occupies the second position on the south.
    for y in (28, 1032):
        for i in range(10):
            if y == 1032 and i == 1:
                continue
            with k.placed(at=((278 + 60*i)/32, -y/32, 0), turn=180 if y == 1032 else 0):
                def bed(finish, x, y, width, depth, top, cut=0):
                    k.plate(rect(width, depth, cut), .053 + top,
                            at=(x, y, -.053), finish=finish, edge=.007, wear=.35)
                bed('grip', 0, 0, 1.48, .614, .0052, .084)
                bed('iron', 0, 0, 1.407, .557, .0105, .054)
                bed('night', 0, 0, 1.119, .403, .0156, .024)
                for j in range(-3, 4):
                    bed('deep' if j % 3 else 'dark', j*.149, 0, .057, .454, .0211)
                for s in (-1, 1):
                    bed('brass' if i in (0, 9) else 'steel', s*.616, -.02, .087, .228, .019)
