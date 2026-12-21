"""Empty operator station, facing the north console."""

from math import cos, sin, tau

from kit.shapes import circle, outline, rect


def build(kit):
    with kit.placed(at=(341 / 32, -395 / 32, 0)):
        # Deck shoe, lift sleeve, exposed piston and swivel bearing.
        for radius, bottom, top, finish in (
            (.255, -.015, .055, 'dark'),
            (.135, .035, .205, 'hull'),
            (.090, .18, .315, 'steel'),
            (.165, .29, .375, 'iron'),
        ):
            kit.plate(circle(radius, n=16), top - bottom, edge=.012,
                      at=(0, 0, bottom), finish=finish)

        def block(x, y, z, width, depth, height, radius, edge, finish):
            kit.plate(rect(width, depth, radius), height, edge=edge,
                      at=(x, y, z), finish=finish)

        block(0, .025, .345, .69, .78, .09, .065, .018, 'hull')
        block(0, .075, .405, .57, .74, .105, .08, .025, 'hide')

        # A kicked-around heel tray on a short tongue from the lift.
        with kit.placed(turn=-14):
            block(0, .185, .091, .105, .27, .046, .012, .008, 'iron')
            block(0, .309, .118, .424, .20, .04, .035, .01, 'steel')
            block(0, .302, .146, .383, .152, .026, .024, .008, 'rubber')
            for x in (-.122, .122):
                block(x, .25, .156, .109, .032, .034, .008, .006, 'iron')

        # Soft rolls taper into the seat where the operator's weight fell.
        for side in (-1, 1):
            kit.sweep(outline([(-.069, -.024), (.069, -.024), (.06, .021),
                               (.025, .049), (-.033, .045), (-.064, .018)], 0),
                      [(side*x, y, z) for x, y, z in
                       ((.182, -.216, .5), (.211, -.08, .512), (.204, .128, .498),
                        (.187, .29, .519), (.168, .405, .493))],
                      chamfer=.012, finish='seam')

        # Vertical sections extrude south. Narrow shoulders leave both
        # armrests visible beyond the crown from the combat camera.
        with kit.placed(matrix=((1, 0, 0, 0), (0, 0, -1, 0),
                                (0, 1, 0, 0), (0, 0, 0, 1))):
            def back(base, shoulder, crown, bottom, top, start, depth, finish):
                profile = [(-base, bottom), (base, bottom), (shoulder, .98),
                           (shoulder, top - .095), (crown, top),
                           (-crown, top), (-shoulder, top - .095), (-shoulder, .98)]
                kit.plate(outline(profile, 0), depth, edge=.018,
                          at=(0, 0, start), finish=finish)

            back(.285, .245, .16, .37, 1.335, .335, .095, 'cold')
            back(.265, .225, .14, .46, 1.38, .25, .115, 'hide')
            back(.214, .196, .135, .49, 1.31, .398, .041, 'pad')

            # Pinched quilting. The low corners disappear into the welt.
            for z, half, rise, skew, finish in (
                (.65, .198, .135, -.035, 'hide'),
                (.91, .185, .114, .018, 'hide'),
                (1.145, .174, .102, -.018, 'seam'),
            ):
                face = [(-half, -rise), (.028, -rise + .026), (half, -rise + skew),
                        (half, rise + skew), (.045, rise - .021), (-half, rise)]
                kit.plate(outline(face, 0), .044, edge=.024,
                          at=(0, z, .424), finish=finish)

            # Rolled top edge and spaced saddle stitches along the crown.
            block(0, 1.321, .303, .336, .116, .14, .04, .032, 'hide')
            for i in range(-3, 4):
                block(i*.04, 1.331, .438, .025, .011, .011, 0, .002, 'cold')

            for side in (-1, 1):
                for radius, start, finish in ((.058, .396, 'dark'), (.034, .418, 'steel')):
                    kit.plate(circle(radius, n=10), .03, edge=.006,
                              at=(side*.21, .53, start), finish=finish)

        # The radio was hung on the right arm, its ear cushions turned
        # outwards. A bent spring band catches the light above the dark rest.
        for center, tilt in ((-.202, 37), (.236, 19)):
            with kit.placed(at=(.277, center, .851), turn=(tilt, 0, 0)):
                kit.drum(.121, .128, n=16, finish='pad')
                kit.drum(.13, .046, n=16, at=(0, 0, .051), finish='copper')
                kit.lathe([(.046,.052),(.118,.052),(.123,.101),(.094,.14),
                           (.061,.135),(.046,.114)], sides=16, finish='ivory')
                kit.drum(.052, .07, n=12, at=(0, 0, .067), finish='night')
                if center < 0:
                    kit.plate(outline([(-.096, .022), (-.078, .07), (-.051, .082),
                                       (-.066, .053), (-.067, .015)], 0),
                              .025, at=(0, 0, .119), finish='brass')
        arch = [(.304, .018 + .22*cos(i*tau/20), .841 + .297*sin(i*tau/20))
                for i in range(11)]
        kit.sweep(rect(.078, .047, 0), arch, up=(1, 0, 0), finish='pad')
        kit.sweep(circle(.019, n=6), [(x+.028,y,z+.016) for x,y,z in arch],
                  up=(1, 0, 0), finish='steel')

        # Coiled flex from the socket on the aft shoulder. It has slipped
        # off the pad and loops below the earpiece beside the pivot.
        with kit.placed(at=(.218,-.413,1.02), turn=(90,0,0)):
            kit.drum(.062,.08,n=10,finish='brass')
            kit.drum(.035,.058,n=10,at=(0,0,.026),finish='night')
        turns = [(.33 + .047*cos(i*tau/8), -.367 + .044*sin(i*tau/8),
                  .802 - .0065*i) for i in range(41)]
        kit.sweep(circle(.016, n=6),
                  [(.218,-.448,1.02),(.26,-.446,.99),(.361,-.423,.921),
                   *turns,(.33,-.374,.481),(.258,-.342,.516),
                   (.242,-.298,.667),(.254,-.241,.823)],
                  up=(1,0,0),chamfer=0,finish='brass')

        for side in (-1, 1):
            x = side * .345
            block(side * .32, -.105, .36, .09, .15, .365, .025, .012, 'iron')
            block(x, .065, .68, .1225, .61, .082, .035, .014, 'slate')
            block(x, .055, .74, .10, .55, .058, .035, .012, 'pad')
            block(side * .368, -.105, .475, .045, .095, .11, .02, .011, 'dark')

        # Uneven patch of old cream finish at the key-side palm rest.
        wear = [(-.038, -.075), (-.01, -.045), (.013, -.056), (.032, .046),
                (.014, .085), (-.027, .072), (-.038, .015)]
        kit.plate(outline(wear, 0), .016, at=(-.345, .205, .761), finish='ivory')
