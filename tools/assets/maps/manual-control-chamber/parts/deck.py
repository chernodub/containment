"""One continuous deck under fitted access lids, the fighting floor and four hatches."""
import numpy as np
from kit import surface
from kit.shapes import outline, rect

RIM = [(26,266),(198,90),(384,90),(432,42),(650,42),(716,108),(812,108),(918,214),
       (918,522),(812,628),(640,628),(590,678),(220,678),(94,552),(94,486),(26,486)]
GRATES = [(281,119,180),(888,258,-90),(320,648,0),(768,598,0)]


def path(points):
    return outline([(x/32, -y/32) for x,y in points], r=0)


def shade(p):
    x, y = p[:,0]*32, -p[:,1]*32

    def contact(cx, cy, w, h, reach):
        d = np.hypot(np.maximum(abs(x-cx)-w, 0), np.maximum(abs(y-cy)-h, 0))
        return np.maximum(0, 1-d/reach)**2

    dim = np.maximum.reduce([contact(358,354,92,26,26), contact(720,378,38,78,32),
                             contact(341,396,10,12,23)] +
                            [.75*contact(a,b,24,21,24) for a,b,_ in GRATES])
    for (a,b), (c,d) in zip(RIM,RIM[1:]+RIM[:1]):
        t = np.clip(((x-a)*(c-a)+(y-b)*(d-b))/((c-a)**2+(d-b)**2),0,1)
        dim = np.maximum(dim, .85*np.maximum(0,1-np.hypot(x-a-t*(c-a), y-b-t*(d-b))/51)**2)
    return dim


def hatches(k):
    for x,y,turn in GRATES:
        with k.placed(at=(x/32, -y/32, 0), turn=turn):
            k.plate(rect(1.68,1.34,.16),.132,holes=[rect(1.36,1.00,.068)],
                    at=(0,0,-.116), finish='iron', edge=.02)
            for i in range(-3,4):
                k.plate(rect(1.425,.085,.014), .082, at=(0,i*.135,-.085), finish='hull', edge=.009)
            for side in (-1,1):
                k.plate(rect(.105,.57,.018), .079, at=(side*.752,0,-.046), finish='steel', group='trim')


def service(k):
    # A covered feed from the coupling to the port cheek of the north lock.
    # Three short sight ports retain the cadence of the annulus.
    for width,z,finish in ((8,.011,'hull'),(5,.022,'iron')):
        edges = [(438-width,347),(438-width,306-width*.414),(467-width,277-width*.414),
                 (467-width,41),(467+width,41),(467+width,277+width*.414),
                 (438+width,306+width*.414),(438+width,347)]
        k.plate(path(edges),z+.06,at=(0,0,-.06),edge=.006,finish=finish,group='trim')
    for i,y in enumerate((253,160,67)):
        k.plate(rect(.49,.74,.065),.103,at=(467/32,-y/32,-.069),finish='slate',group='trim')
        k.plate(rect(.19,.46,.035),.094,at=(467/32,-y/32,-.048),finish='violet',group='trim')
        k.plate(rect(.073,.29,.021),.082,at=(467/32,-y/32,-.024),finish='uv',group='feed-'+str(i))
    # Tie the two previous lock diffusers into the return beneath the floor.
    for y in (311,441):
        for width,z,finish in ((14,.011,'slate'),(8,.022,'iron')):
            k.plate(rect(74/32,width/32,.032),z+.06,at=(62/32,-y/32,-.06),finish=finish,group='trim')
        k.plate(rect(.74,.58,.076),.095,at=(102/32,-y/32,-.061),finish='hull',group='trim')
        for x in (94,109):
            k.plate(rect(.142,.509,.026),.089,at=(x/32,-y/32,-.043),finish='iron',group='trim')


def build(k):
    k.plate(path(RIM),.664,at=(0,0,-.70),edge=0,finish='pad')
    holes = [rect(1.61,1.29,.125).moved(x/32,-y/32,t) for x,y,t in GRATES]
    # The long centre plate leaves the two exchange lanes clear.
    for edge, cutouts, color in (
        (RIM[:4]+[(432,201),(386,247),(197,247),(158,286),(26,286)], [0], 0x526372),
        (RIM[3:7]+[(812,171),(736,247),(478,247),(432,201)], [], 0x5D6A7A),
        (RIM[6:9]+[(804,522),(782,500),(782,293),(736,247),(812,171)], [1], 0x4C5A68),
        (RIM[8:11]+[(575,563),(575,500),(782,500),(804,522)], [3], 0x54636D),
        (RIM[10:14]+[(164,552),(216,500),(575,500),(575,563)], [2], 0x50606A),
        (RIM[13:]+[(26,286),(158,286),(197,247),(197,481),(216,500),(164,552)], [], 0x5B6870),
        ([(197,247),(386,247),(432,201),(478,247),(736,247),(782,293),
          (782,500),(216,500),(197,481)], [], 0x64737B),
    ):
        panel = k.plate(path(edge).inset(.014), .115, holes=[holes[i] for i in cutouts],
                        at=(0,0,-.115),edge=.009,wear=.22,finish='deck',group='walkway')
        surface.subdivide(panel,.435,above=-.001)
        surface.tint(panel,color,lambda p: np.ones(len(p)),.93)
        surface.tint(panel,0x829799,lambda p: surface.noise(p,.82,35),.11)
        surface.tint(panel,0x313D54,lambda p: surface.noise(p,2.4,8),.16)
        surface.tint(panel,0x0C161E,shade)
    hatches(k)
    service(k)
