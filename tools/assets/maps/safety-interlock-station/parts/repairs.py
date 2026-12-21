"""Coolant-side gate repair and the worn bridge to the gallery. Plan dimensions."""
import numpy as np
from kit import surface
from kit.shapes import circle, rect


def shoe(k, mat, x, y, w, d, z=.012, r=0):
    k.plate(rect(w/32,d/32,r/32), z+.072, finish=mat, at=(x/32,-y/32,-.072),
            edge=.012, wear=.92)


def rivet(k, x, y):
    k.plate(circle(.061,n=8), .069, at=(x/32,-y/32,-.048), finish='iron', edge=.008)


def doubler(k):
    # The wet side of the lock has eaten the forward corner of the ramp.
    # A scarfed replacement extends across the failed joint in the apron.
    patch = [(27,480),(74,480),(91,473),(182,473),(207,488),(207,519),
             (161,565),(146,565),(146,617),(110,653),(73,653),(27,607)]
    panel = k.plate([(x/32,-y/32) for x,y in patch], .139, finish='slate',
                    at=(0,0,-.129), r=.041, edge=.024, wear=.97, group='archive-deck')
    surface.subdivide(panel, .223, above=.001)
    def pass_line(v):
        x,y = 32*v[:,0],-32*v[:,1]
        return np.exp(-((y-571+x*.58)/48)**2)*(.61+.39*surface.noise(v,2,9))
    surface.tint(panel, 0x5C6B68, lambda p: np.ones(len(p)), .82)
    surface.tint(panel, 0xA7A18A, pass_line, .64)
    surface.tint(panel, 0x202426, lambda v: np.clip((111-v[:,0]*32)/94,0,1), .64)
    # Roughly laid weld, dark heat-affected edge and bright hammered bead.
    # Both are let into the plate along its cut edge.
    for a,b in zip(patch[2:9],patch[3:10]):
        start, end = np.array(a), np.array(b)
        x, y = (start+end)/2
        dx,dy = end-start
        length = np.hypot(dx,dy)
        with k.placed(at=(x/32,-y/32,0), turn=-float(np.degrees(np.arctan2(dy,dx)))):
            k.plate(rect((length+1)/32,.198,.04),.079, at=(0,0,-.064), finish='hull')
            # Narrow ripples in short runs between the filling starts.
            for i in range(round(length/6)):
                u = ((i+.5)/round(length/6)-.5)*length
                k.plate(rect(.147,.084,.021), .064, at=(u/32,0,-.043),
                        turn=-13, finish='iron' if i%4 else 'slate', edge=.01)
    # Tapered cross keys pin the old edge. Two worn bolt seats straddle
    # each side of the cut.
    for x,y,yaw in ((197,529,-45),(146,590,0),(127,636,-45)):
        with k.placed(at=(x/32,-y/32,0),turn=yaw):
            outline = [(-.56,.18),(-.084,.104),(.076,.104),(.56,.18),
                       (.56,-.18),(.076,-.104),(-.084,-.104),(-.56,-.18)]
            k.plate(outline, .104, at=(0,0,-.076), finish='iron', r=.033, wear=.96)
            for s in (-1,1):
                k.plate(circle(.088,n=6),.079,at=(s*.383,0,-.04),finish='brass')
    # Keep both recessed lifting handles from the original cover.
    for y in (511,592):
        shoe(k, 'rubber', 86,y,15,37,.016,3)
        shoe(k, 'iron', 86,y,7,24,.023,2)
        for s in (-1,1):
            shoe(k, 'brass',86,y+s*10,8,4,.03,.7)
    for x,y in ((42,497),(43,594),(109,481),(180,482),(192,503),(130,549),(92,637)):
        rivet(k,x,y)


def landing(k):
    # Boot scrapers across the mouth of the plant corridor. The central
    # ribs have worn almost level with the footplate.
    for x in (37,52,67,82,97):
        for s in (-1,1):
            shoe(k,'iron',x,410+s*37,5,21,.011,1)
            shoe(k,'slate',x,410+s*14,4,22,.009,1)
    for y in (358,462):
        shoe(k,'dark',77,y,104,8,.009,2)
        shoe(k,'steel',82,y,87,3.8,.019,1)
        for x in (34,124):
            shoe(k,'jade',x,y,13,12,.015,2)
            rivet(k,x,y)
    # Fixed clamp sockets where each half of the two-leaf door parks.
    for y in (316,501):
        shoe(k,'hull',44,y,37,43,.013,4)
        shoe(k,'iron',44,y,27,29,.02,3)
        shoe(k,'rubber',45,y,16,19,.028,2)
        shoe(k,'brass',45,y,6,14,.035,1)
    # The two unpainted rails meeting the gallery are bedded into a
    # heavier saddle. The heel of the cabinet hides the inboard fittings.
    for s in (-1,1):
        x = 654+s*68
        shoe(k,'slate', x,905,31,64,.009,4)
        for y in (886,928):
            shoe(k,'dark',x,y,28,8,.026,1)
            for side in (-1,1):
                shoe(k,'iron',x+side*9,y,6,10,.033,1)
    for y in (900,914,928):
        shoe(k,'iron',654,y,96,4,.012,1.3)


def build(kit):
    doubler(kit)
    landing(kit)
