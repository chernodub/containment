"""The last few shells in the indexing wheel have yet to enter the press."""

import math

from kit.fittings import boss, footprint, pad, tube


def build(k):
    with footprint(k, 954, 264, 76, 88):
        # Triangular web supporting the flywheel and its knee lever.
        pad(k, 'gunmetal', 0, 0, -.048, 2.286, 2.63, .224, .226)
        for side in (-1, 1):
            x = .832*side
            pad(k, 'alloy', x, -.07, .11, .234, 2.31, .288)
            tube(k, 'ochre', .16, [(x, -.93, .32), (x, .21, .886), (x, .99, .27)], .13)
        pad(k, 'pearl', 0, .104, .785, 2.218, 2.212, .20, .216)
        boss(k, 'blued', 0, .105, 1.036, .964, .199, 20)
        boss(k, 'steel', 0, .105, 1.239, .325, .28, 12)
        boss(k, 'dark', 0, .105, 1.388, .168, .098, 6)
        # Empty positions lead to the neighbouring loading throat. The
        # cartridge bases, primer and the split mahogany guides face up.
        for i in range(10):
            a = math.tau*i/10
            x, y = .664*math.cos(a), .105+.664*math.sin(a)
            with k.placed(at=(x, y, 0), turn=i*36):
                pad(k, 'russet', 0, .169, 1.081, .489, .091, .175, .022)
                if i not in (4, 5, 6):
                    boss(k, 'brass', 0, 0, 1.282, .135, .37)
                    boss(k, 'burnish', 0, 0, 1.472, .085, .047, 8)
        pad(k, 'ochre', -1.137, .11, 1.064, .861, .37, .231, .052)
        pad(k, 'dark', -1.164, .11, 1.247, .799, .22, .094)
        tube(k, 'steel', .066, [(.81, -.87, .87), (.945, -1.072, 1.176),
                                (.427, -1.19, 1.342), (-.2, -1.19, 1.342)], .13)
        boss(k, 'hide', -.076, -1.19, 1.342, .101, .507, 10, (0, 90, 0))
