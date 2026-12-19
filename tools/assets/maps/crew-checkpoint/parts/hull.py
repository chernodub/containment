"""Checkpoint pressure casing and recessed service galleries."""
from math import atan2, degrees, hypot, tan
from kit.shapes import Face, Shape

RIM = [(16,380), (168,228), (432,228), (560,100), (742,100), (742,304),
       (936,304), (936,152), (1092,152), (1216,276), (1216,410),
       (1264,410), (1264,646), (1216,646), (1054,808), (854,808),
       (740,922), (490,922), (490,892), (224,892), (16,684)]


def build(kit):
    # Continuous lower decks up to the two sides of the gate gallery.
    for path in (RIM[:12] + [(1630,410), (1630,-260), (-360,-260), (-360,380)],
                 RIM[12:] + [RIM[0], (-360,380), (-360,1280), (1630,1280), (1630,646)]):
        kit.plate([(x/32,-y/32) for x,y in path], .35, r=0, edge=.012,
                  at=(0,0,-1.85), finish="rubber")

    def block(x, y, w, d, bottom, top, finish, clip=0):
        a, b = w/2, d/2
        if clip:
            shape = [((x+u)/32,(y+v)/32) for u,v in
                     [(-a,-b), (a-clip,-b), (a,-b+clip), (a,b),
                      (-a+clip,b), (-a,b-clip)]]
        else:
            shape = [((x+u)/32,(y+v)/32) for u,v in
                     [(-a,-b), (a,-b), (a,b), (-a,b)]]
        if finish == "slate":
            kit.plate(shape, top-bottom, r=0, at=(0,0,bottom), finish=finish)
            return
        # Square edges on buried casings and service hardware.
        n = len(shape)
        vertices = [(u,v,z) for z in (bottom,top) for u,v in shape]
        faces = [Face([list(reversed(range(n)))]), Face([list(range(n,2*n))])]
        for j in range(n):
            k = (j+1)%n
            faces.append(Face([[j,k,k+n,j+n]]))
        kit.add(Shape(vertices, faces), finish=finish)

    edges = list(zip(RIM, RIM[1:] + RIM[:1]))
    angles = [atan2(y-v,u-x) for (x,y),(u,v) in edges]
    for i, ((x,y),(u,v)) in enumerate(edges):
        if i in (5,11):
            continue
        length = hypot(u-x,v-y)
        angle = angles[i]
        # Miter each return in edge-local space. +Y points out of the arena.
        left = tan((angles[i-1]-angle)/2) if i not in (6,12) else 0
        right = tan((angle-angles[(i+1)%len(edges)])/2) if i not in (4,10) else 0
        with kit.placed(at=(x/32,-y/32,0), turn=degrees(angle)):
            high = i in (0,1,2,3,7,8)
            h = (1.42 if high else .34) + .015*(i%3)
            depth = 11 if i in (10,12,17) else 18
            profile = [(0,0),(length/32,0),((length+right*depth)/32,depth/32),
                       (-left*depth/32,depth/32)]
            kit.plate(profile,h+1.6,r=0,finish="hull",at=(0,0,-1.6))
            start = max(0,-left*depth)+1
            end = length-max(0,-right*depth)-1
            if i == 16:
                # Twin interlocking intake leaves, centreline x614.
                for side in (-1,1):
                    c = 126+side*42
                    block(c,10,83,19,.26,.43,"slate",5)
                    block(c,10,62,11,.39,.47,"gunmetal",3)
                    block(c-side*35,10,4,14,.4,.49,"ochre")
                    block(126+side*92,13,16,25,-1.56,.5,"dark",4)
                    block(126+side*92,9,8,3,.46,.54,"signal")
                ranges = [(start,25),(227,end)]
            else:
                ranges = [(start,end)]
            for a,b in ranges:
                count = max(1,round((b-a)/68))
                span = (b-a)/count
                for j in range(count):
                    c = a+(j+.5)*span
                    block(c,depth/2,span-1,depth-1,h-.12,h+.1,"slate",3)
                    if span < 32:
                        continue
                    block(c,depth*.62,span-12,5,h+.04,h+.15,"gunmetal",2)
                    if high:
                        block(c,3,span-7,5,.13,h+.04,"gunmetal",4)
                        block(c,2,span-15,3,.28,h-.16,"slate")
                        block(c,1,span-22,2,.39,.48,"dark")
                    if (i+j)%3 == 0:
                        block(c,5,14,6,h+.06,h+.17,"dark")
                        block(c,5,10,2,h+.13,h+.21,"halogen" if high else "brass")
            if i in (10,12,17):
                continue
            # Recessed utility runs, with transverse retaining bands.
            reach = 40 if i in (4,6) else 56
            a = max(0,-left*reach)+2
            b = length-max(0,-right*reach)-2
            for k in range(3):
                block((a+b)/2,22+k*5,b-a,4,-1.55,-.48+.06*k,"dark" if k!=1 else "hull")
            for j in range(int((b-a)/58)+1):
                block(a+j*58,26,4,21,-.65,-.27,"gunmetal")
            if i in (4,6):
                continue
            extent = 132
            a = max(0,-left*extent)+3
            b = length-max(0,-right*extent)-3
            if b-a < 32:
                continue
            n = max(1,round((b-a)/98))
            w = (b-a)/n
            for j in range(n):
                c = a+w*(j+.5)
                z = -.72+.13*((i+j)%4)
                block(c,84,w-2,94,-1.59,z,"hull",12)
                block(c,76,w-12,65,z-.1,z+.08,"gunmetal",8)
                if (i+j)%2:
                    for k in range(4):
                        block(c,58+10*k,w-26,6,z+.03,z+.13,"rubber")
                else:
                    block(c,77,w-24,54,z+.04,z+.15,"hull",9)

    # Recess behind the torn duct, clear of the plenum's front assembly.
    with kit.placed(at=(839/32,-120/32,0)):
        for side in (-1,1):
            block(side*32,0,62,238,-1.61,-.87,"hull",12)
            for k in range(3):
                block(side*32,76*k-76,54,70,-.93,-.7,"gunmetal",8)
                block(side*32,76*k-76,44,55,-.78,-.64,"hull",6)
