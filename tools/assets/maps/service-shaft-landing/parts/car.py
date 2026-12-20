"""South-facing freight cage. Plan in game units, elevations in metres."""

from kit.shapes import box_tube, outline, rect


def point(x, y, z):
    return x / 32, -y / 32, z


def build(k):
    def slab(finish, x, y, width, depth, bottom, top, radius=.022, group='static'):
        k.plate(rect(width / 32, depth / 32, radius), top - bottom,
                at=point(x, y, bottom), finish=finish, group=group)

    # Recessed bed and replaceable threshold. The dark perimeter remains visible
    # beneath the kick plates, and the guide channel sits flush with the tread.
    slab('dark', 898, 453.5, 129, 139, -.19, -.035, .08)
    slab('pad', 898, 450, 122, 130, -.06, -.012)
    slab('hull', 898, 452, 107, 120, -.04, .008, .09)
    slab('ivory', 898, 518, 130, 11, -.09, .022, .04)
    slab('dark', 898, 520, 129.5, 5, -.018, .035)

    slab('hull', 898, 389, 120, 9, -.07, 2.29)
    slab('deep', 898, 394, 110, 4, -.04, .24)
    for x in range(858, 939, 16):
        slab('dark', x, 394, 4, 4.5, .19, 2.24)
    slab('sea', 898, 390, 122, 12, 2.18, 2.38, .05)

    for side, group in ((-1, 'door-left'), (1, 'door-right')):
        x = 898 + side * 58
        # The shoes run just south of the guide face at y379.
        slab('sea', x, 390, 13, 12, -.12, 2.41, .05)
        for z in (.12, 1.92):
            slab('iron', x, 383, 11, 5, z, z + .34)
            slab('rubber', x, 380.5, 9, 2.2, z + .035, z + .305)

        # Low sides leave two open windows either side of the load post.
        slab('hull', x, 449, 8, 118, -.08, .84)
        slab('deep', x, 448, 11, 116, -.06, .20)
        for y in (408, 424, 440, 482):
            slab('dark', x - side * 4, y, 4, 5, .15, .89)
        slab('sea', x, 448, 10, 114, .80, .96)
        slab('deep', x, 448, 9, 116, 2.17, 2.34)
        slab('sea', x, 464, 12, 16, -.11, 2.39, .05)
        slab('iron', x, 464, 13, 19, 2.09, 2.31)
        slab('sea', 898 + side * 55.5, 506, 19, 18, -.10, 2.47, .07)
        slab('deep', 898 + side * 55, 515, 16, 4, .005, 2.37)
        slab('steel', 898 + side * 48, 515, 3, 5, -.015, 2.39)

        # Both leaves scale about the meeting line. Keep the end of each
        # horizontal tie inside the last upright even at full extension.
        k.pivot(group, point(898, 520, 0))
        for offset in (2, 12.5, 23, 33.5, 44):
            slab('steel', 898 + side * offset, 520, 3, 3.6, .015, 2.36,
                 group=group)
        for z in (.15, 1.05, 2.13):
            slab('iron', 898 + side * 23, 521.8, 43, 2, z, z + .085,
                 group=group)

    # Extrude the lintel section west to east. Its sloping south face catches
    # light above a continuous recessed work lamp.
    section = outline([(-5/32, 2.32), (7/32, 2.32), (7/32, 2.52),
                       (-2/32, 2.52), (-5/32, 2.40)], .018)
    k.plate(section, 130/32, at=point(833, 518, 0), turn=(90, 0, 90), finish='ivory')
    slab('dark', 898, 522, 84, 3, 2.375, 2.435)
    slab('ice', 898, 523, 78, 1.8, 2.39, 2.448)

    # Flanged crosshead and diagonal equaliser. Each fall seats 60 mm
    # into its own ferrule, with a dark shoulder around the brass rope.
    slab('iron', 898, 464, 124, 7, 2.22, 2.42)
    slab('sea', 898, 464, 126, 13, 2.37, 2.45, .05)
    k.sweep(box_tube(.34, .18), [point(874, 427.6, 2.385), point(922, 480.4, 2.385)],
            finish='deep')
    for x,y in ((878, 432), (918, 476)):
        k.drum(.204, .10, n=12, at=point(x, y, 2.45), finish='ivory')
        k.drum(.118, .08, n=12, at=point(x, y, 2.51), finish='dark')
