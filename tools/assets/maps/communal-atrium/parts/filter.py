"""The north return feeds the tree. The brood has spliced into the open basket."""

from kit.fittings import boss, footprint, pad, tube


def build(k):
    with footprint(k, 464, 332, 102, 52):
        # The maintenance sill sits astride the lifted grate.
        pad(k, 'curb', 0, .03, -.067, 3.14, 1.53, .32, .20)
        pad(k, 'travertine', 0, .06, .20, 3.05, 1.38, .26, .18)
        # One sealed strainer with a large gilded butterfly nut, one exposed basket.
        for x in (-.72, .72):
            k.lathe([(0, .407), (.545, .407), (.613, .53), (.56, .73),
                     (.54, 1.02), (.60, 1.09), (.60, 1.19), (.456, 1.19),
                     (.446, .73), (0, .73)], 16, at=(x, .09, 0), finish='brass', wear=.77)
            boss(k, 'canal_tile', x, .09, .83, .484, .28, 16)
            # The intact elbow draws below the waterline at -.74. Its
            # neighbour feeds through the service wall behind the grille.
            drop = -1.36 if x < 0 else -.90
            tube(k, 'dark', .114, [(x, -.29, .72), (x, -.62, .72),
                                   (x, drop, .48), (x, drop, -.98)], .163)
            boss(k, 'brass', x, -.485, .72, .165, .165, 12, (90, 0, 0))
            boss(k, 'steel', x, drop, .16, .139, .114, 10)
            if x < 0:
                boss(k, 'brass', x, drop, -.69, .183, .23, 12)
        k.dished(.52, .177, .084, n=16, at=(-.72, .09, 1.12), finish='ceramic', wear=.4)
        with k.placed(at=(-.72, .09, 1.287), turn=-30):
            boss(k, 'dark', 0, 0, .029, .171, .134, 12)
            boss(k, 'brass', 0, 0, .108, .112, .135, 8)
            boss(k, 'steel', 0, 0, .178, .062, .046, 6)
            for s in (-1, 1):
                k.plate([(s*.067, -.053), (s*.286, -.136), (s*.359, -.076),
                         (s*.339, .095), (s*.22, .10), (s*.067, .055)], .106,
                        edge=.012, r=.033, at=(0, 0, .061), finish='brass', wear=.8)
        for i in range(-2, 3):
            pad(k, 'steel', .72+i*.151, .09, .926, .047, .92, .109, .014)
        # Follow the broken grille down to the existing graft at station
        # .69 in floor_and_canals.py (507.878, 432.244 on the plan).
        tube(k, 'resin', .114, [(.61, .22, .93), (.77, .35, 1.34), (1.11, .13, 1.4),
                                (1.22, -.46, 1.28), (1.13, -.81, .80),
                                (1.34, -1.33, .38), (1.30, -1.81, -.12),
                                (.99, -2.04, -.276), (.48, -1.93, -.28),
                                (.16, -2.12, -.323), (-.223, -2.32, -.412)], .20)
        tube(k, 'resin', .068, [(.38, -.02, .99), (.50, -.14, 1.27),
                               (1.19, -.19, 1.34)], .16)
        for y in (-.23, -.35):
            boss(k, 'brass', 1.186, y, 1.308, .143, .049, 10, (87, 0, 0))
        for x in (.57, .70, .83):
            boss(k, 'resin', x, -1.93-.21*(x-.48), -.28, .136, .068, 9, (0, 90, -12))
