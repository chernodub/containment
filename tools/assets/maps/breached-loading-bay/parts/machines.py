"""Eastbound terminal tractor and retracted freight clamp, in deck units."""

from math import pi

from mathutils import Matrix

from kit.shapes import circle, outline, rect, round_bar


def build(k):
    def p(x, y, z):
        return (x / 32, -y / 32, z / 32)

    def bed(x, y, w, d, bottom, top, finish, radius=3, edge=1, **options):
        k.plate(rect(w / 32, d / 32, r=radius / 32), (top - bottom) / 32,
                at=p(x, y, bottom), edge=edge / 32, finish=finish, wear=.72, **options)

    def shaft(a, b, radius, finish):
        k.sweep(round_bar(radius / 32, n=16), [p(*a), p(*b)],
                chamfer=1 / 32, finish=finish, wear=.7)

    def socket(x, y, bottom, top, radius):
        k.plate(circle(radius / 32, n=20), (top - bottom) / 32,
                holes=[circle((radius - 5) / 32, n=20)], at=p(x, y, bottom),
                edge=1 / 32, finish='brass', wear=.95)
        shaft((x, y, bottom - 1), (x, y, top - 4), radius - 2, 'night')

    # Wheel chocks hold the six tyres between the end stops of two
    # recessed rails. The trough floor and axle gaps are exposed deck.
    for y in (411,493):
        for a,b in ((322,336),(358,366),(388,468),(490,512)):
            bed((a+b)/2, y, b-a, 14, -4, .58, 'tread', 0, .34)
        for x in (328,506):
            bed(x, y, 12, 14, -2, 6, 'iron', 2)
        for x in (347,377,479):
            for d in (-1,1):
                bed(x+12*d, y, 6, 12, -1, 4, 'slate', 1)
    for x in (330,504):
        bed(x, 452, 9, 87, -3, 5, 'hull', 2)

    # A narrow chassis, with exposed wheels on both sides. The outboard
    # tread clears each rail and reaches the deck in the open well.
    bed(417, 451, 183, 53, 5, 15, 'dark', 6, 2)
    bed(417, 452, 178, 56, 12, 20, 'hull', 6, 2)
    bed(410, 453, 164, 59, 17, 24, 'marine', 5, 2)
    for x in (347,377,479):
        shaft((x,415,13),(x,489,13),5,'iron')
        for side in (-1,1):
            def axle(start,stop,radius,finish):
                shaft((x,452+start*side,13),(x,452+stop*side,13),radius,finish)
            axle(22,43,13.2,'rubber')
            axle(37,45,8,'steel')
            axle(40,47,4.7,'dark')
            axle(43,48,2.4,'iron')
    for s in (-1,1):
        bed(491,452+20*s,35,13,17,26,'enamel')
        bed(504,452+20*s,11,15,12,24,'iron')
        bed(504,452+20*s,5,11,22,27,'cold',1)

    # Extrude the cab's side elevations toward the camera. The roof
    # overhangs the inclined screen, with a pillar at either end.
    def fold(profile, north, south, finish):
        with k.placed(matrix=Matrix.Translation(p(0, north, 0)) @
                      Matrix.Rotation(pi / 2, 4, 'X')):
            k.plate(outline([(x / 32, z / 32) for x, z in profile], 2 / 32),
                    (south - north) / 32, edge=1 / 32, finish=finish, wear=.8)

    bed(366, 459, 78, 59, 21, 33, 'enamel', 6, 2)
    fold([(332,30),(403,30),(385,50),(337,50)], 439, 486, 'glassblue')
    for y in (437,483):
        fold([(396,29),(406,29),(387,51),(378,51)], y, y+6, 'cold')
    fold([(330,28),(339,28),(344,51),(335,51)], 438, 490, 'marine')
    bed(360, 463, 56, 52, 48, 53, 'liner', 6, 2)
    bed(360, 487, 54, 8, 49, 55, 'cold')
    # Sliding cab door, lower kick plate and grab rail. Two open steps
    # descend into the axle gap, with the bottom one below the sill.
    bed(367, 487, 47, 7, 26, 34, 'marine')
    bed(369, 488, 4, 5, 32, 50, 'dark', 1)
    bed(380, 491, 9, 3, 29, 32, 'steel', 1, .6)
    bed(404, 484, 22, 12, 6, 22, 'hull', 2)
    for y,z in ((494,10),(488,19)):
        bed(404, y, 24, 11, z-4, z, 'steel', 2)
        for dx in (-6,0,6):
            bed(404+dx, y, 3, 8, z-2, z+.6, 'tread', 1, .4)
    for z in (23,39):
        shaft((393,483,z),(393,494,z),1.6,'steel')
    shaft((393,493,22),(393,493,40),1.7,'saffron')

    # A V opening feeds a fifth wheel. Its two cheeks merge at the
    # heel, where the bronze catch turns around a steel kingpin.
    bed(430, 452, 41, 46, 22, 29, 'slate', 6)
    bed(456, 452, 90, 43, 21, 26, 'tread', 6)
    for s in (-1,1):
        plan = [(421,2),(449,2),(462,4),(492,16),(500,20),
                (498,25),(432,25),(421,17)]
        k.plate(outline([(x/32,-(452+s*y)/32) for x,y in plan],r=2/32),
                11/32,edge=1.5/32,at=p(0,0,24),finish='iron')
        shaft((459,452+8*s,34),(494,452+21*s,34),2.6,'steel')
        shaft((427,452+12*s,31),(427,452+12*s,36),3.7,'dark')
    socket(444,452,31,38,12)
    shaft((444,452,30),(444,452,40),4.6,'steel')
    shaft((444,452,38),(444,452,41),2.2,'dark')
    shaft((433,469,31),(433,487,31),1.85,'steel')
    shaft((432,486,31),(447,486,31),2.7,'saffron')
    bed(437, 477, 20, 7, 17, 26,'hull')

    # Recessed receiver between two opposed sliding jaws. Each cylinder
    # runs from the fixed end block into the heel of its moving shoe.
    bed(994, 630, 128, 80, -4, 4, 'pad', 0)
    bed(994, 630, 124, 76, 2, 10, 'dark', 6, 2)
    bed(994, 641, 118, 50, 7, 14, 'iron', 5, 2)
    bed(994, 640, 86, 33, 12, 16, 'rubber', 5)
    socket(994, 640, 13, 21, 11)
    for side in (-1, 1):
        end = 994 + side * 49
        heel = 994 + side * 25
        bed(end, 640, 19, 46, 11, 29, 'slate', 5, 2)
        for y in (630, 650):
            shaft((end, y, 23), (heel, y, 23), 4, 'steel')
        bed(heel, 640, 16, 48, 12, 32, 'saffron', 5, 2)
        for y in (623, 657):
            bed(994 + side * 19, y, 21, 13, 25, 37, 'saffron', 4, 2)
            bed(994 + side * 10, y, 7, 11, 24, 35, 'iron', 2)
        shaft((heel, 640, 26), (heel, 640, 34), 5, 'dark')
