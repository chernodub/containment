"""Swarm Junction tram pit, in metres from the parked nose. Original art, MIT."""

from kit.shapes import circle, plate, rail, rect, sweep


def block(k, finish, x, y, bottom, top, length, width, radius=0):
    k.plate(rect(length, width, radius), top-bottom, at=(x, y, bottom), finish=finish)


def build(k):
    with k.placed(at=(289/32, -382/32, 0), turn=18.43494882):
        block(k, 'night', 2.025, .20, -1.42, -1.22, 10.95, 3.72)
        block(k, 'hull', 2.025, -1.58, -1.30, -.045, 10.91, .16)
        block(k, 'deep', 2.025, 1.975, -1.32, .09, 10.89, .17)
        block(k, 'slate', 2.025, 1.945, .05, .15, 10.93, .21, .035)
        for x in (-3.35, 7.41):
            block(k, 'hull', x, .19, -1.31, -.06, .16, 3.52)
        running_way(k)
        arrester(k)
        return_bus(k)
        landing(k)


def running_way(k):
    with k.prototype('tram-sleeper'):
        block(k, 'slate', 0, 0, -1.27, -1.035, .29, 2.57, .055)
        for y in (-.82, .82):
            block(k, 'iron', 0, y, -1.08, -.96, .24, .52, .035)
            for dy in (-.166, .166):
                block(k, 'hull', 0, y+dy, -.99, -.90, .15, .12, .02)
                k.plate(circle(.04, n=6), .052, at=(0, y+dy, -.92), finish='iron')
    for i in range(14):
        k.instance('tram-sleeper', at=(-2.63 + i*.75, 0, 0))

    for y in (-.82, .82):
        k.add(sweep(rail(.26, .26, .16), [(-2.815, y, -.98), (7.285, y, -.98)]),
              finish='iron')
        # Continuous polished crown, clear of the wheel flange.
        block(k, 'alloy', 2.235, y, -.75, -.68, 10.13, .14, .018)


def arrester(k):
    block(k, 'deep', -3.08, 0, -.36, .12, .35, 2.54, .065)
    block(k, 'iron', -3.09, 0, .08, .163, .32, 1.93, .04)
    with k.prototype('tram-ram'):
        block(k, 'iron', -3.06, 0, -1.26, -.28, .39, .40, .055)
        block(k, 'hull', -3.04, 0, -1.28, -1.06, .54, .64, .05)
        # Axial stack from cylinder jacket to replaceable rubber shoe.
        for start, end, radius, finish in (
            (-3.22, -2.825, .228, 'slate'),
            (-2.87, -2.78, .201, 'iron'),
            (-2.81, -2.745, .144, 'brass'),
            (-2.77, -2.60, .099, 'steel'),
            (-2.63, -2.555, .183, 'iron'),
            (-2.58, -2.50, .161, 'rubber'),
        ):
            k.plate(circle(radius, n=16), end-start, at=(start, 0, -.10),
                    turn=(0, 90, 0), finish=finish)
    for sign in (-1, 1):
        k.instance('tram-ram', at=(0, sign*.82, 0))
        block(k, 'dark', -3.08, sign*1.14, -.295, .183, .41, .30, .055)
        block(k, 'amber', -3.08, sign*1.14, .15, .217, .34, .215, .045)


def return_bus(k):
    block(k, 'dark', 2.22, 1.70, -1.29, -.61, 10.24, .52, .065)
    block(k, 'iron', 2.19, 1.49, -.66, -.475, 10.12, .085)
    with k.prototype('tram-insulator'):
        for base, top, radius, finish in (
            (-.65, -.55, .141, 'slate'), (-.58, -.35, .074, 'satin'),
            (-.515, -.465, .124, 'satin'), (-.398, -.318, .108, 'iron'),
        ):
            k.plate(circle(radius, n=10), top-base, at=(0, 0, base), finish=finish)
    for i in range(9):
        k.instance('tram-insulator', at=(-2.14 + 1.09*i, 1.71, 0))
    block(k, 'brass', 2.22, 1.71, -.35, -.26, 9.56, .104)
    for x in (-2.55, 6.99):
        block(k, 'deep', x, 1.71, -.655, -.215, .35, .32, .055)
        block(k, 'iron', x, 1.71, -.265, -.168, .23, .25, .035)


def landing(k):
    block(k, 'iron', -.85, -1.397, -.285, -.055, 1.13, .424, .05)
    block(k, 'slate', -.85, -1.50, -.097, .025, 1.24, .68, .055)
    for x in (-1.32, -.38):
        block(k, 'lens', x, -1.35, -.01, .045, .141, .235, .035)
        block(k, 'ice', x, -1.35, .029, .061, .065, .151, .023)

    # A single folded pull tab. Shear only the free edge for the diagonal tear.
    tab = plate([(-.35, -.010), (-.084, -.010), (-.084, .006),
                 (-.340, .006), (-.296, .039), (-.2996, .0438),
                 (-.3436, .0108), (-.35, .005)], .100, edge=.0007)
    for v in tab.verts:
        if v[1] > .03:
            v[:2] += (v[2]-.05)*.128, (v[2]-.05)*.096
    k.add(tab, at=(-1.12, -1.435, .025), turn=(90, 0, 90), finish='tape')
