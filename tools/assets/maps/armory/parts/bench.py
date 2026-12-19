"""Stepped cartridge feed, hand press and a single filled magazine."""

from kit.shapes import rect, round_bar


def build(kit):
    # Local Y zero is the far-side clearance line. The low toe continues
    # beneath the whole bench, including the exposed end of the feed.
    with kit.placed(at=(916/32, -294/32, 0)):
        def slab(mat, x, y, z, w, d, h, radius=.04):
            kit.plate(rect(w, d, radius), h, at=(x, y, z), finish=mat,
                      edge=min(.025, h*.22, radius*.48), wear=.65)

        slab('hull', 0, -2, -.04, 76/32, 212/32, .16, .11)
        slab('slate', 0, .62, .09, 2.26, 1.33, .09, .08)
        slab('gunmetal', 0, -2.63, .075, 2.14, 5.13, .29, .13)
        slab('dark', 0, -2.65, .32, 2.32, 5.24, .12, .09)
        slab('pearl', 0, -2.65625, .41, 76/32, 170/32, .09, .075)

        # The recessed pickup steps up onto the worktop at the north edge.
        for y, z, length, count in ((.66, .18, 1.16, 5), (-.81, .5, 1.52, 7)):
            slab('pad', -.23, y, z-.025, 1.06, length, .065)
            for x in (-.72, .26):
                slab('dark', x, y, z+.012, .115, length+.05, .103, .025)
            for i in range(count):
                _round(kit, -.62, y + (i-(count-1)/2)*.204, z+.05)

        # C-frame opens south so the bright piston remains visible under the die.
        slab('hull', -.07, -2.25, .47, 1.69, 1.32, .107, .11)
        for x in (-.75, .61):
            for y in (-1.76, -2.74):
                kit.drum(.076, .075, n=6, at=(x, y, .592), finish='steel')
        slab('slate', -.21, -1.92, .546, .78, .43, .43, .08)
        slab('gunmetal', -.21, -2.33, .55, .65, .8, .095)
        slab('armour', -.21, -2.155, .877, .62, .86, .153, .07)
        kit.drum(.183, .122, n=12, at=(-.21, -2.46, .855), finish='dark')
        kit.drum(.107, .23, n=12, at=(-.21, -2.46, .73), finish='steel')
        for x in (-.403, -.017):
            slab('steel', x, -2.555, .617, .142, .41, .106, .027)

        kit.drum(.145, .68, n=12, at=(.433, -1.99, .808),
                 turn=(0, 90, 0), finish='dark')
        kit.sweep(round_bar(.058), [(.69, -1.99, .81), (.94, -2.42, .84),
                  (.94, -3.72, .925)], bend=.085, finish='steel')
        kit.drum(.111, .61, n=12, at=(.94, -3.65, .92),
                 turn=(86, 0, 0), finish='rubber')

        slab('rubber', -.21, -3.97, .472, 1.13, 1.48, .102, .09)
        for x in (-.72, .30):
            slab('slate', x, -3.99, .537, .16, 1.15, .16)
        slab('gunmetal', -.21, -4.01, .548, .89, 1.21, .229, .065)
        slab('shoe', -.21, -4.6, .535, 1.01, .246, .278, .055)
        _round(kit, -.60, -3.39, .724)
        for x in (-.594, .174):
            slab('dark', x, -3.46, .666, .106, .32, .148, .023)


def _round(kit, x, y, z):
    kit.lathe([(0, 0), (.079, 0), (.079, .052), (.06, .052),
               (.06, .084), (.077, .084), (.075, .472), (.052, .53),
               (.052, .61), (.042, .69), (.015, .77), (0, .78)],
              sides=10, at=(x, y, z), turn=(0, 90, 0), finish='brass')
