"""A family's baggage stopped on the roller lift in the arrival concourse."""

from importlib import import_module

from kit.fittings import boss, footprint, pad, tube

luggage = import_module("residential-gallery.parts.shared")


def build(k):
    with footprint(k, 604, 884, 72, 156):
        # Twin iron channels carry the pull-out bed. Two rollers are still exposed.
        for side in (-1, 1):
            x = side*.989
            pad(k, 'dark', x, 0, -.048, .237, 4.82, .44, .076)
            pad(k, 'brass', x, -.28, .34, .166, 4.16, .114, .038)
            tube(k, 'steel', .054, [(x, -.59, .39), (x, -.59, .97),
                                    (x, -2.02, .97), (x, -2.02, .40)], .144)
        for y in (.896, 1.296, 1.70, 2.104):
            boss(k, 'steel', 0, y, .297, .167, 1.9, 10, (0, 90, 0))
        pad(k, 'wood', 0, -.83, .14, 1.91, 2.998, .32, .06)
        with k.placed(at=(0, 1.21, .434), turn=4):
            luggage.build_colony_trunk(k, 1.60, 1.038, .74, 'oxhide', 'jade')
        with k.placed(at=(.061, 1.17, 1.146), turn=-7):
            luggage.build_suitcase(k, .954, .54, .26, 'ochre', 'madder')
        with k.placed(at=(-.41, -.545, .439), turn=91):
            luggage.build_colony_trunk(k, 1.964, .80, .72, 'trunk', 'cream_case', 1)
        # Rolled bedding and the small case from the same luggage set.
        with k.placed(at=(.421, -.515, .438), turn=90):
            luggage.build_suitcase(k, 1.66, .645, .45, 'indigo', 'wood')
        with k.placed(at=(.43, -.513, .859), turn=90):
            luggage.build_duffel(k, 1.546, .27, 'wool')
        with k.placed(at=(-.04, -1.96, .43), turn=-4):
            luggage.build_suitcase(k, 1.256, .68, .68, 'child_case', 'cream_case')
            # A wooden glider with a blue windscreen. The folded travel rug
            # stays on the large trunk, away from the little plane's wings.
            with k.placed(at=(.04, .013, .667), turn=12):
                k.plate([(-.446,-.048), (-.164,-.094), (.214,-.089), (.432,-.046),
                         (.447,.035), (.244,.084), (-.124,.092), (-.446,.048)],
                        .109, edge=.018, finish='ochre')
                for s in (-1, 1):
                    k.plate([(.228,.01*s), (.064,s*.309), (-.121,s*.298), (-.029,.01*s)],
                            .061, at=(0,0,.064), edge=.011, finish='linen')
                    pad(k, 'madder', -.388, .083*s, .03, .112, .188, .052, .017)
                pad(k, 'madder', -.401, 0, .057, .109, .044, .188, turn=(0,-16,0))
                pad(k, 'jade', .132, 0, .081, .214, .132, .096, .052)
        with k.placed(at=(-.414, -.882, 1.132), turn=-7):
            pad(k, 'indigo', 0, 0, 0, .631, .466, .073, .044)
            pad(k, 'madder', 0, .164, .052, .661, .132, .084, .031)
            for x in (-.194,-.062,.07,.202):
                pad(k, 'wool', x, -.206, .048, .068, .251, .044)
        pad(k, 'wood', 0, -2.344, .18, 2.03, .134, .67, .04)
