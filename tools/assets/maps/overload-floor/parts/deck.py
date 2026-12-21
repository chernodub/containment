"""Fitted fan plates. Each long joint lands on a frame of the pressure hull."""
from importlib import import_module
import numpy as np
from kit import surface
from kit.shapes import circle, outline, rect

blank = import_module('overload-floor.parts.stock').blank
magazines = import_module('overload-floor.parts.magazines')
service = import_module('overload-floor.parts.service')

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


# Slotted trays are let into the full thickness of the plate. The glass sits on
# the step of a steel frame just below the milling surface.
BAYS = [
    [(332,56),(394,56),(394,145),(407,145),(451,100),(615,100),(694,179),
     (694,214),(633,214),(633,197),(590,154),(476,154),(424,206),(390,206),
     (379,220),(338,220),(318,198),(318,154),(217,154),(217,95),(263,67),(332,67)],
    [(980,79),(1041,79),(1041,128),(1094,128),(1142,165),(1158,194),
     (1158,299),(1071,299),(1071,313),(1097,336),(1097,385),(1070,411),
     (1070,449),(993,526),(993,611),(1054,611),(1054,673),(994,673),
     (983,685),(943,685),(922,663),(922,622),(934,610),(934,499),(1009,423),
     (1009,408),(986,389),(945,389),(872,458),(844,427),(924,331),
     (990,331),(1008,309),(1008,280),(980,239)],
    [(402,662),(462,662),(462,780),(397,846),(397,931),(429,967),
     (367,967),(339,952),(339,819),(402,756)],
]


def build(k):
    hull = path(HULL)
    pits = [path(BORE),path(SLOT)]
    # Even at an intake, the lower layer catches bodies within 24 mm of the deck.
    trays = [path(b) for b in BAYS]
    stores = list(magazines.sockets())
    pockets = [service.opening(x,y,w,d) for _,x,y,w,d in service.POCKETS]
    k.add(blank(hull,.11,pits),at=(0,0,-.65),finish='night')
    windows = trays+[track for _,track in stores]
    k.add(blank(hull,.536,pits+windows+pockets),at=(0,0,-.56),finish='grip')
    for loop in windows:
        k.plate(loop.inset(-.053),.572,holes=[loop.inset(.105)],
                at=(0,0,-.56),edge=.012,finish='iron',wear=.72)
        k.add(blank(loop.inset(.071),.080,[loop.inset(.174)]),at=(0,0,-.078),
              finish='satin',group='trim')
        k.add(blank(loop.inset(.158),.124,[loop.inset(.236)]),at=(0,0,-.145),
              finish='liner',group='trim')
        k.add(blank(loop.inset(.072),.056),at=(0,0,-.059),finish='window',group='load-glass')
    k.add(blank(hull.inset(.12),13.46,[p.inset(-.019) for p in pits]),
          at=(0,0,-14.03),finish='ash')
    k.add(blank(hull.inset(.17),.60),at=(0,0,-14.4),finish='graphite')
    for opening in pits:
        for outer,inner,z,finish in ((.42,0,.012,'dark'),(.21,.024,.024,'iron'),
                                      (.39,.32,.025,'brass')):
            k.add(blank(opening.inset(-outer),z+.083,[opening.inset(-inner)]),
                  at=(0,0,-.083),finish=finish,group='trim')
    cuts = [rect(1.59,1.22,.10).moved(x/32,-y/32,t) for x,y,t in GRATES]
    # The return is an independent bridge, bolted into both circular races.
    p, q = BORE, SLOT
    corner = (729,263)
    west_joint = [(222,783),(334,806),(383,756),(383,650)]
    fans = [
        (HULL[0:3]+q[1::-1], [cuts[0]], 0x586776),
        (HULL[2:8]+[corner]+q[5:0:-1], [trays[0]], 0x636e88),
        ([corner,p[4],q[5]], [], 0x556279),
        (HULL[7:17]+p[10:3:-1]+[corner], [cuts[1],cuts[3],trays[1]], 0x536e7b),
        (HULL[16:19]+p[12:9:-1], [], 0x526576),
        (HULL[18:25]+west_joint+[p[0],p[15]]+p[14:11:-1], [cuts[2],trays[2]], 0x69697f),
        (HULL[24:]+p[1::-1]+west_joint[::-1], [], 0x485c71),
        ([HULL[25],HULL[0],q[0],q[11],q[10],p[1]], [], 0x606f7e),
        (q[10:4:-1]+p[4:0:-1], [], 0x70798b),
    ]
    seats = [[] for _ in fans]
    # Socket pairs pull adjacent plates onto a single deep pressure frame.
    for a,b,i,j in ((HULL[2],q[1],1,0),(HULL[7],corner,3,1),(HULL[16],p[10],4,3),
                    (HULL[18],p[12],5,4),(p[1],q[10],7,8),(HULL[25],p[1],7,6)):
        dx,dy = b[0]-a[0], b[1]-a[1]
        span = np.hypot(dx,dy)
        for travel in (.28,.72):
            for side,panel in ((1,i),(-1,j)):
                u = (a[0]+dx*travel+side*dy*8/span)/32
                v = -(a[1]+dy*travel-side*dx*8/span)/32
                seats[panel].append((circle(.152,u,v,n=10),.075,.012))
                k.plate(circle(.131,n=10),.065,at=(u,v,-.093),finish='dark',edge=0)
                k.plate(circle(.083,n=6),.061,at=(u,v,-.072),finish='iron',edge=.009)
    for index,track in stores:
        fans[index][1].append(track)
    for (index,*_),pocket in zip(service.POCKETS,pockets):
        fans[index][1].append(pocket)
    for i,(loop,holes,tone) in enumerate(fans):
        sheet = k.plate(path(loop).inset(.024),.114,holes=holes,recesses=seats[i],
                        finish='deck',at=(0,0,-.114),edge=.012,wear=.64,group=f'walkway-{i%3}')
        surface.subdivide(sheet,.53,above=-.001)
        surface.tint(sheet,tone,lambda p: np.ones(len(p)),.91)
        surface.tint(sheet,0x353344,lambda p: surface.noise(p,1.6,57),.48)
        surface.tint(sheet,0xadb4b5,lambda p: surface.noise(p,.52,17),.22)
        for rim in (BORE, SLOT):
            surface.tint(sheet,0x886546,lambda p,rim=rim: np.clip(1-distance(p,rim)/91,0,1),.83)
            surface.tint(sheet,0x503b68,lambda p,rim=rim:
                         np.clip(1-abs(distance(p,rim)-37)/24,0,1),.61)
            surface.tint(sheet,0x382e39,lambda p,rim=rim: np.clip(1-distance(p,rim)/32,0,1),.85)
        for bay in BAYS:
            surface.tint(sheet,0x9d613e,lambda p,bay=bay: np.clip(1-distance(p,bay)/38,0,1)**2,.53)
            surface.tint(sheet,0x271624,lambda p,bay=bay: np.clip(1-distance(p,bay)/17,0,1),.76)
        for index,track in stores:
            if index==i:
                rim = [(px*32,-py*32) for px,py in track.pts]
                surface.tint(sheet,0x332333,lambda p,rim=rim: np.clip(1-distance(p,rim)/28,0,1),.76)
        surface.tint(sheet,0x0d1523,contact)
    for x,y,turn in GRATES:
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            k.plate(rect(1.73,1.36,.14),.125,holes=[rect(1.35,.96,.08)],
                    at=(0,0,-.112),finish='iron',edge=.018)
            for i in range(-3,4):
                k.plate(rect(1.42,.09,0),.078,at=(0,i*.135,-.084),
                        finish='grate' if i in (-3,3) else 'dark',edge=0)
            for side in (-1,1):
                k.plate(rect(.106,.55,.02),.088,at=(side*.753,0,-.055),
                        finish='brass',group='trim')

                # The grate slides into welded guides. The retaining ears
                # at the mouth are in reach from the deck side.
                for end in (-1,1):
                    u=side*.675
                    k.plate(rect(.36,.245,.018),.18,at=(u,end*.53,-.147),
                            finish='blued',group='trim',edge=.012)
                    k.plate(rect(.205,.198,0),.121,at=(u,end*.53,-.073),
                            finish='steel' if end>0 else 'grate',group='trim',edge=0)
                    k.plate(circle(.058,n=6),.082,at=(u,end*.53,-.023),
                            finish='dark',group='trim',edge=0)
                k.plate(rect(.225,1.03,0),.128,at=(side*.819,0,-.112),
                        finish='hull',group='trim',edge=0)
            for u in (-.35,.35):
                k.plate(rect(.075,1.01,0),.176,at=(u,0,-.211),
                        finish='oxide',edge=0)
            k.plate(rect(1.12,.148,0),.139,at=(0,.635,-.117),
                    finish='iron',group='trim',edge=0)
            for u in (-.352,.352):
                k.plate(rect(.236,.183,0),.105,at=(u,.64,-.064),
                        finish='copper',group='trim',edge=0)
