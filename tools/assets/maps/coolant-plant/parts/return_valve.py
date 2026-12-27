"""West outfall. A second heart has been spliced in downstream of the shutoff."""

import math

from kit import shapes
from kit.fittings import boss, footprint, pad, tube


def build(k):
    with footprint(k, 278, 536, 64, 136):
        # The dry inspection edge, then the two straps carrying the main.
        pad(k, 'deep', -.021, 0, -.065, 1.916, 4.141, .202, .136)
        for y in (-1.346, .962):
            pad(k, 'iron', 0, y, .115, 1.704, .422, .414, .046)
            for x in (-.717, .717):
                boss(k, 'brass', x, y, .547, .08, .086, 6)
        tube(k, 'copper', .286, [(-.191, 1.758, .067), (-.191, 1.758, .741),
                                 (-.191, -1.519, .741), (.351, -1.847, .741),
                                 (.648, -1.847, .08)], .32, 12)
        for y in (.89, -.54, -1.418):
            boss(k, 'steel', -.191, y, .741, .36, .12, 12, (90, 0, 0))
        # Folded brass hand wheel, deliberately off centre, still usable.
        with k.placed(at=(-.192, .284, 0)):
            k.lathe([(0, .508), (.404, .508), (.50, .797), (.383, 1.092),
                     (.276, 1.131), (.276, 1.247), (0, 1.247)], 14, finish='sea')
            boss(k, 'steel', 0, 0, 1.32, .15, .34)
            k.lathe([(.552, 1.389), (.674, 1.389), (.674, 1.512), (.552, 1.512)],
                    18, finish='hot', wear=.8)
            for i in range(3):
                a = math.tau*i/3+.128
                tube(k, 'ochre', .064, [(0, 0, 1.431),
                                       (.59*math.sin(a), .59*math.cos(a), 1.453)])
            boss(k, 'dark', 0, 0, 1.505, .146, .124, 6)
        # Ribbed return descends into the open basin on the wet side.
        tube(k, 'graft', .171, [(-.17, -.791, .776), (.48, -.792, 1.015),
                                (.671, -.36, .853), (.67, .625, .887),
                                (.812, 1.181, .502), (1.226, 1.362, .233),
                                (1.295, 1.48, -.763)], .283, 10)
        for i in range(5):
            y = -.249+.224*i
            boss(k, 'skin' if i % 2 else 'suture', .671, y, .874, .203, .092,
                 10, (90, 0, 0))
        # A weighted strainer keeps the return under the surface at -2.4.
        # The wet length belongs to the lining and cannot catch falling bodies.
        pickup = [(1.295, 1.48, -.68), (1.328, 1.498, -1.29),
                  (1.525, 1.61, -1.832), (1.49, 1.6, -2.68)]
        k.add(shapes.sweep(shapes.round_bar(.16, n=10), pickup, bend=.24, chamfer=0),
              'graft', group='lining')
        for x, y, z, finish in [(1.295, 1.48, -.71, 'steel'), (1.51, 1.6, -2.14, 'brass')]:
            k.lathe([(0, -.12), (.21, -.12), (.244, -.089), (.244, .082), (.214, .116),
                     (0, .116)], 12, finish=finish, at=(x, y, z), group='lining')
        pad(k, 'tape', -.687, -1.322, .492, .113, .505, .103, turn=8)
