"""West transfer sleeve and split north pressure lock. Plan units, metre heights."""
from kit.shapes import rect


def build(kit):
    def block(x, y, w, d, low, high, finish, radius=0, group='static'):
        kit.plate(rect(w / 32, d / 32, radius / 32), high - low,
                  at=(x / 32, -y / 32, low), finish=finish, group=group,
                  wear=.68 if radius else .34)

    # Work in either passage's local coordinates. Run increases away from
    # the chamber, offset measures distance from the centre of the lane.
    for west in (True, False):
        length = 216 if west else 212

        def part(run, offset, depth, width, *args):
            if west:
                block(26 - run, 376 + offset, depth, width, *args)
            else:
                block(532 + offset, 42 - run, width, depth, *args)

        part(length / 2, 0, length, 164, -.62, -.16, 'night')
        part(length / 2 - 1, 0, length, 115, -.24, -.015, 'rubber')
        if west:
            # Closed reverse of the Annulus lock. The steel sleeve continues
            # behind the leaves, with the inboard sill ending on the hull line.
            for run in (45, 106, 167):
                part(run, 0, 60, 113, -.095, -.002, 'slate', 1)
            part(5, 0, 10, 114, -.23, .008, 'iron')
            part(1.95, 0, 3.9, 113, -.05, .022, 'steel')
        part(length - 7, 0, 14, 162, -.41, 2.12, 'hull')
        part(length - 14, 0, 5, 115, -.12, 1.99, 'pad', 1)
        for sign in (-1, 1):
            def bank(run, offset, *args):
                part(run, sign * offset, *args)

            low_cut = west and sign > 0
            top = .23 if low_cut else 2.23
            # Continuous inner lining behind the three replaceable shields.
            bank(114, 71, 190, 20, -.37, top - (.05 if low_cut else .43), 'hull')
            for i, run in enumerate((52, 114, 176)):
                crown = top if low_cut else top - .18 * i
                bank(run, 68, 61, 21, -.09, crown, 'violet', 3)
                bank(run, 64, 56, 14, .04, crown + .095, 'ceramic', 2)
                for end in (-22, 22):
                    bank(run + end, 68, 5, 23, -.08, crown + .16, 'steel', 1)
            bank(112, 50, 188, 5, -.075, .010 if west else -.003, 'iron', 1)
            bank(198, 50, 19, 9, -.11, .022 if west else .016, 'dark', 2)

            if west:
                bank(13.5, 84, 23, 56, -.38, top + .04, 'slate')
                bank(13, 85, 19, 53, top, top + .12, 'violet', 2)
                bank(12, 86, 13, 37, top + .08, top + .17, 'ceramic', 2)
                bank(10, 29, 7, 57, -.105, 2.40, 'dark')
                bank(10 + sign * 1.65, 1.5, 3, 3.6, -.04, 2.37, 'steel')
                bank(7, 30, 4, 51, .04, 2.34, 'violet')
                bank(6.5, 5, 5, 3, -.025, 2.36, 'steel')
                with kit.placed(at=(22.4 / 32, -(376 + sign * 31) / 32, 1.21),
                                turn=(90, 0, 90)):
                    kit.plate(rect(1.34, 1.97, .15), .088, edge=.012,
                              at=(0, 0, -.088), finish='ceramic', wear=.72)
            else:
                leaf = 'door-left' if sign < 0 else 'door-right'
                # Interleaved centre seals. Moving envelope runs from 6.56 to
                # 15 in depth and reaches 117 laterally at full travel.
                bank(11, 30, 5, 58, -.035, 2.40, 'dark', 0, leaf)
                bank(11 + sign * 1.25, 1.4, 2.2, 3.2, .01, 2.37, 'steel', 0, leaf)
                bank(13.5, 30, 2, 52, .12, 2.28, 'iron', 0, leaf)
                bank(8.5, 30, 2, 51, .08, 2.32, 'slate', 0, leaf)
                with kit.placed(at=((532 + sign * 31) / 32, -35 / 32, 1.21),
                                turn=(90, 0, 0)):
                    kit.plate(rect(1.32, 1.91, .16), .055, edge=.012,
                              at=(0, 0, -.055), finish='cold', wear=.72, group=leaf)
                bank(8.06, 6, 3, 3, .04, 2.36, 'steel', 0, leaf)

                # Separate cheek plates, end stop, bed and removable head.
                bank(4.1, 89, 4, 66, -.32, 2.49, 'slate')
                bank(19, 89, 7, 66, -.34, 2.51, 'iron')
                bank(12, 121, 21, 5, -.39, 2.53, 'hull')
                bank(11, 89, 18, 66, -.42, -.065, 'pad')
                bank(11, 89, 20, 66, 2.45, 2.59, 'violet', 1)
                bank(11, 89, 15, 58, 2.55, 2.67, 'ceramic', 3)
                for offset in (65, 112):
                    bank(11, offset, 22, 7, 2.54, 2.72, 'steel', 1)
                for z in (.28, 1.98):
                    bank(2.2, 96, 2.6, 49, z, z + .14, 'iron')
                    bank(2.6, 115, 5, 13, z - .08, z + .22, 'dark', 1)

            # The near cut exposes just the toe of the west light assembly.
            height = .35 if low_cut else (2.37 if west else 2.44)
            bank(2.4, 65, 4, 16, -.09, height, 'indigo', 1)
            bank(.95, 65, 2.1, 8, .075, height - .04, 'uv')
            bank(.25, 65, 1.7, 4, .115 if low_cut else .19, height - .07, 'white')
            for lip in (59, 71):
                bank(1.7, lip, 3, 3, .02, height + .025, 'steel', .5)

    block(467, 31, 14, 13, 2.64, 2.81, 'dark', 2)
    block(467, 31, 9, 8, 2.77, 2.87, 'white', 1, 'door-lamp')
