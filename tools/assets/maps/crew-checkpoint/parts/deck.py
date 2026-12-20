"""Brushed steel security deck, recessed raceways and rubber search pads.

All joint, track and contact coordinates are in plan units. Cut their edges
into a single skin so a worn mark never competes with the surface below.
"""
from math import cos, radians, sin

import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

from kit import surface
from kit.shapes import Face, Shape, _inside, circle, rect, round_bar

RIM = [(16,380), (168,228), (432,228), (560,100), (742,100), (742,304),
       (936,304), (936,152), (1092,152), (1216,276), (1216,410),
       (1264,410), (1264,646), (1216,646), (1054,808), (854,808),
       (740,922), (490,922), (490,892), (224,892), (16,684)]
SOCKETS = [(44, 426, -90), (1188, 358, 90), (304, 864, 0)]


def box(x, y, w, h, cut=0, angle=0):
    a, b = w/2, h/2
    path = [(-a,-b), (a,-b), (a,b), (-a,b)]
    if cut:
        path = [(-a+cut,-b), (a-cut,-b), (a,-b+cut), (a,b-cut),
                (a-cut,b), (-a+cut,b), (-a,b-cut), (-a,-b+cut)]
    c, s = cos(radians(angle)), sin(radians(angle))
    return [(x+u*c-v*s, y+u*s+v*c) for u, v in path]


def ribbon(path, width):
    p = np.array(path, float)
    diff = np.diff(p, axis=0)
    normals = diff[:, ::-1]*[-1, 1]/np.linalg.norm(diff, axis=1)[:, None]
    middle = normals[1:]+normals[:-1]
    normal = np.vstack((normals[0], middle/(middle*normals[1:]).sum(1)[:, None], normals[-1]))
    offset = normal*width/2
    return np.vstack((p-offset, (p+offset)[::-1]))


class Press:
    def __init__(self):
        self.points, self.edges, self.layers, self.holes = [], [], [], []
        self.cut(RIM)

    def cut(self, loop, color=None, amount=1., step=24):
        start = len(self.points)
        for a, b in zip(loop, np.roll(loop, -1, 0)):
            count = max(1, round(np.linalg.norm(b-a)/step))
            self.points.extend(np.linspace(a, b, count, endpoint=False))
        self.edges.extend((i, i+1) for i in range(start, len(self.points)-1))
        self.edges.append((len(self.points)-1, start))
        if color is not None:
            self.layers.append((np.array(loop), surface.linear(color), amount))

    def hole(self, loop):
        self.holes.append(loop)
        self.cut(loop)

    def stroke(self, path, width, color, amount=1.):
        self.cut(ribbon(path, width), color, amount)

    def close(self, kit):
        # The underside needs only the rims of the three through-cuts and
        # anchor recesses. Keep the dense triangulation on the visible face.
        verts, _, faces, *_ = delaunay_2d_cdt([Vector(v) for v in self.points],
                                               self.edges, [], 0, .003)
        flat = np.array(verts)
        tris = np.array(faces, int)
        mid = flat[tris].mean(1)
        keep = _inside(RIM, mid)
        for hole in self.holes:
            keep &= ~_inside(hole, mid)
        # Flip winding when converting south-positive to Blender Y.
        top = tris[keep, ::-1].tolist()
        pairs = {edge for a,b,c in top for edge in ((a,b),(b,c),(c,a))}
        border = [(a,b) for a,b in sorted(pairs) if (b,a) not in pairs]
        n = len(flat)
        solid = [Face([t], smooth=1) for t in top]
        solid.extend(Face([[b,a,a+n,b+n]]) for a,b in border)
        follow = dict(border)
        loops = []
        while follow:
            ring = [min(follow)]
            while ring[-1] in follow:
                ring.append(follow.pop(ring[-1]))
            loops.append([k+n for k in ring[:-1][::-1]])
        loops.sort(key=len, reverse=True)
        solid.append(Face(loops))
        xyz = np.column_stack((flat/[32,-32], np.zeros(n)))
        piece = kit.add(Shape(np.vstack((xyz, xyz-[0,0,.18])), solid),
                        group="brushed", finish="deck", wear=0)
        piece.effects.append(self.finish)

    def finish(self, c):
        p = c.p[:, :2]*[32,-32]
        mid = p.reshape(-1, 3, 2).mean(1)
        rgb = np.tile(surface.linear(0x69787D), (len(mid), 1))
        for loop, tone, opacity in self.layers:
            # Small details only touch a handful of the triangles.
            mask = np.where(((mid >= loop.min(0)) & (mid <= loop.max(0))).all(1))[0]
            ids = mask[_inside(loop, mid[mask])]
            rgb[ids] += (tone-rgb[ids])*opacity
        rgb = np.repeat(rgb, 3, axis=0)
        x, y = p.T
        salt = surface.noise(c.p, 1.7, 26)
        fine = surface.noise(c.p, 7.3, 17)
        grain = .75+.27*salt+.21*fine

        def pool(u, v, w, h, slope=0):
            return np.clip(1-((x-u)/w)**2-((y-v-slope*(x-u))/h)**2, 0, 1)

        # Ceiling spill, then flat spots where the search queue turns.
        value = (.36+.54*pool(563,685,193,119,-.43)+.43*pool(257,529,146,153)
                 +.41*pool(307,388,187,94,-.32)+.37*pool(672,368,275,166,.18)
                 +.35*pool(1120,525,142,148)+.12*pool(829,563,150,78))
        # Raking light from the tilted bank on the west wall, and the
        # inspection floods over the two faces of the belt.
        for u,v,w,h,slope,intensity in (
            (98,548,149,51,.34,1.58), (97,423,124,39,.32,1.31),
            (588,704,167,74,-.45,.83), (1103,504,145,54,-.27,.82),
            (623,327,194,81,-.44,.61), (891,541,96,44,-.16,.41)):
            value += intensity*np.minimum(1,1.75*pool(u,v,w,h,slope))
        # Bare steel at the flanks reflects the cool walls.
        rgb *= 1+np.clip(.76-value,0,1)[:,None]*[-.45,.01,.46]
        polish = np.maximum.reduce([pool(*q) for q in (
            (636,746,71,86), (438,662,69,105), (203,566,63,106),
            (340,610,79,63), (548,590,117,43), (718,493,91,92),
            (1042,509,120,67), (1189,532,83,44), (412,380,112,59))])
        rgb += (np.array([.36,.355,.306])-rgb)*(polish*(.08+.31*salt))[:, None]
        # An oily plume swept out of the torn filter. Pale insulation dust
        # gathers along the edge where it went around the louvre.
        drift = x-821-.27*(y-304)
        depth = np.clip((y-304)/161, 0, 1)
        air = np.maximum(0, 1-(drift/(29+53*depth))**2)*(1-depth)*(y>303)
        value *= np.maximum(.11,1-air*(.98+.26*fine))
        value += pool(864,423,77,65,.2)*(.02+.28*salt)
        rgb *= 1-air[:,None]*[.28,.22,.06]

        # Contact and short cast shadows on both quality levels.
        for u,v,w,h,slope,weight in (
            (568,673,95,34,0,.76), (249,609,40,28,-.29,.82), (313,569,39,33,-.18,.74),
            (306,587,19,17,0,.48), (1014,188,77,31,0,.67), (862,419,53,43,.26,.74),
            (795,535,16,20,0,.72), (824,535,14,15,0,.83), (863,523,30,10,-.25,.88),
            (895,531,19,17,0,.92), (879,539,16,7,0,.74),
            (855,544,12,8,.45,.85), (899,549,11,9,0,.88), (801,518,16,13,0,.85), (846,581,92,42,0,.55),
            (828,309,138,27,0,.77)):
            value *= 1-weight*pool(u,v,w,h,slope)
        for u, v in [(802,595), (832,591), (862,593), (892,595)]:
            value *= 1-.64*pool(u,v-8,20,26)
            for dx in (-9.5, 9.5):
                value *= 1-.75*pool(u+dx,v+4,7,9)
        c.color = rgb*(grain*value)[:, None]


def courses(p):
    # Different stock widths either side of the roller line. Floating
    # joints are staggered to keep long unbroken sightlines in combat.
    rows = [
        (72, 254, [0,258,452,619,867,1082,1300]),
        (254, 331, [0,181,373,562,735,939,1140,1300]),
        (331, 449, [0,124,318,505,714,976,1094,1300]),
        (449, 496, [0,270,440,666,911,1073,1300]),
        (496, 613, [0,146,379,520,722,962,1134,1300]),
        (613, 714, [0,181,417,687,845,1059,1300]),
        (714, 808, [0,324,525,704,913,1101,1300]),
        (808, 952, [0,425,546,680,869,1300]),
    ]
    stock = (0x79878B,0x697C82,0x87908D,0x738487,0x687A83,0x879293)
    for i, (a,b,spans) in enumerate(rows):
        for j, (l,r) in enumerate(zip(spans, spans[1:])):
            p.cut(box((l+r)/2,(a+b)/2,r-l,b-a), stock[(i*2+j*5)%len(stock)], .82)
            p.stroke([(l,a),(l,b)], 1.05, 0x343F41, .55)
            p.stroke([(l+1.25,a),(l+1.25,b)], .94, 0xA6B1AC, .40)
        p.stroke([(0,a),(1300,a)], 1.15, 0x26373C, .61)
        p.stroke([(0,a+1.2),(1300,a+1.2)], .97, 0xB4B4A7, .52)

    # Oil gutters dropped into the perimeter. The little transverse ribs
    # stop wheels dropping into the slot beside the access cover.
    for u,v,length,turn in [(89,583,122,90),(335,281,135,0),(695,207,138,90),
                            (1141,383,82,90),(1086,684,105,0),(393,836,73,0),
                            (945,772,119,0),(750,701,111,90),(513,464,121,0)]:
        def bar(dx, w, d, tone):
            p.cut(box(u+dx*(turn==0),v+dx*(turn==90),w,d,0,turn), tone)
        bar(0, length+3, 10, 0x7F9298)
        bar(0, length, 7, 0x273740)
        for dx in np.arange(2.6-length/2,length/2-1,4.2):
            bar(dx, 1.53, 6.7, 0x53646B)

    # Raceways lead to the roller feet, west comms panel and plenum.
    for path in ([(169,228),(169,459),(208,498),(208,580),(233,605)],
                 [(627,100),(627,249),(594,282),(594,447),(574,464)],
                 [(16,661),(151,661),(213,723),(450,723),(508,665)],
                 [(1010,194),(1010,336),(1058,384),(1058,478),(1126,465)],
                 [(1264,620),(1048,620),(966,702),(841,702),(771,772),(771,891)]):
        p.stroke(path, 8, 0x3A474F)
        p.stroke(path, 6.2, 0x838A85)
        p.stroke(path, 3.8, 0x53636A)
        p.stroke(path, 1.1, 0x9C8463)
        for x,y in path[1:-1]:
            p.cut(box(x,y,13,12,2), 0x354650)
            p.cut(box(x,y,10,9,1), 0x798387)


def service(kit, p):
    # Flush pull plates with gaskets, fold-flat handles and worn hinge ends.
    for i, (u,v,w,h) in enumerate([(127,373,64,70),(293,381,95,54),(463,300,109,42),
                    (663,277,49,71),(676,416,46,48),(963,366,52,80),(1092,280,72,48),
                    (123,550,46,77),(417,537,49,69),(540,540,119,57),
                    (834,669,96,51),(924,668,62,51),(1137,451,89,44),
                    (1178,594,66,73),(424,767,82,53),(296,776,62,45),
                    (716,796,42,75),(989,748,68,37)]):
        tone = (0x576871,0x7C888D,0x60797E,0x858980,0x64777B)[i%5]
        for inset, colour in ((0,0x3F5159),(1.3,0x929E9C),(3.1,tone)):
            p.cut(box(u,v,w-2*inset,h-2*inset, max(0,(i%3)*3-inset)), colour)
        if i%4==0:
            # Slide-out filter tray with a bronze retaining strip.
            for j in np.arange(0,h-18,5.5):
                p.cut(box(u,v-h/2+9+j,w-27,2.4,.7), 0x33474E,.54)
            p.cut(box(u,v-h/2+5,w-18,2), 0xA1855E)
        elif i%3==2:
            p.cut(box(u,v,w-19,h-13,3), 0x4C5962,.65)
            p.cut(box(u,v,w-21,h-16,3), tone)
            for x in (u-w/4,u+w/4):
                p.cut(box(x,v+h/2-3,11,5,1), 0x374850)
                p.cut(box(x,v+h/2-3,7,2), 0xA9A594)
        else:
            p.cut(box(u,v-h/2+4,w-13,1.6), 0x39464E,.52)
            p.cut(box(u,v+h/2-4,w-12,1.1), 0xB4B5AB,.65)
        for sign in (-1,1):
            x = u+sign*(w/2-9)
            p.cut(box(x,v,5,14,1), 0x39464E)
            p.cut(box(x-.7,v,1.9,10), 0xA7AEAA)
            for y in (v-h/2+4,v+h/2-4):
                p.cut(box(x,y,2.4,2.4,.65), 0x424F53)
        if w>80 and i%4!=0:
            for i in range(4):
                p.cut(box(u+4*(i-1.5),v-h/2+10,1.8,6), 0x4D5C61)

    # Vacated pad outlines, with a bright protected centre and locking cups.
    for x,y,w,h in [(277,481,91,36),(650,531,52,83),(1008,564,44,74),
                    (573,390,74,40),(407,350,48,29),(808,746,36,51)]:
        p.cut(box(x,y,w+4,h+4,3), 0x393F3F,.44)
        p.cut(box(x,y,w,h,2), 0xC2BDA7,.36)
        for a in (-1,1):
            for b in (-1,1):
                u, v = x+a*(w/2-5), y+b*(h/2-5)
                p.cut(box(u,v,6.6,6.6,1.5), 0x69767A)
                p.cut(box(u,v,3,3,.8), 0x363D3D)

    for x,y,turn in SOCKETS:
        w, h = (1.42, 2.26) if turn else (2.26, 1.42)
        p.hole(rect(w,h,.12).pts*[32,32]+[x,y])
        kit.instance("checkpoint-socket", at=(x/32,-y/32,0), turn=turn)
    for x in (508.44, 625.56):
        for y in (648, 686):
            p.hole(rect(.98,.76,.13).pts*[32,32]+[x,y])
            kit.instance("roller-anchor", at=(x/32,-y/32,0))


def history(p):
    # Two swivelling bogies. Outside tyres leave a broken double scuff as
    # a trolley turns away from the table, then backs up to the lock.
    for x,y,r,start,end in ((589,564,176,77,213),(461,276,156,27,149),
                            (1083,381,148,19,136),(889,731,128,171,302),
                            (319,604,161,96,191)):
        for side, tyre in enumerate((r-19, r+19)):
            for dr,trim,width,tone,opacity in ((0,0,5,0x403931,.28),
                                              (2,7,1.3,0x312F2A,.31),
                                              (-2.8,16,.91,0xCEBA98,.32)):
                a = np.radians(np.linspace(start+trim+side*7,end-trim-side*3,25))
                # Rubbers lift under the inside wheel. Interrupt and feather
                # each stroke instead of drawing two solid concentric arcs.
                path = np.column_stack((x+(tyre+dr)*np.cos(a),y+(tyre+dr)*np.sin(a)))
                for lo,hi,gain in ((0,3,.18),(3,7,.54),(7,12,.92),(12,14,.34),
                                   (15,18,.77),(18,21,.58),(21,24,.21)):
                    p.stroke(path[lo:hi+1], width, tone, opacity*gain)

    # Two hinge teeth at the foot of the grille were pulled off axis.
    for track in ([(788,310),(791,328),(800,345),(803,357),(819,379),(835,386)],
                  [(852,310),(852,323),(858,339),(865,349),(886,384),(900,405)]):
        p.stroke(track,4.2,0x23252B,.64)
        p.stroke(track,1.6,0xC2AF85,.86)
        p.stroke(np.array(track)+[1.82,0],.76,0xA6C3D0,.71)
        for a,b in zip(track[1:4],track[2:5]):
            p.stroke([np.array(a)+[4,0],np.array(b)+[2.2,-4]], .69, 0xB0A997,.69)
    p.cut(box(862,417,74,60,3,16), 0x162632, .64)
    for u,v in [(802,595),(832,591),(862,593),(892,595)]:
        for dx in (-9.5,9.5):
            p.cut(box(u+dx,v-15,8.5,47,2), 0x1B2529, .88)
            p.cut(box(u+dx,v+5,10,9,2), 0x40484A)
    for u,v,w,h,angle in [(824,533,12,21,0),(861,522,43,8,-14),
                          (897,531,18,20,13),(855,544,12,6,25)]:
        p.cut(box(u,v,w,h,2,angle), 0x1C272C, .85)


def build(kit):
    with kit.prototype("checkpoint-socket"):
        socket(kit)
    with kit.prototype("roller-anchor"):
        anchor(kit)
    p = Press()
    courses(p)
    service(kit,p)
    history(p)
    # Concentrate vertices around the work lights and supports.
    rng = kit.random("brush")
    for a,b,w,h,step in [(17,100,1246,824,14), (774,493,153,131,3.8),
                         (753,307,168,155,6), (199,521,181,131,6), (468,624,194,88,7)]:
        p.points.extend((x+rng.random()*step*.45, y+rng.random()*step*.45)
                        for x in np.arange(a,a+w,step) for y in np.arange(b,b+h,step))
    deployment(kit, p)
    p.close(kit)
    mats(kit)


def anchor(kit):
    # Flush flange with two captive bolt heads in counterbores.
    bores = [circle(.087, x, 0, n=8) for x in (-.31, .31)]
    kit.plate(rect(.98,.76,.13), .19, holes=bores, edge=.025,
              at=(0,0,-.19), finish="steel", wear=.9)
    kit.plate(rect(1.05,.83,.14), .16, edge=.02, at=(0,0,-.24), finish="rubber")
    for x in (-.31, .31):
        kit.plate(circle(.065, n=6), .101, edge=.012, at=(x,0,-.11), finish="dark")


def socket(kit):
    def pad(x, y, w, h, top, finish, radius=.025):
        kit.plate(rect(w,h,radius), .22+top, edge=.012, at=(x,y,-.22), finish=finish)

    pad(0,0,2.38,1.56,-.125,"rubber",.14)
    for side in (-1, 1):
        pad(side*1.04,0,.24,1.48,-.016,"gunmetal",.08)
        pad(side*1.04,.04,.13,.86,0,"steel")
        pad(0,side*.63,1.89,.23,-.032,"dark")
        for j in range(4):
            x = (j-1.5)*.45
            reach = .41 if (j + (side < 0)) % 2 else .29
            pad(x,side*(.56-reach/2),.36,reach,-.015,"slate",.06)
            pad(x,side*.465,.22,.11,0,"dark")
    for x in (-.45,0,.45):
        pad(x,0,.28,.13,-.095,"ember")


def mats(kit):
    # Recessed anti-fatigue pads. The short flap in front of the work
    # table has been replaced in a different compound from the queue.
    for u,v,w,h,angle,tone in [
        (567,725,164,50,0,0x62473B), (615,839,140,165,0,0x5A5651),
        (567,617,141,36,0,0x384E54), (231,575,90,68,0,0x404C4F),
        (331,557,74,89,17,0x554740), (1016,226,137,48,0,0x364B56),
        (1194,521,103,78,0,0x504843),
    ]:
        with kit.placed(at=(u/32,-v/32,0),turn=angle):
            # Rebated battens keep the studded rubber flush at the edge.
            corner = .52 if v==839 else .113
            kit.plate(rect(w/32,h/32,corner),.058,edge=.005,
                      at=(0,0,-.05), finish="gunmetal")
            mat = kit.plate(rect((w-2.65)/32,(h-2.65)/32,corner-.04),.052,edge=.005,
                            at=(0,0,-.034),finish="rubber",group="tread")
            surface.subdivide(mat, size=.214, above=.015)
            def worn(c,u=u,v=v,w=w,h=h,tone=tone):
                x,y=c.p[:,0]*32,-c.p[:,1]*32
                centre=np.clip(1-((x-u)*1.9/w)**2-((y-v)*1.7/h)**2,0,1)
                polish=.47*centre*(.16+surface.noise(c.p,2.1,14))
                if v==839:
                    polish+=.43*np.clip(1-((x-618+.19*(y-v))/45)**2,0,1)
                if v==617:
                    polish*=.4
                rgb=surface.linear(tone)
                c.color=rgb+(surface.linear(0x9E9A8B)-rgb)*polish[:,None]
                c.color *= (.72+.47*surface.noise(c.p,4.7,23))[:,None]
                for a,b in [(248,612),(312,570)]:
                    fall=np.minimum(1,((x-a)/40)**2+((y-b)/33)**2)
                    c.color *= (.18+.82*fall)[:,None]
            mat.effects.append(worn)
            for s in (-1,1):
                for t in (-1,1):
                    kit.plate(rect(.19,.039),.041,edge=0,
                              at=(t*(w/64-corner-.23),s*(h/64-.022),-.021),finish="steel")


def deployment(kit, p):
    # The left pedestal swung off its original square mounts. The operator
    # hauled the other pad with the station, paying out its supply lead.
    for cx,cy in [(225,621),(321,509)]:
        for dx in (-20,20):
            x = cx+dx
            p.cut(box(x,cy,12,13,2), 0x39424A)
            p.cut(box(x,cy,9,10,1), 0xB6AB8B)
            p.cut(box(x,cy,5,7,1), 0x303A40)
    for r in (41,44,54):
        a = np.radians(np.arange(16, 110, 7))
        path = np.column_stack((230+r*np.cos(a),595+r*np.sin(a)))
        p.stroke(path,2.3 if r==41 else 1.1,0x3B322D,.54)
        p.stroke(path[:-3]+[0,1.6],.79,0xBCA882,.56)
    # Flush keeper on the station side, cables exit only inside cover.
    for x,y in ((191,528),(283,525)):
        p.cut(box(x,y,16,12,2), 0x34404B)
        p.cut(box(x,y,13,8,2), 0x9E815F)
    for path in ([(191,528),(179,526),(174,532),(172,550),(176,577),
                  (187,608),(196,612),(219,611),(231,608)],
                 [(283,525),(278,519),(278,510),(289,500),(311,495),
                  (327,496),(334,501),(337,513),(333,527),(327,547)]):
        p.stroke(path,3.8,0x303036,.72)
        p.stroke(path,2.25,0x18202B)
        p.stroke(np.array(path)+[.36,0],.68,0x927157)
        # Flattened supply lead in a sprung sleeve. The free ends rise
        # only within the shield footprint, to the rear of the dock.
        left = path[0][0] < 200
        line = [(x/32,-y/32,.004) for x,y in path]
        line.append((231/32,-601/32,.32) if left else (327/32,-555/32,.33))
        kit.sweep(round_bar(.017,n=7),line,bend=.09,chamfer=0,finish="rubber")
        x,y = path[0]
        kit.plate(rect(.273,.156,.025),.045,edge=0,
                  at=(x/32,-y/32,-.025),finish="steel")
