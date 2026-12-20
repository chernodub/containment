"""The inspection race with the shield off. Both fork bearings stay seated."""
from importlib import import_module

from kit.shapes import circle, rect

annulus = import_module('containment-annulus.parts.core')


def bearing(k, height):
    # Starting at the back face of the original yoke, a ribbed saddle takes
    # the load down to the raft. The insulated feed turns up inside the casing.
    def pad(x, w, d, z, top, finish, y=0, edge=.03):
        k.plate(rect(w, d, min(.095, w*.19, d*.19)), top-z,
                at=(x, y, z), finish=finish, edge=edge, wear=.46)

    pad(2.94, .72, 1.53, -14.04, height+.035, 'indigo')
    pad(3.24, 1.44, 1.75, -13.97, -12.60, 'dark')
    pad(2.89, .78, 1.47, height-1.42, height-.25, 'iron')
    pad(4.54, 3.2, 1.22, height-1.24, height-.13, 'shell')
    pad(4.74, 3.48, .85, height-.22, height+.031, 'dark')
    pad(3.04, .56, 1.42, height-.21, height+.15, 'ceramic')
    pad(3.05, .25, 1.29, height+.082, height+.19, 'indigo', edge=.014)
    for y in (-.48, .48):
        k.plate(circle(.103, n=6), .11, at=(3.05, y, height+.132), finish='brass', edge=.013)
        pad(2.85, .42, .16, -12.85, height-.5, 'steel', y)
        pad(4.91, 2.91, .21, height-.24, height+.075, 'violet', y)
        pad(4.88, 2.96, .089, height+.025, height+.12, 'steel', y, .012)
    for x in (3.36, 4.37):
        pad(x, .24, .81, height-.13, height+.327, 'blued', edge=.025)
        pad(x, .13, .78, height+.24, height+.356, 'ceramic', edge=.014)
    for y, finish in ((-.18, 'copper'), (.18, 'brass')):
        k.pipe([(3.415,y,height+.177), (4.32,y,height+.177)],
               radius=.092, ends=('swage','swage'), detail='steel', finish=finish)
    pad(3.84, .135, 1.14, height+.206, height+.305, 'linen', edge=.019)
    for y in (-.48, .48):
        pad(3.84, .21, .22, height+.048, height+.33, 'iron', y, .017)
        k.plate(circle(.068, n=6), .082, at=(3.84, y, height+.295), finish='brass', edge=.009)
    for y in (-.765, .765):
        k.pipe([(2.95,y,height-.72), (2.95,y*1.52,height-.72),
                (2.95,y*1.52,height-3.54), (3.62,y*.6,height-4.9),
                (6.6,y*.6,height-4.9)], radius=.121, finish='copper',
               detail='steel', ends=('swage', None), bend=.27)
        pad(2.96, .96, .51, height-3.35, height-2.85, 'shell', y*1.18)


def build(k):
    with k.placed(at=(626/32, -598/32, 0)):
        annulus.spindle(k)
        for side, h in ((-1, -.932), (1, -2.265)):
            annulus.conductor(k, side, h)
            with k.placed(turn=180 if side < 0 else 0):
                bearing(k, h)
        # The empty seat is visible through the gaps between the forks.
        for r, R, low, high, finish in (
                (1.63, 2.44, -13.94, -6.17, 'indigo'),
                (1.54, 2.35, -6.40, -5.84, 'iron'),
                (1.63, 2.09, -5.98, -5.76, 'pad'),
                (1.73, 1.87, -5.90, -5.72, 'copper')):
            k.lathe([(r, low), (R, low), (R, high), (r, high)], sides=48, finish=finish)
        for a in range(0, 360, 60):
            annulus.segment(k, 1.94, 2.02, a+4, a+49, -5.87, -5.73, 'hot', 'flux-0')
