"""Stepped cartridge feed, hand press and an interrupted magazine change."""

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
                station = y + (i-(count-1)/2)*.204
                kit.drum(.076, 1.04, n=10, at=(-.23, station, z+.028),
                         turn=(0, 90, 0), finish='steel')
            # Separate loading clips travel on the rollers. The unfinished
            # second clip is short of the end stop, with its jaws still open.
            cy = y + (.19 if z < .3 else .235)
            slab('slate', -.23, cy, z+.073, .872, .703, .074)
            for column, rounds in ((-.413, 5), (-.047, 5 if z < .3 else 2)):
                slab('hull', column, cy, z+.125, .327, .669, .053)
                for j in range(rounds):
                    _round(kit, column-.144, cy+.247-j*.123, z+.202)
            for x in (-.612, .152):
                slab('brass', x, cy, z+.123, .062, .771, .089, .013)

        # Chain guard climbs the step alongside the two roller beds.
        slab('hull', .57, .61, .15, .55, 1.31, .135)
        slab('ochre', .53, .58, .26, .38, 1.17, .08)
        slab('gunmetal', .54, -.1, .155, .46, .45, .49)
        slab('dark', .55, -.95, .47, .54, 1.92, .17)
        slab('shoe', .54, -.74, .61, .41, 1.56, .12, .09)
        for y in (-.18, -1.28):
            kit.drum(.144, .08, n=12, at=(.54, y, .735), finish='dark')
            kit.drum(.075, .07, n=6, at=(.54, y, .783), finish='steel')
        for y in (-.55, -.74, -.93):
            slab('hull', .54, y, .708, .28, .083, .046, .02)
        for x in (-.72, .26):
            kit.sweep(round_bar(.054), [(x, .41, .244), (x, .23, .244),
                      (x, -.14, .57), (x, -.43, .57)], bend=.08, finish='steel')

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
        kit.sweep(round_bar(.041), [(.69, -1.99, .81), (.94, -2.42, .84),
                  (.94, -3.72, .925)], bend=.085, finish='steel')
        kit.drum(.076, .392, n=12, at=(.94, -3.632, .92),
                 turn=(86, 0, 0), finish='rubber')

        # Eccentric drive and the last round captive between sliding jaws.
        kit.drum(.21, .22, n=14, at=(.55, -1.99, .808),
                 turn=(0, 90, 0), finish='ochre')
        kit.drum(.225, .15, n=16, at=(-.21, -2.29, .95), finish='dark')
        kit.drum(.153, .11, n=12, at=(-.21, -2.29, .985), finish='steel')
        kit.drum(.085, .065, n=6, at=(-.21, -2.29, 1.0175), finish='blued')
        slab('blued', -.21, -2.814, .543, 1.07, .21, .11)
        slab('steel', -.21, -2.803, .635, .47, .156, .067)
        _round(kit, -.354, -2.81, .731)
        for x in (-.447, .035):
            slab('ochre', x, -2.803, .62, .188, .28, .18)
            slab('steel', x, -2.82, .768, .128, .19, .062, .025)
        kit.drum(.055, .618, n=10, at=(.415, -2.81, .715),
                 turn=(0, 90, 0), finish='steel')

        # Shielded task light on the left cheek, facing the fixture.
        slab('dark', -.96, -2.03, .47, .31, .57, .19)
        kit.sweep(round_bar(.052), [(-.98, -1.9, .608), (-.98, -1.9, .98),
                  (-.98, -2.51, .98)], bend=.085, finish='steel')
        slab('gunmetal', -.96, -2.61, .848, .35, .59, .19, .075)
        slab('warm', -.87, -2.67, .81, .235, .54, .146)
        slab('enamel', -.966, -2.585, .972, .316, .515, .072)

        # Open clamshell. One tool remains in the lid opposite an empty recess.
        slab('rubber', 0, -4.084, .47, 2.19, 2.13, .075, .12)
        slab('ochre', -.325, -4.05, .517, 1.36, 1.86, .13, .12)
        slab('pad', -.325, -4.05, .615, 1.21, 1.7, .067, .092)
        slab('gunmetal', -.325, -4.04, .646, .96, 1.41, .12, .065)
        slab('shoe', -.325, -4.65, .638, 1.05, .246, .178, .055)
        slab('blued', -.325, -3.878, .743, .83, 1, .055)
        for x, count in ((-.51, 6), (-.14, 3)):
            slab('felt', x, -3.858, .777, .333, .922, .041)
            for i in range(count):
                _round(kit, x-.147, -3.51-i*.125, .843)
        for x in (-.758, .108):
            slab('steel', x, -3.86, .735, .094, 1.058, .143, .024)
        slab('dark', -.14, -4.31, .783, .316, .086, .055, .02)

        slab('ochre', .729, -4.05, .517, .64, 1.83, .105, .09)
        slab('canvas', .729, -4.05, .6, .538, 1.68, .067, .075)
        for y in (-3.48, -4.62):
            kit.drum(.085, .302, n=10, at=(.382, y, .637),
                     turn=(90, 0, 0), finish='steel')
        for x in (.606, .838):
            slab('pad', x, -4.12, .64, .177, 1.32, .055, .06)
            slab('pad', x, -4.45, .645, .208, .54, .062)
        kit.drum(.036, .58, n=10, at=(.606, -4.028, .715),
                 turn=(90, 0, 0), finish='steel')
        kit.drum(.077, .313, n=10, at=(.606, -4.425, .741),
                 turn=(90, 0, 0), finish='hide')
        for x in (-.763, .113):
            slab('steel', x, -4.954, .55, .176, .19, .142)
        slab('hull', -.325, -5.083, .504, .59, .152, .116)


def _round(kit, x, y, z):
    kit.lathe([(0, 0), (.046, 0), (.046, .026), (.038, .034),
               (.042, .047), (.041, .174), (.027, .203), (.026, .243),
               (.008, .29), (0, .292)], r=0, sides=8,
              at=(x, y, z), turn=(0, 90, 0), finish='brass')
