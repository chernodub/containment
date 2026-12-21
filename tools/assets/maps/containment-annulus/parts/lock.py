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
        # Removable tread with two sunk lifting handles in a recessed liner.
        k.plate(rect(48/32, 78/32, .12), .055, at=(x/32, -13.5, -.042),
                holes=[rect(.52, .14, .035, y=u/32) for u in (-33, 33)],
                finish='liner')
        box(x, 432, 46, 54, -.024, .021, 'apron' if x != 1195 else 'deck', 4)
        for u in (-33, 33):
            box(x, 432+u, 11, 1.6, -.02, .02, 'steel')

    # The next pressure boundary sits behind the last tread. Recess both
    # shutters between stepped jambs, leaving the full centre aisle visible.
    box(1283, 432, 12, 118, -.21, .028, 'dark')
    box(1287, 432, 6, 116, -.14, 1.86, 'night')
    box(1281, 432, 16, 117, 1.79, 1.98, 'liner', 2)
    box(1280, 432, 10, 94, 1.93, 2.035, 'satin', 2)
    box(1273, 432, 2, 48, 1.81, 1.89, 'lamp', 0, 'trim')

    for sign, leaf in ((-1, 'door-left'), (1, 'door-right')):
        def side(x, offset, *args):
            box(x, 432 + sign*offset, *args)

        def hub(x, u, radius, lo, hi, finish, group='static', bore=None):
            k.plate(circle(radius/32, n=12), hi-lo,
                    holes=[] if bore is None else [circle(bore/32, n=12)],
                    at=(x/32, -(432+sign*u)/32, lo), finish=finish, group=group)

        side(1284, 25, 4, 48, -.04, 1.84, 'slate')
        side(1281, 26, 4, 41, .18, 1.61, 'liner', 2)
        side(1279, 26, 3, 36, .34, 1.53, 'satin', 1)
        side(1278, 53, 21, 14, -.16, 2.01, 'iron', 2)
        side(1270, 53, 9, 10, .09, 1.91, 'ceramic', 1)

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

        # Recessed roller carriages on the blades pass under the cap
        # (2.44 high under a 2.45 soffit), inside both receiver cheeks.
        for u in (13, 46):
            side(1049.8, u, 7.6, 15, 2.32, 2.43, 'steel', 1, leaf)
            hub(1050, u, 2.7, 2.412, 2.44, 'dark', leaf, bore=1.35)
        side(1050, 29, 3, 16, 2.36, 2.42, 'liner', 0, leaf)

        # Keep both moving blades inside their receivers, even on snap-open.
        north = sign < 0
        h = 2.48
        side(1043.4, 89, 2.6, 66, -.24, h, 'shell')
        side(1058, 89, 7, 66, -.25, h+.04, 'iron')
        side(1051, 121, 18, 5, -.28, h+.08, 'hull')
        side(1050, 89, 17, 66, -.39, -.066, 'pad')
        side(1051, 89, 21, 65, 2.45, 2.59, 'violet', 2)
        # Open drive well. Two polished rams enter the crosshead from
        # the outer end, with an annular clutch seated over the inner end.
        side(1051, 89, 17, 53, 2.53, 2.61, 'night', 2)
        for x in (1043, 1059):
            side(x, 89, 4, 45, 2.56, 2.69, 'satin', 1)
        for x in (1048, 1054):
            for a, b, radius, finish in ((87, 100, .054, 'alloy'),
                                         (96, 110, .085, 'liner'),
                                         (95, 98, .091, 'brass')):
                k.pipe([(x/32, -(432+sign*u)/32, 2.684) for u in (a, b)],
                       radius=radius, n=10, ends=(None, None), finish=finish, group='trim')
        side(1051, 87, 15, 6, 2.58, 2.78, 'iron', 1)
        side(1051, 107, 16, 6, 2.57, 2.79, 'ceramic', 1)
        hub(1051, 77, 7.6, 2.56, 2.73, 'liner')
        hub(1051, 77, 6.7, 2.69, 2.8, 'steel', bore=4.5)
        hub(1051, 77, 3, 2.7, 2.765, 'brass')
        for u in (65, 113):
            side(1052, u, 22, 8, 2.55, 2.72, 'steel', 1)
        # Recessed white diffuser on a violet backing, between steel lips.
        side(1042.2, 65, 3.4, 16, -.08, h-.04, 'lens', 1, 'trim')
        side(1041, 65, 1.8, 8, .14, h-.13, 'uv', 0, 'trim')
        side(1040.6, 65, 1.2, 5, .19, h-.18, 'lamp', 0, 'trim')
        for u in (59, 71):
            side(1041.8, u, 3.2, 3, .04, h+.02, 'steel', .6)
        side(1042.5, 65, 4.7, 17, -.19, .12, 'dark', 1)
        # Glass terminates in a shallow fork at the diffuser foot.
        side(1026, 65, 32, 16, -.09, .009, 'liner', 1)
        side(1025, 65, 29, 7, -.05, .017, 'cold')
        for u in (59, 71):
            side(1026, u, 31, 3, -.06, .021, 'steel')
        side(1037, 65, 8, 14, -.07, .03, 'iron', 1)
        side(1151, 50, 192, 7, -.08, .016, 'iron', 1)
        side(1152, 50, 191, 3, -.04, .032, 'steel', 1)
        side(1266, 50, 39, 8, -.1, .045, 'dark', 2)

        for x in (1070, 1134, 1206, 1260):
            side(x, 53, 14, 10, -.05, .084, 'dark', 1)
            side(x, 52, 9, 9, .046, .122, 'steel', 1)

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
            side(x, 65, 33, 7, top+.09, top+.15, 'liner', 1)
            side(x, 65, 21, 4, top+.11, top+.18, 'steel')
            if north:
                # Deep service windows face the aisle below the ceramic lip.
                side(x, 56, 48, 5, .24, top-.08, 'liner', 1)
                side(x, 54, 42, 4, .32, top-.16, 'night', 1)
                side(x, 52, 38, 3, .37, top-.37, 'slate', 1)
                side(x, 52, 26, 2, top-.3, top-.24, 'field', 0, 'trim')
            for end in (-29, 29):
                side(x+end, 68, 6, 23, .06, top+.17, 'steel', 1)

    box(1052, 367, 15, 13, 2.68, 2.81, 'dark', 2)
    box(1052, 367, 10, 9, 2.76, 2.87, 'ice', 2, 'door-lamp')

    # Inclined manual release on the inboard side of the upper receiver.
    box(1033, 323, 19, 21, -.23, 1.09, 'dark', 3)
    with k.placed(at=(1033/32, -323/32, 1.24), turn=(28, 0, -90)):
        k.plate(rect(.57, .72, .07), .41, at=(0, -.095, -.428), finish='ceramic')
        def part(shape, depth, at, finish):
            k.plate(shape, depth, at=at, finish=finish, group='trim')

        part(rect(.45, .63, .05), .055, (0, -.115, -.055), 'indigo')
        part(circle(.147, n=12), .03, (0, 0, -.018), 'night')
        k.plate(circle(.139, n=12), .065, holes=[circle(.096, n=12)],
                at=(0, 0, -.009), finish='steel', group='trim')
        part(circle(.089, n=12), .038, (0, 0, .003), 'rubber')
        part(rect(.127, .045, .012), .03, (0, 0, .019), 'brass')

        # Gallery stock. The 44 by 33 mm return is sheared along its slope.
        tab = plate([(-.405, -.010), (-.139, -.010), (-.139, .006),
                     (-.395, .006), (-.351, .039), (-.3546, .0438),
                     (-.3986, .0108), (-.405, .005)], .100, edge=.0007)
        for v in tab.verts:
            if v[1] > .03:
                v[:2] += (v[2]-.05)*.16*.8, (v[2]-.05)*.16*.6
        k.add(tab, at=(-.05, 0, 0), turn=(90, 0, 90), finish='tape', group='trim')
