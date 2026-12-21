"""West lift and sealed eastern shutter. Plan dimensions in game units."""

from kit.shapes import outline, plate, rect, round_bar, sheave, sweep


def build(kit):
    def point(x, y, z):
        return x / 32, -y / 32, z

    def slab(finish, x0, x1, y0, y1, base, top, radius=0, group='static'):
        shape = plate(rect((x1-x0)/32, (y1-y0)/32, radius), top-base)
        kit.add(shape, finish, at=point((x0+x1)/2, (y0+y1)/2, base),
                wear=.46, group=group)

    def line(finish, path, radius):
        kit.add(sweep(round_bar(radius, n=10), [point(*p) for p in path],
                      bend=max(.21, radius*1.35)), finish, wear=.32)

    # Trenches and outer retaining walls continue behind the neighbouring hull.
    for a, b, far, end, north, south in [
        (-140, 23, -148, -135, 465, 715),
        (1329, 1490, 1476, 1496, 496, 648),
    ]:
        slab('night', a, b, north, south, -5.13, -4.68)
        slab('pad', far, end, north-1, south+1, -4.96, -.12)

    slab('grip', -137, 25, 527, 653, -.63, -.014)
    slab('hull', -145, -135.6, 525, 655, -.51, 2.82)
    for north, south in [(465, 530), (650, 715)]:
        slab('pad', -138, 23, north, south, -4.88, -.39)
        slab('hull', -136, 10, north+.6, south-.6, -.56, .42)
        for x, z, r in [(-111, .49, .31), (-86, .48, .19)]:
            line('dark', [(x, north, z), (x, south, z)], r)
        for y in (north+2, south-2):
            slab('hull', -125, -76, y-2, y+2, .28, .88)
        slab('rubber', -68, -24, north+3, south-3, .33, .71, .12)
        slab('slate', -65, -27, north+6, south-6, .65, .81, .10)

        # A continuous hollow pocket. The leaf envelope is x=12..22.82.
        slab('dark', 4, 11, north, south, -.47, 2.05)
        slab('hull', 23, 24, north, south, -.52, 2.09)
        slab('slate', 5, 23.8, north+.5, south-.5, 2.01, 2.11, .055)
        slab('deep', 7, 22, north+5, south-10, 2.08, 2.25, .09)
        for y in (north+8, south-14):
            slab('iron', 6, 23, y-1.6, y+1.6, 2.19, 2.30, .035)

        # Service side of the jamb. The guide and its shoes stay west of x=12.
        slab('deep', -19, 8, north+8, south-14, .36, 1.65, .09)
        slab('pad', -16, 5, north+11, south-17, 1.58, 1.73)
        for x in (-12, 0):
            slab('steel', x-1.6, x+1.6, north+12, south-18, 1.68, 1.8)
        for y in (north+14, south-21):
            slab('sea', -18, 9, y-3, y+3, 1.51, 1.86)
            slab('brass', -15, -8, y-2, y+2, 1.82, 1.91)
        slab('iron', 2, 7, north+4, south-4, .11, 1.92)
        slab('dark', 7, 22, north+19, north+29, 2.18, 2.32)
        slab('jacket', 9, 20, north+21, north+27, 2.28, 2.37)

    for sign, group in [(-1, 'door-left'), (1, 'door-right')]:
        def leaf(finish, x0, x1, start, stop, base, top, corner=.035):
            a, b = sorted((590+sign*start, 590+sign*stop))
            slab(finish, x0, x1, a, b, base, top, corner, group)

        if sign < 0:
            leaf('rubber', 14, 20, -.6, 60.7, -.08, 1.75, 0)
        else:
            leaf('pad', 13.5, 20.5, 0, 60.7, -.10, 1.79, 0)
        leaf('deep', 12, 21, .9, 61, -.05, 1.83, .065)
        leaf('sea', 13, 22, 4, 57, .17, 1.88, .09)
        leaf('ivory', 12.6, 22.5, 2, 9, .06, 1.92)
        leaf('iron', 19, 22.4, 10, 56, .09, .33)
        for offset in (17, 44):
            leaf('jacket', 14, 22.5, offset, offset+4, .26, 1.91)
        leaf('pad', 15, 21, 24, 40, 1.84, 1.93, .065)
        leaf('steel', 16, 20, 26, 38, 1.89, 1.97)

        # Recessed drive teeth in the wet-side return, clear of the moving seam.
        leaf('pad', 19, 22.25, 16, 45, .55, 1.28)
        for offset in (19, 27, 35, 43):
            leaf('iron', 21, 22.82, offset-2, offset+2, .61, 1.18, .018)
        leaf('brass', 20, 22.76, 20, 41, 1.25, 1.39)
        leaf('dark', 15, 21.72, 14, 50, 1.77, 1.902)

    # Dry ridges in the shaft passage beyond the pocket.
    for x in (-117,-97,-77,-57,-37,-17):
        slab('iron',x-1.6,x+1.6,537,643,-.15,.007)
    for y in (542,638):
        slab('slate',-133,5,y-3,y+3,-.13,.027)

    # Separate the signal and work light along the fixed pocket roof.
    slab('iron', 3, 23.6, 496, 515, 2.07, 2.39, .07)
    slab('pad', 7, 23.3, 498, 513, 2.33, 2.45, .07)
    kit.finishes['lock-lens'] = ('glow', 0xffffff)
    slab('lock-lens', 8, 22, 500, 511, 2.41, 2.50, .065, 'door-lamp')
    slab('dark', 9, 23.5, 521, 530, 2.04, 2.21, .05)
    slab('ice', 13, 23, 523, 529, 2.14, 2.26, .035)

    # Counterweight frame on the exposed south face of the north abutment.
    slab('pad', -25, 5, 515, 526, .25, 2.56, .09)
    for x in (-21, 1):
        slab('iron', x-1.5, x+1.5, 524, 529, -.12, 2.42, .035)
        for z in (.48, 1.26):
            slab('dark', x-3, x+3, 522, 532, z, z+.17, .04)
            slab('brass', x-2, x+2, 531, 533, z+.03, z+.14)
    slab('dark', -18, -2, 524, 530, .14, 1.11, .075)
    kit.add(sheave(.31, .18, n=16), 'iron', at=point(-10, 528, 2.02),
            turn=(90, 0, 0), wear=.6)
    slab('steel', -12, -8, 523, 533, 1.96, 2.08, .03)

    # The lift transmission is bolted into the long blank north shoulder.
    slab('deep', 28, 76, 447, 466, .21, .774)
    slab('dark', 30, 74, 448, 465, .706, .821)
    for x in (34,70):
        slab('steel', x-3, x+3, 448, 465, .765, .887)
    line('iron', [(40,454,.774),(40,454,1.11),(64,454,1.11),(64,454,.774)],.077)
    slab('brass',45,58,450,460,.969,1.226,.06)

    # The sealed lock rises away from the player. Extrude the broken-back
    # section southward to keep the near lip below the marine's shoulders.
    def shutter(finish, north, south, lip, crown, inset):
        profile = outline([(inset, -.68), (inset+.69, -.68),
                           (inset+.69, crown), (inset+.32, crown), (inset, lip)])
        kit.add(plate(profile, (south-north)/32), finish,
                at=point(1328, north, 0), turn=(90, 0, 0), wear=.57)

    shutter('rubber', 496, 648, .38, .79, .035)
    for a, b in [(497, 512), (632, 647)]:
        shutter('ivory', a, b, .59, 1.18, 0)
        slab('iron', 1341, 1357, a+2, b-2, 1.10, 1.27, .07)
    for a, b in [(513, 571), (573, 631)]:
        shutter('slate', a, b, .45, .92, .012)
        slab('deep', 1339, 1350, a+3, b-3, .87, .99, .07)
        for y in (a+10, b-10):
            slab('iron', 1337, 1354, y-2, y+2, .78, 1.05, .035)
    slab('dark', 1332, 1356, 566, 578, .68, 1.09, .065)
    slab('steel', 1335, 1352, 569, 575, 1.03, 1.15, .05)

    slab('pad', 1334, 1480, 495, 649, -4.82, -1.42)
    slab('hull', 1346, 1392, 496, 648, -1.56, .25, .10)
    slab('rubber', 1351, 1387, 510, 634, .17, .38, .13)
    line('iron', [(1369, 515, .50), (1369, 629, .50)], .245)
    for y in (517, 551, 593, 627):
        slab('dark', 1354, 1384, y-4, y+4, .31, .83, .11)
    slab('deep', 1352, 1386, 554, 590, .34, .91, .16)
    slab('slate', 1356, 1382, 558, 586, .85, .98, .11)
    # Dry interlock passage behind the ram, ending at a recessed door.
    slab('hull', 1389, 1482, 508, 636, -1.53, -.48)
    slab('grip', 1390, 1479, 529, 615, -.57, -.37)
    for x in (1404,1418,1432,1446,1460):
        slab('dark', x-2.6, x+2.6, 535, 609, -.51, -.321, .026)
        slab('iron', x-1.2, x+1.2, 547, 597, -.39, -.288, .02)
    for y in (535, 609):
        slab('iron', 1388, 1481, y-2, y+2, -.44, -.29)
    for y in (518, 626):
        slab('dark', 1387, 1484, y-10, y+10, -.62, .22)
        slab('slate', 1391, 1479, y-8, y+8, .16, .29)
        for x in (1398, 1458):
            slab('iron', x-4, x+4, y-9, y+9, .09, .39)
        slab('hull', 1461, 1491, y-11, y+11, -.56, 1.44, .09)
        slab('jacket', 1464, 1488, y-8, y+8, 1.38, 1.53)
        slab('pad', 1467, 1485, y-6, y+6, 1.49, 1.57)
    slab('rubber', 1473, 1492, 525, 619, -.51, 1.19)
    for y in (550, 594):
        slab('slate', 1469, 1480, y-21, y+21, -.45, 1.24)
        slab('deep', 1466, 1476, y-17, y+17, -.22, 1.29)
        slab('iron', 1464, 1478, y-3, y+3, -.34, 1.35)
    slab('dark', 1463, 1490, 524, 620, 1.15, 1.41)
    slab('steel', 1467, 1472, 531, 613, 1.36, 1.46)
