"""Two torn tram panels, one already disappearing into the living root."""

from importlib import import_module

from kit.fittings import boss, footprint, pad, tube

tendon = import_module("swarm-junction.parts.tissue").tendon


def build(k):
    # The anchor pulls up the exposed channels west of the torn seat rail.
    with footprint(k, 778, 344, 74, 46):
        pad(k, 'iron', 0, .02, -.062, 2.242, 1.356, .269, .17)
        tendon(k, [(-.997, .14, .114, .219), (-.711, .16, .491, .54),
                   (-.218, .064, .763, .64), (.492, -.055, .719, .606),
                   (1.061, -.161, .697, .476), (1.669, -.284, .501, .174)],
               'muscle', flat=.83)
        for i in range(4):
            x = -.914+i*.462
            height = (1.08, 1.301, 1.364, 1.187)[i]
            tendon(k, [(x, -.636, .166, .089), (x+.06, -.548, height*.71, .221),
                       (x+.174, -.19, height, .211), (x+.263, .277, height*.957, .167),
                       (x+.478, .553, .295, .096)], 'rind', sides=9)
            tendon(k, [(x+.058, -.615, height*.5, .046),
                       (x+.149, -.442, height*.96, .081),
                       (x+.205, -.12, height+.105, .078),
                       (x+.251, .28, height, .032)], 'bone' if i != 2 else 'resin', group='membrane', sides=8)
        tendon(k, [(-.694, -.48, .223, .058), (-.273, -.596, .694, .091),
                   (.338, -.536, .629, .107), (.879, -.52, .326, .048)],
               'sap', group='outer-vein', sides=8)
    # The matching door on the apron is still recognizable. Pull handles
    # are on the inside. A tendon runs through the broken lower window.
    with footprint(k, 332, 590, 86, 66):
        pad(k, 'hull', .026, 0, -.048, 2.545, 1.956, .456, .145)
        pad(k, 'teal', .031, 0, .354, 2.56, 1.886, .313, .118)
        for s in (-1, 1):
            x = .58*s
            pad(k, 'ivory', x, -.003, .63, 1.099, 1.734, .13, .078)
            pad(k, 'rubber', x, .244, .731, .765, .89, .087, .13)
            pad(k, 'slate', x, .244, .796, .66, .778, .069, .11)
            tube(k, 'brass', .05, [(x-.224, -.544, .693), (x-.224, -.544, .91),
                                   (x+.224, -.544, .91), (x+.224, -.544, .693)], .073)
        tendon(k, [(.951, .57, .716, .096), (.605, .339, .932, .24),
                   (.44, -.285, 1.018, .206), (.827, -.839, .563, .213),
                   (1.09, -1.25, .398, .067)], 'rind', sides=10)
        tendon(k, [(.86, .538, .849, .037), (.597, .326, 1.129, .056),
                   (.468, -.239, 1.179, .07), (.778, -.83, .665, .029)], 'resin', group='membrane', sides=8)
        boss(k, 'dark', -1.155, -.851, .709, .079, .121, 6)
