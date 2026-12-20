"""Westbound terminal tractor and retracted freight clamp, in deck units."""

from math import pi

from mathutils import Matrix

from kit import surface
from kit.shapes import circle, outline, rect, round_bar


def build(k):
    def p(x, y, z):
        return (x / 32, -y / 32, z / 32)

    def bed(x, y, w, d, bottom, top, finish, radius=3, edge=0, **options):
        piece=k.plate(rect(w / 32, d / 32, r=radius / 32 if edge else 0), (top - bottom) / 32,
                at=p(x, y, bottom), edge=edge / 32, finish=finish, wear=.91, **options)
        if finish in ('marine','saffron','enamel','seal'):
            surface.tint(piece,0x293848,lambda v:surface.noise(v,4,36)**3,.92)

    def shaft(a, b, radius, finish):
        k.sweep(round_bar(radius / 32, n=8), [p(*a), p(*b)],
                chamfer=0, finish=finish, wear=.7)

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
            axle(22,44,12.6,'pad')
            axle(37,46,8,'iron')
            axle(43,47,5,'saffron')
            axle(46,48,3,'dark')
            for i in range(14):
                with k.placed(matrix=Matrix.Translation(p(x,452+36*side,13)) @
                              Matrix.Rotation(i*pi/7,4,'Y')):
                    bed(0,0,4,15,11,13.4,'rubber',0,0)

    # Open safety cell. Leave the roof between the rollover bars open
    # so the wheel, worn seat cushion and drive lever read from above.
    bed(362,452,78,56,19,29,'enamel',6,2)
    bed(364,452,55,43,27,30,'pad',4)
    bed(376,452,25,34,29,37,'dark',4,1)
    bed(375,452,26,34,35,43,'rubber',5,1.4)
    for y in (441,452,463):
        bed(373,y,22,10,39,45,'leather',3,1.3)
    bed(387,452,8,35,35,57,'rubber',3,1)
    bed(384,452,8,30,44,55,'leather',3,1)
    bed(387,452,10,23,53,60,'tread',3,1)
    # Folded harness over the empty seat, tongue dangling over the step.
    k.sweep(rect(.112,.044,0),[p(*v) for v in [
        (388,441,52),(387,441,61),(382,442,61),(378,445,47),
        (365,463,46),(364,468,40),(365,470,34)]],
        bend=.066,finish='saffron')
    bed(365,470,6,4,31,37,'iron',1,.6)
    bed(336,452,16,42,27,42,'slate',3,1.5)
    bed(336,452,14,39,40,44,'dark',3,1)
    for y in (441,450,459):
        shaft((337,y,42),(337,y,45),3.6,'steel')
        shaft((337,y,44),(337,y,46),2.6,'glassblue')
        bed(337,y,3,1.3,45,46.6,'halogen' if y==450 else 'sodium',0)
    shaft((339,452,37),(353,451,51),3.1,'iron')
    with k.placed(at=p(353,451,51),turn=(0,24,0)):
        k.plate(circle(10.3/32,n=18),2.7/32,holes=[circle(7.7/32,n=18)],
                edge=.46/32,finish='tread')
        for a in (0,120,240):
            with k.placed(turn=a):
                bed(4.5,0,10,2.4,.15,2.2,'steel',0)
        shaft((0,0,-1),(0,0,3.8),3.2,'rubber')
        shaft((0,0,3),(0,0,4.7),2,'saffron')
    shaft((360,470,28),(357,470,43),1.3,'iron')
    bed(357,470,5,4,41,46,'saffron',1,.64)
    for s in (-1,1):
        y = 452+25*s
        shaft((326,y,26),(329,y,60),2.6,'cold')
        shaft((396,y,26),(393,y,60),3,'marine')
        bed(361,y,69,5,56,62,'enamel',1.8,1)
        bed(362,y,72,8,25,32,'marine',2,1)
        bed(326,452+17*s,8,12,22,32,'saffron',2,1)
        bed(324,452+17*s,5,8,30,33,'cold',1,.8)
        bed(326,y,8,7,53,61,'dark',1,.7)
        bed(325,y,5,4,59,62,'halogen',1,.58)
        bed(392,y,9,7,54,63,'seal',2,1)
    bed(394,452,6,50,55,61,'liner',2,.8)
    bed(329,452,5,49,57,61,'saffron',2,.84)
    k.pipe([p(*v) for v in [(335,477,26),(335,487,38),(344,490,40),
                              (372,490,40),(378,477,29)]],
           radius=.058,bend=.146,n=8,ends=(None,None),finish='steel')
    bed(404,484,22,12,6,22,'hull',2)
    for y,z in ((494,10),(488,19)):
        bed(404,y,24,11,z-4,z,'steel',2)
        for dx in (-6,0,6):
            bed(404+dx,y,3,8,z-2,z+1,'tread',0,0)
    for z in (23,39):
        shaft((393,473,z),(393,490,z),1.6,'steel')
    shaft((393,489,22),(393,489,40),1.7,'saffron')

    # Slewing race and two hydraulic rams pulling the sliding saddle.
    def disc(x,y,z,h,r,finish):
        k.plate(circle(r/32,n=24),h/32,at=p(x,y,z),finish=finish)

    disc(451,452,20,7,32,'dark')
    disc(451,452,26,3,30,'brass')
    disc(451,452,28,4,27,'iron')
    for s in (-1,1):
        y = 452+23*s
        bed(410,y,15,15,20,37,'marine',3)
        shaft((410,y,32),(432,y,32),5,'saffron')
        shaft((430,y,32),(445,y,32),3,'steel')
        bed(441,y,10,9,29,39,'slate',2)
        plan = [(435,3),(463,3),(493,16),(500,23),(497,27),(438,20),(430,14)]
        k.plate(outline([(x/32,-(452+s*v)/32) for x,v in plan],r=2/32),
                9/32,edge=1/32,at=p(0,0,31),finish='marine',wear=.95)
        shaft((460,452+4*s,39),(495,452+20*s,39),2.7,'steel')
        shaft((436,452+12*s,37),(436,452+12*s,42),3,'dark')
    socket(451,452,37,44,13)
    disc(451,452,38,12,5,'steel')
    disc(451,452,48,4,8,'saffron')
    disc(451,452,50,3,4,'iron')
    disc(451,452,52,2,2.5,'pad')
    # Split locking dog turns behind the captive pin. Linkage runs into
    # the unsleeved end of the double-acting ram under the platform.
    for s in (-1,1):
        bed(466,452+8*s,14,10,37,44,'iron',3,1)
        bed(461,452+4*s,10,7,40,45,'seal',2,1)
        disc(469,452+9*s,43,3,3,'steel')
        bed(488,452+20*s,12,8,31,41,'seal',2,.9)
        bed(499,452+23*s,9,12,22,34,'iron',2,.9)
        bed(501,452+23*s,7,7,32,36,'signal',2,.6)
        k.hose([p(*v) for v in [(395,452+s*14,28),(402,452+s*12,39),
                                 (414,452+s*11,39),(417,452+s*21,34)]],
               radius=.059,n=8,ends=False,finish='rubber')
        bed(410,452+23*s,11,11,34,39,'dark',2,1)
        disc(410,452+23*s,38,3,3.7,'steel')

    # Identical bronze throat on the deck station, open for the pin.
    bed(994,630,128,80,-4,4,'pad',0)
    bed(994,630,124,76,2,10,'hull',6,2)
    bed(994,630,118,69,8,15,'marine',6,2)
    disc(994,630,12,5,32,'dark')
    disc(994,630,16,3,29,'iron')
    disc(994,630,18,3,23,'rubber')
    socket(994,630,20,27,13)
    for s in (-1,1):
        end = 994+50*s
        heel = 994+26*s
        bed(end,630,17,58,13,30,'enamel',4,2)
        for y in (614,646):
            shaft((end,y,26),(heel,y,26),4,'steel')
            shaft((end+6*s,y,26),(end-11*s,y,26),6,'iron')
            shaft((end-8*s,y,26),(end-13*s,y,26),6.5,'brass')
        bed(heel,630,14,49,16,33,'saffron',4,2)
        for t in (-1,1):
            y = 630+19*t
            bed(994+19*s,y,23,13,24,38,'saffron',3,2)
            shaft((994+11*s,y+3*t,36),(994+20*s,y-6*t,36),3,'steel')
        shaft((heel,630,30),(heel,630,35),4,'dark')

        # Interlocked hydraulic services disappear into the return bed.
        for t in (-1,1):
            bed(end,630+t*19,14,13,28,33,'iron',2,.86)
            disc(end,630+t*19,32,2,4.3,'dark')
            disc(end,630+t*19,33,3,2.45,'steel')
            k.hose([p(*v) for v in [(end,630+t*16,31),(end+7*s,630+t*9,37),
                                     (end+7*s,630+t*5,35),(end,630+t*3,27)]],
                   radius=.064,ends=False,n=7,finish='rubber')
        bed(end,630,9,17,28,32,'hull',1,.8)
        bed(end,630,3,10,31,33,'sodium',1,.45)
        for t in (-1,1):
            bed(994+41*s,630+33*t,20,7,9,17,'cold',2,.73)
            bed(994+41*s,630+33*t,12,4,15,18,'iron',1,.52)
