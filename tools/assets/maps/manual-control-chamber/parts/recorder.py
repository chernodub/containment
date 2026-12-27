"""A magnetic log recorder on the return of the key desk. The phone is off its hook."""

from math import cos, radians, sin
from kit.fittings import boss, footprint, pad, tube
from kit.shapes import circle


def reel(k, y, radius, turn, name):
    k.pivot(name, (.242, y, .857))
    with k.placed(at=(.242, y, .857), turn=turn):
        boss(k, 'brass', 0, 0, .071, .434, .066, 24)
        boss(k, 'rubber', 0, 0, .15, radius, .156, 24)
        # Spokes are real cutouts. The fuller drum shows the tape behind all six.
        holes = [circle(.091, n=8, x=.265*cos(radians(a)), y=.265*sin(radians(a)))
                 for a in range(0, 360, 60)]
        k.plate(circle(.431, n=24), .055, holes=holes, at=(0, 0, .201),
                edge=.008, finish='mica', wear=.33, group=name)
        # One short timing mark between the first two holes.
        with k.placed(turn=30):
            k.plate([(.282,-.023), (.414,-.023), (.414,.023), (.282,.023)],
                    .024, at=(0, 0, .246), edge=.004, finish='grip', group=name)
        boss(k, 'steel', 0, 0, .194, .135, .23, 12)
        boss(k, 'dark', 0, 0, .307, .073, .082, 6)


def build(k):
    with footprint(k, 266, 380, 62, 90):
        pad(k, 'rubber', 0, 0, -.055, 1.893, 2.826, .183, .134)
        pad(k, 'jade', 0, .011, .091, 1.807, 2.758, .58, .198)
        pad(k, 'brass', 0, .006, .646, 1.876, 2.786, .071, .132)
        pad(k, 'patina', 0, 0, .693, 1.868, 2.749, .118, .13)
        pad(k, 'boot', .237, .246, .77, 1.236, 2.112, .14, .143)
        reel(k, .766, .38, 17, 'supply-reel')
        reel(k, -.25, .234, 48, 'takeup-reel')
        pad(k, 'steel', .697, .129, .887, .223, .318, .157, .044)
        tube(k, 'copper', .02, [(.308, 1.11, 1.002), (.618, .837, 1.002),
                                (.637, .095, 1.002), (.475, -.339, 1.002),
                                (.286, -.448, 1.002)], .181, 6)
        for i in range(5):
            pad(k, 'ochre' if i == 4 else 'mica', -.135+i*.194, -1.062,
                .793, .151, .316, .107 if i == 2 else .158, .018)
        # Crooked handset on the cable return. One cradle tine is exposed.
        for y in (-.445, .796):
            pad(k, 'iron', -.618, y, .779, .438, .295, .162, .064)
            pad(k, 'boot', -.764, y, .877, .094, .231, .193, .033)
        with k.placed(at=(-.574, .087, 0), turn=-10):
            for y in (-.586, .586):
                boss(k, 'rubber', 0, y, .945, .223, .114, 14)
                boss(k, 'ochre', 0, y, 1.025, .201, .166, 14)
            tube(k, 'ochre', .109, [(0, -.594, 1.03), (0, -.436, 1.214),
                                    (0, .436, 1.214), (0, .594, 1.03)], .143)
        tube(k, 'rubber', .033, [(-.677, -.619, .945), (-.792, -1.186, .912),
                                 (-.369, -1.254, .856), (-.413, -.723, .822),
                                 (-.527, -.775, .778)], .105)
