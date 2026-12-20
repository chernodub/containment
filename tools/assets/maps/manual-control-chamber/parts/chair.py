"""Empty operator station, facing the north console."""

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

            back(.285, .245, .16, .37, 1.335, .335, .095, 'slate')
            back(.265, .225, .14, .46, 1.38, .25, .115, 'hide')
            back(.205, .18, .115, .49, 1.26, .405, .06375, 'hull')

        for side in (-1, 1):
            x = side * .345
            block(side * .32, -.105, .36, .09, .15, .365, .025, .012, 'iron')
            block(x, .065, .68, .1225, .61, .082, .035, .014, 'slate')
            block(x, .055, .74, .10, .55, .058, .035, .012, 'pad')
            block(side * .368, -.105, .475, .045, .095, .11, .02, .011, 'dark')

        # Uneven patch of old cream finish at the key-side palm rest.
        wear = [(-.038, -.075), (-.01, -.045), (.013, -.056), (.032, .046),
                (.014, .085), (-.027, .072), (-.038, .015)]
        kit.plate(outline(wear, 0), .032, at=(-.345, .205, .778), finish='ivory')
