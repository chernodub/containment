"""The relief loop left on the rack. One fibre still runs out to navigation."""

import math

from kit.shapes import round_bar
from kit.fittings import boss, footprint, pad, tube


def build(k):
    with footprint(k, 636, 760, 122, 66):
        # The loom is wound in a figure of eight to stop the core from twisting.
        for x in (-1.47, 1.47):
            pad(k, 'iron', x, 0, -.036, .416, 1.961, .184, .082)
            pad(k, 'slate', x, 0, .09, .223, 1.448, .78)
        pad(k, 'cold', 0, .02, .759, 3.762, 1.831, .242, .171)
        pad(k, 'pad', 0, .02, .962, 3.604, 1.674, .081, .179)
        for x in (-.936, .936):
            boss(k, 'enamel', x, .029, 1.211, .362, .415, 14)
            boss(k, 'pearl', x, .029, 1.442, .448, .109, 16)
            boss(k, 'dark', x, .029, 1.486, .196, .093, 8)
            pad(k, 'steel', x, .029, 1.51, .277, .068, .092)
        for step, colour in enumerate(('rubber', 'brass', 'bus')):
            # The two passes rise over one another at the crossover.
            path = []
            for n in range(41):
                a = math.tau*n/40
                path.append(((1.426 + step*.09)*math.sin(a),
                             .03+(.546 + step*.07)*math.sin(2*a),
                             1.152 + .096*math.cos(a) + step*.057))
            k.sweep(round_bar(.064, n=7),
                    path[:-1], closed=True, finish=colour, chamfer=0)
        # One lead still enters the live bank. The abandoned end sits in
        # an empty connector shell on the front edge.
        tube(k, 'bus', .061, [(1.442, .469, 1.24), (1.69, .531, 1.24),
                              (1.902, .533, .713), (2.182, .533, .604)], .136)
        tube(k, 'rubber', .057, [(-1.133, -.361, 1.10), (-.886, -.734, 1.16),
                                 (-.523, -.912, 1.048), (-.088, -.912, 1.027)], .156)
        pad(k, 'iron', -.074, -.864, .784, .476, .286, .31, .038)
        pad(k, 'pearl', .084, -.891, 1.063, .105, .179, .092)
