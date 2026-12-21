"""Cut pressure shell, exposed distribution banks and the sealed transfer."""
from importlib import import_module
from math import atan2, degrees, hypot

from kit.shapes import circle, outline, rect

blank = import_module('overload-floor.parts.stock').blank

HULL = import_module('overload-floor.parts.deck').HULL


def build(k):
    def block(x, y, w, d, lo, hi, finish, r=0, group='static'):
        if not r:
            k.add(blank(rect(w/32,d/32,0),hi-lo),at=(x/32,-y/32,lo),finish=finish,group=group)
            return
        k.plate(rect(w / 32, d / 32, r / 32), hi - lo,
                at=(x / 32, -y / 32, lo), finish=finish, group=group, wear=.64)

    def line(points, radius, finish, group='static'):
        k.pipe([(x / 32, -y / 32, z) for x, y, z in points], radius,
               n=10, ends=(None, None), finish=finish, group=group)

    def return_bay(start, end, h, hand, fins):
        # The ram lies in the open crown. Its two shoes carry the load
        # through the face frame to the continuous foot of the bulkhead.
        width = end-start
        centre = (start+end)/2

        def plate(t, y, w, d, lo, hi, finish, group='static'):
            block(centre+hand*t, y, w, d, lo, hi, finish, 0, group)

        reach = width/2-6
        plate(0, -12, width, 16, h-.19, h-.105, 'pad')
        plate(0, -18.75, width, 4, h-.15, h+.075, 'iron')
        plate(0, -4, width, 5, h-.18, h+.05, 'shell')
        for side in (-reach, reach):
            plate(side, -10, 12, 18, -.18, h+.10, 'smoke')
            plate(side, -11, 8, 21, h-.20, h+.15, 'edge')
            plate(side, -2.25, 6, 4, .04, h+.065, 'apron')
        rod = centre+hand*reach
        tail = centre-hand*reach
        line([(tail,-11,h-.012),(rod,-11,h-.012)], .081, 'steel')
        line([(tail,-11,h-.012),(centre,-11,h-.012)], .145, 'oxide')
        plate(-2, -11, 7, 13, h-.16, h+.155, 'brass')
        plate(-reach*.59, -11, reach*.71, 18, h+.07, h+.16,
              'ceramic' if h > 1 else 'apron', 'reflect')
        if h < .6:
            return

        # A removable screen shares the rebate with the two exposed
        # service lines. Only the hot bays have a stack of cooling leaves.
        clear = width-24
        plate(0, -5, clear+3, 3, .04, h-.13, 'night')
        plate(0, -3, clear+3, 4.5, .08, .19, 'iron')
        for level, metal in ((.28, 'copper'), (h-.26, 'slate')):
            plate(0, -3, clear+2, 4, level-.045, level+.045, metal)
        size = clear*.41
        seat = (clear-size)/2-2
        plate(seat, -3.2, size, 5, .14, h-.16, 'blued')
        plate(seat, -2, size-6, 3, .22, h-.24, 'pad')
        if fins:
            for n in range(4):
                z = .27+n*(h-.62)/3
                plate(seat, -1.5, size-9, 3, z, z+.063, 'iron')
        else:
            plate(seat, -1.5, size-9, 3, .26, h-.29, 'race')
        plate(-clear*.23, -2.5, 6, 4.5, .13, h-.10, 'violet')

    # Offset adjacent sides to their common intersection. The cut reveals a
    # continuous lower gallery, including through the re-entrant east corner.
    normals = []
    for (x, y), (u, v) in zip(HULL, HULL[1:] + HULL[:1]):
        length = hypot(u - x, v - y)
        normals.append(((v - y) / length, (x - u) / length))

    def point(i, offset):
        x, y = HULL[i]
        a, b = normals[i - 1]
        c, d = normals[i]
        scale = offset / (1 + a*c + b*d)
        return x + (a+c)*scale, y + (b+d)*scale

    for i, (x, y) in enumerate(HULL):
        j = (i + 1) % len(HULL)
        u, v = HULL[j]
        mid = (y + v) / 2
        height = (1.48 if mid < 125 else 1.13 if mid < 220 else
                  .72 if mid < 350 else .39 if mid < 500 else .10)

        def strip(a, b, lo, hi, finish, group='static'):
            loop = [point(i, a), point(j, a), point(j, b), point(i, b)]
            k.add(blank(outline([(px/32,-py/32) for px,py in loop],0),hi-lo),
                  at=(0, 0, lo), finish=finish, group=group)

        if y == v == 990:
            strip(29, 161, -3.25, -2.64, 'graphite', 'exterior')
            # Leave the sill and its rails exposed through the full throat.
            for a, b in ((u, 414), (530, x)):
                block((a+b)/2, 1000.5, b-a, 21, -3.4, .10, 'hull')
                block((a+b)/2, 998, b-a, 14, .04, .165, 'race')
                block((a+b)/2, 1016, b-a, 18, -2.91, -.11, 'ash')
            continue
        # Stop short of the cabinets and the flexible receiver connection.
        span = hypot(u-x, v-y)
        bay = None
        if i in (0, 1, 2, 5, 6, 7, 9, 10, 11, 12, 25):
            bay = (50 if i==9 else 6, span-6)
        if bay:
            strip(0, 21, -3.4, .115, 'hull')
            strip(5, 21, .06, height-.14, 'hull')
            strip(0, 6, height-.19, height+.025, 'race')
            strip(16, 21, height-.18, height+.04, 'shell')
        else:
            strip(0, 21, -3.4, height, 'hull')
            strip(1, 15, height-.06, height+.065, 'race')
        strip(17, 35, -2.91, height-.21, 'ash')
        strip(29, 161, -3.25, -2.64, 'graphite', 'exterior')
        strip(135, 160, -2.82, -1.16, 'ash', 'exterior')
        strip(126, 145, -1.55, -1.35, 'dark', 'exterior')
        with k.placed(at=((x+u)/64, -(y+v)/64, 0),
                      turn=degrees(atan2(y-v, u-x))):
            # Deep transverse frames tie the two skins to the utility trench.
            block(0, -80, 14, 122, -2.82, -1.67, 'hull', 0, 'exterior')
            block(0, -39, 22, 23, -2.21, -.58, 'smoke', 0, 'exterior')
            if bay:
                a, b = bay
                return_bay(a-span/2, b-span/2, height,
                           -1 if i in (1, 7, 9, 11) else 1, i in (2, 6, 9))
                for start, end in ((0, a), (b, span)):
                    if end-start > 8:
                        block((start+end-span)/2, -10, end-start+1, 18,
                              -.12, height+.065, 'shell')
                continue
            if mid < 125:
                # The open cabinets replace these tall inner shields.
                if x < 470 and u > 285 or x < 1090 and u > 920:
                    continue
            block(0, -9, span*.82, 15, -.41, height+.08, 'shell', 2)
            if mid < 500:
                block(0, -10, span*.70, 19, .06, height+.13,
                      'ceramic' if mid < 220 else 'apron', 3)
                block(-span*.29, -7, 7, 13, -.09, height+.17, 'iron', 1)

    for offset, z, radius, finish in ((58, -1.40, .32, 'smoke'),
                                       (84, -1.48, .23, 'umber'),
                                       (105, -1.56, .145, 'iron')):
        path = [(*point(i, offset), z) for i in range(len(HULL))]
        # Both ends turn up under the transfer sleeve.
        line([(413, 990+offset, -.37), (413, 990+offset, z)] + path[20:] + path[:20] +
             [(531, 990+offset, z), (531, 990+offset, -.37)], radius, finish, 'exterior')

    # East return risers, with the receiver's flexible connection left free.
    for x, y, sign in ((1244, 250, -1), (1270, 370, 1),
                       (1236, 508, -1), (1161, 780, 1)):
        block(x+31, y, 35, 44, -2.73, -.46, 'shell', 4, 'exterior')
        block(x+38, y, 29, 39, -.65, -.37, 'violet', 3, 'reflect')
        for dy, finish in ((-9, 'linen'), (9, 'graphite')):
            line([(x+33, y+dy, -.55), (x+33, y+dy, .12),
                  (x+68, y+dy, .12), (x+85, y+dy+sign*24, -.35),
                  (x+85, y+dy+sign*31, -1.61)], .17, finish, 'exterior')
            block(x+33, y+dy, 16, 15, -.47, -.21, 'blued', 2, 'exterior')

    # The cut at the starboard arm exposes a jacketed bypass and a bank of
    # strainers downstream of the feeder. The tubes turn into the two risers.
    for x,y,a in ((1250,251,-77),(1274,353,-97),(1258,476,-111)):
        with k.placed(at=(x/32,-y/32,0),turn=a):
            block(55,-55,108,57,-2.63,-1.03,'hull',0,'exterior')
            block(55,-46,101,32,-1.22,-.63,'shell',3,'exterior')
            block(55,-42,87,28,-.85,-.54,'smoke',2,'reflect')
            for offset in (17,91):
                block(offset,-46,15,53,-1.09,-.22,'iron',2,'exterior')
                block(offset,-44,8,47,-.53,-.16,'oxide',1,'reflect')
            if y!=353:
                for offset,material in ((-38,'linen'),(-56,'copper')):
                    line([(17,offset,-.48),(37,offset,-.17),(74,offset,-.17),
                          (91,offset,-.46)],.145,material,'exterior')
            else:
                for u in (35,55,75):
                    block(u,-46,16,42,-1.31,-.23,'indigo',3,'exterior')
                    block(u,-45,12,35,-.52,-.13,'edge',2,'reflect')
                    block(u,-39,8,11,-.26,-.04,'brass',1,'exterior')
    # Raking heat under the cabinets catches the return at the bottom of the wall.
    for x,y,angle,width in ((364,43,0,180),(1012,69,-13,134)):
        with k.placed(at=(x/32,-y/32,0),turn=angle):
            for side in (-1,1):
                u=side*(width/4+9)
                if side<0 and x==364:
                    continue
                block(u,-2,width/2-21,8,-.25,1.33,'shell',1,'reflect')
                block(u,1,width/2-26,5,.34,1.18,'violet',1,'reflect')
                for level in (.48,.69,.90):
                    block(u,4,width/2-31,3,level,level+.07,'iron')
    with k.placed(at=(309/32,-54/32,0),turn=11.6):
        block(0,-2,67,9,-.25,1.33,'shell',1,'reflect')
        block(0,1,62,5,.34,1.18,'violet',1,'reflect')
        for level in (.48,.69,.90):
            block(0,4,58,3,level,level+.07,'iron')
    # Local +y runs toward the deck. Both cabinets open to the south.
    for relay, x, y, z, angle in ((False, 364, 43, 1.75, 0),
                                  (True, 1012, 69, 1.95, -13)):
        with k.placed(at=(x/32, -y/32, 0), turn=angle):
            top = 2.92 if relay else 3.14
            left, right = (-88, 75) if relay else (-75, 101)
            centre = (left+right)/2
            width = right-left
            # Recessed plenum with a slotted fire screen behind the contacts.
            block(centre, -38, width, 16, -.9, top-.09, 'indigo', 3)
            block(centre, -29, width-13, 6, 1.39, top-.18, 'pad')
            for n in range(7):
                h = 1.61 + n*.17
                block(centre, -26, width-18, 4, h, h+.048, 'grate')
            block(centre, -34, width+3, 26, top-.17, top, 'violet', 3, 'reflect')
            block(centre, -35, width-6, 19, top-.04, top+.06, 'ceramic', 3, 'reflect')
            for side in (left, right):
                block(side, -25, 12, 39, -.32, top-.06, 'violet', 3, 'reflect')
                block(side, -17, 8, 23, .24, top+.015, 'ivory', 2, 'reflect')
            # The west porcelain bank has a continuous tie beam. On the
            # relay the beam breaks at the service hood over the bends.
            stop = 5 if relay else left+6
            run = right-6-stop
            mid_run = stop+run/2
            block(mid_run, -13, run+2, 22, 1.32, 1.48, 'pad')
            block(mid_run, -3, run, 5, 1.35, 1.54, 'iron')
            block(mid_run, -26, run, 9, top-.22, top+.012, 'smoke')
            for pos in (stop+5, right-11):
                block(pos, -34, 7, 28, top-.13, top+.09, 'iron')
            if relay:
                block(-48, -18, 53, 23, 2.92, 2.985, 'pad')
                for t in range(5):
                    block(-68+10*t, -18, 5, 25, 2.95, 3.02, 'ceramic', 0, 'reflect')
            else:
                for pos in (-41, 12, 68):
                    block(pos, -34, 31, 11, top+.025, top+.078, 'indigo')
                    block(pos, -34, 24, 5, top+.052, top+.095, 'copper')
            # Copper shoe disappears into the floor bus below the diffuser.
            block(0, -10, 33, 17, -.22, z+.26, 'indigo', 3)
            block(0, -4, 20, 7, -.12, z+.11, 'copper', 1)
            block(0, -1.25, 5, 3, .04, z-.15, 'hot', 0, 'seam')
            block(0, -4, 29, 9, z-.19, z+.18, 'warm', 2, 'reflect')
            block(0, 0, 23, 2, z-.085, z+.085, 'lamp', .8)
            block(0, -13, 15, 22, z+.13, 2.56, 'blued', 2)
            block(centre, -15, width-11, 6, 2.39, 2.53, 'copper', 1)
            if relay:
                # Return bends share a common collector under the heat hood.
                for n, material in enumerate(('umber', 'linen', 'oxide')):
                    a = -71+n*18
                    line([(a, -12, 1.36), (a, -12, 2.29),
                          (a+10, -12, 2.68), (a+10, -38, 2.68)],
                         .155, material)
                    for h in (1.71, 2.21):
                        block(a, -12, 14, 16, h, h+.115, 'brass', 2)
                block(-51, -14, 63, 23, 1.35, 1.68, 'blued', 3)
                block(-51, -5, 56, 6, 1.48, 1.54, 'hot', 0, 'seam')
                block(-48, -19, 62, 33, 2.81, 2.96, 'ivory', 4, 'reflect')
                stations = (23, 50)
            else:
                stations = (-55, -26, 27, 55, 81)
            for n, a in enumerate(stations):
                # Alternating porcelain skirts surround the live stud.
                def stud(radius, lo, hi, finish, group='static'):
                    k.plate(circle(radius, n=8), hi-lo, edge=0, at=(a/32, 13/32, lo),
                            finish=finish, group=group, wear=.73)

                stud(.22, 1.39, 1.66, 'blued')
                stud(.145, 1.58, 2.73, 'brass')
                for level in range(3):
                    h = 1.69 + level*.205
                    stud(.32 if level == 0 else .28, h, h+.105,
                         'warm' if n == 1 and level == 0 else 'ivory', 'reflect')
                stud(.207, 2.30, 2.43, 'copper')
                stud(.19, 2.58, 2.69, 'iron')
                if not relay:
                    line([(a, -13, 2.64), (a, -13, 2.90),
                          (a, -35, 2.90)], .092, 'linen' if n != 1 else 'umber')

    # Manual's northern transfer turned through 180 degrees. The reverse
    # cheek is inboard and the closed leaves stay part of the static shell.
    def part(run, offset, depth, width, *args):
        block(472+offset, 990+run, width, depth, *args)

    part(106, 0, 212, 164, -.62, -.16, 'night')
    part(105, 0, 212, 115, -.24, -.015, 'rubber')
    part(205, 0, 14, 162, -.41, 2.12, 'hull')
    part(198, 0, 5, 115, -.12, 1.99, 'pad', 1)
    for sign in (-1, 1):
        def bank(run, offset, *args):
            part(run, sign*offset, *args)

        bank(114, 71, 190, 20, -.37, 1.80, 'hull')
        for i, run in enumerate((52, 114, 176)):
            crown = 2.23 - .18*i
            bank(run, 68, 61, 21, -.09, crown, 'violet', 3)
            bank(run, 64, 56, 14, .04, crown+.095, 'ceramic', 2)
            for end in (-22, 22):
                bank(run+end, 68, 5, 23, -.08, crown+.16, 'steel', 1)
        bank(112, 50, 188, 5, -.075, -.003, 'iron', 1)
        bank(198, 50, 19, 9, -.11, .016, 'dark', 2)
        bank(11, 30, 5, 58, -.035, 2.40, 'dark')
        bank(11-sign*1.25, 1.4, 2.2, 3.2, .01, 2.37, 'steel')
        bank(13.5, 30, 2, 52, .12, 2.28, 'iron')
        bank(8.5, 30, 2, 51, .08, 2.32, 'slate')
        with k.placed(at=((472+sign*31)/32, -997/32, 1.21), turn=(90, 0, 180)):
            k.plate(rect(1.32, 1.91, .16), .055, edge=.012,
                    at=(0, 0, -.055), finish='cold', wear=.72)
        bank(8.06, 6, 3, 3, .04, 2.36, 'steel')
        bank(4.1, 89, 4, 66, -.32, 2.49, 'slate')
        bank(19, 89, 7, 66, -.34, 2.51, 'iron')
        bank(12, 121, 21, 5, -.39, 2.53, 'hull')
        bank(11, 89, 18, 66, -.42, -.065, 'pad')
        bank(11, 89, 20, 66, 2.45, 2.55, 'violet', 1)
        bank(11, 89, 15, 58, 2.51, 2.575, 'pad')
        # Manual's paired pocket cylinders and split guide shoes at rest.
        for run in (8, 14):
            for a, b, radius, metal in ((83, 99, .053, 'steel'),
                                        (96, 111, .083, 'indigo'),
                                        (94, 98, .091, 'brass')):
                line([(472+sign*t, 990+run, 2.61) for t in (a, b)], radius, metal)
        bank(11, 85, 15, 5, 2.49, 2.708, 'iron')
        bank(11, 109, 16, 6, 2.48, 2.70, 'ceramic', 0, 'reflect')
        for radius, lo, hi, metal in ((7.6, 2.48, 2.64, 'pad'),
                                      (6.6, 2.62, 2.71, 'steel'),
                                      (3, 2.68, 2.73, 'brass')):
            k.plate(circle(radius/32, n=10), hi-lo, edge=0,
                    at=((472+sign*77)/32, -1001/32, lo), finish=metal)
        for offset in (13, 46):
            bank(11, offset, 7.6, 15, 2.29, 2.415, 'steel')
            bank(11, offset, 5, 7, 2.35, 2.44, 'pad')
        for offset in (65, 112):
            bank(11, offset, 22, 7, 2.54, 2.72, 'steel', 1)
        for z in (.28, 1.98):
            bank(2.2, 96, 2.6, 49, z, z+.14, 'iron')
            bank(2.6, 115, 5, 13, z-.08, z+.22, 'dark', 1)
        bank(2.4, 65, 4, 16, -.09, 2.44, 'indigo', 1)
        bank(1.2, 65, 2.1, 8, .075, 2.40, 'uv')
        bank(.85, 65, 1.7, 4, .19, 2.37, 'lamp')
        for lip in (59, 71):
            bank(1.7, lip, 3, 3, .02, 2.465, 'steel', .5)
