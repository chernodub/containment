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
            with kit.placed(at=(0, -.09, .065), turn=(69, 0, 0)):
                block(0, .45, -.06, 1.74, .91, .126, "gunmetal", .12)
                block(0, .45, .045, 1.67, .84, .075, "pearl", .12)
                block(0, .69, .1, 1.49, .24, .056, "armour", .055)
                for s in (-1, 1):
                    block(s*.61, .32, .09, .13, .54, .09, "slate", .04)
                    pin((s*.61, .46, .15), (s*.61, .46, .215), .047, "steel")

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
