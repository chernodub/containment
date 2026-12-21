"""Swarm Junction — worn boarding apron and torn eastern deck. Original MIT art."""

import numpy as np
from kit import surface
from kit.shapes import Face, Shape, outline, rect, round_bar


RIM = [
    (16,332),(84,300),(158,316),(196,369),(196,468),(229,458),
    (512,363),(550,267),(625,148),(720,76),(830,42),
    (970,42),(1086,82),(1186,162),(1256,287),(1280,424),(1259,567),
    (1195,682),(1086,757),(960,786),(815,747),(695,756),(600,855),
    (484,910),(354,924),(210,884),(112,818),(48,728),(16,624),
]
PIT = [(964,344),(1024,344),(1070,390),(1070,460),(1016,519),
       (942,542),(886,510),(886,456),(964,456)]
# Only the finish plate is torn back. The structural bed retains the exact cut.
TEAR = [(964,344),(979,344),(985,334),(1002,340),(1009,336),(1024,344),
        (1040,360),(1049,364),(1053,373),(1070,390),(1070,427),
        (1076,434),(1071,444),(1070,460),(1016,519),(971,533),
        (959,540),(942,542),(886,510),(886,490),(879,484),(886,475),
        (886,456),(964,456)]
# The seat rail ripped through the finish and unzipped it against the
# grain of the stock. Leave the structural plate intact under both cuts.
PULLS = [
    [(857,350),(827,340),(804,344),(781,340),(769,346),(770,356),
     (759,361),(762,379),(781,383),(778,391),(811,402),
     (809,408),(852,413)],
    [(876,473),(845,468),(841,482),(831,489),(840,512),(839,524),
     (859,537),(867,545),(883,539),(872,519),(878,503)],
]
HATCHES = [(568,337,180),(1224,316,90),(122,765,-90),(1090,710,0)]

# Two broad fans of stock meet along the dogleg below the tram. Consecutive
# perimeter vertices come from the plan so no wedges are left at the walls.
A, B, C = (196,580), (292,626), (495,625)
D, E = (550,514), (680,455)
F, G, H, J = (788,270), (1128,270), (1138,590), (802,590)
SLABS = [
    (RIM[:5]+[A,RIM[28]], None, 0x697f86),
    (RIM[4:7]+[D,C,B,A], None, 0x758588),
    ([RIM[28],A,B]+RIM[25:28], 2, 0x697d83),
    ([B,C]+RIM[23:26], None, 0x637982),
    ([C,D,E,J]+RIM[21:24], None, 0x697e84),
    (RIM[6:8]+[F,E,D], 0, 0x70858a),
    (RIM[7:11]+[F], None, 0x677e86),
    (RIM[10:13]+[G,F], None, 0x627984),
    (RIM[12:15]+[G], None, 0x687f88),
    ([G]+RIM[14:17]+[H], 1, 0x70858a),
    ([F,G,H,J,E], 'pit', 0x657b85),
    ([H]+RIM[16:20]+[(957,590)], 3, 0x687f87),
    ([J,(957,590)]+RIM[19:22], None, 0x70868a),
]


def loop(points):
    return outline([(x/32, -y/32) for x,y in points], r=0)


def contacts(v):
    x, y = 32*v[:,0], -32*v[:,1]
    shade = np.zeros(len(x))
    for path, reach, weight in ((RIM,53,.89), (PIT,27,.64)):
        for (a,b),(c,d) in zip(path, path[1:]+path[:1]):
            u, w = c-a, d-b
            t = np.clip(((x-a)*u+(y-b)*w)/(u*u+w*w), 0, 1)
            dist = np.hypot(x-a-t*u, y-b-t*w)
            shade = np.maximum(shade, weight*np.maximum(0, 1-dist/reach)**2)
    for a,b,w,h in ((332,656,156,76),(852,344,112,112)):
        dist = np.hypot(np.maximum(abs(x-a-w/2)-w/2, 0),
                        np.maximum(abs(y-b-h/2)-h/2, 0))
        shade = np.maximum(shade, .94*np.maximum(0, 1-dist/42)**2)
    return shade


def boarding_wear(v):
    # Scattered boot polish trailing away from the sloping boarding edge.
    x, y = 32*v[:,0]-263, -32*v[:,1]-467
    along, across = .95*x-.32*y, .32*x+.95*y
    dist = np.minimum.reduce([np.hypot((along-a)/w, (across-b)/h)
                              for a,b,w,h in ((0,0,66,34),(-33,33,45,24),
                                              (63,18,57,21),(11,58,32,28))])
    return np.maximum(0, 1-dist) * (.48 + surface.noise(v, 3.2, 91))


def hatch(k, x, y, angle):
    with k.placed(at=(x/32,-y/32,0), turn=angle):
        k.plate(rect(1.40,1.26,.09), .10, holes=[rect(1.16,.94,.045,0,.045)],
                at=(0,0,-.10), finish='iron', edge=.015, wear=.52)
        for i in range(-3,4):
            k.plate(rect(1.24,.078,0), .074, at=(0,.045+i*.132,-.086),
                    finish='slate', edge=.011, wear=.55)
    w, h = (1.44,1.30) if angle%180 == 0 else (1.30,1.44)
    return rect(w,h,.11,x/32,-y/32)


def shaft_section(k, loops, bottom, top, finish):
    # One vertical quad per edge. A plate's wear chamfer would split the
    # contact faces even at zero bevel width.
    vertices, faces, base, cap = [], [], [], []
    for loop in loops:
        start, n = len(vertices), len(loop.pts)
        vertices.extend((x, y, z) for z in (bottom, top) for x, y in loop.pts)
        ring = list(range(start, start+n))
        base.append(ring[::-1])
        cap.append([i+n for i in ring])
        for i, j in zip(ring, ring[1:]+ring[:1]):
            faces.append(Face([[i,j,j+n,i+n]]))
    k.add(Shape(vertices, faces+[Face(base), Face(cap)]), group='shaft', finish=finish)


def shaft(k, pit):
    # Socket the shaft into the bed under the finish plates. Its nine faces
    # follow the exact cut without a ledge. The lower deck keys into the wall.
    k.plate(loop(RIM), .698, holes=[pit.inset(-.32)], at=(0,0,-.72), finish='pad', edge=.004)
    # At 16 m even a body resting on the lower deck is behind the near wall.
    landing = -16
    shaft_section(k, [pit.inset(-.36), pit.hole()], landing-.48, -.032, 'pad')
    shaft_section(k, [pit.inset(-.24)], landing-.32, landing, 'night')
    # The skin sheared back from the darker pressure liner. Three cut
    # joists remain just inside the rent, well beneath the playable plane.
    for x in (31.7,32.28,32.85):
        k.plate(rect(.165,1.56,.026),.27,at=(x,-11.04,-.94),
                finish='slate',group='lining')
        k.plate(rect(.245,1.46,.024),.091,at=(x,-11.04,-.73),
                finish='iron',group='lining')
    for x, end in ((30.78,-1.84),(30.99,-1.47)):
        k.sweep(round_bar(.073,n=10), [(x,-10.51,-.46),(x,-11.4,-.46),
                (x+.08,-11.69,end)], bend=.11, chamfer=.012,
                finish='iron', group='lining')
        k.sweep(round_bar(.036,n=8), [(x+.08,-11.69,end+.04),
                (x+.09,-11.72,end-.09)], finish='dark', group='lining')


def build(k):
    pit = loop(PIT)
    shaft(k, pit)
    # Sheared steel curb. The outside edge underlaps the torn finish
    # while the inside stays against the exact drop, without a shelf.
    k.plate(pit.inset(-.39), .17, holes=[pit.inset(-.008)],
            at=(0,0,-.181), finish='iron', group='lining', edge=.006)
    cuts = {i: hatch(k,*pose) for i,pose in enumerate(HATCHES)}
    cuts['pit'] = loop(TEAR).inset(-.022)
    for path in PULLS:
        # Keep bare metal under the torn skin visibly distinct from the drop.
        k.plate(loop(path).inset(-.045),.068,at=(0,0,-.082),edge=.005,
                group='lining',finish='iron')
    for points, opening, tone in SLABS:
        holes=[] if opening is None else [cuts[opening]]
        if opening == 'pit':
            holes.extend(loop(path) for path in PULLS)
        face = k.plate(loop(points).inset(.014), .14, at=(0,0,-.14),
                       holes=holes,
                       finish='deck', group='aggregate', edge=.012, wear=.42)
        surface.subdivide(face, .52, above=-.001)
        surface.tint(face, tone, lambda v: np.ones(len(v)), .68)
        surface.tint(face, 0xabc0bf, lambda v: surface.noise(v,.81,26), .12)
        surface.tint(face, 0x343448, lambda v: surface.noise(v,.32,57), .18)
        surface.tint(face, 0xc3ac88, boarding_wear, .62)
        surface.tint(face, 0x1b2331, contacts)
