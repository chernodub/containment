"""Large removable plates, bolted bridge splices and the two open drops."""

import numpy as np
from kit import surface
from kit.shapes import outline, rect


RIM = [(20,308),(92,236),(92,96),(172,16),(840,16),(886,62),(1164,62),
       (1276,174),(1276,324),(1288,336),(1288,912),(1156,1044),(244,1044),(20,820)]
WELLS = [
    [(496,220),(1048,220),(1048,360),(964,360),(964,528),(496,528),(440,472),(440,276)],
    [(400,728),(972,728),(972,814),(924,862),(636,862),(592,818),(400,818)],
]
# Hold the bridge between two expansion joints. Its plates go all the way
# from one open edge to the other, unlike the offset galleries behind it.
PANELS = [
    (0x576871, [(20,308),(92,236),(92,96),(172,16),(294,16),(294,308)]),
    (0x607982, [(294,16),(496,16),(496,220),(440,276),(440,308),(294,308)]),
    (0x537381, [(496,16),(780,16),(780,220),(496,220)], 'balance'),
    (0x597485, [(780,16),(840,16),(886,62),(1048,62),(1048,220),(780,220)]),
    (0x69787b, [(1048,62),(1164,62),(1276,174),(1276,324),(1288,336),(1288,360),(1048,360)]),
    (0x697573, [(20,308),(294,308),(294,728),(20,728)], 'brake'),
    (0x5d7073, [(294,308),(440,308),(440,472),(496,528),(496,728),(294,728)]),
    # Anti-slip bronze shoulder stock either side of the replaceable wheel bed.
    *[(color, [(x0,y0),(x1,y0),(x1,y1),(x0,y1)])
      for x0,x1 in ((496,664),(664,832))
      for y0,y1,color in ((528,574,0x89724e),(574,682,0x78838a),(682,728,0x8e7958))],
    (0x7c827d, [(832,528),(1048,528),(1048,728),(832,728)]),
    (0x515e62, [(964,360),(1048,360),(1048,528),(964,528)]),
    (0x718182, [(1048,360),(1288,360),(1288,528),(1048,528)]),
    (0x667376, [(1048,528),(1288,528),(1288,728),(1048,728)]),
    (0x596a70, [(20,728),(400,728),(400,818),(244,818),(244,1044),(20,820)]),
    (0x796d61, [(244,818),(592,818),(636,862),(636,1044),(244,1044)]),
    (0x71665c, [(636,862),(924,862),(924,1044),(636,1044)]),
    (0x6d6660, [(924,862),(972,814),(972,728),(1136,728),(1136,1044),(924,1044)]),
    (0x5a6468, [(1136,728),(1288,728),(1288,912),(1156,1044),(1136,1044)]),
]


def loop(points):
    return outline([(x/32, -y/32) for x,y in points], r=0)


def distance(v, loops):
    x, y = 32*v[:, 0], -32*v[:, 1]
    near = []
    for path in loops:
        for (a,b), (c,d) in zip(path, path[1:]+path[:1]):
            t = np.clip(((x-a)*(c-a)+(y-b)*(d-b))/((c-a)**2+(d-b)**2), 0, 1)
            near.append(np.hypot(x-a-t*(c-a), y-b-t*(d-b)))
    return np.minimum.reduce(near)


def contacts(v):
    x, y = 32*v[:, 0], -32*v[:, 1]
    near = distance(v, [RIM])
    for a,b,w,d in [(1006,444,42,84),(236,466,52,72),(236,614,38,84)]:
        near = np.minimum(near, np.hypot(np.maximum(abs(x-a)-w, 0), np.maximum(abs(y-b)-d, 0)))
    return np.maximum(0, 1-near/43)**1.85


def build(k):
    holes = [loop(path) for path in WELLS]
    recess = {
        'brake': [rect(76/32, 168/32, 0, 236/32, -614/32)],
        'balance': [rect(48/32, 126/32, 0, x/32, -129/32) for x in (560,646)],
    }
    k.plate(loop(RIM), .44, holes=holes+recess['brake']+recess['balance'],
            at=(0,0,-.50), finish='hull', edge=.017)
    # Clear load-bearing inserts sit in the bars, below the tread crowns.
    # Each extends into the rim so even a contact between bars is supported.
    for window in recess['brake'] + recess['balance']:
        k.plate(window.inset(-.025), .037, at=(0,0,-.056), edge=.004,
                finish='laminate', group='guards')
    for color, points, *access in PANELS:
        face = k.plate(loop(points).inset(.014), .132, holes=recess[access[0]] if access else [],
                       finish='deck', group='stock', at=(0,0,-.132), edge=.019, wear=.37)
        surface.subdivide(face, .44, above=-.001)
        surface.tint(face, color, lambda v: np.ones(len(v)), .97)
        surface.tint(face, 0x26373C, lambda v: surface.noise(v, 1.42, 5), .33)
        surface.tint(face, 0x163446, lambda v: np.maximum(0, 1-distance(v,WELLS)/31)**1.5, .82)
        surface.tint(face, 0x1d3036, lambda v, path=points: np.maximum(0, 1-distance(v,[path])/13)**2, .54)
        # Repeated standing positions at the governor and the weight returns.
        for x,y in ((235,719),(338,492),(603,113),(725,62),(1116,473)):
            surface.tint(face, 0xaba890, lambda v, x=x, y=y: np.maximum(
                0, 1-np.hypot((32*v[:,0]-x)/56, (32*v[:,1]+y)/78)), .44)
        surface.tint(face, 0x111823, contacts, .91)
        surface.tint(face, 0x18272c, lambda v: -v[:,2]/.022, .76)

    for pit in holes:
        k.plate(pit.inset(-.17), .121, holes=[pit.inset(-.004)], at=(0,0,-.105),
                finish='iron', edge=.018, wear=.8)
        k.plate(pit.inset(-.06), .16, holes=[pit.inset(.074)], at=(0,0,-.333),
                finish='deep', group='lining', edge=.023)

    # A fixed landing channel under the entire stroke of the timed shutters.
    # Its rear edge at 524.5 clears the car sill even during descent.
    k.plate(rect(188/32, 5.6/32, .018), .205, at=(898/32,-527.3/32,-.20), finish='dark')
    k.plate(rect(186/32, 2.8/32, .012), .098, at=(898/32,-526.25/32,-.018),
            finish='steel', edge=.012)
    for x in (805,991):
        k.plate(rect(2/32, 3.2/32, .011), .174, at=(x/32,-526.25/32,-.038), finish='iron')
    for x in (810,826):
        k.plate(rect(4/32, 9/32, .024), .31, at=(x/32,-529.5/32,-.44),
                finish='hull', group='lining')

    # Recessed lifting eyes on the service plates. Leave the centre of each walk quiet.
    for x,y in [(119,278),(267,278),(324,278),(324,47),(1019,192),
                (1078,329),(1246,329),(1078,391),(1078,497),
                (1078,559),(1257,559),(1078,697),(1257,697),
                (324,570),(324,698),(43,698),(43,341),
                (274,850),(561,850),(605,1014),(667,1014),(893,1014),(954,1014),
                (1105,758),(1167,758),(667,892),(1003,758),(369,758)]:
        with k.placed(at=(x/32,-y/32,0)):
            k.plate(rect(.74,.24,.066), .068, at=(0,0,-.062), finish='grip')
            k.plate(rect(.37,.095,.023), .086, at=(0,0,-.069), finish='iron')
            for flank in (-.269,.269):
                k.drum(.049,.046, at=(flank,0,-.006), finish='steel', n=6)
