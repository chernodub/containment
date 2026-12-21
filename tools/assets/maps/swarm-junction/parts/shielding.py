"""North pressure lock and the first exposed shielding bank. Original MIT art."""
from kit.shapes import outline


def build(k):
    # Horizontal dimensions in plan units, elevations in metres.
    def block(x, y, w, d, bottom, top, finish, radius=0, group='static'):
        a, b = w / 64, d / 64
        rim = outline([(-a, -b), (a, -b), (a, b), (-a, b)],
                      r=radius / 32 if radius >= 2 else 0, steps=2)
        k.plate(rim, top - bottom, at=(x / 32, -y / 32, bottom),
                finish=finish, group=group)

    # Recessed continuation under the door, with uninterrupted longitudinal runners.
    block(900, -51, 166, 187, -.48, -.09, 'hull')
    block(900, -51, 115, 186, -.15, -.015, 'deck')
    block(900, -52, 73, 182, -.08, 0, 'jacket', 3)
    for sign, leaf in ((-1, 'door-left'), (1, 'door-right')):
        def side(offset, *args):
            block(900 + sign * offset, *args)

        side(48, -52, 8, 185, -.12, -.005, 'iron', 1)
        side(47, -53, 3, 183, -.06, .008, 'steel', .7)

        # The two skins stop short of centre. Opposite rebates lap by .32u.
        side(30, 32, 58, 5, -.035, 2.4, 'dark', .65, leaf)
        side(1.42, 32 + sign * 1.22, 3.16, 2.16, -.02, 2.38,
             'steel', .25, leaf)
        side(30, 34.7, 53, 2, .08, 2.33, 'cold', .8, leaf)
        side(29, 35.8, 41, 1.5, .31, 2.13, 'slate', .6, leaf)
        side(29, 36.35, 37, 1.1, .41, 2.02, 'deep', .5, leaf)
        side(6, 36.25, 3, 2.4, .035, 2.37, 'steel', .8, leaf)
        side(31, 29.3, 50, 2, .14, 2.29, 'iron', .7, leaf)
        side(32, 32, 47, 7, 2.29, 2.39, 'steel', 1.4, leaf)

        # Folded armour wraps a smoked inspection slit. The two diagonal
        # knees land on the meeting stiles. All faces clear the pocket at 38.
        def skin(points, front, finish):
            rim = outline([(sign*x/32, z) for x,z in points], r=0)
            k.plate(rim, (front-36.25)/32, at=(900/32, -36.25/32, 0),
                    turn=(90, 0, 0), finish=finish, group=leaf)

        skin([(9,.39),(47,.39),(47,1.26),(24,1.26),(9,.89)], 37.47, 'jacket')
        skin([(9,1.39),(47,1.39),(47,2.06),(16,2.06),(9,1.86)], 37.39, 'hull')
        skin([(13,1.5),(42,1.5),(42,1.89),(17,1.89),(13,1.77)], 37.72, 'lens')
        side(28, 37.68, 23, .42, 1.52, 1.58, 'steel', 0, leaf)
        skin([(5,.69),(25,1.16),(46,1.16),(46,1.32),(23,1.32),(5,.91)], 37.66, 'steel')
        side(10, 36.95, 8, 1.08, .64, 1.19, 'iron', 0, leaf)
        side(10, 37.61, 5, .68, .76, 1.08, 'brass', 0, leaf)
        side(30, 36, 44, 1.3, .11, .26, 'iron', 0, leaf)

        # Box girder spanning from the jamb to the outer stop. Clear channel
        # y=27.5..38, z=-.06..2.44, extending to offset 119 (full throw 117).
        side(89.5, 27, 67, 29, -.44, -.06, 'dark', 1)
        side(88, 40, 64, 4, -.16, 2.49, 'hull', .6)
        side(88, 24.5, 64, 6, -.19, 2.51, 'iron', 1)
        side(121, 32, 4, 17, -.22, 2.54, 'slate', 1)
        side(89.5, 32, 67, 16, 2.44, 2.58, 'slate', 1.5)
        side(91, 32, 56, 10, 2.54, 2.63, 'iron', 2)
        side(91, 32, 48, 4, 2.59, 2.67, 'steel', 1)
        for x in (62.5, 114):
            side(x, 20, 10, 12, -.31, 2.55, 'hull', 2)
            side(x, 19, 13, 14, -.35, .29, 'steel', 2)
            side(x, 21, 12, 12, 2.34, 2.62, 'cold', 2)
            side(x, 31, 9, 19, 2.56, 2.71, 'jacket', 2)
            side(x, 31, 5, 12, 2.68, 2.76, 'steel', 1.6)
            k.pipe([((900 + sign*x)/32, -16/32, 2.41),
                    ((900 + sign*74)/32, 22/32, .14)],
                   radius=.115, n=12, ends=(None, None), finish='iron')

        # Light remains inside the shielding pocket past the last torn fitting.
        side(99, 22, 38, 5, 2.45, 2.59, 'violet')
        side(99, 22, 31, 2.4, 2.55, 2.63, 'uv')
        side(41, -21, 2.5, 81, -.045, .013, 'uv')

        # Captive hydraulic shoe and polished piston on the occupied side.
        side(68, 43, 21, 6, -.19, 2.43, 'deep', 2)
        side(68, 46, 13, 4, .31, 2.21, 'pad')
        for z, h in ((.05,.44),(1.93,.36)):
            side(68, 46, 19, 10, z, z+h, 'iron', 2)
            side(68, 51, 11, 3, z+.07, z+h-.07, 'cold')
        for z,h,r,f in ((.42,.84,.16,'slate'),(1.21,.78,.093,'steel'),
                        (1.14,.16,.176,'brass')):
            k.drum(r, h, at=((900+sign*68)/32, -48/32, z+h/2), n=10, finish=f)
        side(91, 50, 25, 9, .28, 2.25, 'slate', 2)
        side(91, 54, 18, 3, .67, 1.94, 'ash')
        for z in (.79,1.06,1.33,1.60):
            side(91, 56, 16, 4, z, z+.13, 'iron')

        # Outboard shield spine. Each bank exposes a pale ceramic core
        # between thicker violet cheeks, captured at both ends by steel jaws.
        side(76, -63, 16, 159, -.27, 1.51, 'hull', 3)
        side(75, -64, 13, 154, 1.42, 1.62, 'iron', 2)
        for y, h in ((-6, 1.74), (-55, 2.03), (-104, 2.25)):
            side(65, y, 23, 47, -.2, .37, 'dark', 3)
            side(64, y, 17, 43, .26, h, 'violet', 3)
            side(59, y, 10, 39, .32, h + .09, 'ceramic', 2)
            side(55, y, 6, 35, .27, h - .08, 'violet', 2)
            for end in (-1, 1):
                side(65, y + end*20, 25, 6, .18, h + .15, 'iron', 1)
                side(64, y + end*19, 24, 7, h + .11, h + .22, 'steel', 1.5)
            # Encapsulated winding, with a ceramic bridge between the jaws.
            side(69, y, 9, 34, h-.19, h+.16, 'violet', 2)
            side(69, y, 5, 30, h+.11, h+.20, 'ceramic')
            side(58, y, 7, 12, h+.04, h+.16, 'iron')
            side(58, y, 4, 9, h+.12, h+.19, 'violet')
            side(54, y, 7, 28, .34, .55, 'steel', 1)
            side(51, y, 3, 22, .39, .49, 'uv', .8)

    # West jamb indicator, independent of the steady violet floor grazers.
    block(839, 34, 12, 15, 2.65, 2.83, 'dark', 2)
    block(839, 35, 10, 11, 2.79, 2.89, 'rubber', 2)
    block(839, 35, 8, 8, 2.85, 2.94, 'ice', 2, 'door-lamp')
