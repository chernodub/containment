"""Blown inspection grille beneath the ripped-open return trunk."""

from kit.shapes import box_tube, rect, round_bar

HALF = 1.12
PITCH = .21
MOUNTS = (-.69, .69)


def build(kit):
    def slab(x, y, z, w, d, h, finish):
        kit.plate(rect(w, d), h, at=(x, y, z), finish=finish, wear=.46)

    def bar(a, b, w, h, finish):
        kit.sweep(box_tube(w, h), [a, b], finish=finish, wear=.72)

    def scar(points, radius, finish="resin"):
        kit.sweep(round_bar(radius, n=7), points, finish=finish)

    with kit.placed(at=(822/32, -304/32, 0)):
        # Recessed throat and upright U-shaped return. Two diminishing collars
        # inside the shaft leave the centre black all the way to the sump.
        slab(0, 1.48, -.45, 2.8, 2.91, .49, "rubber")
        slab(0, 2.78, -.33, 2.74, .31, 3.74, "hull")
        for side, end in [(-1, 2.5), (1, 3.5625)]:
            def panel(a, b, y, z, d, h, finish):
                slab(side*(a+b)/2, y, z, b-a, d, h, finish)

            panel(1.09, 1.39, 1.58, -.37, 2.6, 3.75, "hull")
            panel(1.19, end, .59, -.09, .76, 3.42, "slate")
            panel(1.41, end-.08, .19, .13, .22, 3.05, "pearl")
            panel(end-.23, end-.04, .51, -.06, .94, 3.46, "gunmetal")
            panel(1.46, end-.19, .55, 3.26, .86, .15, "armour")
            panel(1.48, end-.18, .16, .01, .19, .37, "dark")
            for z in (.64, 2.16, 3.29):
                panel(1.025, 1.31, 1.99, z, 1.72, .16, "dark")
            # Top flange buckled inward along the break.
            bar((side*1.2, 1.04, 3.34), (side*1.21, 2.79, 3.37),
                .28, .2, "slate")
            panel(1.52, end-.31, .56, 3.39, .51, .065, "pearl")
            # A peeled liner reveals the black gasket and the cut ends of all
            # seven blades. The stepped flange still carries the hinge sockets.
            panel(1.35, 1.57, .086, .01, .19, 1.83, "dark")
            panel(1.56, 1.76, .07, .23, .165, 1.74, "gunmetal")
            bar((side*1.65, .025, 1.86), (side*1.88, -.085, 2.46), .185, .096, "steel")
            bar((side*1.88, -.085, 2.46), (side*2.08, .045, 2.74), .175, .1, "steel")
            for z in (.35, 1.33, 2.79):
                panel(1.83, end-.31, .06, z, .094, .048, "slate")
            panel(1.075, 1.43, .23, .02, .38, 1.81, "gunmetal")
            for i in range(-3, 4):
                z = .91+i*PITCH
                bar((side*1.17, .14, z),
                    (side*(.83+.055*((side*i)%3)), .025, z+.032*(i%3-1)),
                    .15, .081, "ochre")
            scar([(side*1.17, .02, .13), (side*1.22, .038, .56),
                  (side*1.19, .021, 1.08), (side*1.26, .022, 1.75)], .061)
            for i in (0, 2, 4):
                z = .46 + i*PITCH
                scar([(side*1.06, .012, z-.04), (side*1.44, -.009, z+.08)], .028, "suture")
            for offset in MOUNTS:
                panel(1.04, 1.36, .12, .83+offset, .21, .18, "steel")
                kit.plate(rect(.13, .105), .04, at=(side*HALF, .045, .92+offset),
                          turn=(90, 0, 0), finish="rubber")

            # Split casing curls back in opposite directions.
            x = side*1.25
            tip = (side*1.75, .32 if side < 0 else .48, 3.26)
            kit.sweep(box_tube(.31, .12),
                      [(x, .11, 1.71), (x, .11, 2.12),
                       (side*1.51, .21, 2.65), tip],
                      up=(0, 1, 0), finish="armour", wear=.8)
            bar((x, .42, 2.85), (side*.53, .68, 2.54+side*.39),
                .17, .14, "steel")
            scar([(x, .075, 1.73), (x, .09, 2.1), (side*1.48, .16, 2.64),
                  (tip[0], tip[1]-.05, 3.24)], .069)
            for i in range(3):
                z = 2.18+i*.16
                mid = side*(1.28+i*.078)
                scar([(mid-.13, .055+i*.03, z-.07),
                      (mid+.13, .065+i*.03, z+.07)], .032, "suture")

        for z in (.69, 2.21, 3.34):
            slab(0, 2.65, z, 2.47, .31, .17, "gunmetal")
        slab(0, .17, -.08, 2.33, .28, .2, "steel")
        for side in (-1, 1):
            bar((side*1.22, 1.16, 3.36), (side*(.49+side*.21), 1.36+side*.38, 3.14+side*.14),
                .23, .14, "pearl")
        # The lanyard on the lower left mount is still crimped into the
        # opposite hinge of the rotated grille. The resin has set around it.
        bar((-1.12, .13, .22), (-1.12, -.125, .22), .156, .152, "steel")
        scar([(-1.12, -.088, .22), (-1.04, -.294, .081), (-.88, -.49, .031),
              (-.76, -.86, .032), (-.49, -1.25, .038), (-.15, -1.53, .028),
              (.12, -1.97, .024), (.29, -2.16, .067), (.422, -2.545, .064)], .035, "rubber")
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
