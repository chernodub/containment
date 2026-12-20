"""One continuous deck under the approach, the machine and both rails."""

import numpy as np
from kit import surface
from kit.shapes import outline

# Carry the wear surface beneath the loader to the back wall of its cradle.
RIM = [(162,194),(270,86),(636,86),(690,32),(1076,32),(1208,164),(1208,356),
       (1112,452),(928,452),(840,496),(840,602),(998,602),(1100,664),
       (1210,664),(1210,900),(1100,1010),(704,1010),(614,948),(488,948),
       (396,1016),(170,1016),(62,872),(62,730),(178,614),(236,614),
       (236,438),(162,438)]


def contact(p):
    x,y = p[:,0]*32, -p[:,1]*32
    u,v = .8*(x-490)-.6*(y-656), -.6*(x-490)-.8*(y-656)
    def shade(u,v,a,b):
        return np.maximum(0,1-np.hypot(u/a,v/b))**1.5
    def footprint(x,y,w,d):
        return shade(np.maximum(abs(x)-w,0),np.maximum(abs(y)-d,0),28,28)
    return np.maximum.reduce([.91*footprint(u+60,v,54,23),
        .8*footprint(x-450,y-538,150,55), .85*footprint(x-952,y-543,112,59),
        .85*footprint(x-420,y-266,60,32), .89*footprint(x-877,y-799,83,33)] +
        [shade(u+a,v+b,24,17) for a in (21,94) for b in (-26,26)])


def build(k):
    rim=outline([(x/32,-y/32) for x,y in RIM],r=0)
    deck=k.plate(rim,.52,at=(0,0,-.52),finish='apron')
    surface.subdivide(deck,.45,above=-.001)
    surface.tint(deck,0x8292a3,lambda p: np.clip((540+32*p[:,1])/120,0,1),.7)
    surface.tint(deck,0x13182a,contact)
