"""Twin slave rams, their opposed brake shoes and the oil governor below deck."""

from math import cos, sin, tau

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
    # Two lift-out panels. Long slots keep the wheel and lamp legible.
    for y in (578, 658):
        slots = [rect(.164, 1.09, .024, i * .218, j * .58)
                 for i in range(-4, 5) for j in (-1, 1)]
        k.plate(rect(76 / 32, 79.5 / 32), .09, holes=slots, edge=.007,
                at=p(236, y, -.08), finish='iron')
    slab(k, 'dark', 236, 618, 76, 4, -.16, -.018)
    slab(k, 'dark', 236, 538, 76, 2, -.15, -.035, 0)
    # Close around both risers in the strip beneath the cylinder tails.
    k.plate(rect(76 / 32, .25), .10, holes=[(-25/32, 0, .09), (25/32, 0, .09)],
            at=p(236, 534, -.10), finish='dark')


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
    sump(k)
