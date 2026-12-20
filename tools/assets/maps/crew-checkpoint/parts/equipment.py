"""Portable inspection line, west barricade and watch desk."""
from math import atan2, degrees, hypot

from kit.shapes import rect, round_bar, box_tube


def build(kit):
    def block(x, y, z, w, d, h, finish, cut=0, **kwargs):
        kit.plate(rect(w, d, cut), h, at=(x, y, z), finish=finish, r=0, edge=0, **kwargs)

    def pin(a, b, radius, finish):
        kit.sweep(round_bar(radius, n=10), [a, b], finish=finish)

    def brace(a, b, size, finish):
        kit.sweep(box_tube(size, size), [a, b], finish=finish)

    with kit.placed(at=(567/32, -667/32, 0)):
        for s in (-1, 1):
            x = s*1.83
            block(x, 0, 0, .32, 1.42, .09, "rubber", .06)
            for t in (-1, 1):
                # Keep the wide footplates, but rake the rear legs forward.
                # A shallow roller bed leaves the operator's boots in view.
                brace((x, t*.58, .05), (x, t*.308-.238, .71), .15, "slate")
                brace((x, t*.51-.055, .14), (x-s*.64, t*.31-.238, .66), .075, "dark")
            guide = s*.398-.238
            block(0, guide, .57, 4.72, .15, .25, "gunmetal", .045)
            block(0, guide+s*.018, .78, 4.59, .14, .06, "pearl")
            block(s*.57, guide, .72, .57, .17, .17, "dark", .05)
            block(s*.57, guide-s*.108, .8, .45, .114, .145, "ochre", .04)
            block(s*.57, guide-s*.164, .81, .34, .05, .105, "rubber")
            for t in (-1, 1):
                # Stop arms folded along the side channels.
                pin((s*2.08, t*.42-.238, .71), (s*2.08, t*.536-.238, .71), .115, "steel")
                block(s*1.81, t*.493-.238, .66, .64, .06, .11, "ochre")
                block(s*1.48, t*.47-.238, .62, .105, .13, .2, "red")
        block(0, -.238, .54, 4.53, .74, .065, "hull")
        with kit.prototype("checkpoint-roller"):
            pin((0, -.38, 0), (0, .38, 0), .085, "dark")
            for y in (-.175, .175):
                pin((0, y-.151, 0), (0, y+.151, 0), .118, "steel")
        for i in range(-8, 9):
            kit.instance("checkpoint-roller", at=(i*.263, -.238, .72))

        # Return shaft and cantilevered sorting shelf, carried by the two trestles.
        block(0, .34, .41, 3.78, .15, .16, "dark")
        for side in (-1, 1):
            x = side*1.83
            brace((x, .54, .08), (x, .34, .51), .12, "ochre")
            block(x, .39, .53, .16, .64, .1, "steel")
            block(side*2.29, -.238, .56, .17, .72, .24, "dark", .04)
            pin((side*2.29, -.57, .78), (side*2.29, .09, .78), .082, "brass")
            for y in (-.635, .16):
                block(side*2.24, y, .76, .24, .18, .14, "ochre", .04)
                block(side*1.41, y, .82, 1.36, .088, .09, "slate")
                block(side*1.33, y, .89, .78, .065, .04, "steel")

            # Open bins with dark liners and rolled handholds.
            with kit.placed(at=(side*1.41, .47, .6)):
                block(0, 0, 0, 1.13, .52, .09, "slate", .05)
                block(0, 0, .07, 1.02, .44, .05, "rubber")
                for t in (-1, 1):
                    block(0, t*.23, .05, 1.09, .065, .21, "pearl")
                    block(t*.53, 0, .05, .075, .45, .19, "slate")
                    block(t*.53, 0, .22, .1, .24, .065, "steel")
                if side < 0:
                    for u in (-.32, -.08, .16):
                        block(u, 0, .1, .19, .34, .115, "canvas", .03)
                        block(u, 0, .2, .08, .36, .04, "dark")

        # Stop mushroom and scanner on the operator side of the line.
        block(0, .45, .54, 1.16, .54, .26, "gunmetal", .075)
        block(-.12, .45, .78, .76, .43, .09, "rubber", .04)
        block(-.2, .45, .85, .49, .31, .05, "slate")
        for y, length in ((.39, .18), (.51, .32)):
            block(-.38+length/2, y, .88, length, .05, .04, "halogen")
        pin((.38, .45, .76), (.38, .45, .86), .15, "brass")
        pin((.38, .45, .84), (.38, .45, .96), .106, "red")

        # Seized sidearm in a foam cradle, slide caught under a custody band.
        with kit.placed(at=(-.37, -.194, .817)):
            block(0, 0, 0, 1.32, .51, .075, "ochre", .07)
            block(0, 0, .06, 1.23, .45, .05, "armour", .055)
            block(-.04, .072, .09, .78, .165, .115, "gunmetal", .035)
            pin((.3, .072, .15), (.52, .072, .15), .068, "dark")
            with kit.placed(at=(-.33, -.056, .09), turn=-22):
                block(0, 0, 0, .185, .36, .096, "rubber", .035)
            block(.12, 0, .095, .094, .48, .135, "red")
            block(.12, -.125, .21, .135, .12, .045, "brass")

    for x, y, angle in ((248, 616, 16), (312, 572, 10)):
        with kit.placed(at=(x/32, -y/32, 0), turn=angle):
            block(0, .47, 0, 1.29, .51, .45, "hull", .08)
            block(0, .47, .42, 1.32, .53, .12, "slate", .08)
            for s in (-1, 1):
                u = s*.63
                block(u, .18, 0, .198, .98, .092, "dark", .04)
                brace((u, .6, .055), (u, .12, .65), .083, "steel")
                block(s*.39, .47, .39, .1, .55, .18, "dark")
                pin((u, -.21, .055), (u, -.21, .18), .062, "brass")
                # Locking cups on the existing skids.
                pin((u, -.21, .065), (u, -.21, .137), .096, "steel")
                block(u, .52, .07, .175, .24, .14, "ochre", .025)

            # A padded rest behind each plate, with a radio dock on the outside.
            side = -1 if x == 248 else 1
            block(0, .51, .52, 1.39, .57, .115, "dark", .065)
            for t in (-1, 1):
                kit.plate(rect(.425, .5, .065), .16, at=(t*.226-side*.19, .51, .615),
                          finish="canvas", edge=.035, r=0)
            u = side*.49
            block(u, .51, .6, .375, .52, .24, "ochre", .055)
            block(u, .51, .82, .31, .44, .074, "rubber", .04)
            block(u, .58, .875, .225, .16, .04, "halogen" if side < 0 else "amber")
            for t in (-1, 1):
                pin((u+t*.067, .395, .87), (u+t*.067, .395, .943), .045, "steel")
            kit.sweep(round_bar(.029, n=7), [(u, .54, .73), (side*.797, .54, .73),
                      (side*.797, .33, .29), (side*.6, .33, .26)], bend=.09, finish="rubber")
            with kit.placed(at=(0, -.09, .065), turn=(69, 0, 0)):
                block(0, .45, -.06, 1.74, .91, .126, "gunmetal", .12)
                block(0, .45, .045, 1.67, .84, .075, "pearl", .12)
                block(0, .69, .1, 1.49, .24, .056, "armour", .055)
                for s in (-1, 1):
                    block(s*.61, .32, .09, .13, .54, .09, "slate", .04)
                    pin((s*.61, .46, .15), (s*.61, .46, .215), .047, "steel")

                # Through-mounted power pack and recessed carrying grip.
                u = side*.23
                block(u, .315, .094, .55, .395, .126, "slate", .065)
                block(u, .32, .20, .45, .29, .062, "rubber", .04)
                block(u, .38, .245, .32, .08, .045, "amber")
                block(u, .245, .24, .24, .065, .05, "steel")
                for t in (-1, 1):
                    block(t*.195, .7, .14, .085, .15, .105, "dark")
                pin((-.215, .7, .224), (.215, .7, .224), .046, "steel")

    # Power lead from the right shield pack to the tripod collar.
    kit.sweep(round_bar(.032, n=8), [(9.993, -17.956, .43), (10.02, -18.23, .25),
              (9.82, -18.43, .16), (9.56, -18.34, .68)], bend=.105, finish="rubber")

    # Aim the local +Z lens normal from the pivot to the deck at (312, 644).
    dx, south = (312-306)/32, (644-587)/32
    pitch = 90 + degrees(atan2(1.36, hypot(dx, south)))
    with kit.placed(at=(306/32, -587/32, 0), turn=degrees(atan2(dx, south))):
        for angle in (0, 110, 266):
            with kit.placed(turn=angle):
                block(0, -.285, 0, .105, .14, .06, "rubber", .02)
                brace((0, -.285, .03), (0, 0, .77), .063, "ochre")
                pin((0, -.20, .26), (0, 0, .42), .019, "steel")
        pin((0, 0, .37), (0, 0, 1.16), .041, "steel")
        pin((0, 0, .63), (0, 0, .81), .08, "dark")
        pin((0, 0, .75), (0, 0, .925), .102, "ochre")
        pin((0, 0, .9), (0, 0, .97), .084, "steel")
        kit.sweep(round_bar(.025, n=7), [(0, 0, .82), (-.22, 0, .87),
                  (-.32, 0, 1.03), (-.3, 0, 1.24)], bend=.07, finish="rubber")
        block(0, 0, 1.09, .68, .11, .09, "ochre")
        for s in (-1, 1):
            block(s*.305, 0, 1.12, .07, .11, .3, "ochre")
        pin((-.37, 0, 1.36), (.37, 0, 1.36), .058, "dark")
        with kit.placed(at=(0, 0, 1.36), turn=(pitch, 0, 0)):
            block(0, 0, -.15, .47, .31, .17, "gunmetal", .055)
            block(0, 0, -.07, .555, .38, .16, "ochre", .06)
            block(0, 0, .07, .49, .32, .058, "rubber", .045)
            block(0, 0, .11, .415, .245, .044, "halogen", .03, group="upright-lens")

            # Return the diffuser over the upper rim for the high south camera.
            block(0, .155, .035, .39, .105, .11, "halogen", .02, group="upright-lens")

    with kit.placed(at=(1014/32, -174/32, 0)):
        block(0, 0, 0, 3.19, .97, .81, "hull", .15)
        block(0, 0, .74, 3.41, 1.22, .21, "slate", .19)
        for x in (-1.24, -.55, .55, 1.24):
            block(x, -.48, .09, .56, .11, .62, "gunmetal", .055)
            block(x, -.54, .53, .28, .05, .06, "steel")
        with kit.placed(at=(-.72, .05, .88), turn=(24, 0, 0)):
            block(0, 0, -.29, 1.47, .86, .44, "pearl", .1)
            block(0, 0, .13, 1.27, .71, .085, "dark", .065)
            block(0, 0, .2, 1.14, .58, .035, "rubber", .04)
        for x in (.47, 1.2):
            block(x, 0, .92, .13, .97, .15, "steel", .025)
        for y in (-.24, .24):
            block(.7, y, 1.04, .63, .17, .15, "gunmetal", .03)
            block(.35, y, 1.06, .32, .205, .12, "rubber", .04)
            block(.76, y-.093, .99, .15, .15, .11, "dark")
            pin((.98, y, 1.12), (1.57, y, 1.12), .054, "dark")
            pin((1.45, y, 1.12), (1.61, y, 1.12), .074, "gunmetal")
        pin((.11, .38, .91), (.11, .38, 1.52), .058, "steel")
        block(.11, .34, 1.42, .38, .43, .28, "armour", .065)
        pin((.11, .17, 1.56), (.11, .05, 1.56), .124, "rubber")
        pin((.11, .08, 1.56), (.11, .024, 1.56), .076, "amber")
