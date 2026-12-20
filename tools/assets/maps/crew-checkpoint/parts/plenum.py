"""Blown inspection grille beneath the ripped-open return trunk."""

from kit.shapes import box_tube, rect, round_bar

HALF = 1.12
PITCH = .21
MOUNTS = (-.69, .69)


def build(kit):
    def slab(x, y, z, w, d, h, finish, edge=None):
        kit.plate(rect(w, d), h, at=(x, y, z), finish=finish, wear=.46, edge=edge)

    def bar(a, b, w, h, finish):
        kit.sweep(box_tube(w, h), [a, b], finish=finish, wear=.72)

    def scar(points, radius, finish="resin"):
        kit.sweep(round_bar(radius, n=7), points, finish=finish)

    def riser(x, r, jacket):
        # The lagging stops short of the elbow and the bored cut end.
        y = .245
        def sleeve(a, b, radius, finish):
            kit.sweep(round_bar(radius, n=12), [(x, y, a), (x, y, b)],
                      up=(0, 1, 0), chamfer=0, finish=finish)

        kit.sweep(round_bar(r*.69, wall=.034, n=12),
                  [(x, y, .21), (x, y, 3.28), (x, 1.65, 3.28)],
                  bend=.34, finish="steel")
        sleeve(.26, 2.67, r, jacket)
        sleeve(2.64, 2.86, r*.88, "canvas")
        for z in (.36, 1.98, 2.61):
            sleeve(z-.09, z+.09, r+.026, "rubber")
            sleeve(z-.048, z+.048, r+.043, "steel")
        sleeve(.88, 1.21, r+.014, "gunmetal")
        sleeve(.99, 1.12, r+.023, "brass")
        for a, b, radius, finish in ((.61, 1.41, r, jacket),
                                      (.68, .8, r+.03, "steel"),
                                      (1.38, 1.53, r+.02, "canvas")):
            kit.sweep(round_bar(radius, n=12), [(x, a, 3.28), (x, b, 3.28)],
                      chamfer=0, finish=finish)

    with kit.placed(at=(822/32, -304/32, 0)):
        # Recessed throat and upright U-shaped return. Two diminishing collars
        # inside the shaft leave the centre black all the way to the sump.
        slab(0, 1.48, -.45, 2.8, 2.91, .49, "rubber")
        slab(0, 2.78, -.33, 2.74, .31, 3.74, "hull")
        for side, end in [(-1, 2.5), (1, 3.5625)]:
            def panel(a, b, y, z, d, h, finish, edge=None):
                slab(side*(a+b)/2, y, z, b-a, d, h, finish, edge=edge)

            panel(1.09, 1.39, 1.58, -.37, 2.6, 3.75, "hull")
            # Open chase with a deep backing, saddles and a cut roof tray.
            panel(1.19, end, .76, -.09, .42, 3.24, "hull", edge=0)
            panel(1.41, end-.08, .53, .13, .12, 2.98, "rubber", edge=0)
            panel(end-.23, end-.04, .51, -.06, .94, 3.46, "gunmetal", edge=0)
            panel(end-.21, end-.06, .053, .28, .12, 2.97, "armour", edge=0)
            panel(1.39, end-.12, .99, 3.03, 1.39, .13, "slate", edge=0)
            panel(1.48, end-.18, .24, .01, .51, .37, "dark", edge=0)
            for z in (.29, 1.91, 2.54):
                panel(1.41, end-.17, .437, z, .23, .14, "slate", edge=0)
            if side < 0:
                riser(-1.99, .195, "pearl")
            else:
                riser(2.39, .224, "ochre")
                riser(2.99, .161, "slate")
                # Split aluminium jacket hanging off the exposed insulation.
                kit.sweep(box_tube(.36, .055),
                          [(1.84, .19, .29), (1.84, .19, 1.46),
                           (1.92, .08, 1.87), (2.12, .05, 2.02)],
                          up=(0, 1, 0), finish="armour", wear=.8)
                panel(1.69, 2.02, .34, .27, .29, 2.68, "canvas")
            for z in (.64, 2.16, 3.29):
                panel(1.025, 1.31, 1.99, z, 1.72, .16, "dark")
            # Top flange buckled inward along the break.
            bar((side*1.2, 1.04, 3.34), (side*1.21, 2.79, 3.37),
                .28, .2, "slate")
            # Foil, fibrous core and black air seal follow the torn lip.
            for dx, width, finish in ((.12, .21, "canvas"), (-.025, .09, "rubber"),
                                       (-.095, .065, "armour")):
                kit.sweep(box_tube(width, .28),
                          [(side*(1.15+dx), 2.84, 3.42),
                           (side*(1.15+dx), 1.17, 3.42),
                           (side*(1.09+dx), .63, 3.21),
                           (side*(1.33+dx), .24, 2.68)],
                          up=(0, 0, 1), chamfer=0, finish=finish)
            for y in (1.43, 2.49):
                panel(.97, 1.43, y, 3.51, .115, .105, "steel", edge=0)
            for z, inset in ((.36, .78), (1.42, .89), (2.75, .97)):
                panel(inset, 1.14, 1.77, z, 1.65, .105, "slate", edge=0)
                panel(inset-.035, inset+.065, 1.77, z+.064, 1.68, .075, "dark", edge=0)
            # A peeled liner reveals the black gasket and the cut ends of all
            # seven blades. The stepped flange still carries the hinge sockets.
            panel(1.35, 1.57, .086, .01, .19, 1.83, "dark")
            panel(1.56, 1.76, .07, .23, .165, 1.74, "gunmetal")
            bar((side*1.65, .025, 1.86), (side*1.88, -.085, 2.46), .185, .096, "steel")
            bar((side*1.88, -.085, 2.46), (side*2.08, .045, 2.74), .175, .1, "steel")

            panel(1.075, 1.43, .23, .02, .38, 1.81, "gunmetal")
            for i in range(-3, 4):
                z = .91+i*PITCH
                bite = (.86,.97,.74,.81,.95,.84,.71)[side*i+3]
                fold = (.01,.05,-.09,-.03,.076,.008,-.15)[side*i+3]
                bar((side*1.17, .14, z),
                    (side*bite, .037+fold*.48, z+fold),
                    .15, .081, "ochre" if i*side!=2 else "steel")
            scar([(side*1.17, .02, .13), (side*1.22, .038, .56),
                  (side*1.19, .021, 1.08), (side*1.26, .022, 1.75)], .061)
            for i in (0, 2, 4):
                z = .46 + i*PITCH
                scar([(side*1.06, .012, z-.04), (side*1.44, -.009, z+.08)], .028, "suture")
            for offset in MOUNTS:
                panel(1.04, 1.36, .12, .83+offset, .21, .18, "steel")
                kit.plate(rect(.13, .105), .04, at=(side*HALF, .045, .92+offset),
                          turn=(90, 0, 0), finish="rubber")

                if offset > 0 or side > 0:
                    # Pulled studs still carry their cocked washers.
                    z = .92+offset
                    kit.sweep(round_bar(.042, n=7),
                              [(side*HALF, .08, z), (side*.994, -.123, z+.09)],
                              finish="brass")
                    kit.sweep(round_bar(.095, n=8),
                              [(side*1.04, -.055, z+.06), (side*.99, -.13, z+.09)],
                              finish="steel")

            # Split casing curls back in opposite directions.
            x = side*1.25
            tip = (side*1.75, .32 if side < 0 else .48, 3.26)
            kit.sweep(box_tube(.31, .12),
                      [(x, .11, 1.71), (x, .11, 2.12),
                       (side*1.51, .21, 2.65), tip],
                      up=(0, 1, 0), finish="armour", wear=.8)
            if side<0:
                kit.sweep(box_tube(.13,.21), [(x,.45,2.85),(-.83,.41,2.65),
                          (-.66,.35,2.33),(-.68,.22,1.98)], finish="steel")
                bar((-.72,.37,2.49),(-.45,.46,2.38),.114,.07,"canvas")
            else:
                bar((x,.42,2.85),(.91,.13,2.77),.24,.15,"steel")
            scar([(x, .075, 1.73), (x, .09, 2.1), (side*1.48, .16, 2.64),
                  (tip[0], tip[1]-.05, 3.24)], .069)
            for i in range(3):
                z = 2.18+i*.16
                mid = side*(1.28+i*.078)
                scar([(mid-.13, .055+i*.03, z-.07),
                      (mid+.13, .065+i*.03, z+.07)], .032, "suture")

        for z in (.69, 2.21, 3.34):
            slab(0, 2.65, z, 2.47, .31, .17, "gunmetal")
        slab(0, 2.72, 3.43, 2.68, .42, .12, "canvas")
        slab(0, 2.82, 3.53, 2.82, .29, .065, "armour")
        for z, width in ((.36, 1.65), (1.42, 1.89), (2.75, 2.06)):
            slab(0, 2.52, z, width, .29, .13, "slate")
        slab(0, .17, -.08, 2.33, .28, .2, "steel")
        # Open the ceiling elbow towards the camera. One long section
        # of its crown was peeled over the right insulation jacket.
        bar((-1.22,1.16,3.36),(-.93,1.06,3.22),.23,.14,"pearl")
        kit.sweep(box_tube(.24,.092),[(1.22,1.35,3.36),(.76,1.39,3.57),
                  (.52,1.07,3.72),(.39,.89,3.63)],finish="armour")
        # From the severed riser to the ship-side ceiling duct. Crack the
        # roof skin on the near end to expose the dark ribbed interior.
        for side in (-1,1):
            slab(side*1.21,3.78,2.58,.26,2.24,1.01,"slate",edge=0)
            slab(side*1.37,3.56,2.31,.11,2.04,1.27,"steel",edge=0)
            for x in (1.69,2.02):
                kit.sweep(round_bar(.125,n=9),[(side*x,1.53,3.16),
                          (side*x,4.11,3.16),(side*x,4.51,2.8),(side*x,4.51,-.8)],
                          bend=.235,finish="dark" if x<2 else "steel")
            for y in (1.76,3.29):
                slab(side*1.71,y,2.94,.97,.14,.42,"gunmetal",edge=0)
        slab(0,3.81,2.31,2.55,2.36,.32,"rubber",edge=0)
        slab(0,4.91,-.89,2.86,.34,4.46,"hull",edge=0)
        slab(0,4.17,3.48,2.79,1.62,.161,"pearl",edge=0)
        for y in (3.53,4.68):
            slab(0,y,3.57,2.93,.183,.16,"gunmetal",edge=0)
        for x in (-.81,-.43,-.05,.33,.71):
            slab(x,4.11,3.62,.103,.98,.088,"steel",edge=0)
        kit.sweep(box_tube(.36,.09),[(-1.27,3.37,3.56),(-1.11,2.39,3.58),
                  (-.97,1.62,3.44),(-1.19,1.13,3.49)],finish="pearl")
        kit.sweep(box_tube(.59,.12),[(1.14,3.4,3.56),(.92,2.72,3.61),
                  (1.03,2.31,3.9),(1.54,2.17,3.93),(1.84,2.19,3.76)],finish="canvas")
        # Tie the exposed elbow to the cradle down in the service recess.
        for x in (-1.23,1.23):
            slab(x,3.61,-.94,.35,.34,3.52,"gunmetal",edge=0)
        # The lanyard on the lower left mount is still crimped into the
        # opposite hinge of the rotated grille. The resin has set around it.
        bar((-1.12, .13, .22), (-1.12, -.125, .22), .156, .152, "steel")
        scar([(-1.12, -.088, .22), (-1.04, -.294, .081), (-.88, -.49, .031),
              (-.76, -.86, .032), (-.49, -1.25, .038), (-.15, -1.53, .028),
              (.12, -1.97, .024), (.29, -2.16, .067), (.422, -2.545, .064)], .035, "rubber")
        for a, b in (((-1.08, -.191, .15), (-1.04, -.294, .081)),
                     ((.34, -2.31, .066), (.409, -2.51, .064))):
            kit.sweep(round_bar(.054, n=8), [a, b], finish="brass")
        scar([(-1.20, .04, .2), (-1.11, -.28, .026), (-.96, -.5, .012),
              (-.83, -.85, .007), (-.55, -1.26, .014), (-.15, -1.56, .006),
              (.16, -2.01, .012), (.28, -2.20, .014), (.42, -2.52, .03)], .062)
        for x, y in ((-1, -.48), (-.86, -.85), (-.58, -1.25), (.16, -2.01)):
            scar([(x-.102, y-.054, .012), (x+.09, y+.085, .08)], .024, "suture")

    with kit.placed(at=(862/32, -416/32, 0), turn=-16):
        kit.plate(rect(2*HALF, 1.84), .048, holes=[rect(1.96, 1.54)],
                  at=(0, 0, -.015), finish="gunmetal", wear=.78)
        for i in range(-3, 4):
            y = i*PITCH
            kink = .105 if i in (0, 1) else .032
            kit.sweep(box_tube(.093, .05),
                      [(-1.04, y, .004), (.22, y-kink, .026),
                       (.58, y-.018, .012), (1.04, y, .005)],
                      finish="ochre", wear=.72)
        for side in (-1, 1):
            for y in MOUNTS:
                slab(side*1.06, y, .007, .18, .105, .046, "steel")
                bar((side*1.03, y, .024), (side*1.16, y+.025, .09), .078, .11, "dark")
        slab(-1.06, .69, .033, .148, .175, .077, "ochre")
        for x, dy in ((-.36, .12), (.55, -.08)):
            bar((x-.15, .878, .015), (x+.082, .891+dy, .106), .082, .036, "steel")

        # A strip of foil-faced batting snagged through two buckled blades.
        kit.sweep(box_tube(.27, .035),
                  [(.21, -.37, .018), (.18, -.19, .074), (.25, -.085, .047),
                   (.31, .038, .009), (.38, .19, .089), (.57, .32, .04)],
                  chamfer=0, finish="canvas")
        kit.sweep(box_tube(.15, .023),
                  [(.37, .11, .049), (.41, .18, .105), (.56, .26, .094),
                   (.68, .32, .026)], chamfer=0, finish="armour")
        scar([(-.96, .65, .047), (-.81, .47, .061), (-.72, .43, .028),
              (-.56, .32, .011)], .037)
