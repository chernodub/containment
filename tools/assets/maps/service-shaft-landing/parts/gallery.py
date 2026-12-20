"""Remote winding station. Both weight returns can be inspected from the dry route."""

from kit.shapes import rect


def p(x, y, z):
    return x/32, -y/32, z


def block(k, finish, x, y, width, depth, base, top, r=.025):
    k.plate(rect(width/32, depth/32, r), top-base, at=p(x,y,base), finish=finish)


def return_drive(k, x):
    # The weight line disappears under the sill into the enclosed return.
    for sign in (-1, 1):
        block(k, 'deep', x+sign*25, -10, 9, 41, -.23, 1.24, .08)
        k.drum(.22, .39, n=16, at=p(x+sign*25, -8, 1.22), turn=(0,90,0), finish='iron')
        block(k, 'steel', x+sign*25, -8, 10, 16, 1.39, 1.49)
    k.drum(.75, 1.03, n=32, at=p(x,-8,1.22), turn=(0,90,0), finish='sea')
    for s in (-1, 1):
        k.drum(.84, .118, n=32, at=p(x+s*17,-8,1.22), turn=(0,90,0), finish='jacket')
        k.drum(.761, .146, n=32, at=p(x+s*11,-8,1.22), turn=(0,90,0), finish='deep')
    k.drum(.82, .42, n=32, at=p(x,-8,1.22), turn=(0,90,0), finish='dark')
    block(k, 'dark', x, 12, 31, 8, -.23, .29)
    block(k, 'iron', x, 10, 27, 8, .25, .38)

    # Real channels under the removable grilles, open down to the guide run.
    block(k, 'pad', x, 129, 55, 134, -.95, -.81)
    for y in (65,193):
        block(k, 'dark', x, y, 52, 4, -.92, -.06)
    for s in (-1,1):
        block(k, 'well', x+s*25, 129, 5, 136, -.9, -.05)
        k.drum(.083, 4.3, n=12, at=p(x+s*7, 129, -.51), turn=(90,0,0), finish='iron')
        for y in (76,175):
            k.drum(.147, .37, n=12, at=p(x+s*7, y, -.51), turn=(90,0,0), finish='brass')
    for y in (78,129,180):
        block(k, 'deep', x, y, 51, 6, -.65, -.55)
    for y in (97.5,160.5):
        slots = [rect(.161, 1.46, .045, i*.244, 0) for i in range(-2,3)]
        k.plate(rect(48/32,62.5/32,.047), .088, holes=slots, edge=.009,
                at=p(x,y,-.079), finish='slate')
    block(k, 'dark', x, 129, 51, 4, -.185, -.051)


def build(k):
    # Continuous sill and a shared cross shaft, recessed beyond the north cut.
    block(k, 'hull', 645, -15, 272, 62, -.55, -.17)
    block(k, 'slate', 645, -39, 271, 17, -.28, 2.64)
    block(k, 'dark', 645, -33, 270, 13, 2.44, 2.72)
    for x in (516,774):
        block(k, 'hull', x, -12, 13, 57, -.31, 2.65)
        block(k, 'iron', x, -15, 10, 55, 2.60, 2.74)
    k.drum(.114, 6.36, n=16, at=p(626,-8,1.22), turn=(0,90,0), finish='steel')
    for x in (560,646):
        return_drive(k, x)
        block(k, 'hull', x, -27, 58, 18, 2.26, 2.57)
        block(k, 'ice', x, -19, 48, 5, 2.34, 2.52)
    block(k, 'dark', 726, -6, 74, 42, -.28, .34)
    block(k, 'sea', 726, -7, 71, 41, .26, 1.91, .16)
    block(k, 'deep', 726, -8, 68, 36, 1.82, 2.07, .14)
    block(k, 'slate', 726, -8, 55, 22, 2.02, 2.14, .085)
    for x in (701,750):
        block(k, 'ivory', x, 8, 5, 12, .29, 1.94)
    block(k, 'dark', 726, 12, 28, 6, 1.39, 1.82)
    block(k, 'live', 726, 15, 21, 2, 1.51, 1.71)
