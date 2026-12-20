"""Planed steel slabs over a continuous dark bed, open only at the swarf drop."""

from math import cos, sin
import numpy as np
from kit import surface
from kit.shapes import outline, rect


RIM = [(32,292),(106,218),(284,218),(284,70),(918,70),(992,144),
       (1148,144),(1256,252),(1256,452),(1280,452),(1280,690),(1188,690),
       (1188,806),(1084,910),(824,910),(824,860),(668,860),(668,990),
       (180,990),(78,888),(78,536),(234,536),(234,442),(32,442)]
DROP = [(404,668),(494,668),(494,750),(466,778),(404,778)]
# Local +Y points into the room. Keep the mouths inside even the narrow west sill.
HATCHES = {
    'extractor': (62,342,-90),
    'tool': (1060,174,180),
    'tram': (1158,764,90),
    'return': (260,960,0),
}

SLABS = [
    ([(32,292),(106,218),(284,218),(284,292)], None),
    ([(284,70),(536,70),(536,292),(284,292)], None),
    ([(536,70),(772,70),(772,292),(536,292)], None),
    ([(772,70),(918,70),(992,144),(1148,144),(1256,252),(1256,292),(772,292)], 'tool'),
    ([(32,292),(234,292),(234,442),(32,442)], 'extractor'),
    ([(234,292),(475,292),(475,536),(234,536)], None),
    ([(475,292),(717,292),(717,536),(475,536)], None),
    ([(717,292),(975,292),(975,536),(717,536)], None),
    ([(975,292),(1256,292),(1256,452),(1280,452),(1280,536),(975,536)], None),
    ([(78,536),(337,536),(337,806),(78,806)], None),
    ([(337,536),(599,536),(599,806),(337,806)], 'drop'),
    ([(599,536),(830,536),(830,806),(599,806)], None),
    ([(830,536),(1040,536),(1040,806),(830,806)], None),
    ([(1040,536),(1280,536),(1280,690),(1188,690),(1188,806),(1040,806)], 'tram'),
    ([(78,806),(401,806),(401,990),(180,990),(78,888)], 'return'),
    ([(401,806),(668,806),(668,990),(401,990)], None),
    ([(668,806),(1188,806),(1084,910),(824,910),(824,860),(668,860)], None),
]


def loop(points):
    return outline([(x/32, -y/32) for x,y in points], r=0)


def contacts(v):
    x, y = 32*v[:,0], -32*v[:,1]
    shade = np.zeros(len(x))
    for path, reach, weight in [(RIM,53,.86), (DROP,24,.55)]:
        for (a,b),(c,d) in zip(path, path[1:]+path[:1]):
            u, w = c-a, d-b
            t = np.clip(((x-a)*u+(y-b)*w)/(u*u+w*w), 0, 1)
            dist = np.hypot(x-a-t*u, y-b-t*w)
            shade = np.maximum(shade, weight*np.maximum(0, 1-dist/reach)**2)
    for a,b,w,h,reach in [(492,220,210,162,52), (404,586,266,82,35),
                          (912,346,186,86,40), (912,432,86,120,40)]:
        dist = np.hypot(np.maximum(abs(x-a-w/2)-w/2, 0),
                        np.maximum(abs(y-b-h/2)-h/2, 0))
        shade = np.maximum(shade, .91*np.maximum(0, 1-dist/reach)**2)
    return shade


def sweep_marks(v):
    # Saw filings and polishing concentrate beside the knife and the two
    # places where the watch leaned in over the work, leaving the aisles quiet.
    x, y = 32*v[:,0], -32*v[:,1]
    near = np.minimum.reduce([np.hypot((x-a)/w, (y-b)/d)
                              for a,b,w,d in ((539,381,74,52), (651,385,68,54),
                                              (410,638,48,105), (927,550,60,46))])
    return np.maximum(0, 1-near) * (.46 + surface.noise(v, 3.7, 37))


def grate(k, x, y, angle):
    with k.placed(at=(x/32,-y/32,0), turn=angle):
        # A heavier heel at the wall and transverse vanes facing the room.
        k.plate(rect(1.40,1.26,0), .094, holes=[rect(1.19,.96,0,0,.055)],
                at=(0,0,-.094), finish='iron', edge=.014, wear=.46)
        for i in range(-3,4):
            k.plate(rect(1.27,.071,0), .081, at=(0,.055+i*.134,-.086),
                    finish='slate', edge=.011, wear=.52)


def chute(k, pit):
    # The bed forms the throat. Recede slightly behind it for the deep liner.
    k.plate(pit.inset(-.19), 4.12, holes=[pit.inset(-.025)],
            at=(0,0,-4.78), group='lining', finish='pad', edge=.014)
    k.plate(pit.inset(-.12), .22, at=(0,0,-4.84), group='lining', finish='night')
    # Loose blue-black spiral cuttings caught against the far cheek.
    rng = k.random('swarf curls')
    for i in range(8):
        x, y = 12.93+.306*i, -rng.uniform(21.22,21.94)
        radius = rng.uniform(.10,.19)
        path = [(x+radius*cos(t), y+radius*sin(t), -4.69+.043*t)
                for t in np.linspace(0, rng.uniform(7,12), 21)]
        k.sweep(rect(.024,.068,0), path, finish='dark' if i%3 else 'iron',
                group='lining', chamfer=0)


def build(k):
    pit = loop(DROP)
    k.plate(loop(RIM), .682, holes=[pit], at=(0,0,-.70), finish='pad', edge=.008)
    chute(k, pit)
    cuts = {'drop': pit.inset(-.012)}
    for name, (x,y,angle) in HATCHES.items():
        w, h = (1.44,1.30) if angle%180 == 0 else (1.30,1.44)
        cuts[name] = rect(w,h,0,x/32,-y/32)
        grate(k,x,y,angle)

    rng = k.random('workshop plate stock')
    for points, opening in SLABS:
        face = k.plate(loop(points).inset(.012), .135, at=(0,0,-.135),
                       holes=[cuts[opening]] if opening else [],
                       finish='deck', edge=.013, wear=.48)
        surface.subdivide(face, .40, above=-.001)
        surface.tint(face, rng.choice((0x647981,0x697e83,0x657980,0x60757e)),
                     lambda v: np.ones(len(v)), .60)
        surface.tint(face, 0x96aead, lambda v: surface.noise(v,.71,17), .12)
        surface.tint(face, 0xb6c5c6, lambda v: -v[:,2]/.013, .25)
        surface.tint(face, 0x302a45, lambda v: surface.noise(v, .34, 783), .22)
        surface.tint(face, 0xb7ad8a, sweep_marks, .43)
        surface.tint(face, 0x222038, contacts)
