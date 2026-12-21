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
    # A full reel beside a nearly bare mandrel. The last wrap leaves
    # tangentially at the front and runs down into the sill fairlead.
    repair = x == 646
    for dx in ((-10, -5, 0) if repair else (-10, -5, 0, 5, 10)):
        k.drum(.822, .149, n=24, at=p(x+dx,-8,1.22), turn=(0,90,0),
               finish='copper' if repair else 'grip')
    block(k, 'dark', x, 12, 31, 8, -.23, .29)
    block(k, 'iron', x, 10, 27, 8, .25, .38)
    k.drum(.105, 1.21, n=10, at=p(x, 15, .78), finish='rubber')
    k.drum(.164, .22, n=12, at=p(x, 13, .36), finish='brass')

    # Both pits retain their original lip, depth and walkable top plane.
    block(k, 'pad', x, 129, 55, 134, -.95, -.81)
    for y in (65,193):
        block(k, 'dark', x, y, 52, 4, -.92, -.06)
    for sign in (-1,1):
        block(k, 'well', x+sign*25, 129, 5, 136, -.9, -.05)
    for y in (78,129,180):
        block(k, 'deep', x, y, 51, 6, -.85, -.46)

    # Locked cover lattice. The 36 mm treads have at most 105 mm of
    # daylight between them. Each end is mortised into the side rail.
    for i in range(27):
        y = 70.5 + 4.5*i
        if repair and min(abs(y-tie) for tie in (72,106,151,186)) < 3.6:
            continue
        k.plate(rect((35 if repair else 33)/32, .036, 0), .066,
                at=p(x, y, -.067), edge=.004, finish='iron' if repair else 'slate')
    if repair:
        splice_bay(k, x)
    else:
        for dx in (-8, 8):
            k.drum(.15, 4.3, n=12, at=p(x+dx, 129, -.36),
                   turn=(90,0,0), finish='rope')
            for y in (76,175):
                k.drum(.205, .37, n=12, at=p(x+dx, y, -.36),
                       turn=(90,0,0), finish='iron')
        slots = [rect(.39, 3.55, .13, dx, 0) for dx in (-.27, .27)]
        k.plate(rect(48/32,125.5/32,.047), .088, holes=slots,
                at=p(x,129,-.079), finish='deep')
        for y in (96, 162):
            block(k, 'iron', x, y, 37, 5, -.11, -.014)


def splice_bay(k, x):
    # Jacket cut away between two compression ferrules. The loose conductors
    # bow apart on the cradle, with one pair still in ivory insulation.
    for y in (81, 177):
        k.drum(.29, 1.18, n=16, at=p(x,y,-.39), turn=(90,0,0), finish='grip')
    for y in (97, 161):
        k.drum(.325, .25, n=16, at=p(x,y,-.43), turn=(90,0,0), finish='ochre')
    for i, mat in enumerate(('copper', 'ivory', 'brass', 'copper')):
        d = i - 1.5
        k.pipe([p(x+d*3, 98, -.32), p(x+d*7, 115+i*2, -.24),
                p(x+d*8, 138+i*3, -.25), p(x+d*3, 160, -.32)],
               radius=.079, bend=.18, n=8, ends=(None,None), finish=mat)
    for side in (-1, 1):
        block(k, 'iron', x+side*20, 129, 8, 125.5, -.17, .009)
    for y in (72, 106, 151, 186):
        block(k, 'slate', x, y, 35, 7, -.085, .018)
    # Narrow longitudinal safety rails leave the splice visible.
    for dx in (-6, 6):
        block(k, 'dark', x+dx, 129, 2, 123, -.095, -.012, 0)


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
    # Arm the two windings separately at the recessed knife switches.
    block(k, 'hull', 726, 12, 39, 5, .47, 1.21)
    for x,angle in ((716,24),(736,-38)):
        k.drum(.235,.17,n=12,at=p(x,14,.86),turn=(90,0,0),finish='iron')
        k.drum(.171,.15,n=12,at=p(x,16,.86),turn=(90,0,0),finish='pad')
        k.plate(rect(.119,.47,.03),.17,at=p(x,17,.86),turn=(90,angle,0),
                finish='ochre' if x==736 else 'ivory')

    # The removed split cover rests upside down on the control cabinet.
    with k.placed(at=p(725, -7, 2.12), turn=(0, 0, -9)):
        k.plate(rect(1.37, .56, .09), .105, finish='ochre')
        k.plate(rect(1.16, .395, .07), .065, at=(0,0,.076), finish='amber')
        for dx in (-.42, .42):
            k.plate(rect(.105, .52), .13, at=(dx,0,.088), finish='brass')
