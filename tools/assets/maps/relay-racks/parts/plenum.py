"""Air return below the east cut wall. All machinery is outboard and unlit."""

from kit.shapes import rect


def build(k):
    # Keep even the worn edges well below the value of the walking surface.
    k.finishes.update({
        'well': ('soft', 0x080E18, 0x101821),
        'duct': ('paint', 0x142632, 0x1B303C),
        'collar': ('paint', 0x283D49, 0x324C57),
        'vane': ('paint', 0x1C3340, 0x243D4C),
    })

    def pos(x, y, z):
        return x/32, -y/32, z

    def slab(mat, x, y, w, d, z, top):
        k.plate(rect(w/32, d/32, .073), top-z, finish=mat,
                edge=.031, at=pos(x,y,z), wear=.25)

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

    # Two intake impellers sit in deep sleeves. The lugs bolt to saddles
    # which join the bulkheads rather than spanning the visible mouths.
    for y in (195,333):
        for dy in (-38,38):
            slab('vane',1349,y+dy,206,14,-3.65,-2.36)
            for x in (1283,1394):
                slab('duct', x,y+dy,27,17,-2.68,-1.17)
                slab('collar', x,y+dy,16,11,-1.31,-1.07)
        slab('duct',1269,y,46,61,-3.1,-1.39)
        with k.placed(at=pos(1338,y,0)):
            def ring(mat, profile):
                k.lathe(profile, sides=32, r=0, finish=mat)
            ring('duct', [(0,-4.45),(1.54,-4.45),(1.73,-2.85),(1.73,-1.29),
                          (1.42,-1.29),(1.34,-3.33),(0,-3.33)])
            ring('well', [(0,-3.48),(1.45,-3.48),(1.45,-2.46),(0,-2.46)])
            ring('collar', [(1.39,-1.42),(1.79,-1.42),(1.79,-1.07),
                            (1.73,-1.01),(1.51,-1.01),(1.39,-1.14)])
            for j in range(8):
                with k.placed(turn=j*45):
                    k.plate([(.19,-.12),(.59,-.34),(1.33,-.38),(1.35,.03),
                             (1.12,.32),(.72,.18),(.25,.16)],
                            .11, at=(0,0,-1.79), turn=(19,0,0), edge=.016, r=.04,
                            finish='vane')
            ring('duct', [(0,-2.53),(.47,-2.53),(.47,-1.49),(.35,-1.32),(0,-1.32)])
            ring('collar', [(0,-1.37),(.20,-1.37),(.20,-1.26),(0,-1.26)])
