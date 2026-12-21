"""Replaceable nosings, tread blocks and the pull-outs left by the seat rails."""

from math import cos, sin, radians
import numpy as np
from kit import surface
from kit.shapes import rect, outline


def insert(k, shape, finish, top=.01, group='lining'):
    # The structural plate owns all support. Thin finishes key into the plate.
    return k.plate(shape, top+.04, at=(0,0,-.04), edge=.004,
                   finish=finish, group=group)


def boarding(k):
    # Grit cast in coloured rubber. Two rows of pressed brass buttons at
    # the rail edge, worn nearly flat where people stepped out of the car.
    with k.placed(at=(296/32, -380/32, 0), turn=18.43494882):
        for i in range(10):
            x = -2.04 + .94*i
            insert(k, rect(.916,.422,.023,x,-2.083), 'cork' if i in (0,1,2,7) else 'teal')
            for j in range(5):
                if (i,j) in ((1,1),(2,0),(7,4),(8,2)):
                    continue
                for y in (-1.995,-2.164):
                    k.drum(.049,.046,at=(x+(j-2)*.173,y,-.003),n=7,
                           finish='brass' if i<8 else 'iron',group='lining')
            if i not in (7,8):
                insert(k,rect(.918,.054,0,x,-2.344),'iron')
        for x in (-1.87,-.68,.51,1.70,2.89,4.08,5.27):
            grip=insert(k,rect(1.158,.86,.036,x,-2.864),'grout',group='treads')
            surface.subdivide(grip,.22,above=0)
            surface.tint(grip,0xa79674,lambda p: np.clip(1-abs(p[:,0]-8.25),0,1),.47)
            for end in (-1,1):
                insert(k,rect(.034,.65,0,x+.488*end,-2.87),'iron',.02)
        # One strip shorn away under the clutch.
        insert(k,[(5.93,-2.45),(6.98,-2.45),(6.98,-2.63),(6.43,-2.83),
                  (6.51,-2.94),(6.12,-2.97),(5.93,-3.22)],'grout')


def fan_blocks(k, x, y, radius, depth, start, end, count, missing):
    # A segmented apron of terrazzo at each turning space. A failed block
    # shows the keyed black backing and the comb of old bonding compound.
    def arc(a,r):
        return ((x+r*cos(radians(a)))/32, -(y+r*sin(radians(a)))/32)

    pitch=(end-start)/count
    for i in range(count):
        a,b=start+pitch*i+.14,start+pitch*(i+1)-.14
        def block(inner,outer):
            return outline([arc(t,radius+inner) for t in (a,(a+b)/2,b)] +
                           [arc(t,radius+outer) for t in (b,(a+b)/2,a)],r=.027)
        finish = 'teal' if i%5 != 3 else 'grout'
        piece=insert(k,block(0,depth),'grout' if i in missing else finish,group='treads')
        surface.subdivide(piece,.30,above=0)
        surface.tint(piece,0x829999,lambda p: surface.noise(p,1.4,26),.65)
        if i in missing:
            for j in range(5):
                u=depth*(.15+.16*j)
                s=a+pitch*(.58+.036*j)
                insert(k,[arc(t,radius+v) for t,v in ((s,u),(b-.22,u),
                        (b-.22,u+1.24),(s,u+1.24))], 'iron' if j in (0,4) else 'grip',.020)
            lip=insert(k,[arc(t,radius+u) for t,u in ((a+.2,2),(a+.2,depth-2),
                    (a+pitch*.35,depth-2),(a+pitch*.56,depth*.72),
                    (a+pitch*.31,depth*.78),(a+pitch*.41,depth*.29))],'cork',.020,group='treads')
            surface.subdivide(lip,.18,above=.01)
            surface.tint(lip,0x535550,lambda p: surface.noise(p,3.8,21),.89)
        else:
            for t in (a+.84,b-.84):
                u,v=arc(t,radius+depth*.81)
                k.drum(.051,.046,n=7,at=(u,v,-.003),finish='iron',group='lining')
        if i>0 and i not in missing:
            insert(k, block(-3,-1.2),'brass' if i%4==1 else 'iron')


def build(k):
    boarding(k)
    fan_blocks(k, 900, 12, 144, 48, 23, 157, 10, (8,))
    fan_blocks(k, 377, 321, 238, 43, 35, 122, 8, (1,))
    fan_blocks(k, 984, 432, 210, 45, -15, 65, 7, ())
    # Header grate at the field door and its short rail shoes.
    for sign in (-1,1):
        for y in (58,92):
            with k.placed(at=((900+sign*24)/32,-y/32,0)):
                insert(k,rect(1.42,.97,.072),'grout',group='treads')
                for i in range(-2,3):
                    insert(k,rect(1.23,.055,0,0,.167*i),'iron',.02)
        for y in (63,107):
            with k.placed(at=((900+sign*52)/32,-y/32,0)):
                insert(k,rect(.177,1.24,.032),'steel')
                insert(k,rect(.088,.88,0),'dark',.02)
