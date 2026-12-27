"""The slack safety line has locked the centrifugal brake over the ram pair."""

from kit.fittings import boss, footprint, pad, tube


def build(k):
    with footprint(k, 212, 312, 88, 82):
        # Cantilever brackets leave the governor visible from the west walk.
        pad(k, 'iron', .04, 0, -.067, 2.598, 2.516, .211, .13)
        for x in (-.99, .99):
            pad(k, 'deep', x, -.027, .093, .44, 2.321, .279, .04)
            for y in (-.967, .945):
                tube(k, 'sea', .156, [(x, y, .31), (x, .21, 1.117)])
                boss(k, 'steel', x, y, .373, .111, .117, 6)
            tube(k, 'steel', .16, [(x, -.76, .25), (x, .21, 1.17)])
        # Cast wheel between its flyweights. Two turns remain in the groove.
        with k.placed(at=(0, .106, 1.108), turn=(0, 90, 0)):
            boss(k, 'steel', 0, 0, 0, .198, 2.541, 14)
            k.sheave(.866, .606, .114, n=18, finish='oxide', wear=.66)
            for side in (-1, 1):
                boss(k, 'rope', 0, 0, .064*side, .837, .112, 20)
                k.lathe([(.192, 0), (.563, 0), (.563, .22), (.461, .306),
                         (.272, .306), (.186, .264)], 12, finish='jacket',
                        at=(0, 0, .429*side), turn=(0, 90*(1-side), 0))
                boss(k, 'brass', 0, 0, 1.201*side, .296, .169, 10)
        # Each line enters a separate compression fitting in the ram bed
        # at (226, 407) and (268, 407). Leave the west return walk clear.
        for side, outlet in ((-1, -.9375), (1, .375)):
            tube(k, 'copper', .081, [(1.203*side, .127, 1.152), (1.203*side, -.725, .993),
                                     (outlet, -1.375, .571), (outlet, -1.6875, .314),
                                     (outlet, -1.6875, .113)], .172)
            boss(k, 'iron', outlet, -1.6875, .174, .149, .115, 10)
            boss(k, 'brass', outlet, -1.6875, .238, .129, .105, 6)
        pad(k, 'sea', .06, -.932, .118, 1.817, .582, .524, .106)
        pad(k, 'ochre', .095, -.925, .618, 1.308, .364, .17, .082, turn=8)
        tube(k, 'rope', .086, [(-.08, .831, 1.427), (-.068, 1.045, .476),
                               (.36, 1.117, .271), (.68, .939, .101)], .195)
