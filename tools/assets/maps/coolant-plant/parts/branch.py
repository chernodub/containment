"""A live seawater circuit and an isolated, burst bypass on the same bed."""

from math import sin
from kit.shapes import lathe, plate, rect, ring_points
from kit import surface


def xyz(x, y, z):
    return x/32, -y/32, z


def skid(k):
    with k.placed(at=xyz(1040, 472, 0)):
        k.plate(rect(6.5, 4, .14), .16, at=(0, 0, -.09), finish='pad')
        k.plate(rect(6.47, 3.96, .13), .13, at=(0, 0, .04), finish='iron')
        tray = k.plate(rect(6.37, 3.87, .1), .11, at=(0, 0, .13), finish='hull', cut=.21)
        surface.grime(tray, .32, amount=.63)
        for x in (-3.03, 3.03):
            for y in (-1.78, 1.78):
                k.drum(.093, .075, at=(x, y, .26), finish='steel', n=6)
        for x in (-2.44, 2.44):
            k.plate(rect(.7, .109, .026), .067, finish='ochre', at=(x, -1.904, .165))
        # A shielded work strip projects over the walk, below the coupling.
        k.plate(rect(1.42, .236, .055), .205, finish='dark', at=(0, -1.89, .17))
        k.plate(rect(1.23, .153, .031), .085, finish='live', at=(0, -1.955, .314))
        k.plate(rect(1.35, .101, .025), .065, finish='jacket', at=(0, -1.849, .352))

def control(k, y):
    """The bright stop bar runs across the pipe. Both spindle keys are pinned to it."""
    with k.placed(at=xyz(949, y, 1.09)):
        k.lathe([(0, -.241), (.194, -.241), (.27, -.12), (.27, .096), (.195, .23),
                 (.19, .29), (0, .29)], finish='hot', sides=16)
        k.drum(.227, .095, at=(0, 0, .297), finish='dark')
        k.drum(.089, .29, at=(0, 0, .44), finish='brass', n=12)
        # Through-spokes, open rim, opposing flats on the lock nut.
        with k.placed(at=(0, 0, .545)):
            k.lathe([(.289, -.04), (.328, -.063), (.37, -.038), (.37, .034),
                     (.326, .067), (.289, .043)], sides=32, finish='oxide', wear=.93)
            for a in (0, 90):
                k.plate(rect(.65, .072, .023), .077, at=(0, 0, -.044), turn=a, finish='oxide')
            k.drum(.11, .143, n=8, finish='iron')
            k.drum(.063, .097, at=(0, 0, .088), n=6, finish='brass')
            k.plate(rect(.208, .045, .008), .037, at=(0, 0, .11), finish='ochre')
            # Each tongue is fixed to a stop, with a folded witness strip on top.
            k.plate(rect(.175, .38, .026), .083, at=(0, -.329, -.001), finish='dark')
            k.drum(.062, .104, at=(0, -.214, .059), finish='steel', n=6)
            strip = plate([(-.35, -.010), (-.084, -.010), (-.084, .006),
                           (-.340, .006), (-.296, .039), (-.2996, .0438),
                           (-.3436, .0108), (-.35, .005)], .100, edge=.0007)
            for v in strip.verts:
                if v[1] > .03:
                    v[:2] += (v[2] - .05) * .16 * .8, (v[2] - .05) * .16 * .6
            k.add(strip, at=(-.05, -.198, .082), turn=(90, 0, 90), finish='tape')


def feed(k):
    # A tee ahead of both stops. The cold discharge and the hot suction
    # penetrate separate risers at the back of the well.
    for x, mat, radius, path in [
        (967, 'copper', .19, [(967, 387, -1.72), (967, 387, 1.09),
                              (967, 508, 1.09), (979, 508, 1.09)]),
        (994, 'cold', .205, [(994, 387, -1.72), (994, 387, 1.2), (994, 491, 1.2)]),
    ]:
        k.pipe([xyz(*p) for p in path], radius, bend=.33, ends=(None, None), finish=mat)
        k.drum(.334, .29, at=xyz(x, 387, -.86), finish='dark')
        k.drum(.363, .11, at=xyz(x, 387, -.7), finish='steel')
        for y in (414, 467):
            z = path[1][2]
            k.plate(rect(.39, .186, .02), z-.21, at=xyz(x, y, .2), finish='dark')
            k.drum(radius+.051, .133, at=xyz(x, y, z), turn=(90, 0, 0), finish='iron')
    k.pipe([xyz(968, 458, 1.09), xyz(928, 458, 1.09)], .175,
           ends=(None, None), finish='hot')
    k.drum(.248, .15, at=xyz(938, 458, 1.09), turn=(0, 90, 0), finish='steel')
    k.pipe([xyz(949, 457, 1.09), xyz(949, 524, 1.09), xyz(949, 524, .5),
            xyz(949, 437, .5), xyz(949, 437, 1.51)], .167, bend=.27,
           ends=(None, None), finish='hot')
    for y in (475, 508):
        control(k, y)
    # The short drain opposite the stolen inlet has been left disconnected.
    with k.placed(at=xyz(1017, 466, .17)):
        k.drum(.224, .46, finish='dark', at=(0, 0, .22))
        k.lathe([(.137, .42), (.24, .42), (.278, .52), (.278, .59), (.137, .59)],
                finish='brass', sides=16)
        k.drum(.15, .043, finish='night', at=(0, 0, .448))
        k.fasteners(ring_points(6, .212, .578), size=.045, finish='steel')


def fracture(k, x, direction):
    """Distort the two walls of one hollow section together, peeling back the crown."""
    rim = lathe([(.261, -.81), (.322, -.81), (.324, -.30), (.324, -.15),
                 (.325, -.012), (.308, .01), (.261, 0), (.261, -.14),
                 (.261, -.31)], sides=32, r=0)
    # A split liner follows the torn wall, stopping short of the raw lip.
    liner = lathe([(.224, -.57), (.277, -.57), (.277, -.077),
                   (.242, -.077), (.224, -.105)], sides=32, r=0)
    turn = (0, 90, 0) if direction == 1 else (180, 90, 0)
    for v in rim.verts:
        u, front, depth = v
        # The top flap folds up and toward the pump on only the west half.
        top = max(0, -u / .325)
        f = max(0, 1 + depth/.30)
        tear = sin(27 * front + 9 * u)*.08 + sin(15*u - 5*front)*.05
        v[2] += f * (tear-.07*front)
        if direction == 1:
            v[0] -= top**2 * f**1.5 * .35
            v[2] += top * f * (.20 - .18*f)
        else:
            v[1] += .11 * f * min(0, front/.32)
    for v in liner.verts:
        u, front, depth = v
        v[2] += max(0, 1 + depth/.30) * (.06*sin(27*front + 9*u) + .05*sin(15*u - 5*front))
    torn = k.add(rim, 'hot', at=xyz(x, 444, 2.64), turn=turn)
    surface.tint(torn, 0x692C1B, lambda v: surface.noise(v, 6, 12), .72)
    surface.tint(torn, 0xF5C27C, lambda v: 1-abs(v[:,0]-x/32)/.14, .92)
    k.add(liner, 'dark', at=xyz(x, 444, 2.64), turn=turn)
    k.drum(.286, .075, at=xyz(x-direction*18, 444, 2.64), turn=(0, 90, 0), finish='night')


def header(k):
    # The raised bypass comes off the downstream end of the isolation loop.
    for sign, x, end, outer in [(1, 949, 1029, 1008), (-1, 1118, 1047, 1068)]:
        zz = 1.32 if sign == 1 else .16
        elbow = k.pipe([xyz(x, 437 if sign == 1 else 444, zz), xyz(x, 444, 2.64),
                        xyz(outer, 444, 2.64)], radius=.318, bend=.52, n=24,
                       ends=('swage', None), finish='hot', detail='iron')
        surface.tint(elbow, 0x683523, lambda v: surface.noise(v, 3.86, 2)**2, .92)
        surface.tint(elbow, 0xE2A565, lambda v: surface.noise(v, 7.83, 8)**3, .56)
        if sign == -1:
            k.drum(.453, .216, at=xyz(x, 444, .297), finish='dark')
            k.fasteners(ring_points(8, .392, .39), at=xyz(x, 444, 0), size=.056, finish='steel')
        else:
            k.drum(.225, .185, at=xyz(x, 437, 1.30), finish='copper')
        # Lagging cut back to expose the joints. The wool projects past the jacket.
        with k.placed(at=xyz(outer-sign*2, 444, 2.64), turn=(0, 90*sign, 0)):
            def sleeve(mat, profile, sides=16):
                k.add(lathe(profile, sides=sides, r=0), mat, wear=.68)

            sleeve('ivory', [(.29,-.71), (.386,-.71), (.386,-.315), (.35,-.26), (.29,-.26)])
            sleeve('deep', [(.35,-.72), (.414,-.72), (.414,-.409), (.35,-.409)])
            sleeve('steel', [(.36,-.619),(.428,-.619),(.428,-.566),(.36,-.566)])
            if sign == 1:
                k.drum(.383, .29, finish='oxide')
                for dz in (-.086, .086):
                    k.drum(.424, .109, at=(0, 0, dz), finish='iron')
                k.fasteners(ring_points(8, .373, .13), size=.062, finish='steel')
                k.drum(.383, .051, at=(0, 0, -.19), finish='brass')
            else:
                sleeve('rubber', [(.29,-.29), (.366,-.29), (.366,.26), (.29,.26)])
                sleeve('brass', [(.32,-.21), (.405,-.21), (.478,-.14),
                                 (.478,.108), (.404,.17), (.32,.17)], 8)
                sleeve('steel', [(.31,.23), (.383,.23), (.383,.30), (.31,.30)])
        fracture(k, end, sign)
        # Web saddles, behind the line so neither obscures the fracture.
        stand = 981 if sign == 1 else 1091
        k.plate(rect(.57, .81, .068), .183, at=xyz(stand, 444, .194), finish='dark')
        k.plate(rect(.22, .43, .033), 2.08, at=xyz(stand, 444, .32), finish='slate')
        k.drum(.365, .16, at=xyz(stand, 444, 2.64), turn=(0, 90, 0), finish='jacket')


def keeper(k):
    # A removable spanner in a reachable sprung keeper between the motor feet.
    with k.placed(at=xyz(1101, 528, .215)):
        k.add(plate(rect(.91, .476, .049), .158,
                    recesses=[(rect(.825, .392, .036), .115, .012)]), 'iron')
        k.add(plate(rect(.798, .367, .03), .037), 'night', at=(0, 0, .027))
        jaw = [(-.46,-.064), (.15,-.064), (.235,-.178), (.378,-.178),
               (.46,-.099), (.285,-.099), (.23,0), (.285,.099), (.46,.099),
               (.378,.178), (.235,.178), (.15,.064), (-.46,.064)]
        k.add(plate([(.82*x, .90*y) for x,y in jaw], .072, r=0), 'steel', at=(0, 0, .055))
        k.add(plate(rect(.107,.44,.015), .058), 'ochre', at=(-.214,0,.117))


def witness(k):
    # The ship's last intact eye, independent of the two pipe saddles.
    pivot = xyz(1059, 461, 1.62)
    k.pivot('eye', pivot)
    with k.placed(at=pivot):
        k.plate(rect(.63, .93, .12), .17, at=(0, .18, -1.42), finish='iron')
        k.plate(rect(.26, .36, .05), .96, at=(0, .27, -1.32), finish='sea')
        k.plate(rect(.38, .68, .067), .18, at=(0, .14, -.56), finish='dark')
        k.drum(.132, .19, n=16, at=(0, 0, -.401), finish='brass', group='eye')
        k.drum(.093, .25, n=16, at=(0, 0, -.242), finish='steel', group='eye')
        with k.placed(turn=(29, 0, -31)):
            k.plate(rect(.58, .69, .063), .46, at=(0, .036, -.23), finish='cold', group='eye')
            k.plate(rect(.62, .21, .075), .51, at=(0, .28, -.255), finish='deep', group='eye')
            for mat, y, rad, length in [
                ('rubber', -.286, .221, .224), ('night', -.405, .187, .116),
                ('amber', -.473, .142, .093), ('pad', -.538, .063, .113),
            ]:
                k.drum(rad, length, n=20, at=(0,y,0), turn=(90,0,0), finish=mat, group='eye')


def build(kit):
    skid(kit)
    feed(kit)
    header(kit)
    keeper(kit)
    witness(kit)
