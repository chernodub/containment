"""A removable induction shoe. The rail and the inspection ports pass below it."""

from kit.fittings import boss, footprint, pad, tube
from kit.shapes import outline, rect


def build(k):
    with footprint(k, 534, 254, 84, 76):
        # Both feet are on the outside land. The tips cantilever over the lip.
        pad(k, 'indigo', 0, .888, -.061, 2.513, .577, .613, .106)
        pad(k, 'race', 0, .864, .494, 2.595, .631, .313, .103)
        for s in (-1, 1):
            with k.placed(at=(s*.894, 0, 0)):
                pad(k, 'shell', 0, -.046, .236, .739, 2.233, .538, .156)
                pad(k, 'porcelain', 0, -.067, .717, .789, 2.20, .195, .137)
                pad(k, 'violet', 0, -.687, .881, .634, .788, .124, .102)
                pad(k, 'indigo', 0, -.683, .957, .484, .53, .079, .091)
                for y in (-.857, -.691, -.525):
                    k.plate(rect(.36, .061, .016), .053, at=(0, y, 1.002),
                            finish='intake', group='flux-1', edge=.008)
                for y in (-.036, .827):
                    boss(k, 'steel', 0, y, .921, .167, .089)
                    boss(k, 'brass', 0, y, .983, .1, .085, 6)
                # The outer fingers shelter two copper braid returns.
                x = -.436*s
                tube(k, 'conductor', .071, [(x, -.701, .49), (x, -.701, .802),
                                            (x, .361, .802), (x, .658, .626)], .13)
        pad(k, 'night', 0, .019, .371, 1.428, 1.39, .313, .117)
        shoe = [(-.573, .968), (.573, .968), (.563, .233), (.37, -.054),
                (.277, -.924), (0, -1.133), (-.277, -.924), (-.37, -.054), (-.563, .233)]
        k.plate(outline(shoe, .07), .441, at=(0, 0, .654), edge=.041, finish='lilac')
        boss(k, 'indigo', 0, .408, 1.061, .45, .186, 24)
        boss(k, 'alloy', 0, .408, 1.147, .391, .089, 24)
        boss(k, 'violet', 0, .408, 1.194, .296, .112, 18)
        k.drum(.22, .095, n=18, at=(0, .408, 1.241), finish='plasma', group='flux-0')
        pad(k, 'shell', 0, -.477, 1.051, .351, .863, .095, .077)
        k.plate(rect(.119, .661, .052), .064, at=(0, -.477, 1.116),
                edge=.011, finish='intake', group='flux-1')
