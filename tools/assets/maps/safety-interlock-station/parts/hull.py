"""Pressure shell, roll magazine and service deck. Local +Y is outboard."""
from math import atan2, degrees, hypot
import numpy as np
from kit import surface
from kit.shapes import circle, rect

RIM = [
    (24, 270), (122, 172), (122, 72), (370, 72), (418, 24),
    (866, 24), (948, 106), (1096, 106), (1256, 266), (1256, 578),
    (1168, 666), (1168, 798), (1066, 900), (784, 900), (784, 938),
    (524, 938), (524, 902), (386, 902), (386, 1028), (194, 1028),
    (92, 926), (92, 680), (24, 612),
]


def block(k, mat, x, y, w, d, z, top, radius=.04, **kw):
    k.plate(rect(w, d, radius), top-z, finish=mat, at=(x, y, z), **kw)


def roll(k, mat, x, y, z, radius, length, turn=0, n=24):
    k.drum(radius, length, n=n, finish=mat, at=(x, y, z), turn=turn)


def magazine(k):
    # Three independent chucks on a common drive line. The tailstock can
    # slide out along the bed once the paper core is empty.
    block(k, 'jade', 0, 1.05, 8.38, 2.04, 1.62, 1.95, .15)
    block(k, 'pad', 0, 1.03, 7.98, 1.79, 1.90, 2.01)
    block(k, 'hull', 0, 1.91, 8.18, .34, 1.87, 3.09)
    block(k, 'slate', 0, 1.91, 8.25, .41, 3.03, 3.17, wear=.8)
    axis = (0, 90, 0)
    roll(k, 'steel', -.05, .91, 2.68, .135, 7.62, axis)
    for x, radius in [(-2.6, .59), (-.46, .43), (1.68, .61)]:
        roll(k, 'stock', x, .91, 2.68, radius, 1.66, axis, 36)
        for side in (-1, 1):
            roll(k, 'paper', x+side*.83, .91, 2.68, radius-.026, .046, axis, 36)
            roll(k, 'brass', x+side*.87, .91, 2.68, .246, .10, axis)
    for x in (-3.67, -1.53, .61, 2.75):
        block(k, 'iron', x, .91, .26, 1.33, 1.96, 2.17)
        block(k, 'enamel', x, .91, .22, .61, 2.12, 2.72)
        roll(k, 'dark', x, .91, 2.68, .31, .34, axis)
    block(k, 'jade', 3.4, .91, .86, 1.19, 1.97, 2.53)
    roll(k, 'enamel', 3.42, .91, 2.68, .47, 1.04, axis)
    roll(k, 'iron', 3.94, .91, 2.68, .38, .14, axis)
    # The transfer dogs and loading light are on the front of the rack.
    # Their span follows the two rails in the floor below.
    for x in (-.99, 2.321):
        block(k, 'hull', x, .027, .47, .466, .095, 1.925)
        block(k, 'iron', x, -.175, .227, .184, .158, 1.964)
        for z in (.234, 1.57):
            block(k, 'brass', x, -.203, .366, .205, z, z+.218)
    block(k, 'enamel', .66, .064, 2.984, .369, 1.384, 1.91)
    block(k, 'dark', .66, -.109, 2.657, .25, 1.519, 1.788)
    block(k, 'lamp', .66, -.237, 2.434, .147, 1.573, 1.708)


# The west apron has broad leaves wide enough to lift out a whole actuator.
# East of the strongroom the deck breaks on the line of the clutch bed.
PANELS = [
    (0x68675B, [(24,270),(122,172),(122,72),(370,72),(370,214),(316,268),(164,268),(164,344),(24,344)]),
    (0x746B5E, [(370,72),(418,24),(600,24),(600,234),(444,234),(444,268),(316,268),(370,214)]),
    (0x867660, [(600,24),(866,24),(948,106),(948,234),(600,234)]),
    (0x666054, [(948,106),(1096,106),(1256,266),(1256,272),(1040,272),(980,234),(948,234)]),
    (0x706B63, [(164,268),(444,268),(444,510),(330,510),(288,468),(164,468)]),
    (0x59716D, [(24,344),(164,344),(164,468),(24,468)]),
    (0x5C615F, [(24,468),(288,468),(330,510),(330,680),(92,680),(24,612)]),
    (0x807467, [(330,510),(504,510),(504,702),(352,702),(330,680)]),
    (0x767061, [(444,234),(980,234),(1040,272),(968,272),(968,568),(968,625),(902,625),
                (902,302),(504,302),(504,310),(444,310)]),
    (0x54776A, [(504,302),(718,302),(718,540),(633,625),(504,625)]),
    (0x48685E, [(718,302),(902,302),(902,625),(633,625),(718,540)]),
    (0x72695C, [(968,272),(1040,272),(1256,272),(1256,568),(968,568)]),
    (0x665D52, [(968,568),(1256,568),(1256,578),(1168,666),(1168,766),(1024,766),(968,710)]),
    (0x615A53, [(92,680),(330,680),(352,702),(352,848),(92,848)]),
    (0x71675B, [(92,848),(352,848),(386,882),(386,1028),(194,1028),(92,926)]),
    (0x7C705E, [(352,702),(504,702),(504,625),(556,625),(556,902),(386,902),(386,882),(352,848)]),
    (0x806E59, [(556,685),(756,685),(756,782),(556,782)]),
    (0x766659, [(556,782),(756,782),(784,810),(784,938),(524,938),(524,902),(556,902)]),
    (0x635F56, [(756,625),(968,625),(968,710),(1024,766),(1024,900),(784,900),(784,810),(756,782)]),
    (0x625E56, [(1024,766),(1168,766),(1168,798),(1066,900),(1024,900)]),
]


def contacts(v):
    x, y = 32*v[:, 0], -32*v[:, 1]
    distances = []
    for a,b,w,d in [(706,268,262,34),(935,436,33,134),(500,606,56,96),(862,629,106,59)]:
        distances.append(np.hypot(np.maximum(abs(x-a)-w, 0), np.maximum(abs(y-b)-d, 0)))
    for _,a,b,w,d,_ in WELLS:
        gap = np.hypot(np.maximum(abs(x-a)-w/2, 0), np.maximum(abs(y-b)-d/2, 0))
        distances.append(gap+19)
    for (a,b), (c,d) in zip(RIM, RIM[1:]+RIM[:1]):
        t = np.clip(((x-a)*(c-a)+(y-b)*(d-b))/((c-a)**2+(d-b)**2), 0, 1)
        distances.append(np.hypot(x-a-t*(c-a), y-b-t*(d-b)))
    return np.maximum(0, 1-np.minimum.reduce(distances)/38)**1.76


# The actuator wells are cut through specific lift-out castings. A continuous
# lower shell closes the room below the pipes, including under the gratings.
WELLS = [
    (4, 317, 309, 213, 59, 'lock'),
    (7, 389, 568, 89, 84, 'drain'),
    (11, 1112, 307, 266, 44, 'feed'),
    (11, 1112, 527, 266, 51, 'return'),
    (18, 916, 851, 164, 52, 'drain'),
]


def wear(v):
    # The long walk runs from the gallery via the press to the exit.
    # A shorter, oblique path cuts to the archive and back.
    x, y = 32*v[:, 0], -32*v[:, 1]
    near = []
    for path, width in (
        ([(641,950),(660,783),(803,736),(870,739)], 54),
        ([(663,793),(660,548),(525,412),(266,415),(18,410)], 61),
        ([(644,503),(711,421),(809,355),(858,350)], 43),
        ([(282,412),(307,691),(464,784),(676,783)], 61),
        ([(812,744),(1029,701),(1123,437),(1091,241),(768,152)], 41),
    ):
        for (a,b), (c,d) in zip(path, path[1:]):
            t = np.clip(((x-a)*(c-a)+(y-b)*(d-b))/((c-a)**2+(d-b)**2), 0, 1)
            near.append(((x-a-t*(c-a))**2+(y-b-t*(d-b))**2)/width**2)
    return np.exp(-np.minimum.reduce(near))*(.70+.30*surface.noise(v, 1.64, 3))


def standing(v):
    x, y = 32*v[:, 0], -32*v[:, 1]
    patch = np.minimum.reduce([((x-a)/w)**2+((y-b)/d)**2 for a,b,w,d in
                               [(805,735,58,27),(851,346,56,30),(587,563,24,46),(380,393,40,33)]])
    return np.exp(-patch)*(.27+.73*surface.noise(v, 3.32, 7))


def well(k, width, depth, role):
    # Flush steel bridge bars span the cut. Pressure and return stay
    # below the worn tread, separate from the oil drain's sloping basket.
    w, d = width/32, depth/32
    block(k, 'slate', 0, 0, w+.04, d+.04, -.46, -.371, 0)
    # A sealed sight glass lets the operator inspect the hydraulics under
    # the cross-web. Its edges slot into the frame below the tread.
    k.plate(rect(w+.012,d+.012,.117), .037, at=(0,0,-.070), edge=.004,
            finish='sightglass', group='guards')
    k.plate(rect(w+.244,d+.244,.164), .104, holes=[rect(w-.09,d-.09,.116)],
            finish='iron', at=(0,0,-.093), edge=.015, wear=.97)
    for s in (-1, 1):
        block(k, 'rubber', 0, s*(d/2-.078), w-.106, .119, -.4, -.037, 0)
        block(k, 'steel', 0, s*(d/2-.084), w-.27, .066, -.105, -.017, 0)
    axis = (0,90,0)
    drain = role == 'drain'
    if drain:
        # A removable strainer. The short sump at the heel has a hand
        # wheel in a separate pocket, clear of the deep crossing bars.
        hand = w < 3
        wheel_x = -.365 if hand else w*.247
        z = -.143
        roll(k, 'iron', wheel_x, 0, -.32, .784 if hand else .551, .192)
        roll(k, 'pad', wheel_x, 0, -.232, .66 if hand else .48, .105)
        radius = .597 if hand else .417
        k.plate(circle(radius,n=24), .095, holes=[circle(radius-.097,n=24)],
                at=(wheel_x,0,z-.04), finish='ochre' if hand else 'brass')
        for i in range(3):
            with k.placed(at=(wheel_x,0,z), turn=24+i*120):
                block(k, 'copper', radius*.5, 0, radius, .098, -.052, .044, 0)
        roll(k, 'brass', wheel_x, 0, -.162, .153, .282, n=8)
        roll(k, 'steel', wheel_x, 0, -.052, .075, .096, n=6)
        for side in (-1,1):
            roll(k, 'iron', 0, side*(d/2-.29), -.26, .136, w+.15, axis, 12)
    else:
        for i,side in enumerate((-1,1)):
            y = side*.274 if role == 'lock' else side*.206
            roll(k, 'copper' if not i else 'steel', 0, y, -.219, .115, w+.18, axis, 12)
            for x in (-w*.38, w*.34):
                roll(k, 'brass' if not i else 'jade', x, y, -.219, .159, .224, axis, 10)
        if role == 'lock':
            roll(k, 'jade', -.33, 0, -.21, .177, 2.71, axis, 20)
            for x in (-1.68, -.94, .39, .972):
                roll(k, 'brass', x, 0, -.21, .194, .113, axis, 14)
            roll(k, 'steel', 2, 0, -.21, .095, 2.76, axis, 12)
    # A close cross-web carries heels between the main bearers. Over the
    # wheel a removable grille lets the red rim show through; the other
    # crossings have full, load-spreading tread plates in the traffic line.
    rungs = round(d/.146)
    for i in range(rungs):
        y = d*((i+.5)/rungs-.5)
        block(k, 'slate', 0, y, w+.035, .044 if drain else .06, -.06, -.011, 0)
    count = round(w/.338)
    for i in range(count):
        u = (i+.5)/count-.5
        if drain and abs(u*w-wheel_x) < radius+.085:
            continue
        if not drain and abs(u) < .16:
            continue
        block(k, 'slate' if i%4 else 'iron', u*w, 0, .135, d-.065, -.109, .006, 0)
    if not drain:
        for sign in (-1,1):
            block(k, 'slate', sign*w*.144, 0, .166, d+.059, -.063, .019, .025)
        block(k, 'slate', 0, 0, w*.296, d-.136, -.125, .001, .064, wear=.81)
        for side in (-1,1):
            block(k, 'dark', side*w*.098, 0, .109, .49, -.059, .012, .045)
            block(k, 'steel', side*w*.098, 0, .056, .276, -.026, .021, .02)
    for s in (-1,1):
        for t in (-1,1):
            roll(k, 'dark', s*(w/2-.108), t*(d/2+.033), -.026, .067, .093, n=6)


def deck(k):
    k.plate([(x/32, -y/32) for x,y in RIM], .37, at=(0,0,-.768), finish='dark', r=0, edge=.01)
    for index,(color, outline) in enumerate(PANELS):
        wells = [well[1:] for well in WELLS if well[0] == index]
        cuts = [rect(w/32,d/32,.118,x/32,-y/32) for x,y,w,d,_ in wells]
        face = k.plate([(x/32, -y/32) for x,y in outline], .435, at=(0,0,-.435),
                       holes=cuts, finish='deck', r=0, edge=.026, wear=.66, group='archive-deck')
        surface.subdivide(face, .433, above=-.001)
        surface.tint(face, color, lambda v: np.ones(len(v)), .97)
        surface.tint(face, 0x29272C, lambda v: surface.noise(v, .94, 13), .165)
        inside = index in (9,10)
        surface.tint(face, 0xAC9D78 if inside else 0xC5AC8B, wear, .4 if inside else .317)
        surface.tint(face, 0xDAC593, standing, .44)
        surface.tint(face, 0x10151C, contacts, .91)
        surface.tint(face, 0x262428, lambda v: -v[:, 2]/.022, .77)
        for x,y,w,d,role in wells:
            with k.placed(at=(x/32,-y/32,0)):
                well(k,w,d,role)

    # Recessed guide shoes carry the load over the pale gallery threshold.
    for sign in (-1, 1):
        block(k, 'iron', (654+sign*64)/32, -914/32, .21, 1.53, -.06, .016, .025, wear=.95)
        block(k, 'enamel', (654+sign*71)/32, -916/32, .12, 1.42, -.055, .019, .025)

        # Scars from the magazine carriage stop just short of the west door jamb.
        x = (734+sign*53)/32
        block(k, 'tread', x, -118/32, .14, 5.86, -.07, .016, .018)
        block(k, 'iron', x, -212/32, .49, .59, -.09, .009, .064)
        block(k, 'brass', x, -217/32, .36, .116, -.06, .021, .02)
        block(k, 'iron', (734+sign*58)/32, -66/32, .075, 2.43, -.064, .018, .014)

    # The outer accumulator's two rigid drops are carried through the
    # wall below the deck, then turn up into the two valve seats.
    for y in (307,527):
        k.pipe([(1257/32,-y/32,-.22),(1243/32,-y/32,-.22),
                (1236/32,-(y+6.6)/32,-.219)], .094, bend=.12,
               ends=(None,None), n=10, finish='copper')
        k.pipe([(985/32,-(y+6.6)/32,-.219),(978/32,-y/32,-.22),
                (959/32,-y/32,-.22),(959/32,-y/32,.47 if y == 307 else 1.21)],
               .09, bend=.12, ends=(None,None), n=10, finish='copper')

    for x,y,yaw in [(232,100,0),(734,52,0),(1228,400,-90),(326,1000,180)]:
        with k.placed(at=(x/32,-y/32,0), turn=yaw):
            block(k, 'iron', 0, 0, 2.38, 1.69, -.08, .016, .18, wear=.98)
            block(k, 'night', 0, 0, 2.14, 1.51, -.06, .028, .14)
            for i in range(-3,4):
                block(k, 'dark', 0, i*.182, 1.79, .085, -.015, .048, .02)
            for side in (-1,1):
                block(k, 'slate', side*.908, 0, .158, 1.344, -.039, .052)
                block(k, 'copper', side*.787, .655, .336, .144, -.02, .055)


def build(kit):
    deck(kit)
    # Two socketed lines pass through the recess beside the entry.
    # They turn underneath the low sill into the purge sump.
    for i, x in enumerate((447, 483)):
        block(kit, 'dark', x/32, -944/32, 1.01, .58, -.877, -.202)
        block(kit, 'iron', x/32, -1009/32, .933, .71, -.936, -.261)
        roll(kit, 'copper' if i == 0 else 'iron', x/32, -982/32, -.349,
             .234, 3.887, (90,0,0))
        for y in (939, 953, 1000):
            roll(kit, 'slate', x/32, -y/32, -.349, .296, .143, (90,0,0))
    block(kit, 'hull', 458/32, -1048/32, 4.65, 1.34, -1.32, -.189, .21)
    block(kit, 'pad', 455/32, -993/32, 4.51, 4.63, -1.24, -.82)
    directions = []
    for (x, y), (u, v) in zip(RIM, RIM[1:]+RIM[:1]):
        length = hypot(u-x, y-v)
        directions.append(((u-x)/length, (y-v)/length, length/32))

    def mitre(i):
        a, b, _ = directions[i-1]
        c, d, _ = directions[i]
        return (a*d-b*c)/(1+a*c+b*d)

    for i, (dx, dy, length) in enumerate(directions[:-1]):
        if i == 14:  # Both lock cuts belong to the doors.
            continue
        x, y = RIM[i]
        with kit.placed(at=(x/32, -y/32, 0), turn=degrees(atan2(dy, dx))):
            left = mitre(i) if i not in (0, 15) else 0
            right = mitre(i+1) if i not in (13, 21) else 0
            # Keep the inner arris exact. Lap the outer corners under
            # the next casting, staggering heights across the seam.
            def strip(mat, near, far, bottom, top, wear=.35):
                def pair(d):
                    return [(left*d, d), (length-right*d, d)]
                a, b = pair(near)
                c, d = pair(far)
                lap = .065 if i not in (13, 21) else 0
                kit.plate([a, b, (d[0]+lap, far), c], top-bottom,
                          at=(0, 0, bottom), finish=mat, r=0, wear=wear)

            if i in (13, 15):
                # The short jambs terminate against the lock. Their rear
                # edges disappear into the adjacent apron casting.
                strip('hull', 0, .94, -1.49, .13)
                strip('dark', .014, .97, .09, .305)
                strip('slate', .04, .23, .25, .317, .88)
                continue
            high = i < 9
            h = (1.8 if i == 4 else 3.04 if i < 8 else 2.14 if i == 8 else .26)
            h += .045*(i % 2)
            strip('hull', 0, 1.15, -1.54-.05*(i % 2), h-.13)
            strip('jade' if high else 'dark', .014, 1.19, h-.19, h)
            strip('slate', .04, .23, h-.06, h+.04 if high else h+.012, .88)
            if high:
                strip('pad', .72, 2.15, -1.33-.05*(i % 2), h-.37)
                if i == 4:
                    with kit.placed(at=(9.21, 0, 0)):
                        magazine(kit)
                elif i != 8 and length > 4:
                    block(kit, 'hull', length*.49, .72, length-.95, .78, h-.09, h+.13, .13)
                    block(kit, 'jade', length*.49, .72, length-1.21, .59, h+.08, h+.19, .11)
            else:
                strip('pad', .87, 2.86 if i not in (16, 17) else 1.72,
                      -1.42-.06*(i % 2), -.66-.05*(i % 2))
                if length > 4.6:
                    for y, mat in ((1.44, 'iron'), (2.05, 'copper' if i == 18 else 'dark')):
                        roll(kit, mat, length/2, y, -.53, .24, length-.52, (0, 90, 0), 16)
                    for x in (.56, length-.56):
                        block(kit, 'hull', x, 1.72, .36, 1.49, -.83, -.19)
                if i == 18:
                    # Recessed drain throat behind the purge hatch.
                    roll(kit, 'iron', 1.875, 1.88, -.47, .88, .68, n=32)
                    roll(kit, 'night', 1.875, 1.88, -.15, .73, .13, n=32)
                    for x in (-.42, 0, .42):
                        block(kit, 'slate', 1.875+x, 1.88, .105, 1.46 if x else 1.63,
                              -.18, -.035, .02)
