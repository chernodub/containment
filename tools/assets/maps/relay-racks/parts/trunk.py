"""A single armoured transmission line, sprung apart at the shear."""

from math import cos, sin, tau

import numpy as np
from kit.shapes import lathe, rect


def build(kit):
    kit.finishes.update({
        "txCase": ("paint", 0x344653, 0x8399A4),
        "txBoot": ("soft", 0x101921, 0x263542),
        "txSteel": ("metal", 0x849BA6, 0xDCE6E2),
        "txWire": ("metal", 0xEAD3A0, 0xFFF4D8),
        "txShell": ("paint", 0xE4A840, 0xFFDA78),
        "txRed": ("paint", 0xCE5033, 0xFF9765),
        "txBlue": ("paint", 0x259DAF, 0x86F5F1),
        "txIvory": ("paint", 0xE8DABB, 0xFFF6DE),
        "txCopper": ("metal", 0xFFAA69, 0xFFDFAC),
        "txSilver": ("metal", 0xBDE9FF, 0xF5FFFF),
    })

    for socket, width, tip, south, height, hand in (
        (637, 60, 719, 421, 1.21, 1),
        (860, 58, 787, 415, 1.15, -1),
    ):
        length = abs(tip - socket) / 32
        with kit.placed(at=(socket / 32, -420 / 32, 0)):
            def block(material, x, y, base, w, d, h):
                kit.plate(rect(w, d, .055), h, edge=.018,
                          at=(x * hand, y, base), finish=material)

            block("txSteel", 0, 0, .19, width / 32, 70 / 32, .19)
            block("txCase", 0, 0, .33, width / 32 - .09, 2.04, .89)
            block("txBoot", 0, -1.02, .30, .68, .14, .42)
            block("txSteel", 0, -1.04, .65, .81, .10, .12)
            for side in (-1, 1):
                block("txSteel", 0, side * .91, 1.15, 1.60, .30, .19)
                for x in (-.58, .58):
                    block("txCase", x, side * .99, .35, .29, .20, .87)
                    kit.lathe([(0, 0), (.104, 0), (.104, .09), (0, .09)],
                              sides=6, at=(x, side * .94, 1.31), finish="txSteel")

        # Local cross section is north/up on BOTH halves. Mirror only the
        # longitudinal axis, leaving the colour key in the same world position.
        frame = ((0, 0, hand, tip / 32), (1, 0, 0, -420 / 32),
                 (0, 1, 0, 1.18), (0, 0, 0, 1))
        with kit.placed(matrix=frame):
            def turn(material, profile, n=32, centre=(0, 0), angle=0, sweep=360, twist=0):
                shape = lathe(profile, sides=n, arc=sweep, r=0)
                u, v, t = shape.verts.T.copy()
                a = angle + twist * t
                north = u * np.cos(a) - v * np.sin(a) + centre[0]
                up = v * np.cos(a) + u * np.sin(a) + centre[1]
                f = np.clip(1 + t / (length - .72), 0, 1)
                bend = f * f * (3 - 2 * f)
                shape.verts[:, 0] = north + bend * (420 - south) / 32
                shape.verts[:, 1] = up + bend * (height - 1.18) + .075 * np.sin(np.pi * f)
                shape.verts[:, 2] = t + f * (.38 * north - .70 * up)
                kit.add(shape, finish=material)

            def plug(material, radius, start, end, bevel, n=32, centre=(0, 0)):
                turn(material, [(0, start), (radius, start), (radius, end - bevel),
                                (radius - bevel, end), (0, end)], n, centre)

            # Blind termination, steel hoops and gland emerging from the casting.
            root = -length
            plug("txCase", 1.015, root - .79, root + .63, .07)
            for offset in (-.62, .40):
                plug("txSteel", 1.055, root + offset, root + offset + .16, .035)
            plug("txBoot", .967, root + .56, root + .86, .04)
            turn("txShell", [(0, root + .45), (.91, root + .45),
                             *[(.91, (length - .72) * (i / 8 - 1)) for i in range(8)],
                             (.91, -.12), (.87, -.075), (0, -.075)])

            for station in (root + 1.08, -.54):
                plug("txBoot", .942, station - .14, station + .14, .018)
                plug("txSteel", .968, station - .085, station + .085, .025)

            # Short exposed shield with counter-wound bright flat braids.
            plug("txSteel", .817, -.18, .026, .025)
            for i in range(24):
                turn("txWire", [(.788, -.105), (.838, -.105), (.838, .018), (.788, .018)],
                     2, angle=i * tau / 24, sweep=10, twist=1.15)
                turn("txWire", [(.763, -.02), (.799, -.02), (.799, .046), (.763, .046)],
                     2, angle=i * tau / 24, sweep=11, twist=-1.55)
            plug("txBoot", .737, -.12, .066, .035)

            for north, up, radius, sleeve, metal in (
                (.065, .345, .276, "txRed", "txCopper"),
                (-.348, -.135, .245, "txBlue", "txSilver"),
                (.267, -.278, .224, "txIvory", "txWire"),
            ):
                centre = (north, up)
                plug(sleeve, radius, .01, .125, .024, 20, centre)
                plug("txBoot", radius * .76, .09, .141, .012, 16, centre)
                for i in range(7):
                    a = i * tau / 6 + .22
                    d = radius * .46 if i else 0
                    plug(metal, radius * .208, .11, .185 if i else .204, .009, 7,
                         (north + d * cos(a), up + d * sin(a)))
