"""Dry maintenance plates over three separate open drops."""
from math import atan2, degrees
import numpy as np
from kit import surface
from kit.shapes import outline, rect

RIM = [(24,466),(80,466),(80,246),(218,108),(486,108),(570,24),(1008,24),(1108,124),
       (1212,124),(1328,240),(1328,810),(1214,924),(1154,924),(1010,1104),(664,1104),
       (556,960),(330,960),(330,914),(182,914),(80,812),(80,714),(24,714)]
WELLS = [
    [(822,256),(1098,256),(1144,302),(1144,408),(936,408),(936,536),(778,536),(778,300)],
    [(394,452),(558,452),(558,704),(514,748),(386,748),(342,704),(342,504)],
    [(752,742),(944,742),(988,786),(988,860),(948,900),(752,900),(708,856),(708,786)],
]

# The long edges of the service plates follow the skid and basket footprints.
PANELS = [
    (0x596568, [(80,246),(218,108),(342,108),(342,320),(80,320)]),
    (0x697474, [(80,320),(342,320),(342,504),(80,504)]),
    (0x797e77, [(24,466),(80,466),(80,504),(342,504),(342,676),(24,676)]),
    (0x606a6c, [(24,676),(342,676),(342,704),(386,748),(386,914),(182,914),(80,812),(80,714),(24,714)]),
    (0x657270, [(342,108),(486,108),(570,24),(570,256),(342,256)], (438,138)),
    (0x626e71, [(342,256),(558,256),(558,452),(394,452),(342,504)]),
    (0x596a70, [(570,24),(820,24),(820,256),(570,256)]),
    (0x657573, [(820,24),(1008,24),(1108,124),(1108,266),(1098,256),(820,256)]),
    (0x5c6e71, [(1108,124),(1212,124),(1328,240),(1328,366),(1144,366),(1144,302),(1108,266)], (1212,250)),
    (0x707877, [(558,256),(822,256),(778,300),(778,536),(558,536)]),
    (0x677474, [(558,536),(778,536),(778,742),(752,742),(708,786),(708,808),(558,808)]),
    (0x677272, [(778,536),(936,536),(936,742),(778,742)]),
    (0x787c74, [(936,536),(1144,536),(1144,742),(936,742)]),
    (0x586968, [(936,408),(1144,408),(1144,536),(936,536)]),
    (0x6a7471, [(1144,366),(1328,366),(1328,505),(1144,505)]),
    (0x7d8177, [(1144,505),(1328,505),(1328,664),(1144,664)]),
    (0x647171, [(1144,664),(1328,664),(1328,810),(1214,924),(1192,924),(1192,742),(1144,742)]),
    (0x677273, [(330,914),(386,914),(386,748),(514,748),(558,704),(558,808),(708,808),
                (708,856),(752,900),(752,960),(330,960)], (582,888)),
    (0x5f6c6d, [(556,960),(752,960),(752,900),(948,900),(948,1104),(664,1104)]),
    (0x636e6f, [(944,742),(1192,742),(1192,924),(1154,924),(1010,1104),(948,1104),
                (948,900),(988,860),(988,786)], (1132,848)),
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
    for a,b,w,d in [(1040,472,104,64),(476,419,82,33)]:
        near = np.minimum(near, np.hypot(np.maximum(abs(x-a)-w, 0), np.maximum(abs(y-b)-d, 0)))
    return np.maximum(0, 1-near/43)**1.85


def damp(v):
    return np.maximum(0, 1-distance(v, WELLS)/53)**1.2 * (.72+.73*surface.noise(v, 1.65, 32))


def tracks(v):
    """The basket slides out to the north. Pump service is from the south."""
    x, y = 32*v[:, 0], -32*v[:, 1]
    drain = np.exp(-((y-384)/62)**2-((abs(x-476)-47)/12)**2)
    pump = np.exp(-((y-539)/54)**2-((abs(x-1005)-40)/9)**2)
    staining = .24+.95*surface.noise(v, 2.67, 39)
    return (drain + pump)*staining


def build(k):
    holes = [loop(path) for path in WELLS]
    k.plate(loop(RIM), 3.34, holes=holes, at=(0,0,-3.40), finish='hull', edge=.017)
    for color, points, *grate in PANELS:
        access = [rect(2, 1.5, .03, x/32, -y/32) for x,y in grate]
        face = k.plate(loop(points).inset(.012), .132, holes=access, finish='deck',
                       at=(0,0,-.132), edge=.019, wear=.37)
        surface.subdivide(face, .334, above=-.001)
        surface.tint(face, color, lambda v: np.ones(len(v)), .97)
        surface.tint(face, 0x26373C, lambda v: surface.noise(v, 1.42, 5), .37)
        surface.tint(face, 0x123C46, damp, .91)
        surface.tint(face, 0xB1855C, tracks, .52)
        surface.tint(face, 0x111823, contacts, .89)
        surface.tint(face, 0x172327, lambda v: -v[:,2]/.022, .76)

    for pit, path in zip(holes, WELLS):
        k.plate(pit.inset(-.16), .121, holes=[pit.inset(-.004)], at=(0,0,-.105),
                finish='iron', edge=.018, wear=.8)
        # Recessed flanges and vertical webs below the edge stay out of fall physics.
        k.plate(pit.inset(-.06), .16, holes=[pit.inset(.074)], at=(0,0,-.333),
                finish='deep', group='lining', edge=.023)
        for (a,b),(c,d) in zip(path, path[1:]+path[:1]):
            delta = complex(c-a, b-d)/32
            with k.placed(at=(a/32,-b/32,0), turn=degrees(atan2(delta.imag, delta.real))):
                for x in (.46, abs(delta)-.46):
                    k.plate(rect(.17,.198,.022), 2.67, finish='slate', at=(x,-.052,-2.89), group='lining')

    for x,y in [(850,256),(806,742)]:
        with k.placed(at=(x/32,-y/32,-.41)):
            k.plate(rect(1.63,.24,.051), .28, at=(0,-.08,-.14), finish='dark', group='lining')
            k.plate(rect(1.34,.097,.019), .115, at=(0,-.203,-.055), finish='live', group='lining')

    # Short inset grips beside the spray lips, with clear plate between them.
    for x,y,length in [(855,546,4.14),(847,732,5.25),(570,579,6.6),(330,601,5.3),
                       (765,418,6.2),(1001,245,4.93),(845,911,4.59)]:
        turn = 90 if x in (570,330,765) else 0
        with k.placed(at=(x/32,-y/32,0), turn=turn):
            k.plate(rect(length,.237,.059), .074, at=(0,0,-.065), finish='grip')
            for i in range(-4,5):
                k.plate(rect(.056,.178,.017), .079, at=(i*length/10,0,-.061), finish='iron')

    # Lift sockets on removable plates. The recessed hex keys and
    # their straps sit nearly flush with the coamings.
    for x, y in [(286,292),(382,284),(273,647),(603,493),(628,783),
                (984,714),(1276,634),(875,199),(798,1051),(1012,963),
                (137,647),(1101,714),(984,570),(1101,570),(1276,537),
                (603,294),(719,493),(614,576),(713,576),(679,293),
                (279,364),(125,364),(935,199),(403,788),(507,790),
                (800,972),(903,972),(1177,406),(1276,406),(1193,711)]:
        with k.placed(at=(x/32,-y/32,0)):
            k.plate(rect(.74,.24,.066), .068, at=(0,0,-.062), finish='grip')
            k.plate(rect(.37,.095,.023), .086, at=(0,0,-.069), finish='iron')
            for flank in (-.269,.269):
                k.drum(.049,.046, at=(flank,0,-.006), finish='steel', n=6)
