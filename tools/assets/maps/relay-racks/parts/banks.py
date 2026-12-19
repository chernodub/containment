"""Cold storage, the open cable return and its live distribution bank."""

from kit.shapes import outline, rect


def build(kit):
    # Plan bounds in deck units, elevations and edge cuts in metres.
    def slab(finish, left, right, north, south, bottom, top, cut=0):
        a, b = (right - left) / 64, (south - north) / 64
        shape = rect(2*a, 2*b, 0)
        if cut:
            shape = outline([(-a+cut, -b), (a-cut, -b), (a, -b+cut),
                             (a, b-cut), (a-cut, b), (-a+cut, b),
                             (-a, b-cut), (-a, -b+cut)], 0)
        kit.plate(shape, top-bottom, edge=min(.025, a*.32, b*.32, (top-bottom)*.24),
                  at=((left+right)/64, -(north+south)/64, bottom), finish=finish)

    def line(finish, radius, *points):
        kit.pipe([(x/32, -y/32, z) for x, y, z in points], radius,
                 ends=(None, None), n=10, finish=finish)

    # The deck reveals the upper 48 cm. Return the liner into its underside.
    slab('night', 220, 334, 518, 656, -2.52, -2.35)
    for left, right in ((222, 228), (326, 332)):
        slab('pad', left, right, 522, 652, -2.42, -.39)
    for north, south in ((520, 526), (648, 654)):
        slab('rubber', 225, 329, north, south, -2.39, -.31)
        slab('dark', 231, 323, north+1, south-1, -.37, .055)
    for x, radius, finish in ((244, .13, 'dark'), (255, .15, 'rubber'),
                              (268, .12, 'slate'), (299, .17, 'dark'),
                              (312, .14, 'rubber')):
        line(finish, radius, (x, 523, -1), (x, 651, -1))

    # A cable cradle picks up enough light to show the drop past the near lip.
    for y in (559, 614):
        slab('iron', 224, 330, y, y+5, -1.32, -1.095)
        for x in (255, 299):
            line('iron', .192, (x, y-1, -1), (x, y+6, -1))

    def drawer_bank(x, y, width, length, live=False, missing=False):
        end = y + length
        stop = 500 if live else end
        c = x + width/2
        slab('pad', x, x+width, y, end, -.15, .035, .09)
        slab('dark', x+2, x+width-2, y+1, y+29, -.06, .08, .11)
        slab('hull', x+1, x+width-1, y+25, stop-2, -.09, .39, .16)
        slab('pad', x+5, x+width-5, y+29, stop-5, .33, .47)
        for side in (x, x+width-9):
            slab('slate', side, side+9, y+28, stop-1, .14, .69, .1)
        # One continuous slide bed. The removed cassette exposes its runners.
        pitch = (stop-y-42)/3
        for i in range(3):
            n = y+32+i*pitch
            s = n+pitch-2
            if missing and i == 1:
                for rail in (c-26, c+21):
                    slab('iron', rail, rail+5, n, s, .42, .53)
                for pin in (c-14, c-5, c+4):
                    slab('brass', pin, pin+5, n, n+7, .435, .515, .035)
                continue
            slab('slate', x+10, x+width-10, n, s, .41, .61, .095)
            slab('hull', c-21, c+21, s-10, s-1, .56, .63, .075)
            line('cold', .063, (c-15, s-5, .57), (c-15, s-5, .72),
                 (c+15, s-5, .72), (c+15, s-5, .57))
            slab('live' if live and i != 1 else 'rubber',
                 c-34, c-24, n+3, s-4, .55, .65, .05)
            # A quarter-turn fastener and the pull recess at the end of each drawer.
            slab('dark', c+25, c+34, n+2, s-3, .56, .64, .04)
            slab('iron' if live else 'brass', c+28, c+31, n+3, s-5, .61, .67, .025)
        # Heavy end stop over a recessed south-facing intake.
        slab('iron', x+8, x+width-8, stop-10, stop-3, .36, .74, .085)
        slab('pad', c-32, c+32, stop-4, stop-1.5, .09, .37)
        for z in (.14, .26):
            slab('dark', c-30, c+30, stop-2, stop, z, z+.055)
        if live:
            for side in (x+2, x+width-14):
                slab('dark', side, side+12, 496, 508, -.05, .24, .12)

    drawer_bank(228, 392, 98, 134, live=True)
    drawer_bank(228, 648, 98, 152)
    drawer_bank(758, 730, 104, 148, missing=True)

    # Three cabinets share a plinth and a recessed black patch field.
    slab('dark', 842, 1140, 40, 90, -.16, .29, .16)
    slab('pad', 845, 1137, 42, 84, .21, 3.58)
    for left, right, active in ((842, 931, (1, 2)), (957, 1046, (2,)),
                                (1049, 1140, (0, 1))):
        slab('slate', left, right, 40, 94, 3.49, 3.9, .18)
        for post in (left, right-9):
            slab('hull', post, post+9, 46, 98, .18, 3.69, .105)
        # Open plenum between the cheeks, with deep spaced baffles.
        for z in (.42, .65, .88):
            slab('iron', left+8, right-8, 80, 94, z, z+.105)
        for i in range(3):
            z = 1.14 + i*.77
            slab('dark', left+10, right-10, 78, 96, z, z+.15, .07)
            if i == 1 and i not in active:
                continue
            slab('slate', left+11, right-11, 81, 92, z+.1, z+.69, .09)
            slab('rubber', left+16, right-16, 89, 94, z+.21, z+.58)
            if i in active:
                slab('live', left+18, right-30, 91, 95, z+.25, z+.54)
            line('steel', .055, (right-23, 90, z+.39), (right-23, 96, z+.39),
                 (right-14, 96, z+.39), (right-14, 90, z+.39))

    # Feed socket faces south. The supply rises in the gap between cabinets.
    slab('enamel', 934, 954, 78, 91, .16, 3.38, .1)
    line('bus', .135, (944, 92, .38), (944, 92, 3.71), (972, 92, 3.71))
    for radius, start, depth, finish in ((.35, 81, 12, 'iron'),
                                          (.27, 90, 4, 'pad'),
                                          (.19, 92, 3, 'live')):
        kit.lathe([(0, 0), (radius, 0), (radius, depth/32), (0, depth/32)],
                  sides=12, at=(944/32, -start/32, .38),
                  turn=(90, 0, 0), finish=finish)
