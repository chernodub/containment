"""The northern carriage feeds two rails through the cracked porcelain saddles."""

from kit.fittings import boss, footprint, pad, tube
from kit.shapes import rect


def build(k):
    with footprint(k, 716, 236, 108, 76):
        pad(k, 'graphite', -.053, .007, -.081, 3.385, 2.315, .344, .184)
        pad(k, 'blued', -.019, .008, .238, 3.291, 2.272, .219, .163)
        pad(k, 'night', 0, 0, .422, 3.181, 2.045, .12, .15)
        for i in (-1, 1):
            # Two copper straps climb out of the drive casting, cross the
            # insulators and return below deck before the second pipe trench.
            y = .538*i
            for x in (-.707, .795):
                boss(k, 'grate', x, y, .565, .457, .125, 12)
                boss(k, 'copper', x, y, .827, .218, .616)
                for j in range(3):
                    k.drum(.35, .117, n=14, at=(x, y, .666+j*.171),
                           group='reflect', finish='ceramic')
                boss(k, 'oxide', x, y, 1.12, .358, .17, 12)
                pad(k, 'copper', x, y, 1.147, .421, .78, .235, .053)
            for s in (-1, 1):
                z = y+s*.126
                tube(k, 'copper', .117, [(-1.772, z, .849), (-1.453, z, .849),
                                         (-1.137, z, 1.266), (1.378, z, 1.266),
                                         (1.378, z, .412)], .22, 10)
            k.plate(rect(1.635, .097, .037), .098, at=(.025, y, 1.249),
                    group='seam', finish='hot', edge=.008)
            for x in (-.707, .795):
                pad(k, 'brass', x, y, 1.345, .266, .727, .114, .024)
                for d in (-.262, .262):
                    boss(k, 'graphite', x, y+d, 1.449, .073, .107, 6)
            pad(k, 'iron', 1.35, y, .487, .459, .698, .258, .047)
            pad(k, 'violet', -1.544, y, .413, .419, .877, .621, .057)
        # Shield between the bars. The insulating edge follows the same
        # thermal front as the porcelain already visible inside the bore.
        k.plate(rect(2.824, .177, .038), .924, at=(-.025, 0, .48),
                edge=.031, finish='porcelain', group='reflect')
        pad(k, 'blued', -.025, 0, 1.364, 2.243, .197, .102, .042)
