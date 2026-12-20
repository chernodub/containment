"""Reactor pressure lock and the near sector of the cooling ring. MIT."""
from math import cos, sin

from kit.shapes import outline


def build(k):
    # Plan units in x/y, metres in elevation.
    def block(x, y, w, d, low, high, finish, radius=0, group='static'):
        a, b = w / 64, d / 64
        rim = outline([(-a, -b), (a, -b), (a, b), (-a, b)],
                      r=radius / 32, steps=2)
        k.plate(rim, high - low, at=(x / 32, -y / 32, low),
                finish=finish, group=group)

    block(850, -61, 245, 194, -.49, -.09, 'hull')
    block(850, -75, 241, 161, -.14, -.064, 'apron')
    block(850, -72, 107, 166, -.09, 0, 'deck')

    # The blade passes through y 17..28 with a recessed runner beneath it.
    block(850, 21, 112, 22, -.16, -.057, 'slate')

    # Concentric service track set into the floor beyond the straight rails.
    def sector(inner, outer, top, finish):
        angles = [i * .035 for i in range(-13, 14)]
        rim = [(r * sin(t) / 32, -r * cos(t) / 32)
               for r, arc in ((outer, angles), (inner, reversed(angles)))
               for t in arc]
        k.plate(rim, top + .06, at=(850 / 32, 240 / 32, -.06), finish=finish)

    sector(105, 146, .013, 'shell')
    sector(109, 142, .026, 'edge')
    sector(115, 136, .039, 'slate')

    for sign, leaf in ((-1, 'door-left'), (1, 'door-right')):
        def side(offset, *args):
            block(850 + sign * offset, *args)

        side(49, -46, 8, 116, -.07, .012, 'iron')
        side(48, -46, 3, 115, -.03, .024, 'steel')

        # Staggered meeting lips interlock without a shared face.
        side(30, 22, 58, 5, -.035, 2.4, 'dark', 0, leaf)
        side(1.42, 22 + sign * 1.22, 3.16, 2.16, -.02, 2.38, 'steel', 0, leaf)
        side(30, 24.7, 53, 2, .08, 2.33, 'iron', 0, leaf)
        side(29, 25.8, 43, 1.5, .31, 2.13, 'porcelain', 0, leaf)
        side(6, 26, 3, 2.4, .035, 2.37, 'steel', 0, leaf)
        side(31, 19.3, 50, 2, .14, 2.29, 'slate', 0, leaf)

        # Empty pocket from y17 to 28, extending to offset 119.
        side(89.5, 22, 67, 19, -.32, -.07, 'dark')
        side(89, 13, 66, 8, -.19, 2.51, 'iron')
        side(89, 30, 66, 4, -.16, 2.49, 'ivory')
        side(121, 22, 4, 17, -.22, 2.54, 'slate')
        side(89.5, 21, 67, 21, 2.44, 2.58, 'shell', 3)
        side(90, 20, 54, 18, 2.53, 2.68, 'ivory', 6)
        for x in (63, 115):
            side(x, 8, 12, 16, -.31, 2.55, 'hull', 2)
            side(x, 7, 14, 17, -.25, .29, 'steel', 2)
            side(x, 14, 13, 24, 2.47, 2.72, 'iron', 3)
            side(x, 17, 9, 21, 2.66, 2.77, 'steel', 3)

        # The fixed clamps sit outside the swept width of the moving lip.
        side(89, 32, 54, 2.4, .13, 2.22, 'shell', 1)
        side(89, 33, 47, 2, .28, 2.106, 'edge', 1)
        side(89, 34, 39, 2, .37, 1.994, 'porcelain', 1)
        side(62, 33, 7, 4, .08, 2.48, 'iron', 1)
        side(62, 35, 3, 2, .45, 2.095, 'field')
        for z in (.15, 2.16):
            side(92, 33, 52, 4, z, z+.12, 'steel')
        side(36, 26.25, 12, 1.8, .71, 1.71, 'shell', .8, leaf)
        side(36, 26.95, 8, 1.6, .82, 1.59, 'steel', .8, leaf)

        # Shield spine and return manifold, cradled by the outboard saddles.
        side(81, -74, 16, 166, -.27, 1.51, 'hull', 3)
        side(80, -74, 13, 162, 1.42, 1.62, 'iron', 2)
        x = (850 + sign * 101) / 32
        k.pipe([(x, -12/32, 1.24), (x, 151/32, 1.24)],
               radius=.24, n=16, ends=(None, None), finish='cold')
        for y in (2, -74, -148):
            side(101, y, 29, 13, -.21, 1.58, 'slate', 3)
            side(101, y, 24, 9, 1.53, 1.68, 'porcelain', 2)

        for y, h in ((-25, 2.25), (-74, 2.03), (-123, 1.74)):
            side(70, y, 23, 47, -.2, .37, 'dark', 3)
            side(69, y, 17, 43, .26, h, 'violet', 3)
            side(64, y, 10, 39, .32, h + .09, 'ceramic', 2)
            side(60, y, 6, 35, .27, h - .08, 'violet', 2)
            for end in (-1, 1):
                side(70, y + end * 20, 25, 6, .18, h + .15, 'iron')
                side(69, y + end * 19, 24, 7, h + .11, h + .22, 'steel')
            side(60, y, 7, 28, .34, .55, 'steel')

    block(787, 23, 13, 15, 2.65, 2.83, 'dark', 2)
    block(787, 24, 10, 11, 2.79, 2.89, 'rubber', 2)
    block(787, 24, 8, 8, 2.85, 2.94, 'ice', 2, 'door-lamp')

    # Low lens inside a raised porcelain bezel on the east jaw.
    block(913, 23, 13, 16, 2.65, 2.84, 'ivory', 3)
    block(913, 23, 9, 13, 2.8, 2.86, 'lens', 2)
    block(913, 23, 6, 10, 2.82, 2.89, 'field', 2)
    for x in (908, 918):
        block(x, 23, 2, 11, 2.8, 2.94, 'porcelain')
