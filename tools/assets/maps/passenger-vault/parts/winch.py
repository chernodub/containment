"""One of the service winches used to unship a stasis clamp.

The hoist cable is slack. The cold return has been sealed with a resin plug.
"""

from kit.fittings import boss, footprint, pad, tube


def build(k):
    axle = (0, 90, 0)
    with footprint(k, 642, 984, 126, 58):
        # The spreader sits on the drain's two steel cheeks.
        for y in (-.64, .62):
            pad(k, 'dark', 0, y, -.055, 3.86, .32, .25, .055)
            for x in (-1.71, 1.71):
                boss(k, 'steel', x, y, .20, .09, .09, 6)
        for x in (-1.12, .94):
            pad(k, 'enamel', x, 0, .13, .43, 1.65, .21, .095)
            for s in (-1, 1):
                tube(k, 'petrol', .133, [(x, s*.6, .26), (x, 0, .98)])
            boss(k, 'steel', x, 0, .92, .35, .39, 12, axle)
        boss(k, 'dark', -.10, 0, .92, .18, 3.22, 12, axle)
        # Winch barrel with the line winding off the low side.
        k.drum(.43, 1.72, .19, .092, n=16, turn=axle, at=(-.09, 0, .92),
               finish='brass', wear=.8)
        boss(k, 'hose', -.26, 0, .92, .488, 1.214, 16, axle)
        for i in range(6):
            boss(k, 'steel', -.785 + .193*i, 0, .92, .498, .070, 16, axle)
        tube(k, 'hose', .06, [(.27, -.39, .70), (.30, -.56, .28),
                              (.58, -.20, .25), (.34, .58, .24), (.40, .78, .06)], .17)
        # Right-hand reduction gear, with the disengaged lever lying back.
        pad(k, 'ceramic', 1.49, .03, .14, .69, 1.12, 1.08, .16)
        pad(k, 'petrol', 1.48, .01, 1.19, .39, .85, .09, .06)
        boss(k, 'steel', 1.43, -.19, 1.29, .125, .11)
        tube(k, 'brass', .064, [(1.43, -.19, 1.26), (1.43, .29, 1.56)])
        boss(k, 'rubber', 1.43, .27, 1.55, .082, .32, 8, axle)
        pad(k, 'slate', -1.60, 0, .14, .52, 1.20, .56, .10)
        tube(k, 'frost', .116, [(-1.62, .29, .61), (-1.62, .29, 1.13), (-1.62, -.32, 1.13)], .14)
        boss(k, 'resin', -1.62, -.30, 1.13, .164, .148, 10, (90, 0, 0))
        # The hook has been returned to its keeper, with one turn left
        # slack above the drum. The free jaw points back to the stripped rack.
        tube(k, 'dark', .047, [(-.645, .389, 1.071), (-.594, .175, 1.435),
                               (-.193,-.122,1.468), (.194,-.253,1.413)], .135)
        boss(k, 'brass', .178, -.217, 1.431, .101, .216, 10, axle)
        tube(k, 'brass', .059, [(.157,-.213,1.429), (.467,-.214,1.428),
                                (.542,-.129,1.418), (.537,.124,1.418),
                                (.367,.202,1.418), (.237,.147,1.418)], .092)
        boss(k, 'petrol', .372, .019, 1.317, .087, .228, 8)
        boss(k, 'steel', .372, .019, 1.469, .126, .098, 8)
