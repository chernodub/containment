"""Pressure cell. All dimensions below are metres about the cover centre."""

from kit import surface
from kit.shapes import circle, rect, slot


def rig(k):
    def stock(x, y, w, d, z, t, finish, r=0):
        k.plate(rect(w, d, r), t, at=(x, y, z), finish=finish, edge=.007 if r else 0)

    # Parallel ways in the spill pan. The stationary rack drives a leadscrew
    # into the traveller. Its two bronze gibs straddle the lower way.
    for y in (-.64, .64):
        stock(0, y, 9.91, .34, .032, .046, 'pad', .08)
        stock(0, y, 9.72, .184, .061, .082, 'iron')
        stock(0, y, 9.55, .094, .118, .047, 'steel')
        for x in (-4.65, 4.65):
            stock(x, y, .26, .396, .059, .19, 'slate', .04)
            stock(x, y, .12, .23, .22, .062, 'brass')
    for s in (-1, 1):
        stock(s*4.82, 0, .35, 1.94, .031, .142, 'enamel', .08)
        stock(s*4.87, 0, .15, .81, .131, .124, 'cold', .036)
        stock(s*4.51, 0, .49, .49, .042, .27, 'iron', .08)
        k.drum(.171, .26, n=12, at=(s*4.30, 0, .208), turn=(0,90,0), finish='brass')
    k.drum(.069, 8.44, n=10, at=(0, 0, .183), turn=(0,90,0), finish='steel')
    for x in (-3.82, 3.78):
        k.drum(.109, .50, .026, .063, 10, at=(x, 0, .183), turn=(0,90,0), finish='dark')

    # A half-closed testing jaw, pale sample still held on the irregular
    # backing plate. Keep even the lock handle well below the sightline.
    with k.placed(at=(1.68, 0, 0)):
        for y in (-.64, .64):
            stock(0, y, 1.75, .43, .092, .139, 'dark', .07)
            for x in (-.64, .64):
                stock(x, y, .28, .46, .107, .18, 'brass', .042)
        k.plate([(-.83,-.47),(-.58,-.74),(.49,-.74),(.84,-.36),(.84,.41),
                 (.58,.72),(-.7,.72),(-.83,.56)], .133, at=(0,0,.201), finish='pearl')
        stock(0, 0, 1.36, .86, .299, .074, 'enamel', .12)
        k.plate(slot(1.05,.32), .083, at=(-.084,0,.332), finish='pad')
        k.plate(slot(.86,.213), .052, at=(-.131,0,.394), finish='bus')
        k.plate(slot(.716,.144), .056, at=(-.14,0,.429), finish='sleeper')
        for x in (-.537, .256):
            stock(x, 0, .141, 1.08, .315, .212, 'iron', .044)
            stock(x, 0, .085, .68, .503, .056, 'cold')
        k.drum(.171, .188, n=12, at=(.562,0,.428), finish='brass')
        k.plate(rect(.123,.512,.045), .118, at=(.569,-.159,.482), turn=-24, finish='hull')

    # Capture gutter recessed between the return and the near guide.
    stock(-1.4, -.946, 5.56, .241, .019, .064, 'iron', .068)
    for i in range(3):
        k.plate(slot(1.647,.069), .053, at=(-3.16+i*1.76,-.946,.046), finish='night')
    for x in (-3.93,-2.36,-.59,.908):
        stock(x, -.946, .09, .241, .048, .073, 'steel')
    for x in (-3.68,-1.23,3.54):
        stock(x, .947, 1.46, .216, .043, .137, 'hull', .032)
        stock(x, .905, 1.27, .074, .161, .041, 'halogen')
    for x, y in ((-1.125,-.836),(-.812,-.953)):
        k.drum(.073,.37,n=10,at=(x,y,-.023),finish='iron')
    # The sample return leaves at the east coupling under the deck.
    for y in (-5/32, 5/32):
        k.pipe([(4.8,y,.126),(5.16,y,.126),(5.16,y,-.248)], .063,
               bend=.108, n=8, ends=(None,None), finish='steel')
        k.drum(.119, .108, n=10, at=(5.16,y,.094), finish='brass')


def reflection(k, x, y, z, height, width, lean, across=False):
    # Narrow tilted glints in individual panels. Give each a feathered tip
    # and keep the open centre clear for telegraphs.
    with k.placed(at=(x,y,z), turn=(90 if not across else 0,0,0)):
        strip = k.plate([(0,0),(width,.08),(lean+width*.65,height),
                         (lean,height-.04)], .009, edge=0, r=0,
                        finish='reflection', group='glints')
        surface.tint(strip, 0xD5F9FF, lambda v: abs(v[:,2]-z)/height, .78)


def build(kit):
    w, d = 354 / 32, 80 / 32

    with kit.placed(at=(747 / 32, -430 / 32, 0)):
        for group in ('glazing', 'glints'):
            kit.pivot(group, (0, 0, 1.05))

        # Continuous rings avoid butt joints at the four pressure corners.
        def ring(inset, width, bottom, top, finish, group='static', edge=.008):
            a, b = w - 2 * inset, d - 2 * inset
            kit.plate(rect(a, b, .048), top - bottom,
                      holes=[rect(a - 2 * width, b - 2 * width, .035)],
                      at=(0, 0, bottom), edge=edge, finish=finish, group=group)

        ring(0, .145, -.045, .081, 'steel')
        ring(.036, .081, .055, .132, 'rubber')
        kit.plate(rect(w - .24, d - .24, .12), .064,
                  at=(0, 0, -.028), finish='cell-seat')
        bed = kit.plate(rect(w - .40, d - .40, .15), .044,
                  at=(0, 0, .012), finish='cell-bed')

        surface.subdivide(bed, .23, above=.055)
        surface.tint(bed, 0x62B6AD, lambda p: (p[:,1]+14.11)*.63, .73)
        rig(kit)
        for x, width in ((-4.18,.18),(-.87,.08),(2.62,.24),(2.98,.045)):
            reflection(kit, x, -.93, 2.084, 1.92, width, .86, True)
            reflection(kit, x, -1.174, .29, 1.71, width*.61, .294)

        # One closed tint volume. The reflected edge wraps over its top.
        kit.plate(rect(w - .15, d - .15), 1.984, edge=.002,
                  at=(0, 0, .100), finish='glass', group='glazing')
        ring(.059, .032, 2.066, 2.10, 'glint', 'glints', edge=.002)

        for side in (-1, 1):
            x = side * (w / 2 - .18)
            for end in (-1, 1):
                y = end * (d / 2 - .178)
                kit.plate(rect(.32, .316, .055), .205, edge=.016,
                          at=(x, y, -.033), finish='dark')
                kit.plate(rect(.204, .212, .036), .211, edge=.019,
                          at=(x + side * .019, y + end * .019, .137), finish='cold')
                kit.plate(circle(.048, n=6), .054, edge=.006,
                          at=(x + side * .012, y + end * .012, .312), finish='steel')

                # Clamped vertical seals with a clear panel between them.
                kit.plate(rect(.103,.109,.02), 1.779, at=(side*(w/2-.078),end*1.161,.284),
                          finish='iron', edge=.008)
                for z in (.30,1.92):
                    kit.plate(rect(.19,.178,.034), .183,
                              at=(side*(w/2-.099),end*1.151,z), finish='cold', edge=.013)

            for post in (-w / 2 + .088, -w / 6, w / 6, w / 2 - .088):
                corner = abs(post) > w / 3
                t = .038 if corner else .028
                kit.plate(rect(t, t), 1.976, edge=.002,
                          at=(post, side * (d / 2 - (.088 if corner else .075)), .102),
                          finish='glint', group='glints')


    # Low pressure regulator behind the gasket. Twin ferrules receive the
    # floor lines. The dial faces the operator on the south maintenance lane.
    with kit.placed(at=(716/32, -460/32, 0)):
        kit.plate(rect(.87, .59, .078), .105, at=(0,0,.021), finish='dark')
        for s in (-1, 1):
            kit.plate(rect(.17,.43,.045), .082, at=(s*.31,0,.105), finish='enamel')
            kit.drum(.074,.36,n=10,at=(s*5/32,-.226,.07),turn=(90,0,0),finish='iron')
        kit.drum(.226,.082,n=24,at=(0,0,.153),finish='rubber')
        kit.drum(.178,.045,n=24,at=(0,0,.203),finish='pearl')
        kit.plate(rect(.036,.16,.01), .036, at=(.035,.04,.214), turn=-39, finish='ochre')
        kit.drum(.043,.047,n=10,at=(0,0,.239),finish='dark')
