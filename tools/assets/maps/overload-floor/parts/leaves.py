"""Withdrawn race guards and their three load paths. XY dimensions in plan units."""
from math import cos, sin, pi

from kit.shapes import arc, circle, rect


def build(k):
    def point(x, y, z):
        return x/32, -y/32, z

    def slab(x, y, end, south, base, top, finish, bevel=.025, corner=2):
        w, d = end-x, south-y
        k.plate(rect(w/32, d/32, min(corner, w*.19, d*.19)/32), top-base,
                at=point(x+w/2, y+d/2, base), edge=bevel, finish=finish, wear=.54,
                group='reflect' if finish in ('violet','ceramic','seat') else 'static')

    def pin(x, y, z, size=3):
        for r, low, high, finish, sides in (
                (size, -.05, .035, 'pad', 10), (size*.69, -.015, .08, 'steel', 6),
                (size*.32, .04, .094, 'dark', 6)):
            k.plate(circle(r/32, n=sides), high-low, at=point(x, y, z+low),
                    edge=0, finish=finish)

    def flush_pin(x, y, z, size):
        # Shallow countersunk keepers inside the original carriage envelope.
        for r, top, finish, n in ((size,.009,'pad',10),(size*.7,.017,'steel',6)):
            k.plate(circle(r/32,n=n), .04+top, at=point(x,y,z-.04),
                    edge=0, finish=finish)

    def line(path, radius, finish, n=10):
        k.pipe([point(*p) for p in path], radius=radius, n=n, ends=(None, None),
               finish=finish, bend=radius*1.7)

    def channel(x, end, y, z, reverse=False):
        slab(x, y-6, end, y+6, z-.08, z+.04, 'blued')
        slab(x+1, y-4.8, end-1, y+4.8, z, z+.085, 'brass', .016)
        # Old oil in the sheltered gutter. Bright ploughed ends face the stop.
        slab(x+2, y+2.6, end-2, y+4, z+.04, z+.104, 'umber', .006)
        for offset, fraction, width, finish in (
                (-3, .91, .86, 'copper'), (-1, .79, .69, 'alloy'), (1, .51, .49, 'steel')):
            a, b = 3, (end-x)*fraction
            outline = [(a, -width), (a+3, -width), (b, width*.4),
                       (b-5, width*.73), (a+1, width)]
            k.plate([((end-u if reverse else x+u)/32, -(y+offset+v)/32)
                     for u, v in outline], .056, at=(0, 0, z+.05), edge=0, finish=finish)

    def sector(x, y, inner, outer, a, b, z, count):
        def band(r, R, lo, hi, bottom, top, finish, edge=0):
            n = max(2, round((hi-lo)/5))
            profile = arc(0, 0, R/32, lo, hi, n) + arc(0, 0, r/32, hi, lo, n)
            k.plate(profile, top-bottom, at=(0, 0, bottom), edge=edge, finish=finish)

        with k.placed(at=point(x, y, z)):
            band(inner, outer, a, b, -.63, -.14, 'shell')
            band(inner+1, outer-1, a+.3, b-.3, -.21, -.07, 'indigo')
            band(inner+2, inner+6, a+.7, b-.7, -.13, .02, 'brass', .012)
            band(outer-4, outer-2, a+.6, b-.6, -.12, .01, 'iron')
            # The lower flange and its compressed seal show inside the well.
            band(inner-.4, inner+3, a+.4, b-.4, -.56, -.43, 'iron')
            band(inner-.7, inner+2, a+.6, b-.6, -.38, -.27, 'copper')
            step = (b-a)/count
            for i in range(count):
                with k.placed(turn=a+(i+.5)*step):
                    span = step*.5-.55
                    exposed = (count == 5 and i in (1,4)) or (count == 3 and i == 1)
                    paint = ('lilac', 'violet', 'ceramic', 'edge', 'violet')[i]
                    band(inner+6.6, outer-4.6, -span, span, -.15, -.017, 'pad')
                    band(inner+7, outer-5, .3-span, span-.3, -.05, .048,
                         'liner' if exposed else paint, .014)
                    # Pivot in a fork on the inner lip. The sliding heel
                    # bears against the outer guide when the lid is closed.
                    u = inner+10
                    for v in (-3.5, 3.5):
                        slab(u-3, v-1, u+3, v+1, .014, .119, 'iron', 0, 0)
                    line([(u,-4,.102),(u,4,.102)], .048, 'steel', 8)
                    slab(outer-15,-3.6,outer-6,3.6,.02,.081,'night',0,1)
                    slab(outer-14,-2,outer-9,2,.06,.113,'steel',0,0)
                    pin(outer-9, 0, .081, 2.45)
                    if exposed:
                        slab(u+2,-7,outer-14,7,.01,.072,'ash',0,2)
                        for v in (-4,4):
                            line([(u+1,v,.101),(outer-13,v,.101)], .066, 'copper', 8)
                        slab(u+4,-6,u+8,6,.062,.18,'brass',.012,1)
                    elif step > 10:
                        band(u+4,outer-6,span-3.1,span-.7,.025,.075,'satin')

    def ram(x, end, y, z):
        # Polished piston runs into a gland and a heat-blued cylinder.
        gland = x+(end-x)*.43
        for a, b, radius, finish in (
                (x, gland+2, .119, 'steel'), (gland, end, .176, 'blued'),
                (gland-1, gland+4, .207, 'brass'), (end-9, end-5, .2, 'iron')):
            line([(a,y,z), (b,y,z)], radius, finish, 12)

    # Full square sill under each low northern apron, including the drive corner.
    for x, y, w, d in ((390, 576, 85, 78), (604, 208, 112, 104), (1036, 586, 180, 108)):
        slab(x, y, x+w, y+d, -.48, .22, 'seat', .016, 0)
        slab(x+1, y+25, x+w-1, y+d-1, .14, .59, 'ash', .055, 4)
        slab(x+3, y+26, x+w-3, y+d-3, .52, .78, 'shell', .039, 3)

    # The middle of the shoe is relieved down to the bearing's insulated rails.
    slab(444, 579, 488, 634, -2.94, -1.14, 'hull', 0, 0)
    slab(449, 582, 483, 630, -1.23, -.34, 'iron', 0, 0)
    slab(466, 580, 490, 619, -.48, -.32, 'dark', 0, 0)
    for y in (584, 616):
        slab(453, y-5, 498, y+5, -.98, -.43, 'race', 0, 0)
    sector(600, 598, 91, 123, 167, 174, -.32, 1)
    sector(600, 598, 91, 123, 187, 205, -.32, 2)
    slab(396, 611, 468, 648, .7, .91, 'violet', .05, 5)
    for y in (619, 640):
        channel(400, 467, y, .91)
    slab(397, 612, 410, 647, .83, 1.07, 'porcelain')
    slab(408, 615, 413, 644, .87, 1.045, 'steel')
    for y in (619, 640):
        pin(403, y, 1.07)
    slab(450, 613, 469, 646, .84, 1.07, 'shell', .052, 4)
    slab(454, 645, 465, 652, .39, .87, 'brass')
    # Spring seat and split retainer at the west stop.
    slab(452, 615, 467, 644, 1.014, 1.133, 'violet', .014, 3)
    for y in (619, 640):
        flush_pin(460, y, 1.133, 2.8)
    slab(449,605,470,615,.62,.846,'iron',.016,1)
    for x in (455,464):
        pin(x,609,.846,2)
    line([(406,629,.96), (456,629,.96)], .104, 'iron')
    line([(411+i*.6, 629+3.26*cos(i*pi/4), .96+.102*sin(i*pi/4))
          for i in range(73)], .029, 'steel', 6)

    # Parked half in the crescent. Twin deep ways go into the east shaft wall.
    for y in (253, 279):
        slab(445, y-6, 629, y+6, -2.58, -1.15, 'hull', 0, 0)
        slab(441, y-4, 622, y+4, -1.24, -.82, 'iron', 0, 0)
    slab(581, 235, 633, 301, -4.4, -.4, 'shell', .06)
    sector(503, 365, 88, 129, 53, 135, -.48, 5)
    # The last three of the 22 lids sit below the end of the upper
    # carriage. Offset journals leave an open drop inside the bend.
    for y in (304,337):
        slab(342,y-6,464,y+6,-3.15,-2.16,'hull',0,0)
        slab(338,y-4,461,y+4,-2.31,-1.98,'iron',0,0)
        slab(353,y-7,376,y+7,-2.26,-1.82,'brass',.011,1)
    slab(443,271,463,348,-3.38,-1.72,'indigo',0,0)
    sector(461,383,88,129,126,169.8,-1.46,3)
    slab(556, 251, 603, 292, -1.03, -.56, 'race', 0, 0)
    channel(567, 600, 282, -.56, True)
    slab(578, 239, 602, 273, -.68, -.3, 'violet', .056, 4)
    for y in (247, 265):
        pin(590, y, -.3)
    # Stationary ways under the exposed end of the north shield.
    for y in (253, 279):
        slab(447, y-2, 584, y+2, -.89, -.773, 'steel', 0, 0)
    slab(610, 244, 634, 305, .69, 1.08, 'ceramic', .065, 6)
    slab(688, 234, 714, 309, .67, .86, 'iron', 0, 0)
    slab(681, 245, 710, 306, .71, 1.07, 'violet', .075, 5)
    slab(627, 248, 692, 281, .73, .81, 'pad')
    for a, b, radius, finish in ((626, 660, .152, 'steel'), (651, 688, .207, 'blued'),
                                  (650, 655, .236, 'brass'), (674, 679, .234, 'iron')):
        line([(a,264,.92), (b,264,.92)], radius, finish, 12)
    line([(629,278,.94), (645,295,.89), (668,298,.88), (686,280,.98)], .074, 'rubber')
    for x in (638, 641, 644):
        line([(x, x-351.5,.91), (x+1.6,x-349.9,.91)], .086, 'linen', 8)
    for radius, low, high, finish in ((.17,1.02,1.12,'umber'), (.143,1.09,1.16,'brass')):
        k.plate(circle(radius, n=10), high-low, at=point(622,291,low), finish=finish)
    for y in (253, 296):
        pin(697, y, 1.07, 4)
    # Forked clevis and guide shoes capture the cylinder head.
    for y in (251, 277):
        slab(632,y-3,683,y+3,.76,.852,'dark',0,0)
        slab(633,y-1.6,680,y+1.6,.813,.887,'brass',0,0)
        slab(630,y-4,642,y+4,.816,.981,'seat',.016,1)
        pin(637,y,.981,2)
    slab(614,249,630,278,1.02,1.111,'violet',.018,3)
    flush_pin(622,264,1.111,4)
    slab(615, 300, 629, 311, .32, .85, 'steel')

    # Opposite shield lip follows the nose. A boxed return carries it into the bank.
    slab(783, 495, 863, 528, -3.48, -1.03, 'hull', 0, 0)
    slab(771, 501, 846, 523, -1.17, -.74, 'iron', 0, 0)
    sector(707, 560, 77, 119, 12, 36, -.44, 2)

    # Receiver extends through the cut wall. Temper bands flank the renewed jaw.
    slab(1194, 592, 1241, 684, -1.82, .18, 'hull', 0, 0)
    slab(1191, 624, 1233, 679, .12, .75, 'iron', 0, 0)
    slab(1042, 621, 1210, 688, .72, .9, 'race', .045, 5)
    for y in (635, 672):
        slab(1046, y-10, 1174, y+10, .83, 1, 'ceramic', .036)
        channel(1050, 1167, y, 1, True)
        slab(1160, y-9, 1171, y+9, .93, 1.135, 'steel')
    slab(1169, 624, 1207, 684, .85, 1.03, 'blued', .05, 5)
    slab(1166, 627, 1175, 681, .91, 1.165, 'brass')
    slab(1179, 629, 1202, 679, .98, 1.07, 'tile')
    for y in (636, 672):
        pin(1190, y, 1.07, 4)
    # Long drawbar, with both guide slippers locked to one moving yoke.
    slab(1051,646,1168,661,.86,.939,'pad',0,0)
    ram(1071,1170,653.5,.946)
    slab(1050,626,1074,681,.95,1.115,'oxide',.025,4)
    slab(1054,631,1069,676,1.066,1.146,'warm',.012,3)
    for y in (635,672):
        slab(1048,y-6,1078,y+6,.956,1.128,'shell',.013,2)
        flush_pin(1061,y,1.146,3.6)
        slab(1072,y-4,1080,y+4,1.054,1.153,'steel',.009,1)
    # A removable saddle spans the barrel. Its feet land on the two beds.
    for y in (644,663):
        slab(1128,y-3,1141,y+3,.87,1.12,'iron',0,0)
    slab(1127,640,1142,667,1.087,1.148,'ceramic',.014,2)
    for y in (644,663):
        flush_pin(1134.5,y,1.148,2.4)
    # Front access cheeks are recessed behind the edge of the sill.
    for x, width, finish in ((1048,37,'violet'),(1088,61,'seat'),(1152,50,'blued')):
        slab(x,686,x+width,693.25,.29,.715,'dark',0,0)
        slab(x+2,690,x+width-2,693.55,.35,.671,finish,.016,1)
        slab(x+6,691,x+width-6,693.82,.475,.553,'pad',0,0)
    slab(1199, 641, 1223, 665, .63, 1.01, 'dark', 0, 0)
    line([(1216,653,.82), (1233,653,.82), (1247,657,.46), (1247,660,-3.1), (1210,660,-3.1)],
         .155, 'rubber')
    slab(1204, 649, 1227, 673, -3.58, -1.63, 'hull', 0, 0)
    line([(1217,653,.82), (1228,653,.82)], .199, 'copper')

    # Sliding keys enter the outer magazine through the western casting.
    # Their flush covers lie just beyond the compressed spring seats.
    for y, start in ((619,304),(640,297)):
        slab(start,y-7,400,y+7,-.187,.012,'dark',.009,3)
        slab(start+3,y-4,397,y+4,-.075,.026,'iron',.007,2)
        slab(start+7,y-1.6,393,y+1.6,-.049,.038,'brass',0,0)
        for u in (start+6,383):
            slab(u-4,y-8,u+4,y+8,-.035,.051,'blued',0,1)
            flush_pin(u,y,.051,2.25)
    slab(390,612,399,646,.131,.627,'violet',.018,2)
    for y in (619,640):
        line([(394,y,.36),(389,y,.36),(383,y,.222),(383,y,.032)],.103,'iron',8)

    # Open inspection cut in the east actuator. The fixed vane splits
    # the long light, keeping the drawbar readable at the end of the hold.
    for y in (643,664):
        slab(1078,y-2,1167,y+2,.844,.988,'night',0,0)
        k.plate(rect(85/32,.072,0),.109,at=point(1122,y,.891),edge=0,finish='hot',group='seam')
    for x in (1093,1118,1155):
        for y in (643,664):
            slab(x-2,y-3,x+2,y+3,.92,1.023,'blued',0,0)
