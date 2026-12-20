"""The freight approach continues under the tyres without a separate apron."""

import numpy as np
from kit import surface
from kit.shapes import Face, Shape, outline, rect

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


def build(k):
    # A closed slab. Its hidden sides and bottom need no wear cuts.
    xy=loop(RIM).pts
    n=len(xy)
    corners=[(x,y,z) for z in (-.534,-.024) for x,y in xy]
    faces=[Face([list(reversed(range(n)))]),Face([list(range(n,n*2))])]
    for i in range(n):
        j=(i+1)%n
        faces.append(Face([[i,j,j+n,i+n]]))
    k.add(Shape(corners,faces),finish='grip')
    cuts=list(apertures(k))
    for points,opening,tone in SLABS:
        deck=k.plate(loop(points).inset(.010),.128,at=(0,0,-.128),finish='apron',
                     holes=[] if opening is None else [cuts[opening]], edge=.009,wear=.37)
        surface.subdivide(deck,.595,above=-.001)
        surface.tint(deck,tone,lambda p: np.ones(len(p)),.91)
        surface.tint(deck,0x172638,lambda p:surface.noise(p,.86,37),.12)
        surface.tint(deck,0xadada1,lambda p:surface.noise(p,2.3,14),.08)
        surface.tint(deck,0x101925,contact)
    # Bonded wheel strips continue from the pressure seal and terminate under
    # the truck. Rubber darkens a pair of grooves at the emergency stop.
    with k.placed(at=(490/32,-656/32,0),turn=36.86989765):
        for s in (-1,1):
            k.plate(rect(11.45,.086,0),.06,at=(-8.72,s*1.41,-.047),finish='iron')
            for i in range(3):
                k.plate(rect(1.36,.108,0),.053,at=(-13.62+i*4.85,s*1.31,-.041),
                        finish='brass',wear=.61)
            path=k.plate(rect(13.71,.442,.12),.048,at=(-7.61,s*.8125,-.037),
                         finish='grip',edge=.006)
            surface.subdivide(path,.136,above=.009)
            surface.tint(path,0x586371,lambda p: surface.noise(p,2.6,17),.61)
            surface.tint(path,0x101722,contact)
