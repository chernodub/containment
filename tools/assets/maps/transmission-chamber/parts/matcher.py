"""Folded rectangular guide with three tuning stubs for the keel transmitter."""

from kit.fittings import boss, footprint, pad, tube


def indicator(k):
    # The pickup is clamped onto the west stub. Four degrees of travel
    # per degree on the handwheel puts the green sector at +40 degrees.
    with k.placed(at=(-.688, .081, 0)):
        boss(k, 'brass', .081, .013, 1.641, .177, .156, 12)
        k.lathe([(0, 1.654), (.298, 1.654), (.431, 1.741), (.431, 1.865),
                 (.396, 1.913), (.364, 1.913), (.364, 1.763), (0, 1.763)],
                sides=32, r=.01, finish='steel')
        boss(k, 'pad', 0, 0, 1.762, .381, .051, 32)
        # Recess the pointer and the printed arc under a single crystal.
        boss(k, 'crystal', 0, 0, 1.889, .379, .025, 32)
        with k.placed(at=(0, -.048, 0)):
            for a in (-64, -48, -32, -16, 0, 16, 64, 80):
                with k.placed(turn=-a):
                    pad(k, 'scale', 0, .307, 1.771, .024, .077 if a % 32 else .102, .028)
            k.lathe([(.212, 1.769), (.356, 1.769), (.356, 1.806), (.212, 1.806)],
                    sides=5, arc=24, turn=38, r=0, finish='lock')
            k.pivot('bearing-needle', (0, 0, 1.821))
            k.plate([(-.029, -.104), (.029, -.104), (.037, .081), (.013, .323),
                     (-.013, .323), (-.037, .081)], .035, at=(0, 0, 1.821),
                    r=0, edge=.005, finish='pointer', group='bearing-needle')
            boss(k, 'brass', 0, 0, 1.822, .069, .084, 12)
            boss(k, 'dark', 0, 0, 1.851, .035, .034, 8)


def build(k):
    with footprint(k, 636, 716, 116, 54):
        # Waveguide comes up through the deck, turns through two flanges
        # and returns to a second feed-through. The tuning posts are exposed.
        for s in (-1, 1):
            x = s*1.374
            pad(k, 'slate', x, 0, -.086, .82, 1.603, .268, .102)
            pad(k, 'iron', x, 0, .138, .62, 1.30, .218, .04)
            pad(k, 'pearl', x, .048, .307, .542, 1.0, .749, .076)
            for y in (-.623, .623):
                boss(k, 'steel', x, y, .358, .087, .108, 6)
        k.plate([(-1.645, -.442), (1.645, -.442), (1.645, .428),
                 (1.469, .615), (-1.469, .615), (-1.645, .428)],
                .532, finish='brass', r=.046, edge=.036, at=(0, 0, .791), wear=.82)
        for x in (-1.036, 1.036):
            pad(k, 'dark', x, .071, .736, .148, 1.188, .670, .036)
            for y in (-.401, .528):
                pad(k, 'steel', x, y, 1.38, .235, .153, .087)
        pad(k, 'enamel', 0, .094, 1.28, 1.794, .764, .152, .06)
        for x in (-.58, 0, .58):
            boss(k, 'rubber', x, .094, 1.446, .225, .123, 12)
            boss(k, 'pearl', x, .094, 1.538, .179, .151, 12)
            boss(k, 'steel', x, .094, 1.616, .093, .10, 6)
        indicator(k)
        # The watch left a folding spanner on the live post. The grip
        # bridges the cold post and the driver bears into the middle nut.
        boss(k, 'brass', 0, .094, 1.683, .124, .135, 8)
        pad(k, 'steel', .279, -.063, 1.707, .83, .123, .088, .048, turn=-29)
        boss(k, 'dark', .597, -.239, 1.829, .092, .186, 12)
        boss(k, 'brass', .597, -.239, 1.938, .081, .101, 10)
        # Milled heat sinks on the two elbows. The brass core is unbroken.
        for s in (-1, 1):
            for i in range(4):
                pad(k, 'brass', s*1.352, i*.17-.203, 1.281, .399, .074, .146)
        # Folded protective rail and the socket for a calibration probe.
        tube(k, 'cold', .064, [(-1.308, -.462, .521), (-1.308, -.748, .869),
                              (1.308, -.748, .869), (1.308, -.462, .521)], .104)
        pad(k, 'dark', 0, -.502, .90, .529, .203, .302, .054)
        # Two insulated feeds hang from the waveguide in different loops.
        # Both lock into the ceramic feet behind the guard rail.
        for side, jacket in [(-1, 'enamel'), (1, 'rubber')]:
            x = .672*side
            boss(k, 'dark', x, -.247, .751, .13, .157, 8)
            boss(k, 'brass', side*1.229, -.402, .533, .123, .234, 10, (90, 0, 0))
            tube(k, jacket, .073, [(x, -.247, .748), (x, -.247, .541),
                                   (x*.677, -.41, .32 if side == 1 else .185),
                                   (side*.943, -.574, .234), (side*1.229, -.568, .423),
                                   (side*1.229, -.475, .53)], .152)
        boss(k, 'sodium', 0, -.606, 1.044, .079, .066, 10, (90, 0, 0))
