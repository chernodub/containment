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
    # Inset trim on the walking side. The two deep webs are visible all
    # the way down to the cable cradles, clear of the actual line of fire.
    kit.finishes['sleeve'] = ('paint', 0xD17B3F, 0xEFAD72)
    kit.finishes['recess'] = ('paint', 0x587787, 0x86A2AE)
    kit.finishes['slotLight'] = ('glow', 0x97C8DE)
    for x, side in ((228,-1),(326,1)):
        c = x+side*5
        slab('iron', c-6, c+6, 525, 649, -.22, .042, .09)
        slab('cold', x-1.6, x+1.6, 528, 646, -.45, .061)
        slab('recess', x-1, x+1, 527, 647, -1.32, -.32)
        for y in (542,632):
            slab('dark', c-5, c+5, y-6, y+6, -.09, .064, .05)
        slab('slotLight', x-1.9, x+1.9, 568, 606, -.24, -.09)
    for x, radius, finish in ((244, .163, 'recess'), (257, .191, 'sleeve'),
                              (271, .133, 'iron'), (299, .2, 'bus'),
                              (312, .15, 'recess')):
        line(finish, radius, (x, 523, -1), (x, 651, -1))
    for y in (559, 614):
        slab('slate', 224, 330, y, y+5, -1.39, -1.127)
        for x in (257, 299):
            line('steel', .22, (x, y-1, -1), (x, y+6, -1))

    def drawer_bank(x, y, width, length, live=False, missing=False):
        end = y + length
        stop = 500 if live else end
        c = x + width/2
        slab('pad', x, x+width, y, end, -.15, .035, .09)
        slab('dark', x+2, x+width-2, y+1, y+29, -.06, .08, .11)
        slab('hull', x+1, x+width-1, y+25, stop-2, -.09, .39, .16)
        slab('pad', x+5, x+width-5, y+29, stop-5, .33, .47)
        # The outer channel carries an insulated supply pair under three
        # hinged retaining shoes. Each cassette plugs in beside the channel.
        left, right = x+26, x+width-9
        for side in (x, x+width-8):
            slab('iron', side, side+8, y+28, stop-1, .14, .63, .085)
            slab('slate', side+1, side+7, y+37, stop-12, .58, .69, .065)
        for offset, finish in ((12, 'sleeve'), (19, 'bus' if live else 'dark')):
            line(finish, .085, (x+offset,y+21,.22), (x+offset,y+33,.56),
                 (x+offset,stop-17,.56), (x+offset,stop-8,.24))
        for yy in (y+33,(stop+y+21)/2,stop-16):
            slab('iron', x+6, x+26, yy-2.5, yy+2.5, .52, .68, .035)
        # Recessed extraction bars span about half a metre. Air goes down
        # through each louver pack and returns under the south bumper.
        count = 2 if live else 3
        pitch = (stop-y-40)/count
        for i in range(count):
            n = y+30+i*pitch
            s = n+pitch-1.6
            middle = (left+right)/2
            if missing and i == 1:
                slab('pad',left,right,n,s,.44,.49)
                for rail in (left+3,right-7):
                    slab('steel', rail, rail+4, n, s, .42, .56)
                for pin in (middle-14,middle-5,middle+4):
                    slab('brass', pin, pin+5, n, n+7, .435, .555, .035)
                continue
            slab('dark', left, right, n, s, .35, .625, .065)
            slab('recess', left+1, right-1, n+1, s-2, .54, .662, .072)
            slab('rubber', left+4, right-4, n+3, s-13, .59, .679, .04)
            for j in range(6):
                a = left+7+j*8
                slab('iron', a, a+3.7, n+2, s-12, .637, .717, .028)
            slab('pad', middle-14, middle+14, s-12, s-1, .59, .683, .065)
            line('cold', .065, (middle-9,s-7,.63), (middle-9,s-7,.765),
                 (middle+9,s-7,.765), (middle+9,s-7,.63))
            slab('live' if live else 'rubber', left+4,left+11,s-10,s-4,.637,.702,.046)
            slab('brass', right-10,right-5,s-11,s-3,.625,.698,.03)
        for a in (x+1,x+width-10):
            for yy in (y+30,stop-11):
                slab('cold',a,a+9,yy,yy+9,.55,.708,.07)
                slab('dark',a+2,a+7,yy+2,yy+7,.67,.734,.04)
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
        slab('dark', left+12,right-12,49,81,3.8,3.93,.085)
        for j in range(5):
            slab('iron',left+15,right-15,51+6*j,54+6*j,3.88,3.97)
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
