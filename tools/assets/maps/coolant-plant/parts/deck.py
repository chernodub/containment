"""Crowned tread plate. Worn routes dry first, seams carry the runoff to slot drains."""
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


# Panel number, centre and length of the removable channel in map units.
# The buried run discharges through the wall of the adjacent well.
DRAINS = {
    2: (61, 590, 134, True), 5: (474, 362, 140, False),
    9: (755, 413, 201, True), 10: (581, 624, 145, True),
    11: (857, 559, 133, False), 12: (1041, 551, 165, False),
    15: (1307, 586, 128, True), 18: (850, 925, 172, False),
    19: (1010, 823, 110, True),
}


def channel(k, x, y, span, vertical):
    """Two rolled shoulders hold down the perforated collector. Open throat at the sump."""
    length = span / 32
    with k.placed(at=(x/32, -y/32, 0), turn=90 if vertical else 0):
        k.plate(rect(length+.09, .54, .02), .121, at=(0,0,-.106),
                holes=[rect(length-.11, .38, .02)], finish='iron', edge=.013)
        k.plate(rect(length, .42, 0), .086, at=(0,0,-.13), finish='night')
        # Bolt-down sections slot together inside the channel. The slit along
        # each side remains open when rust and scale cake over the top.
        sections = round(length/1.26)
        step = (length-.1)/sections
        for i in range(sections):
            cx = (i-(sections-1)/2)*step
            with k.placed(at=(cx, 0, 0)):
                piece = k.plate(rect(step-.018, .27, .02), .075,
                                holes=[rect((step-.32)/2, .084, .014, side*(step-.19)/4)
                                       for side in (-1, 1)],
                                at=(0,0,-.068), finish='slate', edge=.009)
                surface.tint(piece, 0x9a6b42, lambda v: surface.noise(v, 3.4, 17)**3, .95)
                for side in (-1, 1):
                    k.plate(rect(.071,.437,0), .047, at=(side*(step/2-.080),0,-.064),
                            finish='dark')
        for side in (-1, 1):
            k.plate(rect(.131,.19,.018), .075, at=(side*(length/2-.094),0,-.055),
                    finish='brass', edge=.008)


def field(x, y, paths):
    # Squared distance in the local elliptical footprint of a boot route or spill.
    return np.maximum.reduce([np.exp(-((x-a)/w)**2-((y-b)/d)**2) for a,b,w,d in paths])


def steel(c, perimeter):
    v = c.p
    x, y = 32*v[:, 0], -32*v[:, 1]
    mottled = surface.noise(v, 1.52, 5)
    seam = np.maximum(0, 1-distance(v, [perimeter])/16)
    splash = np.maximum(0, 1-distance(v, WELLS)/69)
    worn = field(x, y, [(147,591,151,64), (225,412,71,180), (652,554,79,273),
                        (855,647,246,59), (1210,592,81,220), (822,1010,224,52),
                        (491,834,237,53), (628,208,295,49), (1060,684,115,100)])
    wet = field(x, y, [(268,609,78,59), (406,353,58,77), (492,347,34,90),
                       (128,546,91,36), (1170,524,75,92), (1060,565,124,57),
                       (948,610,47,85), (734,567,81,52), (1255,644,89,29),
                       (935,935,78,44), (730,950,58,75), (564,779,37,77),
                       (836,226,79,90), (1319,556,26,113), (728,1083,69,39),
                       (1240,779,77,33), (305,441,56,79), (1039,724,75,29)])
    # Keep the blue-green of pooled coolant separate from the buff, dry steel.
    # This colour difference also controls the roughness of the plate in play.
    moisture = np.clip(np.maximum(splash,wet) + .36*seam + .40*(mottled-.5) - .18*worn, 0, 1)
    c.color *= (.81 + .31*mottled - .29*seam)[:,None]
    c.color += (worn*(.45+mottled))[:,None]*surface.linear(0x5D5340)
    c.color = c.color*(1-.82*moisture[:,None]) + moisture[:,None]*surface.linear(0x0C646A)
    c.color *= (1-.76*contacts(v)-.16*np.clip(-v[:,2]/.02,0,1))[:,None]


def soles(k):
    # The inner edge of the sole is missing from each wet impression.
    heel = [(-.079,-.235),(.061,-.225),(.087,-.192),(.079,-.126),
            (-.049,-.132),(-.088,-.171)]
    toe = [(-.114,.09),(-.092,.029),(-.033,.001),(.099,.018),(.123,.106),
           (.074,.089),(.015,.116),(-.028,.072),(-.059,.104)]
    tip = [(-.113,.13),(-.031,.11),(-.013,.16),(.049,.125),(.116,.139),
           (.088,.221),(.019,.267),(-.068,.238),(-.105,.206)]
    for trail in [
        [(287,582,83),(264,596,96),(238,591,81),(209,607,94),(182,598,73),(152,601,87)],
        [(993,576,165),(976,595,154),(974,620,142),(948,638,119),(922,637,107)],
        [(805,944,-157),(825,963,-136),(841,967,-115),(867,985,-101)],
    ]:
        for i,(x,y,angle) in enumerate(trail):
            sign = 1 if i%2 else -1
            with k.placed(at=(x/32,-y/32,-.033), turn=angle):
                for piece in (heel,toe,tip):
                    if i>=4 and piece is heel:
                        continue
                    shape=outline([(sign*a,b) for a,b in piece], r=0)
                    tread=k.plate(shape,.042,edge=.003,finish='grip',group='lining')
                    surface.tint(tread,0x89938A,lambda v,i=i: .085*i+surface.noise(v,6,9)*.20)


# Removable pressure covers at the foot of the risers, on the low side of
# the deck. Deep black seals, shallow pressed webs and a folded lifting bar.
COVERS = {1:(168,443,3.54,1.94), 6:(657,94,3.94,1.83), 10:(670,698,2.52,1.99),
          16:(1256,739,2.89,2.65), 18:(731,1033,3.38,1.97)}


def inspection(k, x, y, w, h):
    with k.placed(at=(x/32,-y/32,0)):
        k.plate(rect(w+.103,h+.103,.146), .117, at=(0,0,-.106),
                holes=[rect(w-.11,h-.11,.092)],finish='iron',edge=.014)
        k.plate(rect(w,h,.09), .09, at=(0,0,-.12),finish='rubber')
        face = k.plate(rect(w-.194,h-.194,.078), .092, at=(0,0,-.088),
                       recesses=[(rect(.45,h-.57,.056,x=.48-w/2),.062,.018)],
                       finish='slate',edge=.024)
        surface.subdivide(face,.19,above=-.01)
        surface.tint(face,0x848D84,lambda v: surface.noise(v,2.94,5),.68)
        surface.tint(face,0x463526,lambda v: surface.noise(v,5.46,15)**4,.69)
        for side in (-1,1):
            k.plate(rect(.25,.136,.021),.071,at=(.48-w/2,side*(h/2-.49),-.061),
                    finish='brass',edge=.014)
        k.plate(rect(.112,h-.91,.02),.065,at=(.48-w/2,0,-.044),finish='steel')
        for side in (-1,1):
            for dx in (.75, w-.37):
                k.lathe([(0,-.04),(.068,-.04),(.068,.016),(0,.016)],
                        sides=6,r=0,at=(dx-w/2,side*(h/2-.264),0),finish='steel')
        # Low stiffening ridges stop short of the rolled perimeter.
        for i in range(-2,3):
            strip=k.plate(rect(w-1.42,.090,.02), .072,
                          at=(.298,(h-.66)*i/5,-.054),finish='iron',edge=.019)
            surface.tint(strip,0x53736E,lambda v: surface.noise(v,2.21,17),.81)


def build(k):
    holes = [loop(path) for path in WELLS]
    # Continuous tank walls down to the bed. Otherwise a fast ragdoll can
    # pass under the far bank and be recovered onto the dry side of the pit.
    k.plate(loop(RIM), 7.24, holes=holes, at=(0,0,-7.30), finish='hull', edge=.017)
    for pit, bed in zip(holes, (-5.35, -6.8, -6.25)):
        k.plate(pit.inset(-.16), .31, at=(0,0,bed-.31), finish='night', edge=.012)
    for index, (color, points, *grate) in enumerate(PANELS):
        access = [rect(2, 1.5, .03, x/32, -y/32) for x,y in grate]
        if index in COVERS:
            x,y,w,h = COVERS[index]
            access.append(rect(w,h,.119,x/32,-y/32))
            inspection(k,x,y,w,h)
        if index in DRAINS:
            x,y,span,vertical = DRAINS[index]
            w,h = (.48,span/32) if vertical else (span/32,.48)
            access.append(rect(w,h,.02,x/32,-y/32))
            channel(k,x,y,span,vertical)
        face = k.plate(loop(points).inset(.012), .132, holes=access, finish='deck',
                       at=(0,0,-.132), edge=.019, wear=.37, group='tread')
        surface.subdivide(face, .334, above=-.001)
        surface.tint(face, color, lambda v: np.ones(len(v)), .97)
        face.effects.append(lambda c, path=points: steel(c, path))
    soles(k)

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

    # Lift sockets on removable plates. The recessed hex keys and
    # their straps sit nearly flush with the coamings.
    for x, y in [(286,292),(382,284),(273,647),(603,493),(628,783),
                (984,714),(1276,634),(875,199),(1012,963),
                (137,647),(1101,714),(1118,580),(1276,537),
                (603,294),(719,493),(614,576),(713,576),(679,293),
                (279,364),(125,364),(935,199),(403,788),(507,790),
                (800,972),(903,972),(1177,406),(1276,406),(1193,686)]:
        with k.placed(at=(x/32,-y/32,0)):
            k.plate(rect(.74,.24,.021), .068, at=(0,0,-.062), finish='grip')
            k.plate(rect(.37,.095,0), .086, at=(0,0,-.069), finish='iron')
            for flank in (-.269,.269):
                k.lathe([(0,-.025),(.049,-.025),(.049,.017),(0,.017)], sides=6, r=0, at=(flank,0,0), finish='steel')
