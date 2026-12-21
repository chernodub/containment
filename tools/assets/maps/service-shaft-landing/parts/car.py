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
    slab('dark', 898, 515, 129.5, 10, -.018, .035)
    for y in (512, 515, 518):
        # The gate shoes burnish the middle of each runner.
        slab('iron', 898, y, 129, 1.5, .012, .037, .013)
        slab('steel', 898, y, 94, 1.25, .02, .047, .01)
        slab('dark', 898, y, 129, 2.4, 2.285, 2.39, .012)

    # A replacement drive on a captive skid against the west wall. The
    # coupling faces the gates. Leave the eastern half and apron for boarding.
    slab('pad', 871, 432, 43, 62, -.02, .085, .07)
    slab('iron', 871, 432, 41, 60, .06, .16, .055)
    with k.placed(at=point(871, 431, .76), turn=(90, 0, 0)):
        k.drum(.49, 1.34, n=20, finish='hot')
        k.drum(.515, .24, n=20, at=(0, 0, -.62), finish='oxide')
        k.drum(.535, .14, n=20, at=(0, 0, .66), finish='steel')
        k.drum(.40, .12, n=16, at=(0, 0, .76), finish='deep')
        k.drum(.28, .15, n=16, at=(0, 0, .85), finish='brass')
        k.drum(.162, .13, n=8, at=(0, 0, .92), finish='pad')
    for y in (419, 443):
        slab('deep', 871, y, 39, 9, .13, .39)
        # Webbing wraps up both cheeks from the saddle to the crown.
        with k.placed(at=point(871, y, .76), turn=(90, 0, 0)):
            k.lathe([(.46, -.075), (.535, -.075), (.535, .075), (.46, .075)],
                    sides=20, arc=180, r=0, finish='ivory')
        for x in (855, 887):
            slab('ivory', x, y, 2.25, 4.1, .32, .78, .012)
            slab('dark', x, y, 4, 6, .35, .50)
        slab('iron', 871, y, 9, 6, 1.23, 1.33)
        slab('pad', 871, y, 5, 3, 1.31, 1.355)

    # The lift has pitched a wheel over each lip often enough to leave
    # a bright pair of notches where the turning tracks meet the runners.
    for x in (877,919):
        slab('steel', x, 521.68, 10, 2.85, -.006, .037, .025)
        slab('iron', x+2.6, 522, 1.25, 2.8, .017, .047, .01)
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
        slab('sea', 898 + side * 55.5, 501, 19, 16, -.10, 2.47, .07)
        slab('deep', 898 + side * 55, 508, 16, 4, .005, 2.37)
        slab('steel', 898 + side * 48, 508, 3, 4.5, -.015, 2.39)

        # Headstock bears on the stiles behind the innermost track.
        slab('deep', 898 + side * 55, 509, 18, 12, 2.365, 2.495, .03)

        # Three rigid gates on parallel tracks. Each origin marks the pickup
        # stop for the preceding gate. Allow a full unit between uprights
        # in adjacent tracks, including when all three occupy one pocket.
        for index, y in enumerate((518, 515, 512)):
            name = group if not index else f'{group}-{index}'
            stop = 898 + side * 15.25 * index
            k.pivot(name, point(stop, y, 0))
            for offset in (1.7, 14.85):
                center = stop + side * offset
                slab('steel', center, y, 2.5, 2, .039, 2.314, .016, name)
                slab('dark', center, y, 3, 2.46, .029, .126, .012, name)
            for z in (.17, 1.05, 2.13):
                slab('iron', stop + side * 8.275, y, 14.26, 1.66,
                     z, z + .089, .014, name)
            slab('dark', stop + side * 8.275, y, 15.84, 2.22, 2.21, 2.296, .012, name)

    # Extrude the lintel section west to east. Its sloping south face catches
    # light above a continuous recessed work lamp.
    section = outline([(-5/32, 2.32), (7/32, 2.32), (7/32, 2.52),
                       (-2/32, 2.52), (-5/32, 2.40)], .018)
    k.plate(section, 130/32, at=point(833, 518, 0), turn=(90, 0, 90), finish='ivory')
    slab('dark', 898, 522, 84, 3, 2.375, 2.435)
    slab('warm', 898, 523, 78, 1.8, 2.39, 2.448)

    # Flanged crosshead and diagonal equaliser. Each fall seats 60 mm
    # into its own ferrule, with a dark shoulder around the brass rope.
    slab('iron', 898, 464, 124, 7, 2.22, 2.42)
    slab('sea', 898, 464, 126, 13, 2.37, 2.45, .05)
    k.sweep(box_tube(.34, .18), [point(874, 432, 2.385), point(922, 480, 2.385)],
            finish='deep')
    for x,y in ((878, 436), (918, 476)):
        k.drum(.204, .10, n=12, at=point(x, y, 2.45), finish='ivory')
        k.drum(.118, .08, n=12, at=point(x, y, 2.51), finish='dark')
