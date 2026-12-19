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
    cover('hull', -1.56, -.03, 1.16, 1.22, .65, .724, .12)
    cover('enamel', -1.56, -.03, 1.08, 1.14, .70, .759, .10)
    for i in range(5):
        cover('bus', -1.94+i*.145, -.03, .072, .89, .73, .793, .03)
    cover('pad', -1.17, -.28, .155, .43, .73, .781)
    cover('sleeper', -1.17, -.365, .078, .18, .757, .798, .03)

    # Each piston rod enters the gearbox through a separate packing gland.
    # The discharge turns back along the barrel and drops into the skid.
    for y, z, r, end, side, metal in (
        (-.44, .475, .27, 1.71, -.91, 'cold'),
        (.32, .414, .195, 1.26, .79, 'iron'),
    ):
        for x in (.02, end-.31):
            cover('rubber', x, y, .32, 2*r+.13, .135, .245)
            cover('slate', x, y, .23, 2*r+.05, .212, z-.04)
        axial('steel', -.52, y, z, .106, .79)
        axial('dark', -.765, y, z, .177, .26)
        axial('iron', -.31, y, z, .16, .22)
        axial(metal, (end-.25)/2, y, z, r, end+.25, .038)
        for x in (.02, end-.31):
            axial('dark', x, y, z, r+.023, .10)
        axial('slate', end+.035, y, z, r*.82, .15)
        axial('steel', end+.126, y, z, .128, .125)
        x = end+.49
        k.pipe([(end+.13, y, z), (x, y, z), (x, side, z),
                (.54, side, z), (.54, side, -.03)],
               .076, bend=.15, ends=(None, None), n=10, finish='iron' if y < 0 else 'steel')
        k.drum(.133, .15, n=12, at=(.54, side, .205), finish='dark')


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
