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


def clipped(w, d, c):
    x, y, a = w/64, d/64, c/32
    return outline([(-x+a,-y),(x-a,-y),(x,-y+a),(x,y-a),
                    (x-a,y),(-x+a,y),(-x,y-a),(-x,-y+a)], 0)


def inlay(k, loop, z, name, group='trim', holes=()):
    return k.plate(loop, z+.081, holes=holes, at=(0,0,-.081),
                   edge=.004, finish=name, group=group)


def lid(k, x, y, w, d, c, z, name, group='trim'):
    return inlay(k, clipped(w,d,c).moved(x/32,-y/32), z, name, group)


def trench(k, x, y, yaw, length, width, supports, pair):
    # The glass bears weight. Its perimeter sits on a deep rebate and
    # the bridges land on the two long sides, above the insulated runs.
    L = length/32
    with k.placed(at=(x/32,-y/32,0), turn=yaw):
        k.plate(clipped(length+3,width+3,5), .237, at=(0,0,-.69), finish='night')
        k.plate(clipped(length+2,width+2,5), .487, at=(0,0,-.518),
                holes=[clipped(length-6,width-6,4)], finish='ash')
        inlay(k, clipped(length+13,width+13,9), .007, 'hull',
              holes=[clipped(length-1,width-1,4)])
        inlay(k, clipped(length+6,width+6,7), .016, 'iron',
              holes=[clipped(length-4,width-4,4)])
        pane = inlay(k, clipped(length-3,width-3,4), .006, 'quartz', 'laminate')
        surface.subdivide(pane,.152,above=.003)
        def gleam(p):
            u,v = p[:,0]-x/32, p[:,1]+y/32
            s = (u*.52+v if yaw else u-v*.46)
            return np.maximum(0,1-abs(s+.29*L)*3)**2 + .76*np.maximum(0,1-abs(s-.21*L)*7)**2
        surface.tint(pane,0xF5FFFE,gleam,.9)

        for sign,finish in zip((-1,1),pair):
            v = sign*(width-9)/128
            k.drum(.134,L,n=12,at=(0,v,-.267),turn=(0,90,0),finish=finish,group='conduits')
            for end in (-1,1):
                for inset,r,w,metal in ((.22,.169,.31,'steel'),(.407,.157,.117,'brass')):
                    k.drum(r,w,n=10,at=(end*(L/2-inset),v,-.267),
                           turn=(0,90,0),finish=metal,group='conduits')
            for u in supports:
                for dx,w,r,metal in ((0,.45,.17,'dark'),(-.24,.088,.181,'brass'),
                                     (.24,.09,.181,'steel')):
                    k.drum(r,w,n=10,at=(u/32+dx,v,-.267),
                           turn=(0,90,0),finish=metal,group='conduits')
        for u in supports:
            k.plate(rect(.26,(width-3)/32,0),.385,at=(u/32,0,-.435),finish='iron',group='trim')
            lid(k,u,0,12,width+10,2,.023,'ash')
            lid(k,u,0,6,width+6,1,.031,'tin')
    return clipped(length,width,5).moved(x/32,-y/32,yaw)


def feed(k):
    # The desk feed ends under the port jamb. The east pair feeds the relay.
    # The three little ports keep the rhythm of the Annulus diffusers.
    north = trench(k,467,160,90,201,32,(-69,0,69),('porcelain','copper'))
    east = trench(k,837,378,0,128,40,(-22,22),('porcelain','cold'))
    for i,y in enumerate((229,160,91)):
        lid(k,467,y,23,14,3,.038,'indigo')
        lid(k,467,y,14,7,2,.046,'ceramic')
        lid(k,467,y,10,3,1,.054,'uv','feed-'+str(i))
    # Armoured elbow and the glands on both ends of the cable.
    for w,z,name in ((22,.01,'hull'),(17,.019,'ash'),(12,.027,'iron')):
        edges = [(433-w,332),(433-w,310-w*.414),(467-w,276-w*.414),
                 (467-w,265),(467+w,265),(467+w,276+w*.414),
                 (433+w,310+w*.414),(433+w,332)]
        inlay(k,path(edges),z,name)
    for x,y in ((433,315),(467,273)):
        lid(k,x,y,43,21,5,.035,'slate')
        lid(k,x,y,31,15,4,.044,'ceramic')
        lid(k,x,y,15,7,2,.053,'dark')
    for x in (762,911):
        lid(k,x,378,16,47,3,.03,'hull')
        for v in (-8,8):
            lid(k,x,378+v,15,12,2,.039,'ceramic')
            lid(k,x,378+v,5,11,1,.048,'brass')
    lid(k,467,49,26,15,2,.027,'ceramic')
    lid(k,467,50,12,14,2,.038,'iron')
    return north,east


def threshold(k, x, y, yaw, depth):
    # Steel wear strip, two tracks and a replaceable traction pad. Only
    # the inboard half of the shoe is visible on this side of a lock.
    with k.placed(at=(x/32,-y/32,0),turn=yaw):
        w = 112 if yaw else 91
        lid(k,0,depth/2,w,depth,7,.009,'hull')
        lid(k,0,depth/2,w-16,depth-5,6,.021,'iron')
        lid(k,0,depth-5,w-24,7,2,.032,'tin')
        for sign in (-1,1):
            u = sign*(w/2-5)
            lid(k,u,depth/2,4,depth-9,1,.022,'steel')
            lid(k,u,depth-10,9,13,2,.033,'dark')
            lid(k,u,depth-10,5,5,1,.043,'brass')
        for i in range(2):
            v = 7+(depth-15)*(.25+.5*i)
            lid(k,0,v,w-24,(depth-19)/2,4,.034,'slate','walkway')
            for sign in (-1,1):
                u = sign*(w/2-19)
                lid(k,u,v,7,13,2,.043,'ash')
                lid(k,u,v,2,9,.5,.053,'steel')
        lid(k,0,4,w-16,8,2,.045,'steel')


def mats(k):
    # A single drop-in resilient mat. The swept bay at the chair is deep,
    # the standing operator has a shallow square pad, still square-edged.
    mat = path([(233,320),(259,294),(403,294),(403,335),(453,335),(474,356),
                (474,432),(450,456),(394,456),(373,477),(288,477),(233,422)])
    inlay(k,mat,.006,'hull')
    inlay(k,mat.inset(.116),.012,'iron')
    liner = inlay(k,mat.inset(.198),.019,'lino','footing')
    surface.subdivide(liner,.244,above=.015)
    surface.tint(liner,0x111C22,shade,.93)
    # Bronze retaining clips bear on the edge of the rubber, not on the tread.
    for x,y,turn in ((236,362,0),(236,397,0),(471,380,0),(471,414,0),
                     (310,474,90),(351,474,90),(287,297,90),(370,297,90)):
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            lid(k,0,0,8,15,2,.026,'dark')
            lid(k,0,0,5,10,1,.033,'brass')
    for x,y,w,d in ((326,417,98,93),(406,407,53,64)):
        shoe = clipped(w,d,11).moved(x/32,-y/32)
        inlay(k,shoe,.026,'boot')
        tread = inlay(k,shoe.inset(.074),.033,'lino','footing')
        surface.subdivide(tread,.133,above=.03)
        surface.tint(tread,0x0B1819,shade)
    # A heel catch along the far edge of the standing pad.
    for i in range(6):
        lid(k,391+6*i,432,3,6,.75,.041,'iron')
    for x in (267,449):
        lid(k,x,358,16,63,4,.026,'dark')
        for y in (335,382):
            lid(k,x,y,12,12,2,.033,'iron')
            k.drum(.106,.09,n=6,at=(x/32,-y/32,-.004),finish='brass',group='trim')


def build(k):
    north,east = feed(k)
    holes = [rect(1.61,1.29,.125).moved(x/32,-y/32,t) for x,y,t in GRATES]+[north,east]
    k.plate(path(RIM),.659,at=(0,0,-.70),edge=0,holes=[north,east],finish='pad')
    # The interlock, relay and transfer seats have individual load plates.
    for edge, cutouts, color in (
        (RIM[:3]+[(407,67),(407,243),(370,280),(233,280),(198,315),
                  (151,315),(124,288),(26,288)], [0], 0x495E6D),
        ([(407,67)]+RIM[3:5]+[(685,77),(685,201),(640,246),(514,246),
                              (481,279),(433,279),(407,253)], [4], 0x647486),
        ([(685,77)]+RIM[5:8]+[(918,292),(808,292),(771,255),(684,255),
                              (653,233),(685,201)], [1], 0x47586B),
        ([(26,288),(124,288),(151,315),(198,315),(198,481),(164,515),
          (94,515)]+RIM[14:], [], 0x607583),
        ([(198,315),(233,280),(370,280),(407,243),(407,253),(433,279),(481,279),
          (511,309),(511,454),(467,498),(215,498),(198,481)], [], 0x566C73),
        ([(481,279),(514,246),(640,246),(653,233),(684,255),(657,282),(657,469),
          (613,513),(482,513),(467,498),(511,454),(511,309)], [], 0x5D717E),
        ([(657,282),(684,255),(771,255),(808,292),(918,292),(918,477),(807,477),
          (777,507),(695,507),(657,469)], [5], 0x495F72),
        ([(94,515),(164,515),(198,481),(215,498),(467,498),(482,513),(482,602),
          (406,678)]+RIM[12:14], [2], 0x485C6C),
        ([(482,513),(613,513),(657,469),(695,507),(777,507),(807,477),(918,477)]
          +RIM[8:12]+[(406,678),(482,602)], [3], 0x536879),
    ):
        panel = k.plate(path(edge).inset(.016),.126,holes=[holes[i] for i in cutouts],
                        at=(0,0,-.126),edge=.012,wear=.48,finish='deck',group='walkway')
        surface.subdivide(panel,.479,above=-.001)
        surface.tint(panel,color,lambda p: np.ones(len(p)),.93)
        surface.tint(panel,0x8FA6AA,lambda p: surface.noise(p,.63,35),.17)
        surface.tint(panel,0x213243,lambda p: surface.noise(p,2.4,8),.24)
        surface.tint(panel,0x0C161E,shade)
    hatches(k)
    mats(k)
    seats(k)
    threshold(k,539,42,0,94)
    threshold(k,26,376,90,111)


def seats(k):
    # The relay can be removed from above. Its feet sit in a spreader
    # plate with four splayed tie-downs and an insulating walk at the coils.
    raft = path([(689,265),(751,265),(782,296),(782,344),(765,357),
                 (765,399),(782,412),(782,460),(751,491),(689,491),
                 (658,460),(658,296)])
    inlay(k,raft,.006,'ash')
    inlay(k,raft.inset(.129),.014,'slate')
    inlay(k,clipped(105,185,21).moved(720/32,-378/32),.022,'hull')
    for s in (-1,1):
        for end in (-1,1):
            x,y = 720+42*s,378+83*end
            with k.placed(at=(x/32,-y/32,0),turn=39*s*end):
                lid(k,0,0,20,45,5,.029,'dark')
                lid(k,0,0,15,37,4,.037,'iron')
                lid(k,0,0,7,28,2,.046,'ash')
                k.drum(.134,.107,n=6,at=(0,-end*.319,.001),finish='brass',group='trim')
        lid(k,720,378+s*95,43,16,5,.027,'ash')
        lid(k,720,378+s*95,27,6,2,.036,'cold')

    # Short bleed drains against the backs of the pressure instruments.
    # Their strainers lift out with the two opposing brass pulls.
    for x,y,yaw,w in ((358,108,0,67),(768,127,0,71),(123,195,45.66,88)):
        with k.placed(at=(x/32,-y/32,0),turn=yaw):
            lid(k,0,0,w,26,6,.007,'hull')
            lid(k,0,0,w-5,21,5,.014,'iron')
            lid(k,0,0,w-11,16,4,.021,'pad')
            for d in (-4,0,4):
                lid(k,0,d,w-17,1.9,.45,.028,'slate')
            for s in (-1,1):
                lid(k,s*(w/2-13),0,4,19,1,.036,'brass')
