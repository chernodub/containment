"""Resin substitute in the tram's near interlock, and a cold platform beyond."""

from pathlib import Path
from runpy import run_path
from kit.shapes import rect


def build(k):
    # On the east cut the leaves park under the two latch housings.
    def slab(finish, x, y, w, d, z, top, radius=.04, group='static'):
        k.plate(rect(w/32, d/32, radius), top-z, at=(x/32, -y/32, z),
                finish=finish, group=group, wear=.55)

    slab('hull', 1392, 572, 225, 175, -.42, -.055)
    slab('jacket', 1322, 572, 85, 100, -.126, .004)
    slab('slate', 1432, 572, 133, 142, -.118, .01)
    for side in (-1, 1):
        # The entrance shoes stay at the edges of the illuminated threshold.
        slab('iron', 1323, 572+side*47, 86, 5, -.083, .032)
        slab('deep', 1431, 572+side*67, 151, 15, -.31, .45)
        slab('ice', 1421, 572+side*62, 84, 5, .336, .469)
        slab('slate', 1282, 572+side*86, 5, 73, -.36, 2.48)
        slab('hull', 1319, 572+side*87, 30, 75, -.34, 2.52)
        slab('iron', 1293, 572+side*87, 25, 72, 2.47, 2.61)
        slab('jacket', 1282, 572+side*54, 6, 10, -.25, 2.55)
        slab('deep', 1312, 572+side*54, 16, 11, -.21, 2.44)
        if side < 0:
            slab('sea', 1297, 482, 34, 65, 2.56, 2.695)
            slab('pad', 1291, 496, 19, 34, 2.63, 2.74)
            slab('glaze', 1291, 496, 10, 25, 2.71, 2.788, .09, 'door-lamp')
        name = 'door-left' if side < 0 else 'door-right'
        k.pivot(name, (1295/32, -(572+side*25)/32, 0))
        centre = 572+side*25
        slab('deep', 1295, centre, 11, 48.5, .019, 2.36, .055, name)
        slab('jacket', 1290, centre, 5, 42, .167, 2.113, .067, name)
        slab('ivory', 1291, centre, 7, 45, 2.219, 2.41, .042, name)
        slab('dark', 1294, 572+side*3, 16, 5.86, .014, 2.449, .026, name)

    # Same size and bore as the copy under the tool. A metal tongue
    # fits between the prongs and a spring key seats in the left notch.
    slab('hull', 1338, 666, 64, 81, -.3, 2.51)
    slab('sea', 1326, 667, 88, 85, 2.485, 2.68, .21)
    slab('pad', 1326, 667, 81, 79, 2.626, 2.745, .17)
    with k.placed(at=(1326/32, -667/32, 2.723)):
        run_path(str(Path(__file__).with_name('mill.py')))['fork'](k, copy=True)
        k.drum(.171, .427, n=16, finish='iron', at=(0, .66, .146))
        k.plate(rect(.72, 1.49, .086), .245, at=(0, -.66, -.052), finish='steel')
        k.plate(rect(.62, .46, .06), .232, at=(-1.12,-.223,-.051), finish='brass')
        k.plate(rect(.48, .57, .025), .18, at=(-1.46,-.223,-.048), finish='dark')

    # A flexible bellows seals the open sides of the boarding ramp.
    for side in (-1, 1):
        slab('rubber', 1416, 572+side*94, 177, 42, -1.15, -.17)
        for i in range(5):
            slab('hull', 1376+24*i, 572+side*91, 13, 48, -.42, .67, .12)
        slab('deep', 1432, 572+side*108, 146, 10, .25, .75, .07)
    # A ribbed passenger sill leads into the cooler tram car.
    slab('hull', 1505, 572, 24, 178, -.2, 3.35)
    slab('sea', 1494, 572, 10, 134, -.031, .63)
    slab('steel', 1490, 572, 5, 128, .56, .74)
    for y in (525, 619):
        slab('jacket', 1492, y, 13, 9, .6, 3.38)
    slab('dark', 1492, 572, 12, 118, 2.39, 2.79)
    slab('ice', 1486, 572, 5, 79, 2.48, 2.7)
