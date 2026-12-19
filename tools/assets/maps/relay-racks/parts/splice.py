"""Interrupted crimp repair and the surviving navigation line."""

from kit.shapes import outline, rect


def build(kit):
    kit.finishes.update({
        "bed_blue": ("paint", 0x233443, 0x526878),
        "bed_rim": ("paint", 0x425968, 0x8299A4),
        "bed_steel": ("metal", 0x91A4AA, 0xDDE3DD),
        "bed_slot": ("soft", 0x101A23, 0x243440),
        "bed_bus": ("paint", 0x299D95, 0x78D9BC),
        "bed_copper": ("metal", 0xFF914D, 0xFFD49D),
        "bed_lens": ("glow", 0xFFD394, 0xFFF2CE),
    })

    def pos(x, y, h):
        return x / 32, -y / 32, h

    def pad(mat, x, y, bottom, top, w, d, edge=.025):
        kit.plate(rect(w / 32, d / 32, edge * 1.8), top - bottom,
                  edge=edge, at=pos(x, y, bottom), finish="bed_" + mat, wear=.55)

    def bar(mat, r, *points, bend=0, ends=(None, None)):
        kit.pipe([pos(*p) for p in points], r, bend=bend, ends=ends,
                 finish="bed_" + mat, detail="bed_steel", n=16)

    # Extrude the south-to-north section eastward. The toe stays below ankle height.
    profile = outline([(0, -.04), (112/32, -.04), (112/32, .065),
                       (90/32, .24), (.06, .24), (0, .18)])
    kit.plate(profile, 352/32, edge=.025, turn=(90, 0, 90),
              at=pos(604, 470, 0), finish="bed_blue", wear=.45)
    pad("rim", 780, 466, .14, .275, 348, 6, .03)
    for x in (615, 695, 718, 804, 856, 945):
        bar("steel", .063, (x, 466, .25), (x, 466, .31))

    # Swaged elbows seat inside the two cable glands.
    bar("bus", .125, (637, 451, .47), (637, 460, .47),
        (860, 460, .47), (860, 451, .47), bend=.215, ends=("swage", "swage"))
    for x in (677, 823):
        pad("rim", x, 460, .21, .43, 9, 10)
        bar("steel", .154, (x-3, 460, .47), (x+3, 460, .47))
    bar("bus", .125, (885, 419, .47), (944, 419, .47),
        (944, 376, .47), (944, 376, -.09), bend=.23, ends=("swage", None))
    bar("rim", .19, (944, 376, .12), (944, 376, .285))

    # Conduit splitter. The armoured run dives under the deck here while
    # the smaller live line turns north into the visible raceway.
    pad("slot", 908, 395, .18, .32, 49, 50, .09)
    pad("rim", 908, 391, .28, .58, 43, 36, .12)
    for x in (902, 913, 924):
        pad("blue", x, 391, .54, .615, 6, 25, .02)
    bar("blue", .32, (880, 400, .76), (901, 400, .76),
        (901, 400, .24), bend=.29)
    bar("steel", .36, (891, 400, .76), (895, 400, .76))
    pad("rim", 919, 419, .21, .415, 11, 11)
    bar("steel", .158, (916, 419, .47), (922, 419, .47))

    # The short shade sits between the cut faces, below the line of sight
    # to a running boot at the north edge of the bench.
    pad("rim", 753, 398, .21, .38, 17, 15, .045)
    for x in (750, 756):
        bar("rim", .062, (x, 398, .34), (x, 393, 1.41))
        bar("steel", .048, (x, 393, 1.41), (x, 411, 2.17))
    for y, h in ((398, .42), (393, 1.41), (411, 2.17)):
        bar("slot", .116, (747, y, h), (759, y, h))
        bar("steel", .065, (746, y, h), (760, y, h))
    pad("rim", 753, 414, 2.14, 2.32, 21, 10, .045)
    pad("slot", 753, 415, 2.08, 2.18, 19, 9, .019)
    pad("lens", 753, 417, 2.01, 2.11, 17, 10, .02)

    # Three die channels share one cradle. Only the near die has a sleeve.
    pad("rim", 753, 445, .21, .51, 48, 22, .05)
    pad("slot", 753, 445, .48, .55, 45, 19, .015)
    for y in (436, 442, 448, 454):
        pad("steel", 753, y, .49, .62, 44, 2.5, .014)
    bar("copper", .112, (735, 451, .625), (766, 451, .625))
    bar("copper", .14, (736, 451, .625), (740, 451, .625))
    # Crimper jaws straddle the sleeve. The grips stay together over the tray.
    for sign in (-1, 1):
        bar("steel", .065, (762, 451 + sign*3, .56),
            (762, 451 + sign*3, .74), (765, 451, .82), bend=.055)
        bar("slot", .069, (765, 451, .82), (766 + sign*3, 435, .71))
    bar("steel", .105, (765, 451, .68), (765, 451, .91))
