"""The interlock's western pawl, one tooth short of releasing the door."""

import math

from kit.fittings import boss, footprint, pad, tube


def build(k):
    with footprint(k, 372, 234, 72, 68):
        # The west post overhangs the pressure grille. A rack bar runs
        # through the painted cheek and engages the wall's spindle.
        pad(k, 'iron', 0, .02, -.084, 2.209, 1.962, .199, .16)
        pad(k, 'jade', .012, .033, .063, 2.132, 1.822, .673, .21)
        pad(k, 'dark', .032, .02, .709, 2.109, 1.76, .13, .164)
        for i in range(3):
            pad(k, 'brass', -.138, -.889, .174+i*.162, 1.373, .206, .112)
        pad(k, 'enamel', .879, .026, .73, .376, 1.987, .57, .111)
        pad(k, 'steel', .543, .685, .817, 1.657, .236, .256)
        with k.placed(at=(-.334, -.039, 0)):
            # Saw teeth lean into the load, leaving a notch for the locking dog.
            points = []
            for i in range(12):
                for f, r in ((0, .696), (.67, .712), (.71, .596)):
                    a = (i+f)*math.tau/12
                    points.append((r*math.cos(a), r*math.sin(a)))
            k.plate(points, .297, r=0, edge=.013, finish='brass', at=(0, 0, .805), wear=.91)
            boss(k, 'jade', 0, 0, 1.114, .45, .141, 16)
            boss(k, 'steel', 0, 0, 1.21, .258, .183, 12)
            boss(k, 'oxblood', 0, 0, 1.309, .14, .086, 6)
        boss(k, 'iron', .473, -.573, 1.063, .202, .542)
        pad(k, 'ochre', .346, -.426, 1.012, .792, .206, .169, .043, turn=-42)
        boss(k, 'brass', .473, -.573, 1.366, .147, .106, 6)
        tube(k, 'steel', .061, [(.473, -.573, 1.335), (.645, .106, 1.484),
                                (.883, .124, 1.484), (.883, .126, 1.243)], .12)
