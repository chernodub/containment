"""Fitted fan plates. Each long joint lands on a frame of the pressure hull."""
import numpy as np
from kit import surface
from kit.shapes import outline, rect

HULL = [(36,372),(58,246),(126,134),(248,66),(376,40),(502,41),(572,46),
        (730,48),(902,42),(1050,76),(1174,160),(1250,251),(1274,353),
        (1258,476),(1216,586),(1216,694),(1136,801),(1004,875),
        (778,965),(675,990),(394,990),(273,948),(179,860),(136,733),
        (134,600),(68,494)]
BORE = [(475,654),(475,576),(524,512),(582,480),(658,478),(754,479),(837,452),
        (853,506),(815,566),(785,622),(762,701),(715,751),(646,780),(578,775),
        (512,729),(482,674)]
SLOT = [(270,374),(305,318),(388,258),(475,219),(542,201),(604,208),
        (604,312),(510,319),(452,350),(406,400),(378,430),(311,419)]
GRATES = [(115,245,-90),(890,79,180),(304,908,0),(1093,753,90)]


def path(points):
    return outline([(x/32, -y/32) for x,y in points], r=0)


def distance(points, loop):
    x, y = points[:,0]*32, -points[:,1]*32
    d = np.full(len(x), 1024.)
    for (a,b), (c,e) in zip(loop,loop[1:]+loop[:1]):
        t = np.clip(((x-a)*(c-a)+(y-b)*(e-b))/((c-a)**2+(e-b)**2),0,1)
        d = np.minimum(d, np.hypot(x-a-t*(c-a), y-b-t*(e-b)))
    return d


def contact(p):
    x, y = p[:,0]*32, -p[:,1]*32
    def foot(cx, cy, w, h):
        d = np.hypot(np.maximum(abs(x-cx)-w, 0), np.maximum(abs(y-cy)-h, 0))
        return np.maximum(0, 1-d/32)**2
    return np.maximum.reduce([foot(432,615,43,39), foot(660,260,56,52), foot(1126,640,90,54),
                              .92*np.maximum(0,1-distance(p,HULL)/48)**2] +
                             [.78*foot(a,b,24,20) for a,b,_ in GRATES])


def build(k):
    hull = path(HULL)
    pits = [path(BORE),path(SLOT)]
    # Even at an intake, the lower layer catches bodies within 24 mm of the deck.
    k.plate(hull, .626, holes=pits, at=(0,0,-.65), edge=0, finish='grip')
    k.plate(hull.inset(.12), 13.46, holes=[p.inset(-.019) for p in pits],
            at=(0,0,-14.03), finish='ash', edge=0)
    k.plate(hull.inset(.17), .60, at=(0,0,-14.4), finish='graphite', edge=0)
    for opening in pits:
        for outer,inner,z,finish in ((.42,0,.012,'dark'),(.21,.024,.024,'iron'),
                                      (.39,.32,.025,'brass')):
            k.plate(opening.inset(-outer),z+.083,holes=[opening.inset(-inner)],
                    at=(0,0,-.083),finish=finish,edge=0,group='trim')
    cuts = [rect(1.59,1.22,.10).moved(x/32,-y/32,t) for x,y,t in GRATES]
    # The return is an independent bridge, bolted into both circular races.
    p, q = BORE, SLOT
    fans = [
        (HULL[0:3]+q[1::-1], 0, 0x586776),
        (HULL[2:5]+q[3:0:-1], None, 0x6a7284),
        (HULL[4:7]+q[5:2:-1], None, 0x566776),
        (HULL[6:8]+[p[4],q[5]], None, 0x58647a),
        (HULL[7:11]+p[5:3:-1], 1, 0x696e80),
        (HULL[10:13]+p[6:4:-1], None, 0x647585),
        (HULL[12:15]+p[9:5:-1], None, 0x586a76),
        (HULL[14:17]+p[10:8:-1], 3, 0x607485),
        (HULL[16:19]+p[12:9:-1], None, 0x526576),
        (HULL[18:21]+p[13:11:-1], None, 0x697588),
        (HULL[20:23]+p[14:12:-1], 2, 0x5a6879),
        (HULL[22:25]+[p[0],p[15],p[14]], None, 0x677486),
        (HULL[24:]+p[1::-1], None, 0x5c697d),
        ([HULL[25],HULL[0],q[0],q[11],q[10],p[1]], None, 0x606f7e),
        (q[10:4:-1]+p[4:0:-1], None, 0x70798b),
    ]
    for loop,grate,tone in fans:
        sheet = k.plate(path(loop).inset(.024),.114,holes=[] if grate is None else [cuts[grate]],
                        finish='deck',at=(0,0,-.114),edge=.012,wear=.64,group='walkway')
        surface.subdivide(sheet,.53,above=-.001)
        surface.tint(sheet,tone,lambda p: np.ones(len(p)),.91)
        surface.tint(sheet,0x353344,lambda p: surface.noise(p,1.6,57),.48)
        surface.tint(sheet,0xadb4b5,lambda p: surface.noise(p,.52,17),.22)
        for rim in (BORE, SLOT):
            surface.tint(sheet,0x947965,lambda p: np.clip(1-distance(p,rim)/73,0,1),.68)
            surface.tint(sheet,0x382e39,lambda p: np.clip(1-distance(p,rim)/32,0,1),.85)
        surface.tint(sheet,0x0d1523,contact)
    for x,y,turn in GRATES:
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            k.plate(rect(1.73,1.36,.14),.125,holes=[rect(1.35,.96,.08)],
                    at=(0,0,-.112),finish='iron',edge=.018)
            for i in range(-3,4):
                k.plate(rect(1.42,.09,.01),.078,at=(0,i*.135,-.084),
                        finish='dark',edge=.009)
            for side in (-1,1):
                k.plate(rect(.106,.55,.02),.088,at=(side*.753,0,-.055),
                        finish='brass',group='trim')
