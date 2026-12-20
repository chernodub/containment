"""One continuous pit and armoured return channels let the watch follow the ring."""

from math import cos, sin

import numpy as np
from kit import surface
from kit.shapes import outline, rect, circle

HULL = [(32,350),(40,260),(80,181),(154,135),(259,111),(369,86),(464,54),
        (568,42),(671,55),(772,94),(858,148),(928,216),(980,285),(1018,326),
        (1040,362),(1040,502),(1010,554),(956,613),(888,658),(796,704),
        (696,742),(626,758),(526,758),(421,741),(321,725),(220,723),
        (145,703),(85,651),(48,576),(32,488)]
RIM = [(679,475),(669,494),(655,511),(638,525),(619,535),(598,542),(576,544),
       (554,542),(533,535),(514,525),(497,511),(483,494),(473,475),(466,454),
       (464,432),(466,410),(473,389),(483,370),(497,353),(514,339),(533,329),
       (554,322),(576,320),(598,322),(619,329),(638,339),(655,353),(669,370),(679,389)]
GRATES = [(323,132,180),(812,158,180),(208,684,0),(910,605,-56.5)]


def path(points):
    return outline([(x/32, -y/32) for x,y in points], r=0)


def contact(p):
    x, y = p[:,0]*32, -p[:,1]*32
    def foot(cx, cy, w, h):
        d = np.hypot(np.maximum(abs(x-cx)-w, 0), np.maximum(abs(y-cy)-h, 0))
        return np.maximum(0, 1-d/28)**2
    dim = np.maximum.reduce([foot(233,329,32,53), foot(700,432,21,43)] +
                            [.71*foot(a,b,24,21) for a,b,_ in GRATES])
    for (a,b), (c,d) in zip(HULL,HULL[1:]+HULL[:1]):
        t = np.clip(((x-a)*(c-a)+(y-b)*(d-b))/((c-a)**2+(d-b)**2),0,1)
        dim = np.maximum(dim, .85*np.maximum(0,1-np.hypot(x-a-t*(c-a), y-b-t*(d-b))/41)**2)
    return dim


def race(k):
    # The lids and carrier from 17 now turn through almost a full circle.
    # An unbroken line of low steel edges the well under the east shoe.
    def sector(a, b, r1, r2, z, finish):
        angles = np.radians(np.linspace(a,b,max(4,round((b-a)/4)+1)))
        rim = [(r*cos(t)/32, r*sin(t)/32) for r,run in ((r1,angles),(r2,angles[::-1])) for t in run]
        k.plate(outline(rim,0), z+.05, at=(0,0,-.05), finish=finish, edge=.005,
                wear=.24, group='trim')

    with k.placed(at=(18,-13.5,0)):
        sector(22,338,113,128,.012,'iron')
        sector(23,337,116,122,.023,'edge')
        sector(19,341,132,163,.011,'race')
        for i in range(22):
            a=19.5+i*14.6
            sector(a,a+13.6,135,160,.022,'tile')
            sector(a+.75,a+12.85,140,155,.033,'seat')
        for a,b in ((17,19),(341,343)):
            sector(a,b,132,163,.028,'steel')
        # Inspection slots above the fixed diagonal piers.
        for a in range(45,360,90):
            sector(a-4.9,a+4.9,113.5,126,.042,'shell')
            sector(a-3,a+3,117,123,.054,'violet')
    # The shared supply follows the axis of the lock. The inner return
    # stops short of the ring at the bearing plate.
    for sign in (-1,1):
        for d,w,z,finish in ((0,16,.011,'race'),(0,10,.023,'iron'),(2,3,.035,'cold')):
            y=432+sign*(65+d)
            k.plate(path([(738,y-w/2),(1046,y-w/2),(1046,y+w/2),(738,y+w/2)]),
                    z+.05,at=(0,0,-.05),finish=finish,edge=.005,group='trim')
        k.plate(rect(1.09,.708,.08),.105,at=(733/32,-(432+sign*65)/32,-.065),
                finish='shell',group='trim')
        k.plate(rect(.99,.664,.068),.109,at=(1032/32,-(432+sign*65)/32,-.069),
                finish='shell',group='trim')
        for x in (729,747,1025):
            k.plate(rect(.36,.6,.04),.108,at=(x/32,-(432+sign*65)/32,-.06),
                    finish='steel',group='trim')
    # Port and starboard runs splay out from the two cheeks of the entry.
    for x,y,end,last in ((365,740,434,535),(495,762,568,601)):
        points = [(x,y),(x,635),(end,last)]
        for w,z,name in ((17,.011,'race'),(12,.022,'iron'),(6,.033,'ceramic')):
            rim = [(u-w/2,v) for u,v in points]+[(u+w/2,v) for u,v in points[::-1]]
            k.plate(path(rim),z+.06,at=(0,0,-.06),edge=.005,finish=name,group='trim')

        k.plate(rect(.86,.61,.09),.136,at=(end/32,-last/32,-.075),
                turn=-36 if x==365 else -62,finish='shell',group='trim')
        k.plate(rect(.71,.21,.045),.129,at=(end/32,-last/32,-.046),
                turn=-36 if x==365 else -62,finish='steel',group='trim')


def grates(k):
    for x,y,turn in GRATES:
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            k.plate(rect(1.67,1.34,.14),.125,holes=[rect(1.37,1.00,.07)],
                    at=(0,0,-.112),finish='iron',edge=.018)
            for i in range(-3,4):
                k.plate(rect(1.42,.09,.01),.078,at=(0,i*.135,-.084),
                        finish='grip',edge=.009)
            for side in (-1,1):
                k.plate(rect(.106,.55,.02),.088,at=(side*.753,0,-.055),
                        finish='steel',group='trim')


def build(k):
    edge, opening = path(HULL), path(RIM)
    # Continuous sheet under the grilles, then an unbroken deep shaft
    # which intersects both the deck bed and the reactor raft.
    k.plate(edge, .626, holes=[opening], at=(0,0,-.65), edge=0, finish='grip')
    k.plate(circle(4.09,18,-13.5,48), 13.46, holes=[opening.inset(-.019)],
            at=(0,0,-14.03), finish='ash', edge=0)
    cuts = [rect(1.61,1.29,.125).moved(x/32,-y/32,t) for x,y,t in GRATES]
    # Fitted sectors over the continuous bed. Each joint runs from a hull
    # station to a vertex on the rim, clear of the four recessed grilles.
    sectors = [(29,13,None,0x596c78),(2,16,0,0x667880),(5,19,None,0x6a8291),
               (7,21,None,0x6c8291),(9,23,1,0x667986),(12,26,None,0x61707c),
               (14,28,None,0x728798),(15,0,3,0x626e7e),(18,3,None,0x596d76),
               (21,6,None,0x526372),(23,9,2,0x50626c),(27,11,None,0x576a75)]
    def span(loop, start, end):
        return (loop+loop)[start:(end if end>start else end+len(loop))+1]
    def band(p):
        return np.clip(1-abs(np.hypot(p[:,0]*32-576,-p[:,1]*32-432)-194)/103,0,1)
    for (a,b,grate,tone),(c,d,_,_) in zip(sectors,sectors[1:]+sectors[:1]):
        shape = path(span(HULL,a,c)+span(RIM,b,d)[::-1])
        deck = k.plate(shape.inset(.01),.114,holes=[] if grate is None else [cuts[grate]],
                       finish='deck',at=(0,0,-.114),edge=.009,wear=.37,group='walkway')
        surface.subdivide(deck,.525,above=-.001)
        surface.tint(deck,tone,lambda p: np.ones(len(p)),.91)
        surface.tint(deck,0x7787a7,band,.51)
        surface.tint(deck,0x839294,lambda p: surface.noise(p,.86,37),.14)
        surface.tint(deck,0x3e495a,lambda p: surface.noise(p,2.4,11),.18)
        surface.tint(deck,0x101925,contact)
    grates(k)
    race(k)
    bulkhead(k,edge)


def bulkhead(k,edge):
    # Mitred inner faces follow the plan. The tops of the cutaway are
    # low enough to see the boots of a player against the south wall.
    def bay(i, a, b, near, far, bottom, top, finish, bevel=.025, group='static'):
        def section(d):
            ring = edge.inset(-d).corners[::-1]
            p,q = ring[i], ring[(i+1)%len(ring)]
            return [p+t*(q-p) for t in (a,b)]
        shape = outline(section(near)+section(far)[::-1],0)
        k.plate(shape, top-bottom, at=(0,0,bottom), finish=finish, edge=bevel, group=group)

    # Shadowed hull below the cut, outside the inspection deck.
    k.plate(edge.inset(-7),4.8,holes=[edge.inset(.06)],
            at=(0,0,-7.2),finish='night',edge=0,group='exterior')
    k.plate(edge.inset(-1.65),2.16,holes=[edge.inset(.05)],
            at=(0,0,-2.62),finish='pad',edge=0,group='exterior')
    for i in range(len(HULL)):
        if i==14:
            continue
        top = (1.34 if i in range(1,12) else .83 if i in (0,12,29)
               else .42 if i in (13,28) else .105)
        if i in (22,23):
            # Leave the entry sill open between the two cheek returns.
            a,b = (0,.258) if i==22 else (.61,1)
        else:
            a,b = 0,1
        bay(i,a,b,.006,.93,-.74,top-.084,'dark',.012)
        bay(i,a+.012,b-.012,.048,.87,-.25,top,'slate')
        bay(i,a+.042,b-.042,.245,.74,top-.088,top+.064,'apron',.019,'trim')
        if top>.7:
            bay(i,.024,.976,.013,.21,.14,top-.143,'hull',.033)
            bay(i,.075,.925,.002,.14,top-.31,top-.23,'iron',.016,'trim')
            bay(i,.008,.075,-.022,.855,-.33,top+.115,'steel',.022)
            if i in (0,2,4,6,7,9,11,29):
                bay(i,.29,.71,-.009,.12,top-.51,top-.414,'field',.009,'trim')
        # Secondary ribs down inside the open service trench.
        if i<2 or i>10:
            bay(i,.09,.91,.78,3.8,-2.6,-1.62,'ash',.065,'exterior')
            bay(i,.12,.19,.68,3.4,-1.78,-1.25,'dark',.032,'exterior')

    # The pair from the shielding gate, cut below the camera at the sill.
    with k.placed(at=(430/32,-742.5/32,0),turn=-9.1):
        def sill(x,y,w,d,lo,hi,finish):
            k.plate(rect(w,d,.046),hi-lo,at=(x,y,lo),finish=finish,group='exterior')
        sill(0,-2.93,4.35,6.12,-.64,-.038,'ash')
        sill(0,-1.46,3.65,3.22,-.18,.009,'race')
        sill(0,-.39,3.64,.58,-.12,.032,'steel')
        sill(0,-.39,3.18,.33,-.07,.049,'grip')
        for sign in (-1,1):
            x=sign*2.045
            sill(x,-2.9,.81,5.86,-1.68,.04,'shell')
            sill(x,-1.58,.63,3.35,-.35,.188,'ceramic')
            sill(x,-1.48,.29,3.13,-.11,.223,'uv')
            for y in (-.43,-2.62):
                sill(x,y,.88,.26,-.36,.268,'iron')
