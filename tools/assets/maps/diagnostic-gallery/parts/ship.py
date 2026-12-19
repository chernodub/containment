"""Hardwired scale model of the intact colony ship. The cut face pitches up to the watch."""
from math import degrees
from kit import surface
from kit.shapes import rect, slot


def base(k):
    def slab(col, x, y, w, d, z, t, r=.04):
        return k.plate(rect(w, d, r), t, at=(x, y, z), finish=col, edge=min(t*.2, .025))

    # The cradle keys into the return. The dark well silhouettes the pressure shell.
    slab('pad', 0, 0, 7.89, 2.71, -.12, .28, .17)
    with k.collect() as plinth:
        slab('hull', 0, .04, 7.7, 2.48, .06, .69, .18)
        for x in (-3.35, -1.60, .15, 1.90, 3.35):
            slab('slate', x, -1.19, .23, .21, .08, .68)
        slab('iron', 0, 0, 7.88, 2.70, .69, .17, .15)
    surface.grime(plinth, from_floor=.4, amount=.58)
    tray = slab('pad', -.09, .12, 7.38, 2.32, .82, .069, .24)
    surface.subdivide(tray, .18)
    surface.tint(tray, 0x31888F, lambda p: (1-((p[:, 0]-9.3)/2.75)**2
                                             - ((p[:, 1]+12.24)/.78)**2), .73)
    slab('night', 0, 1.18, 7.77, .31, .75, 2.19, .13)
    slab('slate', -3.78, 1, .26, .58, .81, 2.18, .07)
    slab('steel', -3.78, .81, .16, .26, 1.22, 1.55)
    # Set the right upright into the backing, behind the swivel's swept hood.
    slab('slate', 3.78, 1.14, .26, .30, .81, 2.18, .07)
    # Bearing housings on the ship's long axis. Both shafts enter an end cap.
    for sign in (-1, 1):
        x = sign*3.59
        slab('dark', x, .17, .62, 1.06, .82, .22, .09)
        slab('enamel', x, .17, .35, .63, .99, .87, .09)
        k.drum(.30, .42, .04, .06, 16, at=(x, .17, 1.81), turn=(0, 90, 0), finish='cold')
        k.drum(.144, .84, n=14, at=(sign*3.33, .17, 1.81), turn=(0, 90, 0), finish='iron')
        slab('steel', x, -.095, .17, .16, 1.12, .48)
    # Recessed power supply. On the right the test panel stands proud of this lip.
    slab('rubber', -.95, -1.24, 4.9, .16, .21, .4)
    for x in (-2.43, -.95, .53):
        slab('deck', x, -1.29, 1.38, .08, .25, .31)
        slab('dark', x, -1.33, .33, .06, .38, .12)
    slab('dark', .2, -1.22, 2.42, .22, .76, .13)
    slab('halogen', .2, -1.327, 2.17, .047, .78, .063, .015)


def hull(k):
    # X is the keel. Preserve the stepped fore and aft volumes and the paired
    # five-banded nacelles of the colony ship in rw12-rewards/ending.py.
    def axial(profile, finish, y=0, z=0, sides=32):
        k.lathe(profile, sides=sides, r=.014, turn=(0, 90, 0), at=(0, y, z), finish=finish)

    def collar(a, b, radius, finish):
        axial([(0, a), (radius, a), (radius, b), (0, b)], finish)

    axial([(0, -3.09), (.54, -3.09), (.76, -2.78), (.76, -1.85),
           (.88, -1.57), (.88, 2.17), (.80, 2.55), (.49, 3.03),
           (.28, 3.19), (0, 3.19)], 'shell')
    collar(-3.17, -2.96, .64, 'iron')
    collar(-2.78, -2.55, .773, 'enamel')
    collar(-2.03, -1.9, .795, 'steel')
    collar(-1.83, -1.67, .92, 'slate')
    collar(-1.68, -1.58, .944, 'cold')
    collar(2.07, 2.20, .901, 'enamel')
    collar(2.41, 2.53, .85, 'steel')
    # A shielded bridge above a short blunt bow.
    k.plate(rect(.39, .66, .16), .27, at=(2.65, 0, .48), finish='hull')
    k.plate(rect(.21, .52, .085), .10, at=(2.72, 0, .714), finish='enamel')
    k.plate(rect(.24, .33, .08), .25, at=(2.93, 0, .31), finish='pearl')
    for s in (-1, 1):
        y = s*1.133
        k.plate(rect(.54, .74, .12), .29, at=(-1.83, y*.73, .07), finish='dark')
        axial([(0, -3.30), (.192, -3.30), (.224, -3.1), (.224, -1.51),
               (.184, -1.32), (.09, -1.23), (0, -1.23)], 'cold', y, .21, 18)
        axial([(.204, -3.51), (.274, -3.51), (.165, -3.32), (.165, -3.24),
               (.112, -3.25), (.112, -3.35)], 'iron', y, .21, 18)
        axial([(.207, -3.54), (.283, -3.54), (.283, -3.47), (.206, -3.47)],
              'cold', y, .21, 18)
        for i in range(5):
            x = -3.15 + i*.355
            axial([(0, x), (.241, x), (.241, x+.071), (0, x+.071)],
                  'enamel' if i == 4 else 'iron', y, .21, 16)
        # One raised pale plate breaks the curve at each shoulder.
        for x, w in ((-.95, 1.04), (.32, 1.34), (1.55, .94)):
            k.plate(rect(w, .34, .055), .15, at=(x, s*.64, .48),
                    turn=(-s*44, 0, 0), finish='pearl')


def decks(k):
    # The shell is solid behind a recessed three-storey insert. All the
    # capsule lamps stay on, even while the test circuit is under fire.
    def plate(col, x, y, z, w, d, h, r):
        k.plate(rect(w, d, r), h, at=(x, y, z), edge=.008, finish=col)
    plate('iron', .245, .044, .628, 4.11, 1.215, .301, .13)
    plate('pad', .245, .044, .889, 4.028, 1.141, .064, .104)
    for level in (-1, 0, 1):
        y = .044 + level*.352
        plate('enamel', -.035, y, .926, 3.37, .32, .049, .064)
        plate('sleeper', -.035, y, .964, 3.28, .27, .036, .065)
        # Domed ivory pods with a dark viewport at the broad head, a
        # transverse restraint at the waist and a flat white heel lamp.
        for i in range(6):
            x = -1.383 + i*.54
            k.lathe([(0, -.252), (.066, -.228), (.117, -.175), (.131, -.091),
                     (.119, .052), (.106, .164), (.07, .222), (0, .246)],
                    sides=12, r=0, at=(x, y, .976), turn=(0, 90, 0), finish='shell')
            k.plate(slot(.183, .073), .065, at=(x-.104, y, 1.058), edge=.008, finish='pad')
            k.plate(slot(.121, .045), .032, at=(x-.104, y, 1.108), edge=.005, finish='enamel')
            k.drum(.134, .052, n=14, at=(x+.036, y, .976), turn=(0, 90, 0), finish='hull')
            plate('slate', x+.163, y, 1.033, .097, .155, .060, .025)
            plate('lamp', x+.161, y, 1.077, .056, .116, .040, .012)
        k.pipe([(2.073, y, 1.028), (1.54, y, 1.028)], .052, n=10,
               ends=(None, None), finish='line')
        k.drum(.077, .115, n=10, at=(1.68, y, 1.028), turn=(0, 90, 0), finish='brass')
        k.drum(.083, .122, n=10, at=(2.075, y, 1.028), finish='ochre')
    k.pipe([(2.075, -.60, 1.028), (2.075, .429, 1.028)], .063,
           n=12, ends=(None, None), finish='line')


def build(kit):
    with kit.placed(at=(287/32, -370/32, 0)):
        base(kit)
        with kit.placed(at=(0, .17, 1.81), turn=(90-degrees(.9), 0, 0)):
            hull(kit)
            decks(kit)
        # From the matched test jacks to the right-hand riser on the cutaway.
        kit.pipe([(2.51, -.82, 1.30), (2.51, -.82, 1.58),
                  (2.075, -.963, 1.83), (2.075, -.939, 2.27)],
                 .063, bend=.085, ends=(None, None), n=12, finish='line')
