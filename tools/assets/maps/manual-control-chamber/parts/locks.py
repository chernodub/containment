"""West transfer sleeve and split north pressure lock. Plan units, metre heights."""
from kit.shapes import circle, rect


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
            for run in (38, 84, 130, 176):
                part(run, 0, 44, 93, -.095, .004, 'deck', 2)
                kit.plate(rect(40/32, 78/32, .06), .055, at=((26-run)/32, -376/32, -.042),
                          holes=[rect(.52, .14, y=u/32) for u in (-33, 33)],
                          finish='slate')
                part(run, 0, 38, 54, -.024, .021, 'apron', 2)
                for u in (-33, 33):
                    part(run, u, 11, 1.6, -.02, .020, 'steel')
            part(5, 0, 10, 114, -.23, .008, 'iron')
            part(1.95, 0, 3.9, 113, -.05, .022, 'steel')
        else:
            # Beyond the last lock, paired drive conductors disappear under
            # three inspection covers. The sides glow between the ceramic
            # supports. Keep the centre clear and the first pair behind the
            # full sweep of the locking dogs.
            for side in (-1, 1):
                part(99, 37*side, 165, 14, -.09, .010, 'pad', 1)
                part(99, 37*side, 165, 8, -.04, .019, 'copper')
            for run in (44, 99, 154):
                part(run, 0, 53, 94, -.14, .001, 'dark', 2)
                part(run, 0, 51, 56, -.09, .021, 'apron', 3)
                for side in (-1, 1):
                    part(run, 37*side, 50, 3.8, -.02, .030, 'heater', 1)
                    for step in (-19, 0, 19):
                        part(run+step, 37*side, 4, 17, -.038, .064, 'mica', 1)
                        part(run+step, 37*side, 2, 14, .025, .078, 'iron')
        part(length - 7, 0, 14, 162, -.41, 2.12, 'hull')
        part(length - 14, 0, 5, 115, -.12, 1.99, 'pad', 1)
        for sign in (-1, 1):
            def bank(run, offset, *args):
                part(run, sign * offset, *args)

            low_cut = west and sign > 0
            top = (.23 if low_cut else 1.92) if west else 2.23
            # Continuous inner lining behind the three replaceable shields.
            bank(114, 71, 190, 20, -.37, (.18 if low_cut else 1.09) if west else 1.80, 'hull')
            for i, run in enumerate((52, 114, 176)):
                crown = top if low_cut else top - (.37 if west else .18) * i
                bank(run, 68, 61, 21, -.09, crown, 'violet', 3)
                bank(run, 64, 56, 14, .04, crown + .095, 'ceramic', 2)
                if west:
                    bank(run, 64, 37, 10, crown + .05, crown + .11, 'indigo')
                    bank(run, 64, 29, 4, crown + .08, crown + .13, 'iron')
                    bank(run, 77, 62, 4, crown - .19, crown + .035, 'copper')
                for end in (-22, 22):
                    bank(run + end, 68, 5, 23, -.08, crown + .16, 'steel', 1)
            bank(112, 50, 188, 5, -.075, .010 if west else -.003, 'iron', 1)
            bank(198, 50, 19, 9, -.11, .022 if west else .016, 'dark', 2)

            # Twin cylinders run from the outer crosshead to a sunken pivot.
            # The foreground cut passes below the west drive.
            def drive(z):
                for run in (8, 14):
                    for a, b, radius, metal in ((83, 99, .053, 'steel'),
                                                (96, 111, .083, 'indigo'),
                                                (94, 98, .091, 'brass')):
                        points = [((26-run)/32, -(376+sign*u)/32, z) if west else
                                  ((532+sign*u)/32, (run-42)/32, z) for u in (a, b)]
                        kit.pipe(points, radius=radius, n=8, ends=(None, None), finish=metal)
                bank(11, 85, 15, 5, z-.12, z+.098, 'iron')
                bank(11, 109, 16, 6, z-.13, z+.11, 'ceramic')
                xy = (15, -376-sign*77) if west else (532+sign*77, -31)
                for r, dz, h, metal in ((7.6, -.13, .16, 'pad'), (6.6, .01, .09, 'steel'),
                                        (3, .012, .065, 'brass')):
                    kit.plate(circle(r/32, n=10), h, at=(xy[0]/32, xy[1]/32, z+dz),
                              holes=[circle(4.5/32, n=10)] if metal == 'steel' else [],
                              finish=metal)

            if west:
                bank(106, 50, 180, 3, -.04, .032, 'steel')
                for run in (29, 83, 145, 193):
                    bank(run, 53, 12, 9, -.05, .084, 'dark')
                    bank(run, 52, 7, 7, .046, .122, 'steel')
                top = .23 if low_cut else 2.23
                bank(13.5, 84, 23, 56, -.38, top + .04, 'slate')
                bank(13, 85, 19, 53, top, top + .12, 'violet', 2)
                bank(11, 90, 15, 46, top + .08, top + .14, 'dark')
                if not low_cut:
                    drive(top + .205)
                bank(10, 29, 7, 57, -.105, 2.37, 'dark')
                bank(10 + sign * 1.65, 1.5, 3, 3.6, -.04, 2.36, 'steel')
                bank(7, 30, 4, 51, .04, 2.34, 'violet')
                bank(6.5, 5, 5, 3, -.025, 2.36, 'steel')
                with kit.placed(at=(22.4 / 32, -(376 + sign * 31) / 32, 1.21),
                                turn=(90, 0, 90)):
                    kit.plate(rect(1.34, 1.97, .15), .088, edge=.012,
                              at=(0, 0, -.088), finish='ceramic', wear=.72)
                for u in (13, 46):
                    bank(10, u, 7.6, 15, 2.29, 2.39, 'steel')
                    bank(10, u, 5, 7, 2.35, 2.40, 'pad')
            else:
                leaf = 'door-left' if sign < 0 else 'door-right'
                # Interleaved centre seals. Moving envelope runs from 6.56 to
                # 15 in depth and reaches 117 laterally at full travel.
                bank(12.4, 30, 3.8, 58, -.035, 2.37, 'dark', 0, leaf)
                bank(11 + sign * 1.25, 1.4, 2.2, 3.2, .01, 2.36, 'steel', 0, leaf)
                bank(13.5, 30, 2, 52, .12, 2.28, 'iron', 0, leaf)
                bank(10.43, 30, 1.65, 51, .08, 2.32, 'slate', 0, leaf)
                # The heavy shield faces Manual. Two armour shoes wrap a
                # split thrust ring. Its centre separates with the leaves.
                with kit.placed(at=(532/32, -42/32, 1.21), turn=(90, 0, 0)):
                    def facing(points, front, back, finish):
                        loop = [(sign*x/32, y/32) for x, y in points]
                        kit.plate(loop[::sign], (back-front)/32, edge=.007,
                                  at=(0, 0, -back/32), finish=finish, group=leaf)

                    facing([(5,-33), (45,-33), (54,-24), (54,24), (45,33), (5,33)],
                           9.18, 10.2, 'pad')
                    for d in (-1, 1):
                        shoe = [(7,24),(20,13),(27,7),(51,7),(51,23),(44,31),(7,31)]
                        facing([(x,d*y) for x,y in shoe[::d]],8.28,9.82,'cold')
                        cheek = [(28,12),(45,12),(45,21),(40,26),(17,26)]
                        facing([(x,d*y) for x,y in cheek[::d]],7.68,8.94,'slate')
                        facing([(x,d*y) for x,y in [(33,15),(42,15),(42,21),(27,21)][::d]],
                               7.18,8.13,'tin')
                    # The bearing and the guide bush sit inside a cut-down
                    # tongue. Even the outer dogs clear the jamb at run 6.1.
                    for profile, metal in (
                        ([(7,11),(22,11),(22,9),(20,8.2),(7,8.2)],'dark'),
                        ([(15,9),(20,9),(20,7.8),(18,7.1),(15,7.1)],'steel'),
                        ([(9,9),(13,9),(13,7.6),(11,7.2),(9,7.2)],'brass'),
                        ([(0,10),(7,10),(7,7.4),(5,6.8),(0,6.8)],'iron'),
                    ):
                        kit.lathe([(r/32,-z/32) for r,z in profile],sides=16,arc=180,
                                  turn=-90*sign,at=(sign*1.6/32,0,0),r=.007,
                                  finish=metal,group=leaf)
                    for d in (-1,1):
                        dog = [(4,14),(10,12),(14,18),(11,23),(4,24)]
                        facing([(x,d*y) for x,y in dog[::d]],6.56,9.66,'conductor')
                        kit.drum(.073,.05,n=6,at=(sign*8/32,d*18/32,-.222),
                                 finish='dark',group=leaf)
                bank(9.38,3,3,3,.04,2.36,'iron',0,leaf)
                bank(8.85,36,3.8,37,1.12,1.30,'brass',0,leaf)
                for u in (23,47):
                    bank(8.6,u,4,6,.985,1.435,'iron',1,leaf)
                    bank(7.23,u,1.3,4,1.089,1.331,'steel',.5,leaf)
                for u in (13, 46):
                    bank(11, u, 7.6, 15, 2.29, 2.39, 'steel', 0, leaf)
                    bank(11, u, 5, 7, 2.35, 2.40, 'pad', 0, leaf)

                # Separate cheek plates, end stop, bed and removable head.
                bank(4.1, 89, 4, 66, -.32, 2.49, 'slate')
                bank(19, 89, 7, 66, -.34, 2.51, 'iron')
                bank(12, 121, 21, 5, -.39, 2.53, 'hull')
                bank(11, 89, 18, 66, -.42, -.065, 'pad')
                bank(11, 89, 20, 66, 2.45, 2.55, 'violet', 1)
                bank(11, 89, 15, 58, 2.51, 2.575, 'pad', 2)
                drive(2.61)
                for offset in (65, 112):
                    bank(11, offset, 22, 7, 2.54, 2.72, 'steel', 1)
                # Fixed hydraulic receivers flank the sliding collar.
                bank(2.1,95,2.4,40,.61,1.81,'hull',3)
                for z in (.95,1.43):
                    bank(1.7,95,2.5,37,z-.105,z+.105,'iron',1)
                    bank(1.2,101,2.4,17,z-.144,z+.144,'violet',1)
                    bank(.88,91,2.2,4,z-.15,z+.15,'brass')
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
