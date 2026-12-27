"""A folded scan head at the heel of the test cell. The screen slides into the wall."""

from kit.fittings import boss, footprint, pad, tube


def build(k):
    with footprint(k, 570, 292, 64, 98):
        # The column runs on the outside of the glass, clear of the pane.
        pad(k, 'iron', 0, -.01, -.046, 1.94, 2.935, .177, .215)
        pad(k, 'enamel', 0, .05, .092, 1.758, 2.71, .379, .18)
        for x in (-.68, .68):
            pad(k, 'steel', x, -.146, .425, .13, 2.537, .127)
            pad(k, 'dark', x, -.133, .505, .075, 2.281, .082)
        # A carriage runs between the ways. Its short lead screw is
        # uncovered where the bellows were drawn back to service the head.
        pad(k, 'hull', .10, -.36, .424, .60, 1.72, .106, .09)
        boss(k, 'steel', .10, -.36, .556, .074, 1.86, 10, (90, 0, 0))
        for y in (-1.05, .26):
            pad(k, 'dark', .10, y, .49, .441, .224, .198, .04)
            boss(k, 'brass', .10, y+.105, .56, .112, .123, 10, (90, 0, 0))
        for i in range(5):
            pad(k, 'tread', .10, -.14+i*.074, .471, .53, .048, .218, .022)
        pad(k, 'cold', 0, .881, .386, 1.449, .81, .854, .17)
        boss(k, 'iron', 0, .858, 1.208, .325, 1.528, 16, (0, 90, 0))
        for s in (-1, 1):
            # Two parallel links pivot the emitter over the west rail.
            x = .622*s
            tube(k, 'pearl', .135, [(x, .86, 1.24), (x, .38, 1.67),
                                    (x, -.386, 1.696)], .13)
        boss(k, 'dark', 0, -.395, 1.665, .176, 1.626, 12, (0, 90, 0))
        k.lathe([(0, -.385), (.243, -.385), (.353, -.187), (.512, .135),
                 (.515, .426), (.401, .426), (.303, .301), (0, .301)], 16,
                at=(0, -.419, 1.631), turn=(33, 0, 0), finish='cold', wear=.6)
        with k.placed(at=(0, -.419, 1.631), turn=(33, 0, 0)):
            # The collimator jaws close on a narrow rectangular slit.
            # The two handles turn the stop screws independently.
            boss(k, 'rubber', 0, 0, .318, .365, .121, 20)
            with k.placed(turn=-21):
                pad(k, 'bus', 0, 0, .352, .518, .25, .075, .047)
                pad(k, 'live', 0, 0, .402, .414, .127, .045, .023)
                for s in (-1, 1):
                    k.plate([(-.32, s*.07), (-.18, s*.285), (.18, s*.285),
                             (.32, s*.07)], .106, edge=.01, r=.021,
                            at=(0, 0, .375), finish='iron')
                    pad(k, 'steel', 0, .094*s, .465, .56, .047, .035)
                    boss(k, 'dark', 0, .36*s, .425, .123, .13, 12)
                    boss(k, 'brass', 0, .36*s, .498, .086, .08, 12)
                    pad(k, 'dark', 0, .36*s, .521, .122, .032, .036, turn=17*s)
                    for x in (-.406, .406):
                        boss(k, 'steel', x, .168*s, .427, .041, .047, 8)
        # Lead emerges from the service gland rather than the side of the glass.
        tube(k, 'rubber', .066, [(-.56, .754, .96), (-.811, .321, .91),
                                 (-.825, -.753, .874), (-.457, -1.05, 1.26),
                                 (-.255, -.49, 1.50)], .225)
        pad(k, 'slate', 0, -1.314, .163, 1.192, .453, .459, .121)
        pad(k, 'ochre', 0, -1.31, .579, .604, .156, .105)
