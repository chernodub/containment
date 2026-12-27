"""One reporting circuit, a dormant terminal bank and a separate surveillance head."""

from kit.shapes import rect


def build(k):
    def pos(x, y, h):
        return x/32, -y/32, h

    def block(mat, x, y, h, width, depth, top, cut=.03, group='static'):
        k.plate(rect(width/32, depth/32, cut), top-h, edge=min(.018, (top-h)/4),
                at=pos(x,y,h), finish=mat, group=group)

    def wire(mat, radius, *points):
        k.pipe([pos(*p) for p in points], radius, bend=min(radius*1.6,.19),
               n=12, ends=(None,None), finish=mat)

    # The uncut line dives into the raised floor, visible below the
    # staggered inspection covers. The other pair turns under the lock.
    block('hull',944,69,-.48,24,58,0,0)
    # Return the two long rails under the adjoining graphite panels.
    for x in (932,956):
        block('iron',x,228,-.21,3,262,-.069,0)
    for x in (934,954):
        block('iron',x,228,-.49,4,260,.009,0)
    wire('bus',.134,(944,91,.38),(944,100,.38),(944,100,-.21),
         (944,376,-.21),(944,376,.18))
    wire('dark',.075,(950,93,-.175),(950,374,-.175))
    # A clear strip seals the cable run between the removable covers.
    k.plate(rect(19/32,264/32), .037, at=pos(944,228,-.056),
            edge=.004, finish='laminate', group='guards')
    for y,end in ((98,114),(128,167),(191,218),(242,286),(327,358)):
        block('slate',944,(y+end)/2,-.132,19,end-y,.015,0)
        block('dark',944,y+5,-.05,11,3,.029,0)
    for y in (119,179,230,297,309,321):
        block('iron',944,y,-.133,20,4,.02,0)
    wire('enamel',.074,(946,109,-.21),(200,109,-.21),(200,81,-.21),(200,81,1.66))

    def panel(mat, x, y, z, w, d, h):
        k.plate(rect(w/32, d/32, 0), h, at=pos(x,y,z), finish=mat, r=0, edge=0)

    def jumper(mat, *points):
        k.pipe([pos(*p) for p in points], .048, bend=.105, n=6,
               ends=(None,None), finish=mat)

    k.finishes.update({
        'deadAlloy': ('paint',0x667984,0x9DAAAE),
        'pin': ('paint',0xA4724B,0xCC9E72),
        'link': ('glow',0x5DFFC6),
    })

    # Empty card cages. Long lips and dividers project past a black backplane
    # so the open slots stay deep even when seen from above.
    for x, w, rows in ((118,22,2), (237,46,3), (518,46,3), (569,48,2),
                       (691,46,3), (739,41,2)):
        panel('pad', x, 75, .24, w, 18, 1.76 if x == 739 else 2.71)
        for side in (-1,1):
            panel('iron', x+side*(w/2-1.5), 80, .19, 3, 19, 1.85 if x == 739 else 2.83)
        panel('hull', x, 81, .27, w-4, 13, .39)
        for i in range(rows):
            z = .74+i*.62
            panel('deadAlloy' if i else 'slate', x, 83, z, w-5, 14, .49)
            panel('night', x, 89, z+.09, w-9, 5, .31)
            for j in range(1, 2 if w < 30 else 5):
                dx = (w-9)*(j/(2 if w < 30 else 5)-.5)
                panel('deadAlloy', x+dx, 91, z+.06, 1.6, 6, .38)
            panel('slate', x, 91, z+.38, w-8, 7, .085)
            if i==0 and w>=30:
                for j in range(5):
                    panel('pin',x+(w-9)*(.2*j-.4),92,z+.104,3,3,.066)
        for side in (-1,1):
            panel('deadAlloy',x+side*(w/2-2),87,.13,3,12,.53)
        panel('dark',x,84,.05,w-2,19,.27)
        if x != 739:
            z = .74+rows*.62
            panel('hull', x, 82, z, w-4, 13, 3.01-z)
            panel('slate', x, 85, 2.92, w, 18, .14)
            # Each backplane takes a recessed comb and a removable power
            # block. The contact fingers show in the empty port row.
            panel('iron',x,78,3.01,w-6,13,.22)
            for dx in (-.26,.26):
                panel('hull',x+w*dx,82,3.16,w*.29,11,.16)
            if rows == 2:
                panel('dark', x, 88, 2.08, w-8, 6, .65)
                panel('iron', x, 91, 2.47, w*.47, 6, .11)

    # Two abandoned cross-connects and one surviving return to the reporter.
    for a, za, b, zb, sag, mat in (
            (503.2,2.22, 532.8,1.60,.53,'iron'),
            (525.4,2.22, 553.4,.98,.31,'rubber'),
            (676.2,1.60, 698.4,2.22,.55,'dark'),
            (210,1.78, 222.2,2.22,.87,'bus')):
        for x,z in ((a,za),(b,zb)):
            panel('brass' if mat == 'bus' else 'steel', x, 93, z-.085, 4.7, 9, .17)
        jumper(mat, (a,96,za), (a,101,za), (a+2,102,sag+.19),
               ((a+b)/2,102,sag), (b-2,100,sag+.13), (b,99,zb), (b,96,zb))

    # A pale service hood isolates the last powered unit from the dead bays.
    panel('dark', 197, 75, .33, 32, 22, 2.57)
    panel('cold', 199, 85, 2.39, 31, 23, .14)
    panel('bus', 199, 95, 2.35, 25, 5, .09)
    panel('iron', 200, 85, 1.12, 29, 23, .19)
    panel('pad', 200, 87, .55, 22, 8, .45)
    block('rubber', 200, 77, 1.13, 28, 17, 2.44)
    block('enamel', 200, 86, 1.28, 22, 12, 2.3)
    block('steel', 200, 86, 2.21, 26, 19, 2.36)
    block('dark', 200, 90, 1.42, 18, 12, 2.15)
    # Light comes through a recessed lens behind two brass protector
    # cheeks. The feed enters the underside of the transmitter.
    for side in (-1,1):
        panel('pin',200+side*11,94,1.38,4,9,.84)
    panel('deadAlloy',200,93,1.31,26,12,.15)
    panel('returnLoom',200,96,2.13,23,9,.12)
    panel('link',200,98,1.174,17,5,.075)
    for r, y, d, mat in ((.416,94,.20,'iron'),(.357,98,.12,'pad'),(.289,100,.112,'link')):
        k.lathe([(0,0),(r,0),(r,d-.041),(r-.034,d),(0,d)],
                sides=16,r=0,at=pos(200,y,1.824),turn=(90,0,0),finish=mat,
                group='beacon' if mat=='link' else 'static')
    wire('bus',.098,(195,105,-.18),(195,105,.26),(195,91,.49),(195,91,1.22))
    wire('rubber',.082,(204,114,-.17),(204,107,.11),(205,93,.33),(205,93,1.22))
    for x in (195,205):
        jumper('iron', (x,87,2.44), (x,87,2.88), (x+2,84,3.04), (x+2,71,3.04))

    # Wall yoke and rotatable camera. The bearing is bolted into the bulkhead.
    block('iron', 743, 77, 2.1, 25, 16, 2.88)
    block('dark', 743, 89, 2.26, 10, 25, 2.54)
    k.lathe([(0,0),(.22,0),(.22,.31),(0,.31)], sides=12, finish='iron', at=pos(743,98,2.43))
    k.pivot('eye', pos(743,98,2.71))
    block('hull', 743, 102, 2.61, 24, 33, 3.28, .09, 'eye')
    block('cold', 743, 101, 3.12, 28, 36, 3.38, .11, 'eye')
    for r, y, depth, mat in ((.285,114,.25,'iron'),(.232,120,.16,'pad'),(.147,124,.142,'sodium')):
        k.lathe([(0,0),(r,0),(r,depth-.024),(r-.018,depth),(0,depth)],
                sides=16, at=pos(743,y,2.94), turn=(90,0,0), finish=mat, group='eye')
