"""A pallet tug still locked into the two sockets of the transverse load."""

from kit.fittings import boss, footprint, pad, tube


def build(k):
    with footprint(k, 1024, 240, 72, 82):
        # The wheel hubs face along the cut. The drive is a stepped casting,
        # widest above the axle, with open access to the release at the rear.
        for s in (-1, 1):
            y = s*.992
            for x in (-.556, .514):
                boss(k, 'rubber', x, y, .334, .357, .424, 16, (90, 0, 0))
                boss(k, 'steel', x, y, .334, .201, .462, 10, (90, 0, 0))
                boss(k, 'dark', x, y, .334, .104, .495, 6, (90, 0, 0))
            pad(k, 'iron', -.804, s*.69, .37, 1.286, .258, .22)
            pad(k, 'saffron', -1.156, s*.69, .482, .45, .406, .432, .05)
            boss(k, 'steel', -1.118, s*.69, .953, .102, .159, 8)
        pad(k, 'dark', 0, 0, .246, 1.838, 1.882, .315, .245)
        k.plate([(-.9, -.97), (.654, -.97), (1.072, -.49), (1.072, .49),
                 (.654, .97), (-.9, .97)], .525, r=.10, edge=.059, finish='marine',
                at=(0, 0, .501), wear=.75)
        # Worm gear, lock lever and the socket for a forked tow bar.
        pad(k, 'iron', -.195, 0, 1.00, 1.15, 1.70, .105, .11)
        pad(k, 'saffron', -.27, 0, 1.076, .90, 1.37, .246, .124)
        pad(k, 'dark', -.18, .026, 1.294, .391, 1.19, .095, .105)
        boss(k, 'steel', -.139, .244, 1.371, .133, .505, 12, (0, 90, 0))
        tube(k, 'steel', .052, [(-.127, .214, 1.41), (.011, -.238, 1.615)])
        boss(k, 'red', .012, -.241, 1.603, .091, .456, 10, (0, 90, 0))
        tube(k, 'pearl', .087, [(.653, .49, .968), (.833, .49, 1.216),
                                (.833, -.49, 1.216), (.653, -.49, .968)], .158)
        pad(k, 'rubber', .998, 0, .35, .209, .882, .357, .093)
        pad(k, 'steel', 1.079, 0, .455, .099, .369, .159)
