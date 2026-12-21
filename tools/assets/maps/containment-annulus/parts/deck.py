"""One continuous pit and armoured return channels let the watch follow the ring."""

from importlib import import_module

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


def shoulders(k):
    # Outer covers bridge the return ducts in groups. The gaps leave
    # room for the four hatch mouths and the three glazed junctions.
    with k.placed(at=(18,-13.5,0)):
        for start,count in ((23,5),(96,4),(168,4),(272,5)):
            for i in range(count):
                a = start+i*12
                def band(r,R,l,h,z,finish):
                    k.plate(shield.sector(r,R,a+l,a+h),.095+z,at=(0,0,-.095),
                            edge=.009,finish=finish,group='trim')
                band(246,285,0,12,.006,'ash')
                band(248,282,.32,11.68,.013,'tile' if i%3 else 'porcelain')
                band(253,279,.87,11.13,.02,'seat' if i%3 else 'liner')
                if i%3==1:
                    band(249,255,1.4,10.6,.027,'steel')
                    band(271,280,2.4,9.6,.027,'shell')
                    band(273,278,3.8,8.2,.034,'cold')
                if i%3==0:
                    with k.placed(turn=a+6):
                        for t in (-.502,.502):
                            k.plate(rect(.197,.47,.042),.1,at=(8.493,t,-.073),
                                    finish='shell',group='trim')
                            k.plate(rect(.086,.311,.02),.104,at=(8.493,t,-.068),
                                    finish='steel',group='trim')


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


shield = import_module('containment-annulus.parts.shield')
inspection = import_module('containment-annulus.parts.inspection')


def build(k):
    edge, opening = path(HULL), path(RIM)
    grilles = [rect(1.61,1.29,.125).moved(x/32,-y/32,t) for x,y,t in GRATES]
    ports = list(shield.openings())
    west = list(inspection.passenger(k))
    east = list(inspection.transfer(k))
    south = list(inspection.arrival(k))
    # The only holes through the bed outside the shaft are filled with
    # shouldered panes. Keep the thick backing under the hatch grilles.
    k.plate(edge, .626, holes=[opening,*ports,*west,*south,*east],
            at=(0,0,-.65), edge=0, finish='grip')
    k.plate(circle(4.09,18,-13.5,48), 13.46, holes=[opening.inset(-.019)],
            at=(0,0,-14.03), finish='ash', edge=0)
    # Expansion joints between stations clear the sight glasses.
    sectors = [(28,12,[*west,ports[2],grilles[0]],0x607781),
               (5,19,[ports[0],ports[1],grilles[1]],0x718699),
               (12,27,[*east,ports[5],grilles[3]],0x65768b),
               (18,3,[*south,ports[3],ports[4],grilles[2]],0x596c78)]
    def span(loop, start, end):
        return (loop+loop)[start:(end if end>start else end+len(loop))+1]
    for (a,b,cuts,tone),(c,d,_,_) in zip(sectors,sectors[1:]+sectors[:1]):
        shape = path(span(HULL,a,c)+span(RIM,b,d)[::-1])
        deck = k.plate(shape.inset(.009),.114,holes=cuts,
                       finish='deck',at=(0,0,-.114),edge=.008,wear=.27,group='walkway')
        surface.subdivide(deck,.632,above=-.001)
        surface.tint(deck,tone,lambda p: np.ones(len(p)),.91)
        surface.tint(deck,0x839294,lambda p: surface.noise(p,.86,37),.14)
        surface.tint(deck,0x101925,contact)
    # Return box at the gap between the two north banks. The cap
    # lifts in two pieces, so the hatch ahead remains unobstructed.
    k.plate(inspection.section(54,130,8),.132,at=(579/32,-116/32,-.126),
            finish='shell',group='trim')
    for s in (-1,1):
        with k.placed(at=((579+12*s)/32,-117/32,0)):
            k.plate(inspection.section(23,123,6),.129,at=(0,0,-.116),finish='tile',group='trim')
            k.plate(inspection.section(18,92,4),.111,at=(0,.34,-.091),finish='liner',group='trim')
            for y in (-.43,1.13):
                k.plate(rect(.49,.156,.021),.097,at=(0,y,-.069),finish='steel',group='trim')
            k.plate(rect(.387,.497,.053),.083,at=(0,-1.288,-.063),finish='shell',group='trim')
            k.plate(rect(.213,.361,.013),.086,at=(0,-1.288,-.059),finish='brass',group='trim')
    shoulders(k)
    grates(k)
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
        # Sliding retainer at each service throat, with a ceramic lip
        # framing the dark opening on the inside of the hull.
        if i in (4,9,17,25):
            bay(i,.105,.953,.111,.861,top-.21,top+.12,'shell',.04)
            bay(i,.15,.916,.15,.79,top+.05,top+.16,'lilac',.022)
            bay(i,.231,.835,.31,.64,top+.124,top+.185,'lens',.018,'trim')
            for t in (.15,.79):
                bay(i,t,t+.096,.05,.916,top-.34,top+.213,'steel',.021)
            if top>.7:
                bay(i,.108,.947,-.035,.151,.02,top-.13,'liner')
                bay(i,.165,.885,-.061,.12,.071,top-.225,'night',.018)
                for t in (.137,.864):
                    bay(i,t,t+.047,-.089,.21,-.14,top+.027,'steel',.015)
                bay(i,.251,.807,-.086,.16,.147,.222,'iron',.014)
        elif i in (0,1,2,5,7,8,10,11,12,28,29):
            # A paired return is sunk into the cap. The coupling
            # shoe ends at different faces of the north and west banks.
            bay(i,.091,.923,.096,.842,top-.09,top+.119,'shell',.036)
            bay(i,.12,.89,.147,.79,top+.073,top+.157,'ceramic',.023)
            bay(i,.183,.82,.238,.705,top+.128,top+.192,'lens',.018,'trim')
            bay(i,.223,.778,.283,.412,top+.15,top+.218,'cold',.014,'trim')
            bay(i,.207,.788,.49,.617,top+.151,top+.207,
                'ice' if i in (1,7,10,29) else 'iron',.013,'trim')
            t=.231 if i in (1,5,8,11,29) else .652
            bay(i,t,t+.139,.077,.862,top-.113,top+.24,'iron',.032)
            bay(i,t+.023,t+.116,.159,.765,top+.18,top+.279,'satin',.022)
            if top>.7:
                for u in (.103,.754):
                    bay(i,u,u+.143,-.06,.144,-.26,top-.082,'liner',.031)
                    bay(i,u+.024,u+.119,-.087,.08,.134,top-.21,'tile',.024)
                    bay(i,u+.014,u+.129,-.113,.104,.18,.292,'steel',.019)
        if top>.7:
            bay(i,.024,.976,.013,.21,.14,top-.143,'hull',.033)
            bay(i,.075,.925,.002,.14,top-.31,top-.23,'iron',.016,'trim')
            bay(i,.008,.075,-.022,.855,-.33,top+.115,'steel',.022)
            if i in (0,2,6,7,8,10,11,29):
                bay(i,.273,.727,-.04,.104,top-.61,top-.334,'lens',.019,'trim')
                bay(i,.311,.689,-.058,.073,top-.535,top-.41,'field',.009,'trim')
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
