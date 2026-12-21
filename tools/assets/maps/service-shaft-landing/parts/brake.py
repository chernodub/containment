"""Twin slave rams, their opposed brake shoes and the oil governor below deck."""

from math import cos, sin, tau, sqrt

import numpy as np
from kit import surface

from kit.shapes import rect


def p(x, y, z):
    return x / 32, -y / 32, z


def slab(k, mat, x, y, w, d, lo, hi, r=.03):
    k.plate(rect(w / 32, d / 32, r), hi - lo, at=p(x, y, lo), finish=mat)


def pin(k, mat, x, y, z, radius, length, n=12):
    k.drum(radius, length, n=n, at=p(x, y, z), finish=mat)


def ram(k, side):
    x = 236 + side * 25
    slab(k, 'deep', x, 485, 29, 80, .08, .27, .12)
    # The piston, gland, barrel and return port share a bore.
    for mat, y, radius, length, sides in (
        ('steel', 449, .115, .94, 16),
        ('brass', 461, .175, .25, 12),
        ('iron', 466, .286, .22, 24),
        ('sea', 490, .263, 1.48, 24),
        ('ivory', 474, .276, .15, 24),
        ('iron', 513, .29, .20, 24),
        ('deep', 517, .227, .18, 20),
        ('brass', 521, .146, .20, 8),
        ('steel', 524, .106, .12, 12),
    ):
        k.drum(radius, length, n=sides, at=p(x, y, .42),
               turn=(90, 0, 0), finish=mat)
    for y in (466, 513):
        slab(k, 'iron', x, y, 25, 7, .23, .42)
        for dx in (-10, 10):
            pin(k, 'steel', x + dx, y, .435, .065, .085, 6)
    for dx in (-8, 8):
        k.drum(.042, 1.57, n=8, at=p(x + dx, 489, .50),
               turn=(90, 0, 0), finish='steel')

    # A fork captures the ram eye between the two leaves of the bell crank.
    def joint(u, v):
        return 236 + side * u, v

    slab(k, 'dark', x, 438, 10, 13, .32, .51)
    arm = [(side * u / 32, -v / 32) for u, v in
           ((7, 425), (13, 420), (32, 425), (36, 432),
            (33, 438), (25, 443), (9, 435))]
    for z in (.255, .485):
        k.plate(arm if side < 0 else arm[::-1], .105, at=(236 / 32, 0, z), finish='sea')
    slab(k, 'hull', *joint(31, 431), 15, 19, .09, .30, .10)
    slab(k, 'iron', *joint(9, 429), 10, 20, .09, .47, .07)
    slab(k, 'brass', *joint(5, 429), 3, 17, .18, .52)
    for u, y in ((31, 431), (25, 437), (11, 429)):
        a = 236 + side * u
        pin(k, 'dark', a, y, .435, .124, .37)
        pin(k, 'steel', a, y, .625, .085, .08, 6)

    # The downcomer clears the last edge of the bed by a pipe diameter.
    k.pipe([p(x, 523, .42), p(x, 534, .42), p(x, 534, -.56),
            p(x, 564, -.56), p(236 + side * 12, 564, -.56)],
           radius=.079, bend=.19, ends=(None, None), n=12, finish='copper')
    pin(k, 'brass', x, 534, .11, .115, .16)


def governor(k):
    slab(k, 'deep', 236, 564, 36, 22, -1.04, -.32, .13)
    for dx in (-12, 0, 12):
        pin(k, 'iron', 236 + dx, 564, -.325, .15, .16)
        pin(k, 'brass', 236 + dx, 564, -.24, .10, .09, 6)
    for side in (-1, 1):
        x = 236 + side * 28
        k.pipe([p(236 + side * 11, 568, -.72), p(x, 581, -.72),
                p(x, 676, -.72), p(236 + side * 8, 676, -.72)],
               radius=.105, bend=.28, ends=(None, None), n=12, finish='copper')
        for y in (592, 661):
            k.drum(.15, .18, n=12, turn=(90, 0, 0),
                   at=p(x, y, -.72), finish='brass')
            slab(k, 'dark', x, y, 10, 9, -1.03, -.78)
    slab(k, 'sea', 236, 629, 31, 113, -1.05, -.68, .18)
    pin(k, 'iron', 236, 611, -.67, .69, .25, 32)
    pin(k, 'deep', 236, 611, -.54, .58, .12, 32)
    pin(k, 'steel', 236, 611, -.405, .14, .30, 16)
    # Broad flyweights on opposite spokes of the bronze rim.
    with k.placed(at=p(236, 611, -.345)):
        k.lathe([(.56, -.07), (.71, -.07), (.71, .07), (.56, .07)],
                sides=36, finish='brass')
        for angle in (30, 90, 150):
            k.plate(rect(1.23, .112, .02), .09, at=(0, 0, -.045),
                    turn=(0, 0, angle), finish='iron')
        for a in (tau / 12, tau * 7 / 12):
            k.drum(.145, .18, at=(.46*cos(a), .46*sin(a), 0), n=16, finish='ivory')
        k.drum(.20, .175, n=16, finish='sea')
        k.drum(.105, .11, n=6, at=(0, 0, .09), finish='brass')

    slab(k, 'dark', 236, 645, 29, 12, -.77, -.46, .10)
    k.drum(.111, .63, n=16, at=p(236, 645, -.37), turn=(0, 90, 0), finish='warm')
    for x in (225, 247):
        k.drum(.154, .15, n=12, at=p(x, 645, -.37), turn=(0, 90, 0), finish='brass')


def sump(k):
    slab(k, 'night', 236, 614, 82, 174, -1.15, -.99, 0)
    for x in (197, 275):
        slab(k, 'well', x, 614, 5, 172, -1.08, -.04, 0)
    for y in (529, 699):
        slab(k, 'depth', 236, y, 80, 5, -1.06, -.06, 0)
    governor(k)
    # A captive wheel guard between two banks of transverse oil drains.
    holes = [(0, 7/32, .78)]
    for y in (547, 559, 571, 654, 667, 680, 691):
        holes.append(rect(1.91, .128, .05, 0, (618-y)/32))
    k.plate(rect(76/32, 159.5/32), .09, holes=holes, edge=0,
            at=p(236, 618, -.08), finish='slate')
    with k.placed(at=p(236, 611, 0)):
        k.lathe([(.74, -.14), (.88, -.14), (.88, -.002), (.74, -.002)],
                sides=32, finish='iron')
        # Load-bearing chords seat on the annulus and two transverse stays.
        for i in range(-5, 6):
            d = i*.136
            k.plate(rect(.036, 2*sqrt(.79**2-d*d), 0), .079,
                    at=(d, 0, -.092), finish='iron', edge=.004)
        for side in (-1, 1):
            k.plate(rect(1.48, .063, 0), .068, at=(0, side*.29, -.117), finish='dark')
            for dx in (-29, 29):
                pin(k, 'brass', dx, side*20, .006, .073, .045, 6)
    slab(k, 'dark', 236, 538, 76, 2, -.15, -.035, 0)
    # Close around both risers in the strip beneath the cylinder tails.
    k.plate(rect(76 / 32, .25), .10, holes=[(-25/32, 0, .09), (25/32, 0, .09)],
            at=p(236, 534, -.10), finish='dark')


def interrupted_service(k):
    # Cross sections of a doubled rag, bunched over the gland. The hanging
    # edge follows the last fold instead of cutting straight across the bed.
    rows = []
    for x, lift in ((193,-.44), (196,-.36), (201,-.16), (205,-.031),
                    (208,.025), (211,.008), (215,.067), (218,-.044),
                    (221,-.13), (225,-.27), (228,-.21), (230,-.29)):
        skew = (x - 211)*.22
        lip = 521 + skew*.58 + lift*8
        # The centre lies over the top of the gland; only the edges fall
        # down either side of the ram. Keep the oil outlet uncovered.
        profile = [(481+skew, .72+lift), (488+skew, .79+lift),
                   (502, .744+lift), (510, .80+lift), (lip-2, .752+lift),
                   (lip, .681+lift), (lip-.7, .64+lift), (lip-3, .698+lift),
                   (510, .729+lift), (502, .676+lift), (488+skew, .72+lift),
                   (481+skew, .66+lift)]
        rows.append([p(x, y, z) for y, z in profile])
    cloth = k.loft(rows, smooth=3, closed_ends=False, finish='ochre')
    surface.tint(cloth, 0x772d1d, lambda v: np.clip((.76-v[:,2])*1.9,0,.79))
    surface.tint(cloth, 0xffcf82, lambda v: np.clip(1-abs(-32*v[:,1]-510)/3,0,1), .65)
    surface.tint(cloth, 0x341e11, lambda v: np.maximum(
        0, 1-np.hypot((32*v[:,0]-204)/12, (32*v[:,1]+492)/16))**1.5, .92)

    # A combination wrench left diagonally across the polished slide.
    with k.placed(at=p(237, 472, .495), turn=(0, 0, -13)):
        k.plate(rect(.145, 1.13, .045), .082, at=(0, 0, -.041), finish='steel')
        k.plate(rect(.078, .77, .032), .041, at=(0, 0, .023), finish='iron')
        k.lathe([(.093, -.05), (.173, -.05), (.173, .05), (.093, .05)],
                sides=12, at=(0, -.68, 0), finish='steel')
        jaw = [(-.08, .46), (.08, .46), (.21, .59), (.21, .77),
               (.12, .84), (.12, .64), (0, .59), (-.12, .64),
               (-.12, .84), (-.21, .77), (-.21, .59)]
        k.plate(jaw, .10, at=(0, 0, -.05), finish='steel')


def build(k):
    slab(k, 'rubber', 236, 462, 104, 136, -.11, .055, .18)
    slab(k, 'slate', 236, 463, 102, 132, .02, .112, .15)
    slab(k, 'iron', 236, 407, 86, 13, .08, .15, .07)
    slab(k, 'dark', 236, 470, 8, 103, .08, .41)
    slab(k, 'ivory', 236, 470, 6, 102, .36, .465)
    for side in (-1, 1):
        ram(k, side)
        for y in (407, 452, 517):
            pin(k, 'steel', 236 + side * 45, y, .12, .09, .075, 6)
    interrupted_service(k)
    sump(k)
