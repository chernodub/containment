"""Twin staggered chip breakers under the shear and its rear drive train."""

from importlib import import_module
from math import cos, pi, sin

from kit.shapes import rect

deck = import_module('infested-workshop.parts.deck')


def throat(k):
    pit = deck.loop(deck.DROP)
    # The original cosmetic liner let a thrown body drift below the opposite
    # bank and recover on deck. Close the five sides right down to the sump.
    # Only the recessed trim and swarf are exempt from physical support.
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
    # The shear feeds a full-width cutter. The shorter return shaft stops
    # at the chamfer. Leave a real fall between the two opposing banks.
    # All teeth, shafts and cheeks join the physical metal mesh.
    def slab(x, y, z, w, d, h, color, turn=0):
        k.plate(rect(w, d, 0), h, at=(x, y, z), turn=turn, edge=0, finish=color)

    slab(1.4, -.117, -.55, 2.74, .49, .085, 'iron', (59, 0, 0))
    slab(.97, -3.32, -.88, 1.94, .46, .09, 'dark', (-53, 0, 0))
    for i in range(7):
        slab(.54+.278*i, -.151, -.53, .072, .53, .118, 'cold', (59, 0, 0))

    for x, sign in ((.09, 1), (2.72, -1)):
        slab(x, -1.32, -2.41, .244, 2.46, 1.85, 'deep')
        slab(x, -1.32, -.59, .25, 2.46, .14, 'iron', (0, 53*sign, 0))
        for y in (-.58, -1.37, -2.16):
            slab(x, y, -.51, .16, .145, .17, 'slate')
            k.drum(.049, .08, n=6, at=(x, y, -.32), finish='steel')

    # Clock each successive toothed disc to carry chips along the shaft.
    for row, (y, level, width, count) in enumerate((
        (-.48, -.979, 2.81, 9), (-2.967, -.771, 2.075, 6),
    )):
        def shaft(x, radius, length, color):
            k.drum(radius, length, n=16, turn=(0, 90, 0), at=(x, y, level), finish=color)

        shaft(width/2, .30, width, 'dark')
        for x in (.238, width-.238):
            shaft(x, .389, .236, 'slate')
            shaft(x + (.106 if x < 1 else -.106), .35, .065, 'brass')
        for j in range(count):
            teeth = []
            for tooth in range(8):
                for offset, radius in ((0, .344), (.42, .474), (.66, .474), (.71, .344)):
                    a = (tooth+offset)*pi/4 + j*.18
                    teeth.append((radius*cos(a), (1-2*row)*radius*sin(a)))
            if row:
                teeth.reverse()
            k.plate(teeth, .124, r=0, edge=0, turn=(0, 90, 0),
                    at=(.407+.235*j, y, level),
                    finish=('iron' if row else 'steel') if j % 3 else 'alloy')

    for x, y, z, radius, pitch, color in [
        (.57, -.59, -.59, .128, .023, 'alloy'),
        (1.34, -.73, -.66, .16, -.021, 'steel'),
        (1.67, -2.875, -.44, .116, .029, 'brass'),
        (1.23, -2.783, -.44, .09, -.019, 'alloy'),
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
