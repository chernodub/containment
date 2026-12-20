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
        for x, width in ((-1.79, 1.43), (0, 2.10), (1.79, 1.43)):
            k.plate(rect(width, 1.38, .074), .115, at=(x, 0, .065),
                    edge=.028, finish='watch-blue')
        k.plate(rect(5.15, .14, .045), .23, at=(0, .635, -.025),
                edge=.021, finish='slate')
        k.sweep(round_bar(.039, n=12),
                [(-.36, .51, .05), (-.36, .51, -.21),
                 (.36, .51, -.21), (.36, .51, .05)],
                bend=.095, up=(0, 1, 0), finish='rubber')
