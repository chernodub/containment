"""Clean return manifold and the watch's folding shield. MIT."""

from kit.shapes import rect, round_bar


def build(k):
    with k.placed(at=(420/32, -266/32, 0)):
        manifold(k)
    with k.placed(at=(877/32, -799/32, 0)):
        shield(k)


def manifold(k):
    k.plate(rect(120/32, 64/32, .16), .31, at=(0, 0, -.05),
            edge=.04, finish='shell')
    k.plate(rect(3.64, 1.89, .15), .14, at=(0, 0, .22),
            edge=.035, finish='edge')

    # The liner passes under the ceramic rim on all four sides.
    k.plate(rect(3.56, 1.42, .16), .29, at=(0, -.21, .31),
            edge=.04, finish='shell')
    k.plate(rect(3.12, .91, .16), .13, at=(0, -.16, .55), finish='pad')
    k.plate(rect(3.5, 1.38, .16), .23, holes=[rect(2.98, .78, .14, y=.05)],
            at=(0, -.21, .56), edge=.035, finish='porcelain')

    for center in (-.72, .72):
        left, right = center - .39, center + .39
        for x in (left, right):
            k.lathe([(0, .63), (.216, .63), (.216, .72), (.177, .755),
                     (.177, .79), (0, .79)], sides=16, r=.009,
                    at=(x, -.16, 0), finish='iron')
        k.sweep(round_bar(.125, n=16),
                [(left, -.16, .65), (left, -.16, .99),
                 (right, -.16, .99), (right, -.16, .65)],
                bend=.188, up=(0, 1, 0), finish='steel')


def shield(k):
    k.plate(rect(166/32, 66/32, .15), .15, at=(0, 0, -.05),
            edge=.025, finish='pad')
    for x in (-1.89, 1.89):
        k.plate(rect(.72, 2, .12), .17, at=(x, 0, .06),
                edge=.035, finish='rubber')
        # Pivot shoes and two overlapping sections of each folding stay.
        k.plate(rect(.39, .42, .08), .16, at=(x, .69, .19), finish='dark')
        for y, z, radius in ((.69, .30, .084), (.39, .55, .094)):
            k.sweep(round_bar(radius, n=12), [(x-.22, y, z), (x+.22, y, z)],
                    finish='iron')
        k.sweep(round_bar(.085, n=10), [(x, .69, .30), (x, .37, .57)],
                finish='slate')
        k.sweep(round_bar(.065, n=10), [(x, .42, .525), (x, -.014, .89)],
                finish='iron')

    # A continuous backing carries three replaceable, forward-raked leaves.
    with k.placed(at=(0, -.36, .48), turn=(43, 0, 0)):
        k.plate(rect(5.12, 1.44, .09), .105, edge=.024, finish='hull')
        # The watch left the central motor guard off. Keep the two end
        # castings and the carrying rail on the original inclined chassis.
        def case(x, y, z, w, h, depth, finish, cut=.045):
            k.plate(rect(w, h, cut), depth, at=(x, y, z), finish=finish)

        def hub(x, y, z, radius, length, finish, sides=16):
            k.drum(radius, length, at=(x, y, z), n=sides, finish=finish)

        case(0, 0, .08, 4.94, 1.28, .065, 'pad')
        for side in (-1, 1):
            case(side*1.89, 0, .085, 1.29, 1.35, .162, 'watch-blue', .105)
            case(side*2.445, 0, .224, .104, 1.16, .066, 'jacket', .02)
            case(side*1.26, 0, .12, .14, 1.32, .182, 'cold')
        case(0, .615, .024, 5.15, .16, .23, 'slate')
        case(0, -.62, .08, 5.07, .145, .134, 'watch-blue')
        case(.04, -.548, .173, 2.45, .083, .094, 'iron', 0)

        # Finned motor, exposed shaft, resilient coupling and gland.
        def spindle(x, radius, length, finish):
            k.drum(radius, length, at=(x, .04, .237), turn=(0, 90, 0),
                   n=12, finish=finish)

        spindle(0, .092, 2.62, 'steel')
        spindle(.63, .269, .98, 'deep')
        for i in range(7):
            spindle(.27+i*.115, .318, .047, 'jacket')
        for x in (.141, 1.101):
            spindle(x, .299, .13, 'watch-blue')
        spindle(-.22, .152, .33, 'rubber')
        for x in (-.37, -.08):
            spindle(x, .186, .074, 'brass')
        spindle(-.87, .225, .81, 'iron')
        for x in (-1.12, -.61):
            spindle(x, .263, .114, 'sea')
        for y, finish in ((-.36, 'brass'), (.434, 'steel')):
            k.sweep(round_bar(.055, n=8),
                    [(-1.39, y, .21), (-1.12, y, .287), (-.76, y, .287),
                     (-.76, .04, .287)], bend=.092, up=(0, 0, 1), finish=finish)

        # Bolted volute with a recessed inspection cap and square drive.
        for radius, z, depth, finish in ((.502,.258,.108,'ash'), (.448,.32,.11,'sea'),
                                         (.326,.38,.081,'iron'), (.254,.424,.044,'pad'),
                                         (.193,.45,.047,'brass')):
            hub(-1.845, 0, z, radius, depth, finish)
        hub(-1.845, 0, .485, .112, .062, 'steel', 6)
        for x, y in ((0,.39),(.338,.195),(.338,-.195),(0,-.39),(-.338,-.195),(-.338,.195)):
            hub(x-1.845, y, .384, .044, .049, 'steel', 6)

        case(1.84, .07, .232, .83, .96, .093, 'ash')
        for i in range(4):
            case(1.84, -.318+i*.127, .308, .686, .064, .084, 'iron', 0)
        case(1.84, .322, .31, .68, .234, .063, 'rubber')
        case(1.754, .322, .361, .39, .082, .031, 'ice', 0)
        case(2.073, .322, .361, .105, .121, .048, 'ochre', 0)
