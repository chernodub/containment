"""Twin staggered chip breakers under the shear and its rear drive train."""

from importlib import import_module
from math import cos, pi, sin

from kit.shapes import rect

deck = import_module('infested-workshop.parts.deck')


def throat(k):
    pit = deck.loop(deck.DROP)
    # The original cosmetic liner let a thrown body drift below the opposite
    # bank and recover on deck. Close the five sides right down to the sump.
    # Only the cutter details below are exempt from physical support.
    k.plate(pit.inset(-.29), 8.67, holes=[pit.inset(-.009)],
            at=(0,0,-9.21), finish='night', edge=0)
    k.plate(pit.inset(-.21), .18, at=(0,0,-9.14), finish='night', edge=0)
    for bottom, top, inset, color in [
        (-2.28, -.43, .075, 'pad'),
        (-1.88, -.69, .16, 'night'), (-.53, -.13, .036, 'slate'),
    ]:
        k.plate(pit.inset(-.16+inset*.4), top-bottom, holes=[pit.inset(inset)],
                at=(0, 0, bottom), edge=.012, finish=color, group='lining')



def breakers(k):
    def slab(x, y, z, w, d, h, color, turn=0):
        k.plate(rect(w, d, 0), h, at=(x, y, z), turn=turn, edge=0,
                finish=color, group='lining')

    # Opposed sloping feed shoes and the comb that strips the back roll.
    slab(1.4, -.28, -.66, 2.74, .88, .085, 'iron', (43, 0, 0))
    slab(1.4, -3.27, -1.29, 2.72, .62, .09, 'night', (-42, 0, 0))
    for i in range(7):
        slab(.54+.278*i, -.34, -.66, .072, .81, .159, 'cold', (43, 0, 0))
    for i in range(5):
        slab(.49+.336*i, -3.23, -1.29, .094, .59, .153, 'dark', (-42, 0, 0))

    for x, sign in ((.17, 1), (2.64, -1)):
        slab(x,-2.62,-2.11,.304,1.58,1.43,'pad')
        slab(x, -1.37, -2.24, .38, 2.49, 1.82, 'deep')
        slab(x, -1.37, -.52, .45, 2.54, .12, 'iron', (0, 32*sign, 0))
        for y in (-.58, -1.37, -2.16):
            slab(x, y, -.51, .29, .145, .22, 'slate')
            k.drum(.067, .09, n=6, at=(x, y, -.285), finish='steel', group='lining')

    # Clock each successive toothed disc to carry chips along the shaft.
    for row, y in enumerate((-.87, -1.68)):
        level = -.88-row*.33
        def shaft(x, radius, length, color):
            k.drum(radius, length, n=16, turn=(0, 90, 0), at=(x, y, level),
                   finish=color, group='lining')

        shaft(1.4, .313, 2.49, 'dark')
        for x in (.36, 2.45):
            shaft(x, .41, .232, 'slate')
            shaft(x + (.106 if x < 1 else -.106), .367, .065, 'brass')
        for j in range(8):
            teeth = []
            for tooth in range(8):
                for offset, radius in ((0, .344), (.42, .474), (.66, .474), (.71, .344)):
                    a = (tooth+offset)*pi/4 + j*.18
                    teeth.append((radius*cos(a), (1-2*row)*radius*sin(a)))
            if row:
                teeth.reverse()
            k.plate(teeth, .124, r=0, edge=0, turn=(0, 90, 0),
                    at=(.49+.228*j+.114*row, y, level),
                    finish=('iron' if row else 'steel') if j % 3 else 'alloy', group='lining')

    for x, y, z, radius, pitch, color in [
        (.57, -.94, -.53, .128, .023, 'alloy'),
        (1.34, -1.19, -.525, .16, -.021, 'steel'),
        (1.67, -1.77, -.848, .116, .029, 'brass'),
        (1.23, -2.01, -.874, .09, -.019, 'alloy'),
    ]:
        path = [(x+pitch*t, y+radius*cos(t), z+.009*t+radius*sin(t))
                for t in (i*.57 for i in range(24))]
        k.sweep(rect(.064, .023, 0), path, finish=color, chamfer=0, group='lining')


def drive(k):
    # Low plinth carries the reducer, finned motor and recessed inspection light.
    def case(x, width, z, height, color, depth=.55):
        k.plate(rect(width, depth, .045), height, at=(x, 2.23, z),
                edge=.015, finish=color)

    case(2.16, 4.24, .14, .48, 'hull', .61)
    case(.63, 1.13, .58, .36, 'sea', .59)
    for x, radius in ((.407, .244), (.925, .179)):
        for r, z, h, color in ((radius, .946, .098, 'dark'),
                               (radius*.81, 1, .069, 'cold'),
                               (radius*.41, 1.043, .081, 'iron')):
            k.drum(r, h, n=12, at=(x, 2.23, z), finish=color)
    k.drum(.132, 1.52, n=12, turn=(90, 0, 0), at=(.37, 1.42, .821), finish='steel')
    for y in (.72, 1.55, 1.89):
        k.plate(rect(.397, .168, 0), .281, at=(.37, y, .698), finish='deep')
    for x, r, length, color in [(1.32, .148, .48, 'steel'), (1.35, .199, .16, 'brass'),
                                (1.986, .225, 1.081, 'deep'), (2.52, .25, .156, 'slate')]:
        k.drum(r, length, n=12, turn=(0, 90, 0), at=(x, 2.23, .813), finish=color)
    for i in range(6):
        k.drum(.269, .062, n=12, turn=(0, 90, 0),
               at=(1.563+.155*i, 2.23, .813), finish='jacket')
    case(3.43, 1.61, .58, .274, 'slate')
    case(3.43, 1.46, .824, .069, 'rubber', .312)
    case(3.43, 1.29, .862, .051, 'ice', .132)
    for y in (2.073, 2.387):
        k.plate(rect(1.53, .068, 0), .105, at=(3.43, y, .836), finish='iron')


def build(k):
    throat(k)
    with k.placed(at=(404/32, -668/32, 0)):
        breakers(k)
        drive(k)
