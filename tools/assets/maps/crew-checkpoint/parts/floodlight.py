"""Portable search head swung back across the watch post's blind corner."""

from kit.fittings import boss, footprint, pad, tube


def build(k):
    with footprint(k, 216, 470, 64, 108):
        # The battery box doubles as ballast. One short cable to the head,
        # the long supply lead rolls out beside the watch's two shields.
        pad(k, 'rubber', 0, -.07, -.057, 1.84, 3.14, .23, .153)
        pad(k, 'gunmetal', 0, .07, .12, 1.578, 2.98, .30, .11)
        pad(k, 'ochre', 0, -.85, .356, 1.42, 1.18, .445, .13)
        pad(k, 'slate', 0, -.85, .752, 1.27, .88, .127, .10)
        for side in (-1, 1):
            x = side*.485
            pad(k, 'steel', x, -.85, .65, .108, 1.214, .262)
            boss(k, 'dark', x, -1.256, .917, .091, .105, 6)
        tube(k, 'rubber', .053, [(-.485, -1.254, .936), (-.882, -1.33, .77),
                                 (-.938, -.16, .463), (-.57, .528, .541)], .208)
        # Swivel spindle and the two cast cheeks of the yoke.
        boss(k, 'steel', 0, .592, .445, .632, .18, 16)
        with k.placed(at=(0, .592, 0), turn=-56):
            pad(k, 'ochre', 0, 0, .455, 1.54, .416, .22, .06)
            for s in (-1, 1):
                pad(k, 'ochre', s*.686, .025, .591, .147, .382, .786, .071)
                boss(k, 'dark', s*.62, 0, 1.208, .18, .416, 10, (0, 90, 0))
            # Tip the reflector towards the opening on the west wall.
            with k.placed(at=(0, .03, 1.202), turn=(71, 0, 0)):
                k.lathe([(0, -.592), (.41, -.592), (.53, -.424), (.536, .18),
                         (.592, .36), (.596, .51), (.496, .51), (.42, .306),
                         (0, .306)], 16, finish='armour', wear=.75)
                boss(k, 'gunmetal', 0, 0, -.591, .287, .141, 12)
                boss(k, 'halogen', 0, 0, .359, .484, .137, 16)
                for x in (-.26, 0, .26):
                    pad(k, 'steel', x, 0, .469, .042, 1.08, .069)
