"""Withdrawn race guards and their three load paths. XY dimensions in plan units."""
from importlib import import_module
from math import cos, sin, pi

from kit.shapes import circle, rect

segment = import_module('containment-annulus.parts.core').segment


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
                    edge=.008, finish=finish)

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
        with k.placed(at=point(x, y, z)):
            segment(k, inner/32, outer/32, a, b, -.63, -.14, 'shell')
            segment(k, (inner+1)/32, (outer-1)/32, a+.3, b-.3, -.21, -.07, 'indigo')
            segment(k, (inner+2)/32, (inner+6)/32, a+.7, b-.7, -.13, .02, 'brass')
            segment(k, (outer-4)/32, (outer-2)/32, a+.6, b-.6, -.12, .01, 'iron')
            step = (b-a)/count
            for i in range(count):
                start = a+i*step
                segment(k, (inner+7)/32, (outer-5)/32, start+.6, start+step-.6,
                        -.15, .06, 'ceramic' if i else 'edge')
                angle = (start+step-2.6)*pi/180
                pin((outer-10)*cos(angle), -(outer-10)*sin(angle), .06, 2.4)

    # Full square sill under each low northern apron, including the drive corner.
    for x, y, w, d in ((390, 576, 85, 78), (604, 208, 112, 104), (1036, 586, 180, 108)):
        slab(x, y, x+w, y+d, -.48, .22, 'seat', .016, 0)
        slab(x+1, y+25, x+w-1, y+d-1, .14, .59, 'ash', .055, 4)
        slab(x+3, y+26, x+w-3, y+d-3, .52, .78, 'shell', .039, 3)

    # The middle of the shoe is relieved down to the bearing's insulated rails.
    slab(444, 579, 488, 634, -2.94, -1.14, 'hull')
    slab(449, 582, 483, 630, -1.23, -.34, 'iron')
    slab(466, 580, 490, 619, -.48, -.32, 'dark')
    for y in (584, 616):
        slab(453, y-5, 498, y+5, -.98, -.43, 'race')
    sector(600, 598, 91, 123, 167, 174, -.32, 1)
    sector(600, 598, 91, 123, 187, 205, -.32, 2)
    slab(396, 611, 468, 648, .7, .91, 'violet', .05, 5)
    for y in (619, 640):
        channel(400, 467, y, .91)
    slab(397, 612, 410, 647, .83, 1.07, 'porcelain')
    slab(408, 615, 413, 644, .87, 1.07, 'steel')
    for y in (619, 640):
        pin(403, y, 1.07)
    slab(450, 613, 469, 646, .84, 1.15, 'shell', .052, 4)
    slab(454, 645, 465, 652, .39, .87, 'brass')
    for x in (458, 466):
        pin(x, 605, .78, 2)
    line([(406,629,.96), (456,629,.96)], .104, 'iron')
    line([(411+i*.48, 629+3.26*cos(i*pi/4), .96+.102*sin(i*pi/4))
          for i in range(89)], .029, 'steel', 6)

    # Parked half in the crescent. Twin deep ways go into the east shaft wall.
    for y in (253, 279):
        slab(445, y-6, 629, y+6, -2.58, -1.15, 'hull')
        slab(441, y-4, 622, y+4, -1.24, -.82, 'iron')
    slab(581, 235, 633, 301, -4.4, -.4, 'shell', .06)
    sector(503, 365, 88, 129, 53, 135, -.48, 5)
    slab(556, 251, 603, 292, -1.03, -.56, 'race')
    channel(567, 600, 282, -.56, True)
    slab(578, 239, 602, 273, -.68, -.3, 'violet', .056, 4)
    for y in (247, 265):
        pin(590, y, -.3)
    slab(610, 244, 634, 305, .69, 1.08, 'ceramic', .065, 6)
    slab(688, 234, 714, 309, .67, .86, 'iron')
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
    slab(615, 300, 629, 311, .32, .85, 'steel')

    # Opposite shield lip follows the nose. A boxed return carries it into the bank.
    slab(783, 495, 863, 528, -3.48, -1.03, 'hull')
    slab(771, 501, 846, 523, -1.17, -.74, 'iron')
    sector(707, 560, 77, 119, 12, 36, -.44, 2)

    # Receiver extends through the cut wall. Temper bands flank the renewed jaw.
    slab(1194, 592, 1241, 684, -1.82, .18, 'hull')
    slab(1191, 624, 1233, 679, .12, .75, 'iron')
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
    for a, b, finish in ((1051, 1092, 'shell'), (1094, 1155, 'seat')):
        slab(a, 646, b, 661, .86, .99, finish)
        for x in (a+6, b-6):
            pin(x, 653, .99)
    slab(1199, 641, 1223, 665, .63, 1.01, 'dark')
    line([(1216,653,.82), (1233,653,.82), (1247,657,.46), (1247,660,-3.1), (1210,660,-3.1)],
         .155, 'rubber')
    slab(1204, 649, 1227, 673, -3.58, -1.63, 'hull')
    line([(1217,653,.82), (1228,653,.82)], .199, 'copper')
