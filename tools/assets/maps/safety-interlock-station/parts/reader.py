"""Sealed event recorder, seen across the south door. Local +Y faces the shelter."""

from math import cos, sin, tau
from kit.shapes import _extrude_x, arc, circle, plate, rect

# The flat bed is the datum for the lower tangent of the feed roller.
BED = 1.55
WEB = 1.04
EYE, CRADLE = -.534, .288


def box(k, mat, x, y, w, d, z, top, radius=.035, **kwargs):
    k.plate(rect(w, d, radius), top-z, finish=mat, at=(x, y, z), **kwargs)


def shaft(k, mat, x, y, z, radius, length, n=20):
    k.drum(radius, length, n=n, finish=mat, at=(x, y, z), turn=(90, 0, 0))


def section(k, mat, profile, width=WEB, y=0, edge=.003):
    k.plate(profile, width, at=(0, y+width/2, 0), turn=(90, 0, 0),
            r=0, finish=mat, edge=edge)


def chassis(k):
    # Slope the rear apron down into the low cut with no pocket to catch a body.
    box(k, 'rubber', 1.5625, .78125, 6.625, 3.6875, -.11, .26, .135)
    box(k, 'slate', 1.5625, .78125, 6.59, 3.65, .21, .38, .11, wear=.72)
    k.add(_extrude_x([(-.708, .33), (2.59, .33), (.99, 1.12), (-.708, 1.12)], 4.24),
          finish='jade', at=(.49, 0, 0))
    box(k, 'dark', .49, -.02, 4.29, 1.98, 1.05, 1.185, .083, wear=.78)
    box(k, 'enamel', .47, -.02, 4.18, 1.90, 1.14, 1.247, .08, wear=.9)
    # The rear of the die casting is a continuous slope up to the
    # bearing. A flat ledge below the linkage would trap small bodies.
    k.add(_extrude_x([(.935, .326), (2.582, .326), (1.504, 1.593), (.935, 1.593)], 3.998),
          finish='jade', at=(.484, 0, 0))
    box(k, 'iron', .484, 1.236, 3.921, .455, 1.512, 1.632, .044, wear=.81)
    box(k, 'iron', -.02, -.026, 2.13, 1.256, 1.2, 1.36, .061)
    box(k, 'rubber', -.04, 0, 2.05, 1.162, 1.32, 1.524)
    box(k, 'dark', -.04, 0, 2.012, 1.096, 1.496, BED+.01)


def winder(k):
    # The casting is set back at knee height. The web feed and the ink
    # cassette share a ratchet; the bronze wheels mesh behind the ribbon.
    with k.placed(at=(0, -.686, .746), turn=(90, 0, 0)):
        box(k, 'rubber', .456, 0, 4.029, .704, -.075, .085, .092)
        box(k, 'night', .435, 0, 3.891, .623, .054, .112, .076)
        for x in (-1.502, 2.45):
            box(k, 'enamel', x, .026, .18, .77, -.103, .328)
            for y in (-.22,.241):
                k.drum(.055, .077, n=6, finish='brass', at=(x, y, .328))
        for x in (-.993,.223):
            k.drum(.249, .18, at=(x,0,.171), finish='ink', n=18)
            k.plate(circle(.226,n=16), .093, holes=[circle(.144,n=16)],
                    at=(x,0,.218), finish='copper')
            k.drum(.107, .185, at=(x,0,.273), finish='steel', n=8)
        # One continuous dark carmine ribbon; the lower return is in shade.
        for y in (-.231,.231):
            box(k, 'ribbon' if y > 0 else 'ink', -.39, y, 1.275, .052, .114, .271, .009)
        for i in range(5):
            box(k, 'brass', -.69+.154*i, -.05, .061, .191, .061, .236, .008)
        for x, y, r, count in ((.762, -.034, .238, 14), (1.216,.066,.181,11), (1.688,0,.253,15)):
            teeth = []
            for j in range(count*4):
                a = tau*j/(count*4)
                radius = r+(.038 if j%4 in (1,2) else 0)
                teeth.append((x+radius*cos(a), y+radius*sin(a)))
            k.plate(teeth, .119, at=(0,0,.097), r=0, edge=.007, finish='brass')
            k.drum(r*.695, .074, n=14, at=(x,y,.231), finish='dark')
            k.drum(.081, .148, n=6, at=(x,y,.253), finish='steel')
        box(k, 'jade', 2.156, .006, .311, .586, -.052, .238)
        box(k, 'brass', 2.158, .07, .164, .401, .211, .294)
        k.drum(.122, .138, n=10, at=(2.169,-.104,.294), finish='oxblood')
        # Braced lip and lock wire from the inspection seal.
        box(k, 'iron', .446, -.335, 3.945, .094, -.052, .345)
        k.pipe([(2.17,-.116,.342),(2.018,-.22,.33),(1.975,-.322,.29)],
               .019, bend=.065, ends=(None,None), n=6, finish='brass')
    # The upper run reaches the striking shoe behind the two impressions.
    shaft(k, 'copper', 1.788, -.811, 1.986, .103, .332, 10)
    box(k, 'dark', 1.785, -.917, .258, .169, 1.213, 2.057)
    shaft(k, 'brass', 1.788, -.992, 1.986, .165, .132, 10)
    shaft(k, 'iron', 1.788, -1.051, 1.986, .086, .11, 6)
    box(k, 'ribbon', .755, .273, .158, 1.139, 1.655, 1.717)
    shaft(k, 'iron', .765, -.302, 1.696, .08, .206, 12)
    box(k, 'copper', .759, -.582, .091, .518, 1.65, 1.727, .012)
    shaft(k, 'brass', .766, -.827, 1.68, .122, .18, 12)
    box(k, 'oxblood', .769, -.842, .177, .133, 1.169, 1.681)
    # Interleaved edges of paper stock between the dark cheeks.
    for y in (-.466, .46):
        shaft(k, 'paper', 1.79, y, 1.99, .649, .076, 36)
    for r in (.473, .532):
        k.plate(circle(r, n=32), .037, holes=[circle(r-.019,n=32)],
                at=(1.79,-.726,1.99), turn=(90,0,0), edge=.004, finish='brass')
    with k.placed(at=(1.79,-.716,1.99), turn=(90,0,0)):
        for i in range(10):
            with k.placed(turn=i*36+8):
                box(k, 'brass', .566, 0, .068, .034, -.042, .056, .005)


def spindle(k):
    # A cantilevered shaft keys into the motor behind the spool. Its front
    # bearing is open to the operator so the stock can be changed.
    x, z = 1.79, 1.99
    section(k, 'hull', [(1.26, 1.2), (2.43, 1.2), (2.23, 2.11),
                        (1.97, 2.35), (1.56, 2.35), (1.36, 2.12)], .32, .78)
    shaft(k, 'iron', x, .78, z, .29, .45)
    shaft(k, 'pad', x, .01, z, .599, 1.23, 40)
    shaft(k, 'stock', x, 0, z, .636, WEB, 56)
    # Dark cheeks, polished rims, inner winding and a keyed bronze nut.
    for side in (-1, 1):
        shaft(k, 'dark', x, side*.588, z, .713, .102, 40)
        shaft(k, 'iron', x, side*.643, z, .697, .042, 40)
        shaft(k, 'rubber', x, side*.66, z, .646, .068, 40)
    with k.placed(at=(x, -.677, z), turn=(90, 0, 0)):
        k.plate(circle(.58, n=40), .064, finish='hull', edge=.017,
                holes=[circle(.112, .397*cos(a*tau/3), .397*sin(a*tau/3), 14) for a in range(3)])
        k.plate(circle(.219), .104, at=(0, 0, .036), finish='brass', wear=.93)
        k.plate(circle(.144, n=8), .105, at=(0, 0, .10), finish='dark')
        k.plate(rect(.17, .058), .057, at=(0, 0, .18), finish='steel')
    # The upper roller presses the web onto the anvil. The left barrel
    # turns it into the tray. Both axles pass through the side cheeks.
    for x, z, radius in ((1., 1.73, .164), (-1.02, 1.41, .15)):
        shaft(k, 'iron', x, 0, z, radius, 1.135)
        shaft(k, 'steel', x, 0, z, .069, 1.53)
        for side in (-1, 1):
            box(k, 'jade', x, side*.624, .252, .146, 1.205, z+.04)
            shaft(k, 'brass', x, side*.67, z, .129, .105)
            shaft(k, 'dark', x, side*.733, z, .065, .077, 8)


def record(k):
    # Stock leaves the spool at its west tangent and wraps under the nip.
    # Nest the straight length into both returns just inside the tangent.
    section(k, 'paper', [(1.166, 2.003), (1.154, 1.94)]
            + arc(1., 1.73, .154, 0, -102, 12)
            + arc(1., 1.73, .18, -102, 0, 12)
            + [(1.18, 1.94), (1.192, 2.003)])
    holes = [circle(.032, -.94+i*.144, side*.433, 8)
             for i in range(14) for side in (-1, 1)]
    k.plate(rect(2.025, WEB, 0, x=-.01), .026, holes=holes,
            edge=.002, finish='paper', at=(0, 0, BED))
    # Fan-fold into the low bin. Each return is joined at the crease.
    box(k, 'rubber', -1.383, 0, .499, 1.267, 1.203, 1.274)
    box(k, 'brass', -1.586, 0, .088, 1.253, 1.25, 1.38)
    for side in (-1, 1):
        box(k, 'iron', -1.355, side*.585, .484, .087, 1.25, 1.337)
    section(k, 'paper', arc(-1.02, 1.41, .166, 78, 162, 9)
            + [(-1.495, 1.396), (-1.489, 1.37)]
            + arc(-1.02, 1.41, .14, 162, 78, 9))
    section(k, 'stock', [(-1.515, 1.26), (-1.196, 1.26), (-1.196, 1.298),
                          (-1.39, 1.307), (-1.197, 1.328), (-1.197, 1.353),
                          (-1.501, 1.395), (-1.501, 1.366), (-1.275, 1.343),
                          (-1.514, 1.331), (-1.514, 1.302), (-1.328, 1.289),
                          (-1.515, 1.284)], edge=.002)
    # Two struck impressions, in feed order. The first is a lens in its
    # octagonal shutter, the second is a split recovery cradle.
    with k.placed(at=(EYE, 0, 1.564)):
        k.plate(circle(.262, n=8), .029, holes=[(0, 0, .168)], finish='ink')
        k.plate(circle(.119, n=12), .032, finish='oxblood')
        k.plate(circle(.072, n=12), .034, at=(-.013, .013, .014), finish='sodium')
    # Awakening bay's shoulder, foot and left hinge. Leave the stock bare
    # inside the struck outline and in the gap between the lid and the well.
    with k.placed(at=(CRADLE+.046, 0, 1.564)):
        def mirrored(half):
            return half + [(-x, y) for x, y in half[-2:0:-1]]

        shell = mirrored([(0, .335), (.107, .3), (.167, .211), (.165, .093),
                          (.14, -.04), (.128, -.196), (.092, -.285), (0, -.335)])
        well = mirrored([(0, .243), (.054, .219), (.059, .143), (.104, .095),
                         (.08, -.043), (.059, -.179), (0, -.235)])
        k.plate(shell, .031, holes=[well], finish='ink', edge=.004)
        with k.placed(at=(-.328, .016, 0), turn=12):
            k.plate([(x*.485, y*.924) for x, y in shell], .031, finish='ink')
        for y in (-.162, -.01):
            k.plate(rect(.184, .045, .007), .019, at=(-.185, y, .002), finish='ink')
    # Brass side combs enter the carrier, clear of the perforations.
    for side in (-1, 1):
        box(k, 'brass', -.118, side*.555, 1.61, .075, 1.484, 1.601, wear=.98)
        for x in (-.845, -.172, .604):
            box(k, 'iron', x, side*.555, .075, .132, 1.534, 1.638)


def tabs(k):
    box(k, 'jade', -.095, -.78, 1.58, .387, 1.214, 1.536, .035)
    box(k, 'rubber', -.095, -.78, 1.496, .344, 1.508, 1.556, .03)
    for x in (EYE, CRADLE):
        # Same 100 mm inspection tape and 55 mm return as the gallery jacks.
        strip = plate([(-.35, -.010), (-.084, -.010), (-.084, .006),
                       (-.340, .006), (-.296, .039), (-.2996, .0438),
                       (-.3436, .0108), (-.35, .005)], .100, edge=.0007)
        for v in strip.verts:
            if v[1] > .03:
                v[:2] += (v[2] - .05) * .16 * .8, (v[2] - .05) * .16 * .6
        with k.placed(at=(x, -.562, 1.556), turn=0 if x == EYE else -9):
            k.add(strip, at=(-.05, 0, 0), turn=(90, 0, 90), finish='tape')


def die_and_lamp(k):
    # Single stopped lever drives the relieved shoe down onto the fixed bed.
    box(k, 'dark', .772, .774, .365, .313, 1.191, 2.062)
    box(k, 'brass', .766, .337, .223, 1.014, 1.937, 2.09)
    box(k, 'iron', .756, 0, .148, .29, 1.798, 1.99)
    box(k, 'dark', .756, 0, .226, .628, 1.748, 1.85)
    box(k, 'copper', .756, 0, .172, .535, 1.693, 1.786)
    shaft(k, 'steel', .781, .725, 1.978, .109, .51)
    k.pipe([(.816, .92, 1.987), (1.014, .979, 2.387), (1.12, .985, 2.387)],
           .042, ends=(None, None), bend=.039, finish='steel')
    k.drum(.072, .284, at=(1.148, .985, 2.387), turn=(0, 90, 0), finish='oxblood')

    # The shade is carried from the back of the casting. Its lit underside
    # points at the two impressions and stays north of the operator's view.
    box(k, 'dark', -1.089, .806, .245, .296, 1.186, 1.42)
    k.pipe([(-1.09, .806, 1.385), (-1.09, .806, 2.46), (-.81, .806, 2.46)],
           .068, bend=.15, ends=(None, None), finish='brass')
    with k.placed(at=(-.301, .78, 2.441), turn=(-22, 0, 0)):
        box(k, 'enamel', 0, 0, 1.38, .36, -.058, .125, .095, wear=.8)
        box(k, 'brass', 0, -.01, 1.421, .393, -.09, -.016, .09)
        box(k, 'lamp', 0, -.066, 1.274, .339, -.148, -.066, .062, group='inspection')


def build(kit):
    with kit.placed(at=(812/32, -654/32, 0)):
        chassis(kit)
        spindle(kit)
        winder(kit)
        record(kit)
        tabs(kit)
        die_and_lamp(kit)
