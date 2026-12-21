"""Hardwired scale model of the intact colony ship. The cut face pitches up to the watch."""
from math import degrees
from kit import surface
from kit.shapes import outline, rect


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
    # A hooded inspection tube cantilevers from the rear uprights.
    slab('dark', .803, .99, 3.76, .38, 2.73, .20, .06)
    slab('halogen', .803, .792, 3.31, .10, 2.755, .102, .02)
    for sign in (-1, 1):
        slab('iron', .803+sign*1.726, .97, .21, .53, 2.66, .29, .035)
        slab('slate', sign*3.59, .50, .24, 1.21, .87, .36, .035)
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
    def axial(profile, finish, y=0, z=0, sides=20):
        k.lathe(profile, sides=sides, r=0, turn=(0, 90, 0), at=(0, y, z), finish=finish)

    def collar(a, b, radius, finish):
        axial([(0, a), (radius, a), (radius, b), (0, b)], finish)

    axial([(0, -3.09), (.54, -3.09), (.76, -2.78), (.76, -1.85),
           (.88, -1.57), (0, -1.57)], 'shell')
    axial([(0, 2.12), (.88, 2.12), (.80, 2.55), (.49, 3.03),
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
    # Extrude a horseshoe section along the keel. The cut lips expose the
    # thickness of both skins and the heavier frames between pairs of berths.
    def section(x, length, radius, inside, finish):
        half = [(.59, .66), (.34, .92), (0, 1), (-.38, .92),
                (-.71, .71), (-.92, .38)]
        arc = half + [(-1, 0)] + [(z, -y) for z, y in reversed(half)]
        loop = [(-z*radius, y*radius) for z, y in arc]
        loop += [(-z*inside, y*inside) for z, y in reversed(arc)]
        k.plate(outline(loop, 0), length, at=(x, 0, 0), turn=(0, 90, 0),
                edge=0, finish=finish)

    section(-1.61, 3.76, .88, .78, 'shell')
    for x in (-1.53, -.47, .61, 1.69):
        section(x, .09, .915, .70, 'iron')
    for sign in (-1, 1):
        k.plate(rect(3.71, .105, 0), .12, at=(.24, sign*.56, .435),
                finish='cold', edge=0)


def decks(k):
    def plate(col, x, y, z, w, d, h):
        k.plate(rect(w, d, 0), h, at=(x, y, z), edge=0, finish=col)

    plate('night', .25, 0, -.49, 3.72, 1.23, .59)
    for y in (-.54, -.18, .18, .54):
        plate('slate', .24, y, .06, 3.71, .046, .37)
        plate('steel', .24, y, .41, 3.71, .038, .05)
    for x in (-1.51, -.43, .65, 1.73):
        plate('iron', x, 0, .08, .045, 1.12, .32)

    for y in (-.36, 0, .36):
        plate('enamel', .11, y, .085, 3.29, .30, .11)
        plate('sleeper', .11, y, .18, 3.26, .29, .080)
        for i in range(6):
            x = -1.24 + i*.54
            # White pressure case, inset face port, warm head and a tapered
            # sleeping bag under the cross strap. Keep the heel beacon clear.
            k.lathe([(0, -.246), (.122, -.184), (.137, -.08),
                     (.11, .174), (.066, .235), (0, .235)],
                    sides=10, r=0, at=(x, y, .303), turn=(0, 90, 0), finish='shell')
            plate('pad', x-.049, y, .371, .314, .185, .074)
            k.drum(.061, .041, n=8, at=(x-.131, y, .442), finish='brass')
            k.lathe([(0, -.087), (.077, -.057), (.047, .098), (0, .116)],
                    sides=8, r=0, at=(x+.02, y, .43), turn=(0, 90, 0), finish='bus')
            plate('hull', x+.061, y, .388, .041, .202, .116)
            plate('iron', x+.166, y, .332, .128, .219, .091)
            k.plate(rect(.084,.183,.022), .063, at=(x+.166, y, .404),
                    finish='live', group='berths', edge=.007)

        plate('dark', 1.91, y, .08, .37, .246, .42)
        k.pipe([(1.96, y, .61), (1.84, y, .61), (1.71, y, .39),
                (1.71, y, .205)], .046, n=8,
               ends=(None, None), finish='line')
        # Nickel unions at the throats contrast with the continuous amber riser.
        k.drum(.082, .082, n=8, at=(1.794, y, .542), turn=(0,30,0), finish='steel')
        k.drum(.077, .103, n=8, at=(1.96, y, .577), finish='brass')
    k.pipe([(2.075, -.60, 1.028), (1.96, -.50, .61), (1.96, .38, .61)],
           .059, n=8, ends=(None, None), finish='line')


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
