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
        "bed_probe": ("paint", 0xE85533, 0xFF9560),
        "bed_insulated": ("paint", 0xEAB04D, 0xFFDB85),
        "bed_display": ("glow", 0x78C7BF),
        "bed_lens": ("glow", 0xFFD394, 0xFFF2CE),
    })

    def pos(x, y, h):
        return x / 32, -y / 32, h

    def pad(mat, x, y, bottom, top, w, d, edge=.025):
        kit.plate(rect(w / 32, d / 32, edge * 1.8), top - bottom,
                  edge=edge, at=pos(x, y, bottom), finish="bed_" + mat, wear=.55)

    def bar(mat, r, *points, bend=0, ends=(None, None)):
        kit.pipe([pos(*p) for p in points], r, bend=bend, ends=ends,
                 finish="bed_" + mat, detail="bed_steel", n=10)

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
    pad("insulated",753,413,2.25,2.354,24,11,.029)
    for x in (746,750,754,758):
        pad("blue",x,412,2.325,2.38,1.9,8,.01)
    for x in (741,765):
        bar("slot",.089,(x,414,2.17),(x,421,2.17))

    # The split jaw and tool roll sit in the open inspection bays. The
    # fitted foam carries the stepping surface underneath the hardware.
    # A single square-edged pan underlaps the adjoining tiles by one unit.
    # This closes the pinholes at the rounded corners of the two trays.
    kit.plate(rect(182/32, 58/32, 0), .391, edge=0,
              at=pos(790, 498, -.5), finish="bed_rim")
    for x,w in ((755,110),(845,70)):
        pad("rim",x,498,-.19,-.047,w,56,.036)
        pad("slot",x,498,-.119,-.031,w-7,50,.04)
        for side in (-1,1):
            pad("rim",x,498+side*26,-.1,.017,w-6,4,.016)
            pad("steel",x+side*(w/2-4),498,-.09,.011,4,50,.017)
            for y in (483,513):
                pad("blue",x+side*(w/2-6),y,-.06,.02,8,7,.021)

    # The copper liner and two bolt ears match the jaw on the west end.
    with kit.placed(at=pos(754,515,-.3),turn=-5):
        for r,outer,h,mat in ((.89,1.035,.312,"txDie"),(1,1.135,.3,"txSteel")):
            kit.lathe([(r,0),(outer,0),(outer,h-.04),(outer-.04,h),(r,h)],
                      sides=20,arc=180,r=0,finish=mat)
        for angle in (10,47,83,120,157):
            kit.lathe([(1.02,.261),(1.15,.261),(1.15,.31),(1.02,.31)],
                      sides=3,arc=14,r=0,turn=angle,finish="txCase")
        for side in (-1,1):
            kit.plate(rect(.34,.26,.025),.315,at=(side*1.04,.075,-.01),
                      edge=.035,finish="txSteel")
            kit.lathe([(0,0),(.093,0),(.093,.14),(0,.14)],sides=6,r=0,
                      at=(side*1.08,.075,.18),finish="txBoot" if side<0 else "txDie")
    with kit.placed(at=pos(744,507,0),turn=18):
        pad("blue",0,0,-.076,-.02,9,23,.016)
        bar("steel",.06,(0,-8,-.055),(0,8,-.055))
        bar("copper",.097,(0,-7,-.08),(0,-3,-.08))
    with kit.placed(at=pos(761,509,0),turn=-8):
        pad("blue",0,0,-.067,-.02,13,16,.015)
        for x in (-3,3):
            bar("steel",.047,(x,-6,-.035),(x,6,-.035))
            bar("rim",.065,(x,3,-.049),(x,6,-.049))

    _compression_kit(kit,pos(845,498,0))

    # A portable continuity meter is wedged into the service lip; both
    # spring probes still grip the exposed strand groups across the gap.
    pad("slot",752,444,.19,.49,47,25,.052)
    pad("insulated",752,444,.435,.566,44,23,.053)
    pad("blue",752,444,.54,.618,39,20,.025)
    pad("slot",746,444,.58,.647,19,14,.025)
    pad("display",746,443,.617,.672,15,9,.015)
    pad("blue",746,443,.661,.686,1.4,8,.007)
    for x in (742,747,752):
        pad("steel",x,450,.599,.646,3,2,.009)
    bar("slot",.159,(764,444,.588),(764,444,.7))
    bar("steel",.111,(764,444,.68),(764,444,.742))
    for x in (739,766):
        bar("steel",.079,(x,436,.58),(x,436,.74))
    bar("probe",.041,(739,436,.715),(728,441,.81),(721,438,.94),
        (730,427,1.27),(725,420,1.55),bend=.138)
    bar("slot",.047,(766,436,.706),(776,449,.74),(789,445,.775),
        (790,438,.85),(779,433,.94),(776,427,1.02),bend=.116)
    for x,y,z,sign,mat in ((719,419,1.555,1,"probe"),(782,426,1.015,-1,"slot")):
        bar("steel",.049,(x-sign*2,y,z),(x+sign*6,y+1,z))
        bar(mat,.079,(x+sign*4,y+1,z),(x+sign*9,y+2,z))

def _compression_kit(k, centre):
    """Compound crimper and dies nested in a folded waxed-canvas roll."""
    k.finishes.update({
        "canvas": ("soft",0x6E6854,0xC0AD87),
        "binding": ("paint",0x988367,0xB99D6B),
        "grip": ("soft",0xAF482F,0xCF7352),
    })

    def shape(mat,points,bottom,top):
        k.plate(outline(points,0),top-bottom,at=(0,0,bottom),finish=mat,edge=.006)

    def pin(x,y,r):
        k.lathe([(0,-.027),(r,-.027),(r,.014),(r*.72,.02),(0,.02)],
                at=(x,y,0),sides=8,r=0,finish="steel")

    def rod(mat,a,b,r,z):
        k.pipe([(*a,z),(*b,z)],r,ends=(None,None),n=8,finish=mat)

    with k.placed(at=centre,turn=-7):
        shape("canvas",[(-.78,-.51),(.61,-.51),(.76,-.38),(.76,.49),
                        (.35,.54),(-.74,.51),(-.82,.33)],-.105,-.019)
        for y in (-.43,.44):
            rod("binding",(-.73,y),(.70,y),.027,-.036)
        for x in (-.69,-.61):
            rod("canvas",(x,-.44),(x,.45),.048,-.048)
        # Three pairs of dies in individual stitched pockets. One pair is
        # already in the head; the last is still held by its strap.
        for x,y,angle in ((-.45,-.29,11),(-.43,0,0),(-.44,.29,-8)):
            with k.placed(at=(x,y,0),turn=angle):
                k.plate(rect(.238,.212,.018),.07,at=(0,0,-.079),finish="pad",edge=.009)
                if y:
                    k.lathe([(.04,-.026),(.086,-.026),(.086,.01),(.04,.01)],
                            sides=10,r=0,finish="bed_copper" if y>0 else "steel")
                if y<0:
                    k.plate(rect(.052,.227,0),.044,at=(0,0,-.025),finish="binding",edge=.006)
        # The toggle links straddle both pivots. A hexagonal die seat is
        # cut into each jaw. The insulated grip diameter is 48 mm.
        with k.placed(at=(-.066,-.042,0),turn=14):
            shape("bed_slot",[(-.225,-.16),(.055,-.16),(.21,-.104),(.691,-.167),
                              (.691,.17),(.22,.112),(.036,.168),(-.221,.168)],-.07,-.009)
            for sign in (-1,1):
                def jaw(mat,profile,top):
                    shape(mat,[(x,y*sign) for x,y in profile],-.038,top)
                jaw("iron",[(-.206,.009),(-.181,.009),(-.15,.062),(-.095,.062),
                            (-.069,.012),(.021,.012),(.144,.069),(.113,.113),
                            (-.141,.135),(-.206,.105)],.003)
                jaw("cold",[(-.195,.017),(-.174,.017),(-.143,.066),(-.097,.066),
                            (-.067,.019),(-.047,.019),(-.079,.096),(-.172,.096)],.014)
                jaw("steel",[(.012,.045),(.073,.021),(.218,.035),(.224,.082),
                             (.071,.093),(.024,.108)],.011)
                pin(.019,sign*.08,.033)
                pin(.164,sign*.058,.025)
                rod("iron",(.192,sign*.063),(.631,sign*.133),.021,-.014)
                rod("grip",(.343,sign*.087),(.657,sign*.137),.024,-.006)
                for x,y in ((.341,.087),(.647,.135)):
                    rod("rubber",(x,sign*y),(x+.028,sign*(y+.004)),.028,-.008)
            pin(.086,0,.025)
        for x in (.12,.44):
            k.plate(rect(.066,.184,0),.059,at=(x,-.355,-.055),finish="binding",edge=.012)
