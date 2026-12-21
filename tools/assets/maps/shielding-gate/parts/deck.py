"""The freight approach continues under the tyres without a separate apron."""

from math import cos, degrees, sin

import numpy as np
from kit import surface
from kit.shapes import outline, rect, round_bar

# The structural bed carries the machinery as well as the playable floor.
RIM = [(162,194),(270,86),(636,86),(690,32),(1076,32),(1208,164),(1208,356),
       (1112,452),(928,452),(840,496),(840,602),(998,602),(1100,664),
       (1210,664),(1210,900),(1100,1010),(704,1010),(614,948),(488,948),
       (396,1016),(170,1016),(62,872),(62,730),(178,614),(236,614),
       (236,438),(162,438)]
HATCHES = [(534,116,180),(1016,64,180),(92,794,-90),(1052,980,0)]

# Expansion joints follow stock changes. The west bearing bed and the freight
# approach are cut from the same sheet. No finish edge follows the collider.
a,b,c,d,e = (162,344),(590,344),(850,344),(1208,344),(901,32)
f,g,h = (236,518),(592,518),(840,518)
j,l,m,n = (570,602),(723,852),(991,852),(1210,852)
q,r = (406,801),(181,856)
SLABS = [
    (RIM[:3]+[b,a],0,0x697f92), ([RIM[2],RIM[3],e,c,b],None,0x738999),
    ([e]+RIM[4:6]+[d,c],1,0x6a8295), ([a,b,g,f]+RIM[25:],None,0x667c91),
    ([b,c,RIM[9],h,g],None,0x788da0), ([c,d]+RIM[6:10],None,0x6a8396),
    ([f,g,h,RIM[10],j,RIM[24]],None,0x62697c),
    ([RIM[21]]+RIM[22:25]+[j,q,r],2,0x545e65),
    ([RIM[21],r,q]+RIM[18:21],None,0x535f64),
    ([q,j,l,RIM[17],RIM[18]],None,0x59666e),
    ([j,RIM[10],RIM[11],m,l],None,0x555f69),
    (RIM[11:14]+[n,m],None,0x505c67),
    ([l,m,n]+RIM[14:18],3,0x56636b),
]


def loop(points):
    return outline([(x/32,-y/32) for x,y in points],r=0)


def contact(p):
    x,y = p[:,0]*32, -p[:,1]*32
    u,v = .8*(x-490)-.6*(y-656), -.6*(x-490)-.8*(y-656)
    def shade(u,v,a,b):
        return np.maximum(0,1-np.hypot(u/a,v/b))**1.5
    def footprint(x,y,w,d):
        return shade(np.maximum(abs(x)-w,0),np.maximum(abs(y)-d,0),30,30)
    f = np.maximum.reduce([.95*footprint(u+60,v,54,24),
        .86*footprint(x-450,y-538,150,55), .9*footprint(x-952,y-543,112,59),
        .88*footprint(x-420,y-266,60,32), .92*footprint(x-877,y-799,83,33)] +
        [shade(u+a,v+b,24,17) for a in (21,94) for b in (-26,26)])
    for (a,b),(c,d) in zip(RIM,RIM[1:]+RIM[:1]):
        t = np.clip(((x-a)*(c-a)+(y-b)*(d-b))/((c-a)**2+(d-b)**2),0,1)
        f = np.maximum(f,.85*shade(x-a-t*(c-a),y-b-t*(d-b),34,34))
    return f


def apertures(k):
    # The upper grate is traversable. Even at its edges the bed is only 24 mm below.
    with k.prototype('grate'):
        k.plate(rect(1.48,1.30,.12),.112,holes=[rect(1.21,.98,.06)],
                at=(0,0,-.112),finish='iron',edge=.016)
        for i in range(-3,4):
            k.plate(rect(1.26,.084,0),.068,at=(0,i*.135,-.079),
                    finish='grip',edge=.01)
    for x,y,angle in HATCHES:
        k.instance('grate',at=(x/32,-y/32,0),turn=angle)
        w,h = (1.34,1.52) if angle%180 else (1.52,1.34)
        yield rect(w,h,.115,x/32,-y/32)


# The wide flange is shared by the glazed and blanking cassettes. Holes
# penetrate both wearing sheet and bed, away from the expansion joints.
WINDOWS = (-4, -1, 2, 5)


def centre(i):
    return (850+481*sin(i*.1))/32, (240-481*cos(i*.1))/32


def opening(i):
    return rect(1.19,.785,.091).moved(*centre(i), degrees(i*.1))


def arc(inner, outer, a, b, count):
    steps=[a+(b-a)*i/count for i in range(count+1)]
    return loop([(850+r*sin(t),-240+r*cos(t))
                 for r,angles in ((inner,steps),(outer,reversed(steps))) for t in angles])


def race(k):
    # The cast apron outside the lower lip follows the course of the
    # conduit. Each keeper bridges two lids instead of dividing the floor.
    for i in (-5,-2,1,4):
        t=i*.1+.05
        k.plate(arc(504,511,t-.034,t+.034,4),.072,at=(0,0,-.059),finish='shellac')
        k.plate(arc(506,509,t-.026,t+.026,4),.065,at=(0,0,-.044),finish='iron')
    # Both lips are turned as one piece and seated into the deck.
    k.plate(arc(457,505,-.655,.655,52),.106,at=(0,0,-.10),edge=.005,
            holes=[opening(i) for i in WINDOWS],finish='ash')
    for radius in (458,500):
        k.plate(arc(radius,radius+4,-.65,.65,52),.092,at=(0,0,-.079),
                finish='steel',edge=.006)
    for i in range(-6,7):
        t=i*.1
        with k.placed(at=(*centre(i),0),turn=degrees(t)):
            # Local +y points towards the centre of curvature. Radius cuts
            # clear both rails even at the outside corners of each lid.
            rim=outline([(-.704,.43),(-.58,.535),(.58,.535),(.704,.43),
                         (.736,-.438),(.606,-.535),(-.606,-.535),(-.736,-.438)],r=.053)
            if i in WINDOWS:
                k.plate(rim,.161,holes=[rect(1.105,.695,.112)],at=(0,0,-.14),
                        finish='satin',edge=.022,wear=.3)
                # Shouldered glazing over the insulated pair. The support
                # extends below the cut through the whole upper flooring.
                k.plate(rect(1.237,.838,.11),.283,at=(0,0,-.323),
                        holes=[rect(1.01,.60,.091)],finish='shellac')
                k.plate(rect(1.254,.881,.08),.312,at=(0,0,-.55),finish='night')
                pane=k.plate(rect(1.139,.731,.092),.069,at=(0,0,-.057),
                        edge=.012,finish='window',group='sightglass')
                surface.subdivide(pane,.073,above=.01)
                def sheen(p,x=centre(i)[0],y=centre(i)[1]):
                    return np.clip(1-abs(p[:,0]-x+.49*(p[:,1]-y)+.24)*5,0,1)
                surface.tint(pane,0xf0ffff,sheen,.82)
                for s in (-1,1):
                    y=s*.131
                    k.drum(.073,1.235,at=(0,y,-.158),turn=(0,90,0),n=10,
                           finish='coolant' if s==1 else 'cold')
                    for x in (-.371,.371):
                        k.drum(.093,.095,n=10,at=(x,y,-.158),turn=(0,90,0),finish='steel')
                for j in (range(-2,3) if i in (-4,2) else (-2,2)):
                    x=j*.127
                    k.sweep(round_bar(.029,n=6),
                            [(x,-.245,-.267),(x,-.245,-.099),(x+.061,.245,-.099),
                             (x+.061,.245,-.267)],bend=.069,up=(1,0,0),finish='brass')
            else:
                k.plate(rim,.087,at=(0,0,-.073),edge=.024,wear=.31,
                        holes=[rect(.575,.173,.054,0,-.373)],
                        finish='enamel' if i%3==0 else 'porcelain',group='compound')
                # An embossed, satin land with clipped shoulder keeps the
                # operator's hand clear of the latch when the cover falls.
                k.plate(outline([(-.61,.274),(.61,.274),(.61,-.077),(.464,-.194),
                                 (-.464,-.194),(-.61,-.077)],r=.066),.064,
                        at=(0,0,-.043),edge=.034,finish='satin',group='compound')
                # Folded hinge on the inside radius, over-centre catch
                # seated against the outer lip. The catches share a spring.
                for s in (-1,1):
                    k.plate(rect(.235,.128,.028),.05,at=(s*.368,.491,-.029),
                            finish='iron',edge=.008)
                # Spring stack nests in the pocket behind the pull.
                k.plate(rect(.61,.20,.059),.052,at=(0,-.373,-.059),finish='shellac')
                for dx in (-.091,-.045,.001):
                    k.plate(rect(.021,.114,0),.058,at=(dx,-.373,-.037),finish='iron')
                k.plate(rect(.39,.091,.024),.04,at=(.052,-.37,-.024),finish='steel')
                k.plate(rect(.097,.108,.015),.052,at=(-.155,-.37,-.031),finish='brass')

    # Two carriers turn out from behind the end dogs into the cooling banks.
    for s in (-1,1):
        k.plate(arc(456,506,s*.653-.008,s*.653+.008,2),.069,
                at=(0,0,-.048),finish='iron')
    # Boot boxes in the floor turn through the casing. Stay outside the
    # grille throat, including at the narrower edge of the west elbow.
    skin(k,[(522,142),(561,142),(561,87),(577,87),(577,129),(547,165)],.006,'shell')
    skin(k,[(1126,126),(1155,162),(1170,162),(1193,149),(1156,112)],.006,'shell')
    for points in (
        [(537,145),(564,126),(564,91),(571,91),(571,129),(544,152)],
        [(1132,130),(1139,139),(1159,129),(1165,139),(1171,134),(1160,119)],
        [(1144,145),(1151,155),(1182,155),(1182,146),(1162,146),(1153,140)],
    ):
        skin(k,points,.014,'cold')
    for x,y,turn in ((567,102,0),(1150,128,-45)):
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            k.plate(rect(.414,.113,.02),.077,at=(0,0,-.056),finish='steel')
    skin(k,[(947,32),(971,32),(990,52),(990,75),(967,75),(947,55)],.006,'race')
    for u in (0,10):
        skin(k,[(952+u,32),(956+u,32),(956+u,49-u),(973+u,66-u),(990,66-u),
                (990,70-u),(971+u,70-u),(952+u,51-u)],.014,'steel')
    for x,y in ((534,116),(1016,64)):
        k.plate(rect(1.89,1.77,.165),.073,at=(x/32,-y/32,-.06),
                holes=[rect(1.53,1.35,.105)],finish='shell')
        for s in (-1,1):
            k.plate(rect(.123,1.3,0),.067,at=(x/32+s*.853,-y/32,-.046),finish='satin')


def skin(k, points, top, finish, group='static'):
    k.plate(loop(points),top+.045,at=(0,0,-.045),finish=finish,wear=.21,edge=.008,group=group)


def service(k):
    # The pump and the snapped shore connection share a buried return.
    # A scuffed lift-out bed runs round the elbow to the east gallery.
    skin(k,[(886,792),(886,752),(955,683),(955,598),(987,598),(987,699),
            (924,762),(924,792)],.006,'hull')
    skin(k,[(960,607),(982,607),(982,695),(920,757),(920,775),(891,775),
            (891,754),(960,686)],.013,'insert','compound')
    skin(k,[(941,782),(1208,782),(1208,815),(941,815)],.006,'hull')
    for x,w in ((992,64),(1064,77),(1154,99)):
        skin(k,[(x-w/2,786),(x+w/2,786),(x+w/2,811),(x-w/2,811)],.013,'insert','compound')
    for x,y,turn in ((972,646,0),(940,723,-45),(989,798,90),(1170,798,90)):
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            k.plate(rect(.47,.67,.056),.06,at=(0,0,-.039),finish='dark',
                    holes=[rect(.394,.602,.025)])
            for i in range(-2,3):
                k.plate(rect(.365,.053,0),.054,at=(0,i*.115,-.033),finish='iron')
    # A heel over the buried coupler at all four ends. The pump flanges
    # stop flush with the skid. The two opposite mouths turn up into the wall.
    for x,y,turn in ((971,602,0),(1209,798,-90),(905,766,180),(960,799,90)):
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            k.plate(rect(1.11,.576,.089),.078,at=(0,-.218,-.061),finish='slate')
            for offset in (-.247,.247):
                k.plate(rect(.275,.785,.02),.074,at=(offset,-.298,-.053),finish='iron')

            k.plate(rect(1.092,.277,.033),.333,at=(0,.102,-.076),finish='hull')
            for offset in (-.247,.247):
                k.drum(.134,.17,n=10,at=(offset,-.023,.139),turn=(90,0,0),finish='brass')
                k.drum(.083,.159,n=10,at=(offset,-.06,.139),turn=(90,0,0),finish='dark')
    # Heavy steel repair plates below the last turn. The approach remains
    # continuous beneath both treads. Only the exposed corners have chipped.
    with k.placed(at=(490/32,-656/32,0),turn=36.86989765):
        for i,(start,end) in enumerate(((-463,-346),(-345,-234),(-233,-126),(-125,-23))):
            a,b=start/32,end/32
            k.plate([(a,-1.34),(a+.24,-1.58),(b-.22,-1.58),(b,-1.36),
                     (b,1.36),(b-.22,1.58),(a+.24,1.58),(a,1.34)],.079,
                    at=(0,0,-.072),finish='insert' if i!=2 else 'slate',group='compound')
            for s in (-1,1):
                for x in (a+.28,b-.28):
                    k.drum(.071,.058,n=8,at=(x,s*1.325,-.014),finish='dark')
                k.plate(rect(.938,.062,0),.062,at=(b-1.05,s*1.493,-.047),finish='scuff')
        for x,y,l in ((-4.9,-1.54,.56),(-6.19,-1.54,.226),(-8.8,1.53,.39)):
            k.plate([(0,0),(l,.029),(.7*l,.073),(.46*l,.057),(.25*l,.124)],
                    .057,r=0,edge=.003,at=(x,y,-.036),finish='steel')


def build(k):
    holes=[opening(i) for i in WINDOWS]
    k.plate(loop(RIM),.51,at=(0,0,-.534),edge=.007,holes=holes,finish='grip')
    cuts=list(apertures(k))
    for index,(points,opening_id,tone) in enumerate(SLABS):
        bores=[] if opening_id is None else [cuts[opening_id]]
        if index==1:
            bores.extend(holes[:2])
        if index==2:
            bores.extend(holes[2:])
        deck=k.plate(loop(points).inset(.010),.128,at=(0,0,-.128),finish='apron',
                     holes=bores,edge=.009,wear=.37,group='compound')
        surface.subdivide(deck,.595,above=-.001)
        surface.tint(deck,tone,lambda p: np.ones(len(p)),.91)
        surface.tint(deck,0x172638,lambda p:surface.noise(p,.86,37),.12)
        surface.tint(deck,0xadada1,lambda p:surface.noise(p,2.3,14),.08)
        surface.tint(deck,0x101925,contact)
    race(k)
    service(k)
