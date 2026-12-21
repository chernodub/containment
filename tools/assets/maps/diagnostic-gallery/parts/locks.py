"""Gallery pressure locks. Local +Y points out along each passage."""
from kit.shapes import rect


def build(kit):
    def slab(x, y, w, d, bottom, top, finish, radius=0, group='static'):
        kit.plate(rect(w, d, radius), top-bottom, at=(x, y, bottom),
                  finish=finish, group=group, edge=.009 if radius else 0)

    def seal(s, y, group='static'):
        def leaf(x, offset, w, d, bottom, top, finish, radius=0):
            slab(s*x, y+offset, w, d, bottom, top, finish, radius, group)

        leaf(.896, 0, 1.768, .18, -.07, 2.59, 'dark', .03)
        leaf(.054, 0, .108, .235, -.05, 2.63, 'rubber', .022)
        leaf(.91, 0, 1.63, .27, 2.49, 2.65, 'pearl', .055)
        for face in (-1, 1):
            leaf(.92, face*.094, 1.58, .075, .14, 2.43, 'cold', .025)
            leaf(.93, face*.105, 1.61, .09, 1.54, 1.87, 'enamel', .02)
        # Flush inspection glass and a replaceable kick shield. Keep all
        # fittings inside the 180 mm pocket half-depth.
        leaf(.87, -.133, 1.18, .026, 1.91, 2.37, 'rubber')
        leaf(.87, -.142, 1.06, .024, 1.97, 2.31, 'cell-bed')
        leaf(.87, -.157, 1.01, .032, 2.23, 2.28, 'sleeper')
        leaf(.91, -.13, 1.48, .035, .18, .51, 'iron')
        leaf(.91, -.146, 1.37, .017, .43, .48, 'steel')
        leaf(.32, -.132, .24, .035, .82, 1.47, 'dark')
        leaf(.32, -.143, .085, .033, .91, 1.38, 'brass')
        leaf(.093, -.107, .052, .042, .08, 2.52, 'steel')
        leaf(.24, 0, .16, .21, 2.61, 2.68, 'enamel', .03)

    def sill(y, span):
        slab(0, y, span, .45, -.12, .002, 'dark')
        for side in (-1, 1):
            slab(0, y+side*.176, span, .056, -.02, .009, 'steel')
            slab(0, y+side*.089, span, .064, -.02, .008, 'pad')

    def passage(west):
        slab(0, 4, 5.7, 8.08, -.49, -.055, 'hull')
        for i, face in enumerate(('cold', 'cold', 'deck', 'slate')):
            slab(0, .98+i*2, 4.12, 1.98, -.13, -.012, face, .065)
        slab(0, 7.91, 5.63, .46, -.36, 3.14, 'hull')
        for x in (-1.35, 0, 1.35):
            slab(x, 7.68, 1.31, .18, .12, 2.92, 'slate', .06)
            slab(x, 7.57, 1.12, .13, .43, 2.6, 'deck', .045)

        # Recessed decontamination grate and paired trolley runners.
        slab(0, 5.85, 3.94, .72, -.05, -.005, 'dark')
        for i in range(6):
            slab(0, 5.56+i*.115, 3.79, .062, -.026, .004, 'iron')
        for s in (-1, 1):
            for start, stop in ((.57, 5.49), (6.21, 7.5)):
                slab(s*.84, (start+stop)/2, .19, stop-start, -.04, -.004, 'tread')
                slab(s*.86, (start+stop)/2, .057, stop-start, -.03, .003, 'iron')

            high = .64 if west and s < 0 else 2.94
            slab(s*2.42, 4.29, .8, 7.24, -.4, high, 'hull')
            slab(s*2.04, 4.28, .22, 7.16, -.18, .24, 'iron', .04)
            for i in range(4):
                y = 1.62+i*1.72
                slab(s*2.19, y, .48, 1.68, .12, high+.07, 'cold', .09)
                slab(s*2.16, y, .29, 1.49, high+.015, high+.11, 'dark', .06)
                if i < 3:
                    slab(s*2.16, y, .105, 1.27, high+.08, high+.14, 'halogen', .03)
                if high > 1 and (not west or i > 0):
                    slab(s*2, y, .24, 1.44, .18, 2.47, 'slate', .06)
                    slab(s*1.88, y, .12, 1.24, 1.54, 1.87, 'enamel', .035)

    with kit.placed(at=(24/32, -514/32, 0), turn=90):
        passage(True)
        sill(1.52, 3.62)
        # Recess the fixed leaves behind the cutaway mouth.
        for s, end in ((-1, 106/32), (1, 100/32)):
            seal(s, 1.52)
            high = .71 if s < 0 else 2.89
            slab(s*(end+.24+2)/2, .47, end+.24-2, 1.02, -.38, high, 'hull')
            slab(s*2.34, .54, .74, .94, high-.06, high+.08, 'cold', .08)
            slab(s*1.92, 1.53, .34, .54, -.23, 2.79, 'iron', .055)
            slab(s*1.93, 1.52, .4, .62, 2.73, 2.87, 'enamel', .07)

    with kit.placed(at=(810/32, -42/32, 0)):
        passage(False)
        sill(.32, 7.26)
        # Flush steel bridge on the dry side. The two guides stop at the
        # bottom of each boot, outside the leaf sweep.
        slab(0, -.214, 3.78, .686, -.089, .008, 'iron', .075)
        slab(0, -.193, 3.49, .448, -.042, .018, 'cold', .036)
        for s in (-1,1):
            slab(s*1.50, -.207, .308, .415, -.032, .027, 'slate', .04)
            slab(s*1.5, -.224, .104, .268, -.028, .038, 'brass', .018)
            slab(s*.84, -1.22, .146, 1.39, -.025, .007, 'tread', .033)
            slab(s*.84, -1.212, .079, 1.22, -.017, .017, 'steel', .018)
        # A filter exchange in progress beyond the lock. The old cartridge
        # rests beside the loaded one in the wall rack.
        slab(1.14, 7.4, 1.56, .55, .12, 1.52, 'dark')
        for x, top, paint in ((.81, 1.43, 'pearl'), (1.47, 1.21, 'deck')):
            kit.drum(.24, top-.21, n=12, at=(x, 6.96, (top+.21)/2), finish=paint)
            for z in (.27, top-.08):
                kit.drum(.257, .13, n=12, at=(x, 6.96, z), finish='iron')
            kit.drum(.13, .14, n=10, at=(x, 6.96, top+.04), finish='brass')
            slab(x, 7.08, .56, .86, .1, .23, 'slate')
        slab(1.79, 4.18, .22, 1.58, 1.96, 2.21, 'dark')
        slab(1.69, 4.18, .09, 1.31, 1.99, 2.12, 'halogen')
        slab(0, 7.49, 2.36, .12, 1.53, 1.88, 'enamel')
        slab(0, 7.41, 1.42, .16, 2.27, 2.57, 'dark')
        slab(0, 7.33, 1.22, .08, 2.31, 2.46, 'sleeper')
        for s, group in ((-1, 'door-left'), (1, 'door-right')):
            kit.pivot(group, (s*.89, .32, 0))
            seal(s, .32, group)
            # Track clear from .14 to .50, bridged above the leaf crowns.
            slab(s*3.04, .05, 2.58, .18, -.32, 2.86, 'iron')
            slab(s*3.05, .72, 2.54, .44, -.35, 2.91, 'hull', .075)
            slab(s*3.99, .33, .69, .58, -.28, 2.84, 'dark')
            slab(s*3.025, .445, 2.59, .93, 2.73, 3.03, 'cold', .08)
            slab(s*2.14, .45, .62, .72, 2.96, 3.1, 'enamel', .09)
            # Replaceable vertical pressure shoes over the leaf tracks.
            slab(s*2.19, -.059, .72, .19, -.04, 2.83, 'slate', .07)
            slab(s*2.06, -.15, .235, .09, .12, 2.71, 'rubber', .022)
            slab(s*2.06, -.197, .108, .06, .23, 2.58, 'steel', .017)
            for z in (.35, 2.25):
                slab(s*2.28, -.16, .64, .19, z, z+.26, 'cold', .06)
            slab(s*3.4, -.047, 1.47, .12, .13, 2.63, 'slate', .06)
            slab(s*3.4, -.109, 1.32, .058, 1.55, 1.86, 'enamel', .02)
            slab(s*3.19, .43, 1.34, .51, 2.997, 3.063, 'dark', .06)
            # Exposed ram between cast bearing blocks in the pocket roof.
            for x in (2.65, 3.73):
                slab(s*x, .43, .17, .39, 3.04, 3.23, 'iron')
            for x, length, radius, metal in ((2.91, .55, .096, 'enamel'),
                                             (3.4, .58, .052, 'steel'),
                                             (3.16, .085, .107, 'brass')):
                kit.drum(radius, length, n=10, turn=(0, 90, 0),
                         at=(s*x, .43, 3.14), finish=metal)
            slab(s*3.4, -.111, 1.24, .074, .31, 1.44, 'dark')
            for x in (3.03, 3.77):
                slab(s*x, -.148, .28, .105, .39, 1.35, 'iron')
            slab(s*3.4, -.151, .17, .115, .49, 1.26, 'brass')
            slab(s*3.4, -.113, 1.26, .092, 1.98, 2.49, 'cold')
            slab(s*3.4, -.16, .96, .049, 2.11, 2.36, 'pad')
            slab(s*3.4, -.185, .78, .025, 2.18, 2.29, 'halogen')
            slab(s*1.89, .64, .18, .22, .08, 2.79, 'rubber', .045)

        slab(2.14, .32, .36, .34, 3.06, 3.16, 'pad', .055)
        kit.pivot('door-lamp', (2.14, .32, 3.17))
        slab(2.14, .32, .24, .2, 3.13, 3.21, 'ember', .045, 'door-lamp')

        # Downlight on a short arm from the left corridor lining.
        slab(-1.68, 1.55, .86, .24, 2.69, 2.85, 'iron', .04)
        slab(-1.31, 1.55, .42, .62, 2.58, 2.78, 'dark', .06)
        slab(-1.31, 1.55, .32, .51, 2.54, 2.62, 'halogen', .045)
