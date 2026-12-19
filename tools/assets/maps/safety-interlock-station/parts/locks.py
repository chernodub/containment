"""Gallery saddle and wet-plant pressure lock. Plan coordinates, heights in metres."""
from kit.shapes import rect


def build(kit):
    kit.finishes['lock-white'] = ('glow', 0xFFFFFF)

    def slab(x, y, w, d, low, high, finish, r=0, group='static'):
        kit.plate(rect(w/32, d/32, r/32), high-low, at=(x/32, -y/32, low),
                  finish=finish, group=group)

    def ram(x, start, end, z, radius, finish):
        kit.pipe([(x/32, -start/32, z), (x/32, -end/32, z)],
                 radius=radius, ends=(None, None), n=10, finish=finish)

    # Gallery lining cut down to its shoes. The stripe folds over each sill.
    slab(654, 1042, 260, 208, -.43, -.095, 'hull')
    slab(654, 1042, 132, 208, -.15, -.014, 'cold')
    for s in (-1, 1):
        def sill(offset, y, w, d, low, high, finish, r=0):
            slab(654+s*offset, y, w, d, low, high, finish, r)

        sill(98, 1042, 64, 208, -.16, .075, 'slate')
        sill(98, 950, 63, 24, .04, .23, 'hull', 2)
        sill(100, 950, 53, 18, .19, .27, 'iron', 2)
        sill(72, 1043, 16, 204, .035, .24, 'cold', 2)
        sill(71, 1044, 8, 201, .205, .29, 'enamel', 1)
        sill(66, 1045, 3, 197, .2, .265, 'steel')
        sill(99, 950, 35, 10, .235, .3, 'pad', 1)
        sill(99, 950, 30, 4, .265, .335, 'steel', 1)
        for offset in (85, 113):
            sill(offset, 950, 5, 8, .26, .328, 'brass', 1)

    # Continuous lane beyond the pressure seal, with polished drainage channels.
    slab(-96, 410, 240, 160, -.46, -.09, 'hull')
    slab(-96, 410, 240, 125, -.16, -.013, 'cold')
    for s, group in ((-1, 'door-left'), (1, 'door-right')):
        def side(x, offset, w, d, low, high, finish, r=0):
            slab(x, 410+s*offset, w, d, low, high, finish, r)

        side(-110, 72, 212, 20, -.23, 2.26 if s < 0 else .39, 'jade')
        side(-110, 63, 210, 7, -.12, .18, 'iron', 1)
        side(-109, 58, 211, 4, -.06, .012, 'steel')
        height = 2.26 if s < 0 else .39
        side(-111, 70, 208, 13, height-.06, height+.07, 'cold', 2)
        side(-111, 69, 206, 6, height+.035, height+.11, 'dark', 1)
        for x in (-48, -154):
            side(x, 69, 72, 3, height+.075, height+.14, 'halogen', 1)

        # Eight-unit leaf envelope. Opposed rubber noses meet at the centre.
        def leaf(x, offset, w, d, low, high, finish, r=0):
            slab(x, 410+s*offset, w, d, low, high, finish, r, group)

        leaf(8, 32, 5, 60, -.08, 2.03, 'dark', 1)
        leaf(8, 2, 7, 4, -.06, 2.07, 'rubber', .8)
        leaf(8, 32, 8, 59, 1.98, 2.1, 'cold', 1)
        leaf(8, 11, 7, 9, 2.06, 2.14, 'enamel', 1)
        for face in (-1, 1):
            leaf(8+face*2.5, 33, 2, 54, .12, 1.94, 'cold', .6)
            leaf(8+face*3.25, 33, 1.5, 55, 1.28, 1.58, 'enamel')
            leaf(8+face*3, 11, 1.49, 6, .54, 1.18, 'pad', .6)
            leaf(8+face*3.75, 11, 1.24, 3, .61, 1.11, 'brass')

        # Split cheeks leave x=3..13 clear under the bridging track cover.
        side(-3, 96, 12, 68, -.3, 2.31, 'hull')
        side(17, 97, 8, 67, -.32, 2.33, 'iron')
        side(7, 133, 31, 12, -.37, 2.36, 'hull')
        side(7, 100, 32, 75, 2.21, 2.43, 'slate', 2)
        side(20, 99, 5, 56, .09, 2.18, 'jade', 1)
        side(22, 100, 2.4, 47, .24, 1.94, 'enamel')
        side(18.5, 69, 8.5, 14, -.13, 2.48, 'cold', 1.5)
        side(22, 68, 2.9, 6, .16, 2.37, 'dark', 1)
        for z in (.32, 1.76):
            side(22, 74, 4, 22, z, z+.19, 'steel', 1)

        # Exposed cylinder, gland and travelling rod between cast end blocks.
        side(5, 101, 19, 65, 2.39, 2.48, 'pad', 2)
        for offset in (75, 128):
            side(5, offset, 16, 9, 2.44, 2.76, 'enamel', 1.5)
        ram(5, 410+s*75, 410+s*105, 2.61, .083, 'steel')
        ram(5, 410+s*99, 410+s*128, 2.61, .147, 'iron')
        ram(5, 410+s*97, 410+s*101, 2.61, .17, 'brass')
        for offset in (94, 119):
            side(18, offset, 8, 6, 2.4, 2.63, 'iron', 1)
        side(18, 106.5, 5, 29, 2.57, 2.7, 'brass', 1.5)

    # Longer southern return, below the cylinder bank.
    slab(7, 580, 33, 64, -.36, 1.86, 'hull')
    slab(8, 580, 31, 62, 1.81, 1.98, 'slate', 2)
    slab(10, 580, 20, 54, 1.94, 2.05, 'jade', 2)
    slab(21, 579, 6, 55, .14, 1.73, 'iron', 1)

    # Cantilevered plant light and the single live signal on the north shoe.
    slab(-17, 354, 10, 26, 1.88, 2.05, 'iron', 1)
    slab(-17, 369, 17, 20, 1.8, 2.1, 'dark', 2)
    slab(-16, 372, 15, 16, 1.76, 2.14, 'halogen', 2)
    slab(12, 341, 22, 16, 2.38, 2.84, 'pad', 2)
    slab(16, 341, 16, 12, 2.6, 2.94, 'lock-white', 2, 'door-lamp')
