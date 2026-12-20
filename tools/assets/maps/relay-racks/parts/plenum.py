"""West supply trench and east air return. All machinery is outboard and unlit."""

from kit.shapes import rect


def build(k):
    # Keep even the worn edges well below the value of the walking surface.
    k.finishes.update({
        'well': ('soft', 0x080E18, 0x101821),
        'duct': ('paint', 0x142632, 0x1B303C),
        'collar': ('paint', 0x395564, 0x607D89),
        'vane': ('paint', 0x4E7B81, 0x719A9F),
        'frost': ('paint', 0x567985, 0x87ABB0),
        'hose': ('paint', 0x318880, 0x65B7AA),
        'oxide': ('paint', 0xA15D39, 0xCF9154),
    })

    def pos(x, y, z):
        return x/32, -y/32, z

    def slab(mat, x, y, w, d, z, top):
        k.plate(rect(w/32, d/32, .073), top-z, finish=mat,
                edge=.031, at=pos(x,y,z), wear=.25)

    def bar(mat, x, y, w, d, z, top):
        k.plate(rect(w/32, d/32, 0), top-z, finish=mat,
                edge=0, r=0, at=pos(x,y,z))

    # Drop the west crown into a tray. The two feeds disappear into end boots.
    bar('well', -41, 609, 124, 556, -2.6, -2.32)
    bar('duct', 14, 609, 18, 550, -2.46, -.24)
    bar('duct', -95, 609, 18, 556, -2.48, .17)
    for y in (344, 876):
        bar('duct', -40, y, 122, 23, -2.44, .23)
        slab('slate', 16, y, 29, 18, .19, .84)
    for x in (4, 29):
        bar('collar', x, 610, 5, 526, .32, .67)
    for y in range(365, 870, 22):
        bar('iron', 16, y, 29, 5, .37, .49)
    for x, mat, radius in ((11,'hose',.15), (22,'oxide',.115)):
        k.pipe([pos(x,345,.59), pos(x,875,.59)], radius,
               finish=mat, n=8, ends=(None,None))
    for y in range(387, 870, 88):
        bar('slate', 16, y, 30, 7, .46, .78)
        bar('frost', 27, y, 6, 5, .74, .82)

    # Strapped replacement units in a deep shelf with one empty cradle.
    for y in (362, 442, 522, 602, 682, 762, 842):
        bar('collar', -40, y, 106, 8, -1.73, -.53)
    for y in (402, 482, 562, 722, 802):
        slab('duct', -41, y, 81, 76, -1.53, -.22)
        slab('vane', -41, y, 77, 70, -.29, -.09)
        bar('well', -34, y, 48, 47, -.14, -.04)
        for dy in (-18, 18):
            bar('collar', -36, y+dy, 74, 7, -.16, .035)
        bar('hose' if y != 482 else 'oxide', -9, y, 9, 24, -.13, .055)

    # The castings extend the rack wall down into a separate return chamber.
    # Their tops socket into the back of the cut wall, outside the deck outline.
    slab('well', 1366, 247, 241, 358, -4.58, -4.35)
    slab('duct', 1254, 277, 21, 312, -4.46, -.28)
    slab('duct', 1376, 425, 240, 16, -4.49, -.46)
    slab('duct', 1461, 237, 22, 385, -4.49, -.62)
    slab('well', 1373, 73, 260, 74, -4.49, -2.37)
    slab('duct', 1383, 62, 241, 19, -4.49, -.29)
    with k.placed(at=pos(1217,64,-4.42),turn=-45):
        k.plate(rect(4.44,1.66,.08),4.09,finish='duct',edge=.04)

    # The trunk coming around the north bend discharges into a common header.
    for x, y, h, r in ((1427,94,-1.23,.49),(1448,122,-1.79,.275)):
        k.pipe([pos(1250,y,h),pos(x,y,h),pos(x,424,h)],r,
               bend=.92,ends=(None,None),finish='duct',n=18)
    for y in (152,255,396):
        slab('duct', 1441,y,35,11,-3.18,-.96)
        k.pipe([pos(1427,y-4,-1.23),pos(1427,y+4,-1.23)],.544,
               finish='collar',n=18,ends=(None,None))

    # Shallow disconnect boxes bridge the crown, feeding both motor saddles.
    for x, mat in ((1246,'hose'), (1255,'vane')):
        k.pipe([pos(x,145,1.24), pos(x,408,1.24)], .114,
               finish=mat, n=8, ends=(None,None))
    for y in (145, 264, 408):
        slab('collar', 1254, y, 27, 24, .81, 1.47)
        bar('duct', 1254, y, 21, 17, 1.42, 1.53)
        bar('frost', 1247, y, 5, 12, 1.49, 1.57)
    for y in (195,333):
        for dy, mat in ((-5,'hose'), (5,'oxide')):
            k.pipe([pos(1257,y+dy,.88),pos(1274,y+dy,.88),
                    pos(1274,y+dy,-.83),pos(1290,y+dy,-.83),
                    pos(1290,y+dy,-1.56)], .105, bend=.22,
                   finish=mat, n=8, ends=(None,None))
        bar('collar', 1274,y,12,24,-1.54,-1.12)

    # The north bend houses the common filter return. Its cheek runs
    # along the chamfer in the hull and down to the intake chamber.
    with k.placed(at=pos(1196,84,0),turn=-45):
        bar('collar',0,-2,111,12,.19,2.91)
        bar('well',0,2,94,9,.48,2.65)
        for x in range(-39,40,9):
            bar('vane',x,5,4,8,.52,2.73)
        for z,mat in ((.42,'oxide'),(2.69,'hose')):
            k.pipe([pos(-52,0,z),pos(-52,8,z),pos(52,8,z),pos(52,0,z)],
                   .09,n=8,bend=.18,ends=(None,None),finish=mat)
        for x in (-48,0,48):
            bar('iron',x,7,5,8,.32,2.79)

    # Pull-out pleated returns between the scrolls and under the header.
    for y in (126,264,402):
        bar('duct', 1340,y,132,26,-4.43,-1.73)
        bar('well', 1340,y,119,23,-1.81,-1.62)
        for x in range(1286,1400,8):
            bar('vane', x,y,4,22,-1.68,-1.49)
        for dy in (-12,12):
            bar('collar', 1340,y+dy,124,4,-1.83,-1.44)
        bar('frost', 1322,y,7,28,-1.65,-1.39)

    # Two intake impellers sit in deep sleeves. The lugs bolt to saddles
    # which join the bulkheads rather than spanning the visible mouths.
    for y,rotor in ((195,'supply-fan'),(333,'return-fan')):
        k.pivot(rotor,pos(1338,y,-1.79))
        for dy in (-38,38):
            slab('vane',1349,y+dy,206,14,-3.65,-2.36)
            for x in (1283,1394):
                slab('duct', x,y+dy,27,17,-2.68,-1.17)
                slab('collar', x,y+dy,16,11,-1.31,-1.07)
        slab('duct',1269,y,46,61,-3.1,-1.39)
        bar('hose',1396,y,26,37,-2.68,-1.37)
        bar('oxide',1398,y,11,30,-1.42,-1.26)
        with k.placed(at=pos(1338,y,0)):
            def ring(mat, profile):
                k.lathe(profile, sides=32, r=0, finish=mat)
            ring('duct', [(0,-4.45),(1.54,-4.45),(1.73,-2.85),(1.73,-1.29),
                          (1.42,-1.29),(1.34,-3.33),(0,-3.33)])
            ring('well', [(0,-3.48),(1.45,-3.48),(1.45,-2.46),(0,-2.46)])
            ring('collar', [(1.39,-1.42),(1.79,-1.42),(1.79,-1.07),
                            (1.73,-1.01),(1.51,-1.01),(1.39,-1.14)])
            ring('frost', [(1.52,-1.05),(1.60,-1.05),(1.60,-.985),(1.52,-.985)])
            for j in range(8):
                with k.placed(turn=j*45):
                    k.plate([(.19,-.12),(.59,-.34),(1.33,-.38),(1.35,.03),
                             (1.12,.32),(.72,.18),(.25,.16)],
                            .11, at=(0,0,-1.79), turn=(19,0,0), edge=0, r=0,
                            finish='vane',group=rotor)
            # Fixed guard and nacelle sit over the recessed impeller.
            ring('hose',[(1.305,-1.32),(1.442,-1.32),(1.442,-1.22),(1.305,-1.22)])
            for j in range(3):
                with k.placed(turn=j*120+15):
                    bar('collar',29,0,56,5,-1.18,-.984)
                    bar('oxide',52,0,9,8,-1.083,-.943)
            ring('collar',[(0,-1.44),(.394,-1.44),(.394,-1.04),(.289,-.921),(0,-.921)])
            ring('duct',[(0,-.962),(.18,-.962),(.18,-.886),(0,-.886)])
            ring('duct', [(0,-2.53),(.47,-2.53),(.47,-1.49),(.35,-1.32),(0,-1.32)])
            ring('collar', [(0,-1.37),(.20,-1.37),(.20,-1.26),(0,-1.26)])
