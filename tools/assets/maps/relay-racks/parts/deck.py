"""Anti-static raised floor. A removable graphite skin over the patch trunks."""

import numpy as np
from kit import surface
from kit.shapes import outline, rect


# Each row ends on an equipment rail. The short perimeter pieces are cut to
# the pressure skin. The gap in row 526 is the only opening through the pan.
ROWS = [
    (18, 78, [268, 482]),
    (78, 154, [96, 268, 482, 640, 780, 932, 956, 1096, 1240]),
    (154, 278, [96, 228, 268, 482, 560, 690, 820, 932, 956, 1096, 1240]),
    (278, 358, [32, 178, 326, 464, 560, 690, 820, 932, 956, 1096, 1240]),
    (358, 470, [32, 178, 228, 326, 376, 464, 560, 604, 780, 956, 1000, 1128, 1316]),
    (470, 526, [32, 178, 228, 326, 376, 464, 604, 700, 810, 880, 1030, 1168, 1316]),
    (526, 648, [32, 178, 228, 326, 376, 464, 604, 700, 810, 918, 1030, 1168, 1316]),
    (648, 800, [32, 178, 228, 326, 376, 464, 604, 700, 758, 862, 918, 1030, 1144]),
    (800, 880, [32, 178, 326, 464, 604, 700, 758, 862, 918, 1030, 1144]),
    (880, 972, [32, 178, 326, 464, 602, 758, 862, 984, 1124]),
    (972, 1020, [602, 758, 862, 984]),
]

CORNERS = {
    (780,78): [(780,78),(818,40),(932,40),(932,154),(780,154)],
    (956,78): [(956,40),(1096,40),(1096,154),(956,154)],
    (1096,78): [(1096,40),(1152,40),(1240,128),(1240,154),(1096,154)],
    (32,278): [(96,278),(178,278),(178,358),(32,358),(32,342)],
    (1128,358): [(1128,358),(1240,358),(1240,442),(1316,442),(1316,470),(1128,470)],
    (1030,800): [(1030,800),(1144,800),(1144,860),(1124,880),(1030,880)],
    (32,880): [(32,880),(178,880),(178,972),(124,972)],
    (984,880): [(984,880),(1124,880),(1032,972),(984,972)],
}

# Outlines in plan units, thicknesses in metres.
def loop(points):
    return outline([(x/32, -y/32) for x,y in points], 0)


def build(k):
    k.finishes.update({
        'laminate': ('glass', 0xA8DBDC),
        'treadCore': ('paint', 0x223332, 0x727D7F),
        'treadLip': ('paint', 0x586B6E, 0xACBABA),
        'returnLoom': ('paint', 0x40B59A, 0x7FE7CB),
        'navGlow': ('glow', 0x429A86),
        'bond': ('paint', 0xB0794F, 0xFFCA91),
        'graphite': ('paint', 0x48515C, 0xA6ACAA),
        'phenolic': ('paint', 0x302F33, 0x82715D),
        'chase': ('paint', 0x273342, 0x667984),
        'lead': ('paint', 0x407F83, 0x75A6AB),
        'dust': ('paint', 0x9E876D, 0xCEBA98),
    })

    pan = loop([(32,342),(96,278),(96,78),(268,78),(268,18),(482,18),(482,78),
                (780,78),(818,40),(1152,40),(1240,128),(1240,442),(1316,442),
                (1316,682),(1144,682),(1144,860),(984,1020),(602,1020),(602,972),
                (124,972),(32,880)])
    k.plate(pan, .16, holes=[rect(98/32,122/32,0,277/32,-587/32)],
            edge=0, at=(0,0,-.62), finish='pad')

    def block(mat, x, y, w, d, base, top, edge=0):
        k.plate(rect(w/32, d/32, 0), top-base, edge=edge,
                at=(x/32,-y/32,base), finish=mat)

    def pool(p, x, y, w, h):
        return np.maximum(0, 1-((p[:,0]*32-x)/w)**2-((-p[:,1]*32-y)/h)**2)**2

    def shadow(p):
        x, y = p[:,0]*32, -p[:,1]*32
        return np.maximum.reduce([
            np.clip(1-np.hypot(np.maximum(abs(x-a)-w, 0), np.maximum(abs(y-b)-h, 0))/r, 0, 1)**1.5
            for a,b,w,h,r in [(277,459,49,67,30),(277,724,49,76,30),(810,804,52,74,31),
                              (780,414,176,56,35),(991,69,149,29,60),(0,600,34,350,68),
                              (674,18,650,55,63),(1240,240,1,202,48),(474,1005,360,33,55),
                              (800,1040,198,20,45)]])

    def finish(p, color, bounds, grips):
        a,b,n,s = bounds
        surface.subdivide(p, .48, above=-.001)
        surface.tint(p, color, lambda v: np.ones(len(v)), .95)
        # Sealant gathers under the outer lip. The front rim gets dragged
        # over the next panel whenever the section is tipped up for access.
        def rim(v):
            x,y = v[:,0]*32, -v[:,1]*32
            return np.minimum.reduce([abs(x-a),abs(x-b),abs(y-n),abs(y-s)])
        def scuff(v):
            return np.maximum(0, 1-rim(v)/13)*surface.noise(v,1.35,22)
        surface.tint(p, 0x18202B, lambda v: np.maximum(0,1-rim(v)/21),.55)
        surface.tint(p, 0xACA699, scuff, .39)
        if grips:
            surface.subdivide(p,.119,near=[(x/32,-y/32,0) for x,y in grips],radius=.62,above=-.001)
            def hand(v):
                return np.maximum.reduce([pool(v,x,y,21,15) for x,y in grips])
            surface.tint(p,0xC4B49A,lambda v: hand(v)*surface.noise(v,3.8,45),.67)
            surface.tint(p,0x443832,lambda v: hand(v)**1.6,.51)
        surface.tint(p, 0x172535, lambda v: surface.noise(v,.77,7), .52)
        surface.tint(p, 0x101723, shadow, .94)
        for x,y,w,h,tint,strength in (
            (375,74,128,167,0x95BECE,.28), (995,115,228,175,0x63AD9C,.30),
            (202,100,92,114,0x5FAF99,.49), (643,105,192,71,0x509387,.29),
            (1061,112,107,82,0x96D1BB,.25), (242,438,158,97,0x518599,.16),
            (753,464,121,96,0xE2A675,.31), (277,584,144,133,0x90BFCE,.27),
            (814,898,118,116,0x90ABB6,.36), (1298,561,204,137,0xB68559,.34)):
            surface.tint(p, tint, lambda v,x=x,y=y,w=w,h=h: pool(v,x,y,w,h), strength)
        # Ground-in traffic across the front of the rack and along the
        # work aisle. The dusty, recently lifted panel keeps a lighter ghost.
        def track(v):
            return np.maximum.reduce([
                pool(v,375,183,68,170),pool(v,691,566,245,65),
                pool(v,140,598,61,237),pool(v,394,601,58,176),
                pool(v,939,167,249,50)])
        surface.tint(p,0x978D7F,lambda v: track(v)*surface.noise(v,1.9,37),.42)
        surface.tint(p,0xB09E81,lambda v: pool(v,741,534,126,56)*surface.noise(v,2.4,29),.57)
        # Exposed carbon core in the recessed pull slots and along every joint.
        surface.tint(p, 0x142031, lambda v: -v[:,2]/.038, .97)

    # Recessed extraction bars fold down between the two hinge cheeks.
    def lift(x,y):
        block('iron',x,y,18,2.4,-.085,-.013,.011)
        for u in (x-8,x+8):
            block('cold',u,y,2.7,5,-.106,-.006,.012)

    def step():
        # Seven replaceable rubber treads between recessed runners. A pair
        # of sliding latch dogs ties the last plate to the door threshold.
        boundary = loop([(320,58),(430,58),(449,77),(449,192),(423,218),
                         (327,218),(301,192),(301,77)])
        landing=k.plate(rect(214/32,260/32,0,375/32,-148/32),.48,
                        edge=.025,at=(0,0,-.48),finish='graphite',group='composite',
                        recesses=[(boundary,.18,.012)])
        finish(landing,0x606F7A,(268,482,18,278),[])
        frame=loop([(321,61),(429,61),(446,78),(446,191),(422,215),
                    (328,215),(304,191),(304,78)])
        k.plate(frame,.20,edge=.022,at=(0,0,-.19),finish='iron')
        inner=loop([(324,62),(426,62),(442,78),(442,188),(420,210),
                    (330,210),(308,188),(308,78)])
        k.plate(inner,.14,edge=.024,at=(0,0,-.117),finish='treadCore')
        for side in (-1,1):
            # The inner guides telescope into the lock threshold.
            x=375+side*54
            block('dark',375+side*48,48,13,58,-.16,.025,.023)
            block('iron',375+side*48,48,6,56,-.1,.045,.02)
            for y in (30,60):
                block('slate',375+side*48,y,14,9,-.08,.057,.015)
            block('rubber',x,132,12,113,-.09,.036,.018)
            block('iron',x,132,5,109,-.07,.052,.022)
            for y in (90,173):
                block('treadLip',x,y,15,19,-.026,.061,.025)
                block('dark',x,y,8,13,.02,.079,.014)
                block('brass',x,y,6,6,.037,.091,.012)
        for j in range(7):
            y=76+j*19
            for sign in (-1,1):
                with k.placed(at=((375+sign*22)/32,-y/32,0),turn=-sign*6):
                    block('rubber',0,0,42,12,-.05,.039,.017)
                    bar=k.plate(rect(1.23,.179,.023),.082,edge=.019,at=(0,0,-.024),
                                finish='treadLip',wear=.9)
                    surface.subdivide(bar,.098,above=.05)
                    surface.tint(bar,0xAAAA97,lambda v: pool(v,375,137,37,105)*
                                 surface.noise(v,3.7,85),.76)

    def busway(a,b):
        # The feed is visible at the back of each dead bay. A staggered
        # shoe, a socket and the raised lip hold each bundle below the deck.
        mid=(a+b)/2
        w=b-a
        block('chase',mid,112,w,32,-.22,-.146)
        for y in (98,126):
            block('iron',mid,y,w,4,-.23,.015,.017)
        for y,r,mat in ((105,.126,'returnLoom'),(114,.092,'lead'),(120,.064,'bond')):
            k.pipe([(a/32,-y/32,-.12),(b/32,-y/32,-.12)],r,n=8,ends=(None,None),finish=mat)
        for x in (a+10,b-10):
            block('hull',x,112,20,28,-.183,.025,.02)
            block('dark',x,112,12,18,-.116,.046,.017)
            block('navGlow',x,112,4,13,-.04,.057)
        for x in range(a+25,b-20,13):
            block('iron',x,112,4,27,-.071,.019,.012)

    rng = k.random('relay-floor')
    def tile(a,b,n,s):
        if (a,n) in ((228,526),(700,470),(810,470)):
            return
        if a == 932 and n < 358:
            return  # The buried navigation feed owns this slot.
        if (a,n) in ((560,358),(956,358),(464,648),(326,526),(956,278)):
            trough(a,b,n,s)
            return
        service = n in (470,526) and a >= 604
        return_air = (a in (178,326) and n in (358,470,648)) or (a in (700,862) and n in (648,800))
        slots,grips = [],[]
        if a==268 and n<278:
            # The single recessed landing spans the first three rows.
            return
        if n==78 and a in (96,482,640,780):
            start,end = (174 if a==96 else a+5), b-5
            slots.append((rect((end-start)/32,1,0,(start+end)/64,-112/32),.198,.01))
            busway(start,end)
        elif return_air:
            x = (a+b)/2
            for i in (-8,0,8):
                slots.append((rect(.139,(s-n-21)/32,.018,(x+i)/32,-(n+s)/64),.122,.013))
        elif (a,n) not in CORNERS and (s-n)>=70 and b-a>=85 and (
                (n==880 and a in (178,464,758)) or (n==526 and a in (604,810,1030)) or
                (a,n) in ((464,358),(376,526),(228,278),(820,154),(1096,154),(690,278),
                          (464,800),(178,800),(96,154),(1030,648),(560,154))):
            for x in (a+20,b-20):
                y = s-12 if n!=880 else n+12
                slots.append((rect(.68,.255,.022,x/32,-y/32),.092,.018))
                grips.append((x,y))
                lift(x,y)

        path = CORNERS.get((a,n),[(a,n),(b,n),(b,s),(a,s)])
        panel = k.plate(loop(path), .48, at=(0,0,-.48), edge=.025,
                        finish='graphite', group='composite', wear=.64, recesses=slots)
        colors = (0x505B61,0x56636C,0x435662,0x616974,0x48515C)
        if service:
            colors = (0x31343E,0x3F4045,0x3A414B)
        elif return_air or n == 78:
            colors = (0x354557,0x3B4D60)
        elif (a,n) in ((464,358),(228,154),(1030,648)):
            colors = (0x786D62,)
        finish(panel, rng.choice(colors), (a,b,n,s), grips)

    def trough(a,b,n,s):
        # The tile is out. Load bars run across deep rails with paired ferrules
        # and a dusty rim where the compression seal has been lifted.
        wide = b-a > s-n
        w, d = (s-n,b-a) if wide else (b-a,s-n)
        with k.placed(at=((a+b)/64,-(n+s)/64,0),turn=90 if wide else 0):
            # A folded flange reaches underneath the adjacent floor tiles.
            # Keep the trough open through the middle for the visible loom.
            k.plate(rect((w+2)/32, (d+2)/32, 0), .14,
                    holes=[rect((w-3)/32, (d-3)/32, 0)],
                    at=(0,0,-.224), edge=0, finish='chase')
            # The sealed insert spans every opening between the tread bars.
            # Seat its edges in the side rails and both end plates.
            k.plate(rect((w-8)/32, (d-11)/32, 0), .037,
                    at=(0,0,-.056), edge=.004, finish='laminate', group='guards')
            for u in (-1,1):
                block('dust' if a == 560 else 'iron',u*(w/2-3),0,6,d,-.48,.006,.02)
                block('chase',0,u*(d/2-4),w-10,8,-.49,-.008)
            for i, mat in enumerate(('returnLoom','treadLip','bond','lead')):
                x = (i-1.5)*(w-14)/4/32
                k.pipe([(x,-(d/2-5)/32,-.212),(x,(d/2-5)/32,-.212)],min(.151,(w-14)/268),n=8,
                       ends=(None,None),finish=mat)
            for v in (-d*.29,d*.29):
                block('iron',0,v,w-8,5,-.41,-.285)
                block('slate',0,v,w-8,3,-.17,-.081)
            count = round((d-16)/12)
            for i in range(count):
                block('treadLip',0,(i+.5-count/2)*(d-16)/count,w-9,3.65,-.083,.018,.016)
            for x in (-w*.21,w*.21):
                block('chase',x,0,2.6,d-9,-.112,-.055)
            if w > 70:
                # A cross-braced centre bearer keeps the wide covers level.
                block('dark',0,0,11,d,-.19,.031,.023)
                block('iron',0,0,5,d-21,-.08,.043,.017)
                for v in (-d/2+10,d/2-10):
                    block('treadLip',0,v,19,12,-.14,.055,.022)
                    block('rubber',0,v,11,4,-.08,.068,.018)
            for x in (-w/2+3,w/2-3):
                for y in (-d/2+10,d/2-10):
                    block('slate',x,y,7,15,-.11,.02,.017)
                    block('cold',x,y,4,7,-.07,.034,.015)

    for n,s,edges in ROWS:
        for a,b in zip(edges,edges[1:]):
            tile(a,b,n,s)
    tile(1144,1316,648,682)
    step()
    k.plate(loop([(984,972),(1032,972),(984,1020)]),.48,at=(0,0,-.48),
            edge=.025,finish='graphite',group='composite')

    # Short copper earth bonds bridge adjacent removable sections at the
    # equipment feet. Three flexible fingers run between the two hard shoes.
    for x,y,turn in ((178,438,0),(376,396,0),(178,679,0),(376,744,0),
                     (464,446,0),(700,612,0),(1030,495,0),(1030,619,0),
                     (654,648,90),(874,880,90),(228,244,0),(714,154,90),
                     (1096,185,0),(862,678,0),(560,304,0),(1144,670,0)):
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            block('rubber',0,0,31,13,-.08,.011,.014)
            for u in (-12,12):
                block('iron',u,0,6,12,-.04,.031,.013)
                block('brass',u,0,3,7,-.018,.046)
            for v in (-3.5,0,3.5):
                block('bond',0,v,20,2.65,-.04,.028,.012)

    for x,y,turn in ((124,178,90),(1212,246,90),(410,944,0),(964,992,0)):
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            k.plate(rect(2.1,1.65,.32),.12,at=(0,0,-.106),edge=.022,finish='iron')
            k.plate(rect(1.92,1.49,.28),.08,at=(0,0,-.055),edge=.016,finish='pad')
            for sign in (-1,1):
                block('ember',sign*26,0,3,32,-.05,.036)
                block('dark',0,sign*18,50,5,-.04,.046)
                for i in range(5):
                    block('hull',sign*(3.25+i*4.6),0,3.2,34,-.03,.038,.009)
            block('iron',0,0,3,40,-.03,.06)
    block('dark',810,875,63,10,-.1,.22,.025)
    block('halogen',810,881,36,5,-.08,.175,.017)
