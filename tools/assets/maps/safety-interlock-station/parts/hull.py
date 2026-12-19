"""Pressure shell, roll magazine and east clutch. Local +Y is outboard."""
from math import atan2, degrees, hypot, sin, cos, tau
import numpy as np
from kit import surface
from kit.shapes import rect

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


def clutch(k):
    block(k, 'jade', 0, 1.51, 9.38, 2.98, 1.91, 2.24, .33)
    block(k, 'pad', 0, 1.53, 8.99, 2.64, 2.19, 2.31, .38)
    # Equal pitch drums, two tangent runs and a sprung pressure shoe.
    for y in (.49, 2.55):
        block(k, 'rubber', 0, y, 5.94, .14, 2.57, 2.94)
        block(k, 'iron', 0, y, 5.84, .065, 2.91, 2.966, .02)
    for x in (-2.96, 2.96):
        roll(k, 'iron', x, 1.52, 2.47, 1.16, .43, n=40)
        roll(k, 'rubber', x, 1.52, 2.76, 1.10, .41, n=48)
        roll(k, 'steel', x, 1.52, 2.95, .99, .14, n=48)
        roll(k, 'jade', x, 1.52, 3.02, .87, .12, n=40)
        roll(k, 'dark', x, 1.52, 3.1, .49, .19)
        roll(k, 'brass', x, 1.52, 3.19, .32, .14, n=8)
        for i in range(6):
            a = tau*i/6
            roll(k, 'iron', x+.684*cos(a), 1.52+.684*sin(a), 3.1, .105, .11, n=6)
    block(k, 'hull', 0, 1.49, 3.25, 1.46, 2.24, 2.61, .19)
    roll(k, 'enamel', 0, 1.52, 2.75, .61, 2.71, (0, 90, 0))
    for x in (-1.25, -.88, .88, 1.25):
        roll(k, 'iron', x, 1.52, 2.75, .66, .15, (0, 90, 0))
    block(k, 'slate', -.21, .29, 1.65, .43, 2.19, 3.01)
    block(k, 'ochre', -.21, .45, 1.49, .42, 2.98, 3.11)


# The west apron has broad leaves wide enough to lift out a whole actuator.
# East of the strongroom the deck breaks on the line of the clutch bed.
PANELS = [
    (0x68675B, [(24,270),(122,172),(122,72),(370,72),(370,214),(316,268),(164,268),(164,344),(24,344)]),
    (0x746B5E, [(370,72),(418,24),(600,24),(600,234),(444,234),(444,268),(316,268),(370,214)]),
    (0x867660, [(600,24),(866,24),(948,106),(948,234),(600,234)]),
    (0x666054, [(948,106),(1096,106),(1256,266),(1256,294),(1040,294),(980,234),(948,234)]),
    (0x706A5C, [(164,268),(444,268),(444,510),(330,510),(288,468),(164,468)]),
    (0x827E71, [(24,344),(164,344),(164,468),(24,468)]),
    (0x696B60, [(24,468),(288,468),(330,510),(330,680),(92,680),(24,612)]),
    (0x807467, [(330,510),(504,510),(504,702),(352,702),(330,680)]),
    (0x767061, [(444,234),(980,234),(1040,294),(1040,534),(968,534),(968,625),(902,625),
                (902,302),(504,302),(504,510),(444,510)]),
    (0x847B69, [(504,302),(718,302),(718,540),(633,625),(504,625)]),
    (0x796E5B, [(718,302),(902,302),(902,625),(633,625),(718,540)]),
    (0x72695C, [(1040,294),(1256,294),(1256,534),(1040,534)]),
    (0x665D52, [(968,534),(1256,534),(1256,578),(1168,666),(1168,766),(1024,766),(968,710)]),
    (0x615A53, [(92,680),(330,680),(352,702),(352,848),(92,848)]),
    (0x71675B, [(92,848),(352,848),(386,882),(386,1028),(194,1028),(92,926)]),
    (0x7C705E, [(352,702),(504,702),(504,625),(556,625),(556,902),(386,902),(386,882),(352,848)]),
    (0x8B7B66, [(556,625),(756,625),(756,782),(556,782)]),
    (0x796E5E, [(556,782),(756,782),(784,810),(784,938),(524,938),(524,902),(556,902)]),
    (0x746755, [(756,625),(968,625),(968,710),(1024,766),(1024,900),(784,900),(784,810),(756,782)]),
    (0x625E56, [(1024,766),(1168,766),(1168,798),(1066,900),(1024,900)]),
]


def contacts(v):
    x, y = 32*v[:, 0], -32*v[:, 1]
    distances = []
    for a,b,w,d in [(706,268,262,34),(935,436,33,134),(500,606,56,96),(862,629,106,59)]:
        distances.append(np.hypot(np.maximum(abs(x-a)-w, 0), np.maximum(abs(y-b)-d, 0)))
    for (a,b), (c,d) in zip(RIM, RIM[1:]+RIM[:1]):
        t = np.clip(((x-a)*(c-a)+(y-b)*(d-b))/((c-a)**2+(d-b)**2), 0, 1)
        distances.append(np.hypot(x-a-t*(c-a), y-b-t*(d-b)))
    return np.maximum(0, 1-np.minimum.reduce(distances)/46)**1.76


def wear(v):
    x, y = 32*v[:, 0], -32*v[:, 1]
    west = ((y-409)/66)**2 + ((x-462)/92)**2
    south = ((x-656)/69)**2 + ((y-657)/108)**2
    rub = np.exp(-np.minimum(west, south))
    return rub*(.34+.66*surface.noise(v, 1.68, 3))


def deck(k):
    # Continuous backing even under the hinges and the spaces between slats.
    k.plate([(x/32, -y/32) for x,y in RIM], .37, at=(0,0,-.405), finish='dark', r=0, edge=.01)
    for color, outline in PANELS:
        face = k.plate([(x/32, -y/32) for x,y in outline], .15, at=(0,0,-.15),
                       finish='deck', r=0, edge=.024, wear=.28)
        surface.subdivide(face, .54, above=-.001)
        surface.tint(face, color, lambda v: np.ones(len(v)), .94)
        surface.tint(face, 0x38383B, lambda v: surface.noise(v, .97, 13), .21)
        surface.tint(face, 0xCDB795, wear, .34)
        surface.tint(face, 0x141521, contacts, .85)
        surface.tint(face, 0x262428, lambda v: -v[:, 2]/.022, .77)

    # Recessed guide shoes carry the load over the pale gallery threshold.
    for sign in (-1, 1):
        block(k, 'iron', (654+sign*64)/32, -914/32, .21, 1.53, -.06, .016, .025, wear=.95)
        block(k, 'enamel', (654+sign*71)/32, -916/32, .12, 1.42, -.055, .019, .025)
        block(k, 'iron', 1.61, -(410+sign*58)/32, 1.77, .135, -.07, .018)

        # Scars from the magazine carriage stop just short of the west door jamb.
        block(k, 'tread', (734+sign*53)/32, -118/32, .14, 5.86, -.07, .016, .018)
        block(k, 'iron', (734+sign*58)/32, -66/32, .075, 2.43, -.064, .018, .014)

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
                elif i == 8:
                    with kit.placed(at=(length/2, 0, 0)):
                        clutch(kit)
                elif length > 4:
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
