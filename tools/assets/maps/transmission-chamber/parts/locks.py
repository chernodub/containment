"""Diagnostic gallery and the cutaway return lock to the relay."""
from kit import surface
from kit.shapes import rect


def build(kit):
    # Local metres, +Y north. Heights are measured from the walking surface.
    def slab(x, y, w, d, bottom, top, finish, radius=0, group='static'):
        edge = 0 if min(w, d, top-bottom) < .15 else .015
        piece = kit.plate(rect(w, d, radius), top-bottom, at=(x, y, bottom), edge=edge,
                          finish=finish, group=group)
        if group == 'static' and finish != 'halogen':
            surface.grime(piece, from_floor=0, under=.42, amount=.55)
        return piece

    with kit.placed(at=(1136/32, -564/32, 0)):
        slab(4, 0, 8, 5.6, -.48, -.055, 'hull')
        # Removable wash trays between the polished trolley runners.
        def spill(piece):
            surface.tint(piece, 0xBCE7FF, lambda p:
                         .12 + .44 * abs(p[:, 1]+564/32) / 2
                         + .08 * surface.noise(p, .48, 7))

        for i in range(4):
            x = 1+i*2
            slab(x, 0, 1.98, 4.12, -.12, -.034, 'dark', .065)
            spill(slab(x, 0, 1.94, 1.62, -.06, -.009,
                       'cold' if i < 2 else 'deck', .08))
            for s in (-1, 1):
                slab(x, s*.915, 1.96, .16, -.06, -.014, 'iron')
                slab(x, s*.915, 1.89, .072, -.035, -.004, 'steel')
                spill(slab(x, s*1.29, 1.93, .53, -.06, -.012, 'slate', .04))
                slab(x, s*1.75, 1.96, .34, -.06, -.023, 'rubber')
                for j in range(9):
                    slab(x-.84+j*.21, s*1.75, .132, .3, -.05, -.008, 'iron')
                for end in (-1, 1):
                    slab(x+end*.76, s*.63, .21, .08, -.04, -.002, 'slate')
        # Filter bank and recessed examination light at the gallery end.
        slab(7.91, 0, .42, 5.55, -.34, 3.14, 'hull')
        for y in (-1.35, 0, 1.35):
            slab(7.68, y, .18, 1.31, .12, 2.92, 'slate', .06)
            slab(7.57, y, .13, 1.12, .43, 2.6, 'deck', .045)

            for j in range(5):
                slab(7.49, y, .09, .88, 1.83+j*.125, 1.89+j*.125, 'cold')
            slab(7.48, y, .12, .94, .72, 1.55, 'pearl', .04)
            slab(7.415, y, .07, .7, 1.28, 1.39, 'enamel')
        slab(7.51, 0, .49, 3.92, 2.67, 2.96, 'iron')
        slab(7.27, 0, .14, 3.54, 2.71, 2.82, 'halogen', group='reply')

        for s, leaf in ((1, 'door-left'), (-1, 'door-right')):
            # 270 mm overall. A black compression seal meets its mate on centre.
            slab(.19, s*.896, .18, 1.768, -.045, 2.59, 'dark', .03, leaf)
            slab(.1875, s*.054, .235, .108, -.03, 2.63, 'rubber', .022, leaf)
            slab(.1875, s*.91, .27, 1.63, 2.49, 2.65, 'pearl', .055, leaf)
            for x in (.094, .281):
                slab(x, s*.92, .075, 1.58, .14, 2.43, 'cold', .025, leaf)
                slab(x, s*.93, .085, 1.61, 1.54, 1.87, 'enamel', .02, leaf)
            slab(.1875, s*.24, .21, .16, 2.61, 2.68, 'enamel', .03, leaf)

            # The hull ends cover the tail of each travelling leaf. Bridge the
            # track only above the moving cap, leaving x=.04..34 free below.
            slab(.02, s*2.67, .04, 1.84, -.32, 2.86, 'iron')
            slab(.61, s*2.72, .54, 1.74, -.35, 2.91, 'hull', .075)
            slab(.447, s*2.7, .89, 1.88, 2.73, 3.03, 'cold', .085)
            slab(.45, s*2.14, .72, .62, 2.96, 3.1, 'enamel', .09)
            slab(.54, s*1.89, .31, .14, .08, 2.79, 'rubber', .045)
            slab(.54, s*1.82, .18, .07, .27, 2.59, 'live', .02, 'reply')

            # Paired pressure dogs ride with the door inside its 270 mm pocket.
            for y in (.39, 1.46):
                slab(.1875, s*y, .235, .16, .21, 2.54, 'iron', group=leaf)
                for z in (.48, 2.08):
                    slab(.1875, s*y, .255, .29, z, z+.19, 'steel', group=leaf)
                slab(.1875, s*y, .19, .23, 2.62, 2.675, 'dark', group=leaf)

            # Exposed ram between the fixed end stop and enamel latch cover.
            slab(.45, s*2.99, .61, .99, 3, 3.065, 'rubber', .06)
            for x in (.25, .65):
                slab(x, s*2.97, .12, 1.22, 3.01, 3.16, 'iron')
                slab(x, s*2.95, .058, 1.13, 3.13, 3.18, 'steel')
            slab(.45, s*3.13, .22, .58, 3.04, 3.21, 'slate', .04)
            slab(.45, s*2.67, .105, .49, 3.055, 3.15, 'steel')
            slab(.45, s*2.48, .47, .12, 3.04, 3.19, 'brass')
            slab(.45, s*3.43, .71, .18, 3.015, 3.22, 'cold', .04)
            slab(.55, s*2.07, .27, .09, 3.07, 3.12, 'pearl')
            slab(.55, s*2.07, .09, .27, 3.075, 3.13, 'pearl')

            # Low foreground parapet keeps the far cabinets and deck visible.
            high = 3.04 if s > 0 else .63
            slab(4.29, s*2.43, 7.24, .77, -.4, high, 'hull')
            slab(4.27, s*2, 7.16, .21, -.18, .24, 'iron', .04)
            for i in range(4):
                x = 1.62 + i*1.72
                slab(x, s*2.18, 1.68, .47, .12, high+.07,
                     'pearl' if i == 0 else 'cold', .09)
                slab(x, s*2.14, 1.49, .29, high+.015, high+.105, 'dark', .065)
                # Socket the lamp rail into the sill at each module joint.
                for end in (-1, 1):
                    slab(x+end*.76, s*1.96, .12, .32, .16, high+.12, 'iron')
                slab(x, s*1.86, 1.61, .105, high-.08, high+.025, 'steel')
                if i < 3:
                    for side in (-1, 1):
                        slab(x, s*2.14+side*.06, 1.33, .075, high+.08,
                             high+.128, 'halogen', .024, 'reply')
                if s > 0 and i == 0:
                    # Sterile supply drawer with a recessed pull and cross.
                    spill(slab(x, 1.89, 1.33, .28, .2, 2.69, 'cold', .06))
                    slab(x, 1.75, 1.21, .12, .57, 2.48, 'pearl')
                    slab(x, 1.68, 1.14, .09, 1.31, 2.36, 'enamel')
                    slab(x, 1.63, .61, .06, 1.74, 1.93, 'pearl')
                    slab(x, 1.62, .19, .06, 1.53, 2.14, 'pearl')
                    slab(x, 1.68, .87, .1, .87, 1.14, 'dark')
                    slab(x, 1.62, .73, .1, 1.02, 1.1, 'steel')
                if s > 0:
                    slab(x, 1.83, 1.39, .48, 2.56, 2.81, 'iron', .04)
                    slab(x, 1.6, 1.16, .14, 2.6, 2.71, 'halogen', group='reply')
                if s > 0 and i >= 1:
                    slab(x, 1.91, 1.42, .34, .18, 2.47, 'slate', .075)
                    slab(x, 1.745, 1.24, .13, .33, 1.27, 'deck', .04)
                    slab(x, 1.74, 1.26, .15, 1.39, 2.21, 'rubber', .055)
                    slab(x-.13, 1.66, .82, .07, 1.49, 2.1, 'enamel', .02)
                    for z in (1.59, 1.82, 2.05):
                        slab(x+.45, 1.65, .18, .08, z-.04, z+.04, 'steel')
                if i < 3:
                    slab(x, s*1.92, 1.43, .14, .27, .49, 'dark', .045)
                    slab(x, s*1.85, 1.3, .06, .33, .43, 'live', .02, 'reply')

        # Cantilevered fixture and separate status lens on the north cheek.
        slab(.016, 2, .75, .32, 2.76, 2.94, 'iron', .055)
        slab(-.28, 2, .29, .45, 2.68, 2.88, 'dark', .06)
        slab(-.28, 2, .21, .34, 2.64, 2.71, 'halogen', .045)
        slab(.18, 1.92, .26, .28, 3.055, 3.15, 'pad', .055)
        slab(.18, 1.92, .15, .16, 3.12, 3.18, 'ember', .045, 'door-lamp')

    with kit.placed(at=(360/32, -1036/32, 0)):
        slab(0, -1.32, 7.05, 2.64, -.52, -.05, 'hull')
        slab(0, -.62, 4.66, 1.22, -.14, -.015, 'tread', .08)
        slab(0, -.16, 4.86, .32, -.1, .14, 'iron', .04)
        slab(0, -.16, 4.63, .1, .1, .17, 'brass')
        slab(0, -2.29, 7.2, .81, -.34, .74, 'dark', .09)
        slab(0, -1.63, 4.94, .94, -.18, .92, 'rubber', .08)
        for s in (-1, 1):
            slab(s*2.97, -1, 1.22, 1.96, -.37, .31, 'hull', .09)
            slab(s*2.95, -.56, 1.04, .94, .24, .38, 'slate', .09)
            slab(s*2.91, -1.67, 1.16, 1.31, .19, 1.04, 'iron', .13)
            slab(s*2.91, -1.67, .94, 1.08, .96, 1.12, 'dark', .11)
            slab(s*2.91, -1.37, .97, .12, 1.08, 1.16, 'brass')
            slab(s*1.205, -1.58, 2.34, .99, -.09, 1, 'slate', .075)
            slab(s*1.23, -1.57, 1.94, .73, .94, 1.085, 'iron', .09)
            slab(s*1.23, -1.57, 1.7, .54, 1.04, 1.12, 'dark', .06)
            slab(s*.135, -1.57, .12, .86, .96, 1.1, 'brass', .035)
        # One dog bridges both pressure leaves.
        slab(0, -1.58, 1.19, .47, 1.05, 1.23, 'steel', .09)
        slab(0, -1.58, .79, .29, 1.19, 1.27, 'brass', .055)
