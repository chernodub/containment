"""West lift and sealed eastern shutter. Plan dimensions in game units."""

from kit.shapes import outline, plate, rect, round_bar, sheave, sweep


def build(kit):
    def point(x, y, z):
        return x / 32, -y / 32, z

    def slab(finish, x0, x1, y0, y1, base, top, radius=0, group='static'):
        shape = plate(rect((x1-x0)/32, (y1-y0)/32, radius or None), top-base)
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
        slab('rubber', -68, -24, north+3, south-3, .33, .71, .12)
        slab('slate', -65, -27, north+6, south-6, .65, .81, .10)

        # A continuous hollow pocket. The leaf envelope is x=12..22.5.
        slab('dark', 4, 11, north, south, -.47, 2.05)
        slab('hull', 23, 24, north, south, -.52, 2.09)
        slab('slate', 5, 23.8, north+.5, south-.5, 2.01, 2.11, .055)
        slab('deep', 7, 22, north+5, south-10, 2.08, 2.25, .09)
        for y in (north+8, south-14):
            slab('iron', 6, 23, y-1.6, y+1.6, 2.19, 2.30, .035)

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
    kit.add(sheave(.31, .18, n=24), 'iron', at=point(-10, 528, 2.02),
            turn=(90, 0, 0), wear=.6)
    slab('steel', -12, -8, 523, 533, 1.96, 2.08, .03)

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
    for x, z, r in [(1410, -.53, .24), (1435, -.78, .31)]:
        line('dark', [(1385, 510, z), (x, 510, z), (x, 634, z), (1385, 634, z)], r)
        for y in (542, 602):
            slab('hull', x-12, x+12, y-4, y+4, -1.6, z+.07, .06)
