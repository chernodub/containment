"""A twelve-stop interlock. One tooth passes the follower per second held."""

import math

from kit.fittings import boss, footprint, pad, tube
from kit.shapes import circle, rect


def escapement(k):
    # Radii along a 30 degree tooth. The profile follows the inner envelope
    # of the 68 mm roller as the 486 mm arm lifts from 5 to 19 degrees,
    # then drops into the next stop. See the matching sweep in the scene.
    radii = (.593, .595, .601, .611, .625, .642, .662, .682,
             .698, .695, .669, .645, .625, .609, .599, .594)
    teeth = []
    for i, radius in enumerate(radii * 12):
        a = i * math.tau / (12 * len(radii))
        teeth.append((radius * math.cos(a), radius * math.sin(a)))

    with k.placed(at=(-.334, -.039, 0)):
        k.pivot('hold-wheel', (0, 0, .805))
        # The fixed seat casts the contact shadow under the moving rim.
        boss(k, 'dark', 0, 0, .851, .582, .176, 26)
        vents = [circle(.048, .526 * math.cos(a), .526 * math.sin(a), n=8)
                 for a in (i * math.tau / 12 for i in range(12))]
        k.plate(teeth, .297, holes=vents, r=0, edge=.007, finish='brass',
                at=(0, 0, .805), wear=.91, group='hold-wheel')
        boss(k, 'jade', 0, 0, 1.114, .45, .141, 24)
        k.plate(rect(.237, .145, .032, x=-.397), .072, at=(0, 0, 1.154),
                finish='steel', group='hold-wheel')
        boss(k, 'steel', 0, 0, 1.21, .258, .183, 12)
        boss(k, 'oxblood', 0, 0, 1.309, .14, .086, 6)

    # The arm rides above the wheel. Only its little red roller enters
    # the tooth valley. Leave the post, bearing cap and return spring fixed.
    boss(k, 'iron', .473, -.573, 1.063, .202, .542)
    k.pivot('hold-pawl', (.473, -.573, 1.155))
    with k.placed(at=(.473, -.573, 0), turn=5):
        k.plate(rect(.694, .187, .083, x=-.226), .164, at=(0, 0, 1.116),
                edge=.013, finish='ochre', group='hold-pawl')
        k.lathe([(0, 0), (.068, 0), (.068, .339), (.05, .353), (0, .353)],
                12, at=(-.486, 0, .964), finish='oxblood', group='hold-pawl')
    boss(k, 'brass', .473, -.573, 1.366, .147, .106, 6)
    tube(k, 'steel', .061, [(.473, -.573, 1.335), (.645, .106, 1.484),
                            (.883, .124, 1.484), (.883, .126, 1.243)], .12)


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
        escapement(k)
