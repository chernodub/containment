"""The doctor left the recovery litter ready for one passenger.

The oxygen is coupled up. Both straps are still buckled over the folded sheet.
"""

from kit.fittings import boss, footprint, pad, tube
from kit.shapes import rect


def build(k):
    with footprint(k, 1004, 238, 68, 154):
        # Four swivel forks and the two crossed lift arms beneath the tray.
        for s in (-1, 1):
            x = .75*s
            for y in (-1.68, 1.68):
                boss(k, 'rubber', x, y, .207, .23, .23, 12, (0, 90, 0))
                boss(k, 'steel', x, y, .207, .112, .31, 10, (0, 90, 0))
                pad(k, 'dark', x, y, .29, .28, .34, .27)
            pad(k, 'petrol', x, 0, .48, .24, 3.92, .17, .08)
            for sign in (-1, 1):
                tube(k, 'steel', .088, [(x, -1.32*sign, .56), (x, 1.32*sign, 1.01)])
            tube(k, 'steel', .061, [(x, -.54, .99), (.94*s, -.54, 1.53),
                                    (.94*s, 1.23, 1.53), (x, 1.23, .99)], .15)
        pad(k, 'enamel', 0, -.02, .92, 1.90, 4.52, .23, .22)
        pad(k, 'petrol', 0, .24, 1.09, 1.64, 3.5, .15, .16)
        # A soft rolled headrest and a folded linen pack with two loose ends.
        k.loft([(rect(1.34, .72, .11), 1.19), (rect(1.38, .73, .13), 1.34),
                (rect(1.19, .60, .12), 1.47)], smooth=2, n=16, finish='linen', at=(0, 1.44, 0))
        pad(k, 'cloth', -.08, .04, 1.20, 1.25, 1.20, .14, .09, turn=-6)
        pad(k, 'linen', 0, -.03, 1.30, 1.32, 1.08, .14, .12, turn=3)
        for y in (-.38, .34):
            pad(k, 'webbing', 0, y, 1.22, 1.47, .12, .261)
            pad(k, 'steel', .30, y, 1.45, .23, .18, .076, .022)
        # Twin bottles at the foot, both seated in the same valve block.
        pad(k, 'dark', -.59, -1.85, 1.11, .26, .85, .32, .06)
        for y, colour in ((-1.64, 'petrol'), (-2.06, 'ceramic')):
            k.lathe([(0, -.73), (.087, -.73), (.09, -.53), (.2, -.41),
                     (.20, .58), (.16, .64), (0, .64)], 10, r=.01, finish=colour,
                    at=(.11, y, 1.318), turn=(0, 90, 0))
            boss(k, 'steel', .39, y, 1.318, .221, .079, 12, (0, 90, 0))
        # A soft triangular face seal. The narrow end sits over the nose.
        # The valve is already coupled, the loose hose lies across the pad.
        cheek = [(-.28, -.16), (-.19, -.3), (.19, -.3), (.28, -.16),
                 (.22, .08), (.08, .31), (-.08, .31), (-.22, .08)]

        def section(scale, height):
            return [(x*scale, y*scale-.06*(1-scale), .079*scale) for x, y in cheek], height

        with k.placed(at=(.32, -.983, 1.223), turn=-17):
            k.loft([section(.89, 0), section(1.05, .044), section(.95, .089)],
                   n=18, smooth=2, finish='frost')
            k.loft([section(.90, .064), section(.76, .152), section(.37, .231)],
                   n=18, smooth=2, finish='silicone')
            boss(k, 'ceramic', 0, -.046, .245, .106, .101, 12)
            boss(k, 'dark', 0, -.046, .302, .071, .052, 10)
            for x in (-.185, .185):
                boss(k, 'primer', x, -.095, .147, .036, .064, 8)
        boss(k, 'steel', -.59, -1.83, 1.44, .092, .15)
        tube(k, 'hose', .044, [(-.59, -1.83, 1.48), (-.74, -1.62, 1.54),
                                (-.76, -1.23, 1.33), (-.65, -.79, 1.27),
                                (-.43, -.68, 1.27), (-.18, -.82, 1.305),
                                (-.07, -1.05, 1.39), (.12, -1.09, 1.55),
                                (.305, -1.026, 1.534)], .18)
        tube(k, 'cream', .07, [(-.72, 1.86, 1.02), (-.72, 2.26, 1.52),
                                (.72, 2.26, 1.52), (.72, 1.86, 1.02)], .18)
