"""Pressure cell. All dimensions below are metres about the cover centre."""

from kit.shapes import circle, rect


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
        kit.plate(rect(w - .40, d - .40, .15), .044,
                  at=(0, 0, .012), finish='cell-bed')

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

                # One capped calibration socket inboard of each shoe.
                port = (side * (w / 2 - .52), end * .54)
                kit.plate(circle(.10, n=16), .052, holes=[(0, 0, .063)],
                          at=(*port, .030), finish='iron', edge=.005)
                kit.plate(circle(.076, n=16), .034,
                          at=(*port, .034), finish='pad', edge=.004)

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
