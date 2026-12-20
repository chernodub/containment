"""East pressure lock. Plan dimensions in GU, elevations in metres."""
from kit.shapes import circle, plate, rect


def build(k):
    def box(x, y, w, d, lo, hi, finish, r=0, group='static'):
        k.plate(rect(w/32, d/32, r/32), hi-lo, at=(x/32, -y/32, lo),
                finish=finish, group=group)

    # A continuous pan below both service trenches and the removable walkway.
    box(1165, 432, 250, 264, -.72, -.36, 'night')
    box(1164, 432, 248, 154, -.43, -.046, 'hull')
    box(1171, 432, 236, 114, -.12, -.012, 'apron')
    box(1032, 432, 44, 112, -.09, .006, 'race', 5)
    box(1031, 432, 14, 106, -.04, .019, 'iron', 2)
    for x in (1083, 1139, 1195, 1251):
        box(x, 432, 54, 93, -.058, .004, 'deck', 4)
    box(1285, 432, 10, 124, -.21, .027, 'dark')

    for sign, leaf in ((-1, 'door-left'), (1, 'door-right')):
        def side(x, offset, *args):
            box(x, 432 + sign*offset, *args)

        # Both tongues cross the centreline, on opposite sides of the seam.
        # Swept envelope x1045.2..1053.6, offset <=117. No lintel across the lane.
        side(1050, 30, 5, 58, -.033, 2.4, 'dark', 0, leaf)
        side(1050-sign*1.22, 1.42, 2.16, 3.16, -.01, 2.38, 'steel', 0, leaf)
        side(1047.6, 30, 1.8, 53, .08, 2.33, 'iron', 0, leaf)
        side(1052.6, 30, 2, 50, .14, 2.29, 'slate', 0, leaf)
        side(1047, 6, 2, 3, .04, 2.36, 'steel', 0, leaf)
        with k.placed(at=(1046/32, -(432+sign*30)/32, 1.21), turn=(90, 0, -90)):
            k.plate(rect(1.31, 1.93, .18), .056, at=(0, 0, -.056),
                    finish='porcelain', group=leaf)
        for z in (.38, 1.82):
            side(1046.5, 12, 1.8, 11, z, z+.23, 'shell', 0, leaf)
            side(1046, 11, 1.6, 8, z+.05, z+.18, 'steel', 0, leaf)

        # Keep both moving blades inside their receivers, even on snap-open.
        north = sign < 0
        h = 2.48
        side(1043.4, 89, 2.6, 66, -.24, h, 'shell')
        side(1058, 89, 7, 66, -.25, h+.04, 'iron')
        side(1051, 121, 18, 5, -.28, h+.08, 'hull')
        side(1050, 89, 17, 66, -.39, -.066, 'pad')
        side(1051, 89, 21, 65, 2.45, 2.59, 'violet', 2)
        side(1051, 89, 16, 57, 2.54, 2.67, 'ceramic', 4)
        for u in (65, 113):
            side(1052, u, 22, 8, 2.55, 2.72, 'steel', 1)
        # Recessed white diffuser on a violet backing, between steel lips.
        side(1042.2, 65, 3.4, 16, -.08, h-.04, 'lens', 1, 'trim')
        side(1041, 65, 1.8, 8, .14, h-.13, 'uv', 0, 'trim')
        side(1040.6, 65, 1.2, 5, .19, h-.18, 'lamp', 0, 'trim')
        for u in (59, 71):
            side(1041.8, u, 3.2, 3, .04, h+.02, 'steel', .6)
        side(1042.5, 65, 4.7, 17, -.19, .12, 'dark', 1)
        side(1151, 50, 192, 7, -.08, .016, 'iron', 1)
        side(1152, 50, 191, 3, -.04, .032, 'steel', 1)
        side(1266, 50, 39, 8, -.1, .045, 'dark', 2)

        # Shield cassettes along the inner bank. The outer trough is deep
        # enough to show the looms passing under the transverse saddles.
        side(1173, 67, 226, 22, -.29, .17, 'dark', 1)
        side(1174, 128, 232, 8, -.41, .32, 'ash', 2)
        side(1284, 94, 12, 74, -.44, .47, 'hull', 2)
        for u, z, radius, finish in ((85, -.16, .15, 'dark'),
                                     (98, -.12, .21, 'grip'),
                                     (112, -.14, .18, 'rubber')):
            y = -(432+sign*u)/32
            k.pipe([(1059/32, y, z), (1282/32, y, z)], radius=radius,
                   n=12, ends=(None, None), finish=finish, group='trim')
        for x in (1068, 1140, 1212, 1276):
            side(x, 100, 11, 57, -.42, .24, 'ash', 2)
            side(x, 99, 7, 55, .19, .31, 'iron', 1)
        for i, x in enumerate((1098, 1170, 1242)):
            top = (1.92-i*.37) if north else .38
            side(x, 68, 70, 19, .09, top, 'violet', 3)
            side(x, 63, 65, 13, .13, top+.08, 'ceramic', 3)
            side(x, 65, 47, 10, top+.03, top+.13, 'porcelain', 2)
            for end in (-29, 29):
                side(x+end, 68, 6, 23, .06, top+.17, 'steel', 1)

    box(1052, 367, 15, 13, 2.68, 2.81, 'dark', 2)
    box(1052, 367, 10, 9, 2.76, 2.87, 'ice', 2, 'door-lamp')

    # Inclined manual release on the inboard side of the upper receiver.
    box(1033, 340, 19, 21, -.23, 1.09, 'dark', 3)
    with k.placed(at=(1033/32, -340/32, 1.24), turn=(28, 0, -90)):
        k.plate(rect(.57, .72, .07), .41, at=(0, -.095, -.428), finish='ceramic')
        def part(shape, depth, at, finish):
            k.plate(shape, depth, at=at, finish=finish, group='trim')

        part(rect(.45, .63, .05), .055, (0, -.115, -.055), 'indigo')
        part(circle(.125, n=12), .04, (0, 0, -.019), 'steel')
        part(circle(.089, n=12), .038, (0, 0, .003), 'rubber')
        part(rect(.127, .045, .012), .03, (0, 0, .019), 'brass')

        # Gallery stock. The 44 by 33 mm return is sheared along its slope.
        tab = plate([(-.35, -.010), (-.084, -.010), (-.084, .006),
                     (-.340, .006), (-.296, .039), (-.2996, .0438),
                     (-.3436, .0108), (-.35, .005)], .100, edge=.0007)
        for v in tab.verts:
            if v[1] > .03:
                v[:2] += (v[2]-.05)*.16*.8, (v[2]-.05)*.16*.6
        k.add(tab, at=(-.05, 0, 0), turn=(90, 0, 90), finish='tape', group='trim')
