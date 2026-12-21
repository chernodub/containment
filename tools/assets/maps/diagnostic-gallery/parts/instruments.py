"""Twin pressure circuits and the gallery's wall-mounted observer."""
from math import atan2, degrees, hypot
from kit.shapes import rect


def pump(k):
    def cover(mat, x, y, w, d, bottom, top, radius=.05):
        k.plate(rect(w, d, radius), top-bottom, at=(x, y, bottom),
                finish=mat, edge=min(.022, (top-bottom)*.22))

    def axial(mat, x, y, z, radius, length, lip=0):
        k.drum(radius, length, lip, .075, n=16, turn=(0, 90, 0),
               at=(x, y, z), finish=mat)

    cover('rubber', 0, 0, 5.08, 2.39, -.06, .08, .16)
    cover('dark', 0, 0, 166/32, 80/32, .05, .165, .14)
    for y in (-1.085, 1.085):
        cover('iron', 0, y, 4.65, .115, .14, .21)
        for x in (-2.425, 2.425):
            k.drum(.078, .08, n=6, at=(x, y, .18), finish='steel')

    # Common drive with a detachable ribbed lid and a recessed telltale.
    cover('pad', -1.54, -.06, 1.52, 1.62, .13, .29, .13)
    cover('enamel', -1.54, -.06, 1.39, 1.49, .24, .69, .16)
    # The casing doubles as a service shelf. The open lid rests against
    # the rear cooling fins, with the foam insert facing the mechanic.
    def block(mat, x, y, w, d, bottom, top):
        k.plate(rect(w, d, 0), top-bottom, at=(x, y, bottom), finish=mat, edge=0)

    for i in range(6):
        block('bus', -2.04+i*.2, .54, .09, .25, .65, .77)
    cover('ochre', -1.54, -.37, 1.24, .69, .67, .78, .07)
    block('rubber', -1.54, -.37, 1.15, .60, .76, .806)
    for y in (-.51, -.23):
        block('night', -1.54, y, 1.04, .21, .79, .823)
    for x in (-1.98, -1.10):
        axial('iron', x, -.025, .782, .052, .21)
        block('steel', x, -.72, .12, .07, .706, .79)
    with k.placed(at=(-1.54, -.015, .775), turn=(22, 0, 0)):
        cover('ochre', 0, .30, 1.24, .60, -.065, .018, .06)
        block('hull', 0, .30, 1.12, .49, 0, .041)
        for x in (-.36, .36):
            block('tread', x, .30, .11, .45, .03, .075)

    # Matching ceramic probes. The lower slot is empty while its probe
    # is screwed into the brass test tee on the forward cylinder.
    def probe(x, y, z):
        axial('steel', x+.296, y, z, .045, .36)
        axial('shell', x-.13, y, z, .093, .59)
        axial('ochre', x+.115, y, z, .103, .14)
        axial('dark', x-.40, y, z, .098, .13)
        axial('bus', x-.26, y, z, .10, .065)

    probe(-1.54, -.23, .886)

    # One top-reading dial per circuit. The unequal needle angles show
    # the pressure drop across the sample loop.
    def gauge(x, y, base, angle):
        k.drum(.115, .18, n=8, at=(x, y, base), finish='brass')
        k.drum(.29, .14, n=16, at=(x, y, base+.127), finish='dark')
        k.drum(.248, .041, n=16, at=(x, y, base+.197), finish='shell')
        with k.placed(at=(x, y, base+.21), turn=(0, 0, angle)):
            block('pad', 0, .069, .044, .26, 0, .031)
        k.drum(.052, .05, n=8, at=(x, y, base+.23), finish='iron')

    for y, z, r, end, metal in (
        (-.44, .475, .27, 1.21, 'cold'),
        (14/32, .455, .21, .69, 'iron'),
    ):
        for x in (.02, end-.25):
            block('rubber', x, y, .32, 2*r+.13, .135, .245)
            block('slate', x, y, .23, 2*r+.05, .212, z-.04)
        axial('steel', -.52, y, z, .106, .79)
        axial('dark', -.765, y, z, .177, .26)
        axial('iron', -.31, y, z, .16, .22)
        axial(metal, (end-.25)/2, y, z, r, end+.25, .038)
        for x in (.02, end-.25):
            axial('dark', x, y, z, r+.023, .10)
        axial('slate', end+.035, y, z, r*.82, .15)
        axial('brass', end+.126, y, z, .128, .125)
    gauge(.08, .4375, .665, 49)
    k.drum(.134, .27, n=8, at=(-.31, -.44, .582), finish='iron')
    gauge(-.31, -.44, .656, -36)
    k.drum(.14, .29, n=8, at=(1.03, -.44, .791), finish='brass')
    axial('iron', .921, -.44, .874, .103, .17)
    probe(.49, -.44, .874)

    # Replaceable sample pot in the smaller return. The bail bridges
    # the removable cap, clear of the two side unions.
    x, y = 1.195, 14/32
    for mat, radius, height, z in (
        ('rubber', .35, .10, .194), ('enamel', .31, .56, .49),
        ('steel', .33, .075, .302), ('dark', .345, .087, .759),
        ('brass', .30, .079, .823), ('hull', .229, .052, .872),
    ):
        k.drum(radius, height, n=16, at=(x, y, z), finish=mat)
    for dx in (-.15, .15):
        block('steel', x+dx, y, .065, .094, .88, .983)
    block('steel', x, y, .36, .094, .958, 1.013)
    axial('steel', .878, y, .455, .092, .19)
    axial('iron', 1.517, y, .455, .134, .174)

    # Both elbows terminate below the plate on the ship's pipe centres.
    drop = (539-479)/32
    for start, row, port, z, mat in (
        (1.55, y, (714-700)/32, .455, 'steel'),
        (1.34, -.44, (714-710)/32, .475, 'iron'),
    ):
        points = [(start, row, z), (drop, row, z)]
        if row != port:
            points.append((drop, port, z))
        k.pipe([*points, (drop, port, -.06)], .089, bend=.14,
               ends=(None, None), n=10, finish=mat)
        k.drum(.148, .135, n=8, at=(drop, port, .192), finish='dark')
        k.drum(.117, .067, n=10, at=(drop, port, .269), finish='brass')


def observer(k):
    # The eye looks past the right trunnion at the engineer's jacks.
    pivot = (401/32, -356/32, 2.64)
    k.pivot('eye', pivot)
    with k.placed(at=pivot):
        # Feed the stationary journal from the back plate. Even the bottom
        # of the pitched lens stays above the line throughout the swivel.
        k.plate(rect(.36, .915, .045), .102, at=(0, .4025, -.605), finish='slate', edge=.017)
        k.plate(rect(.5, .28, .04), .813, at=(0, .68, -.673), finish='iron')
        k.drum(.082, .19, n=16, at=(0, 0, -.474), finish='iron')
        k.drum(.055, .155, n=12, at=(0, .510, -.453), turn=(90, 0, 0), finish='dark')
        k.drum(.028, .46, n=10, at=(0, .265, -.453), turn=(90, 0, 0), finish='rubber')
        k.drum(.105, .24, n=16, at=(0, 0, -.29), finish='pad', group='eye')

        yaw = degrees(atan2(-34, 45))
        pitch = degrees(atan2(1.34*32, hypot(34, 45)))
        with k.placed(turn=(pitch, 0, yaw)):
            def hood(mat, y, w, d, h):
                k.plate(rect(w, d, .05), h, at=(0, y, -h/2),
                        finish=mat, edge=.024, group='eye')

            hood('shell', .035, .51, .62, .39)
            hood('slate', .27, .54, .155, .43)
            hood('pad', -.26, .37, .135, .272)
            for mat, y, radius, depth in (
                ('pad', -.343, .163, .14),
                ('night', -.41, .141, .09),
                ('sodium', -.467, .115, .072),
                ('night', -.507, .049, .045),
            ):
                k.drum(radius, depth, n=16, at=(0, y, 0), turn=(90, 0, 0),
                       finish=mat, group='eye')


def build(kit):
    with kit.placed(at=(479/32, -714/32, 0)):
        pump(kit)
    observer(kit)
