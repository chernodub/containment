"""Pressure plates, flush service grilles and a covered return from the cargo lock."""

import numpy as np
from kit import surface
from kit.shapes import rect

# The panels part at the two banks on either side of the open cable return.
# Every other seam, including the hatch grilles, has steel beneath it.
PLATES = [
    [(96,278),(96,78),(268,78),(268,278),(216,330),(148,330)],
    [(268,278),(268,18),(482,18),(482,278)],
    [(482,278),(482,78),(780,78),(818,40),(818,278)],
    [(818,40),(1152,40),(1240,128),(1240,278),(818,278)],
    [(32,342),(96,278),(148,330),(216,330),(228,342),(228,526),(32,526)],
    [(216,330),(268,278),(482,278),(482,462),(418,526),(326,526),(326,392),(278,392)],
    [(228,342),(278,392),(326,392),(326,526),(228,526)],
    [(482,278),(818,278),(818,482),(502,482),(482,462)],
    [(818,278),(1240,278),(1240,442),(1198,482),(818,482)],
    [(502,482),(818,482),(818,640),(546,640),(502,596)],
    [(818,482),(1198,482),(1240,442),(1316,442),(1316,682),(1144,682),(1102,640),(818,640)],
    [(32,526),(228,526),(228,648),(32,648)],
    [(326,526),(418,526),(482,462),(502,482),(502,596),(546,640),(546,766),(360,766),(326,732)],
    [(32,648),(228,648),(228,800),(124,904),(32,880)],
    [(228,648),(326,648),(326,732),(360,766),(360,972),(124,972),(32,880),(124,904),(228,800)],
    [(360,766),(546,766),(602,822),(602,972),(360,972)],
    [(546,640),(818,640),(818,822),(602,822),(546,766)],
    [(818,640),(1102,640),(1144,682),(1144,860),(984,1020),(984,882),(924,822),(818,822)],
    [(602,822),(924,822),(984,882),(984,1020),(602,1020)],
]


def shade(p):
    x, y = p[:, 0]*32, -p[:, 1]*32
    return np.maximum.reduce([
        np.clip(1-np.hypot(np.maximum(abs(x-a)-w, 0), np.maximum(abs(y-b)-h, 0))/r, 0, 1)**1.5
        for a,b,w,h,r in [(277,459,49,67,23),(277,724,49,76,23),(810,804,52,74,25),
                          (780,414,176,56,31),(991,69,149,29,60),(0,600,34,350,68),
                          (674,18,650,55,63),(1240,240,1,202,48),(474,1005,360,33,55),
                          (800,1040,198,20,45)]])


def build(k):
    def dock(p):
        x, y = p[:,0]*32, -p[:,1]*32
        return np.clip((x-745)/554, 0, 1)**2 * np.clip(1-((y-561)/121)**2, 0, 1)

    def spill(p, x, y, width, length):
        return np.clip(1-((p[:,0]*32-x)/width)**2-((-p[:,1]*32-y)/length)**2, 0, 1)**2

    for i, plate in enumerate(PLATES):
        panel = k.plate([(x/32, -y/32) for x, y in plate], .48, at=(0, 0, -.48),
                        finish='deck', edge=.027, r=0, wear=.28)
        surface.subdivide(panel, .41, above=-.001)
        color = (0x45535E, 0x536576, 0x485D69, 0x415766)[i%4]
        if i in (9,10):
            color = 0x707472
        elif i in (0,2,4,13,16,17):
            color = 0x333F4C
        surface.tint(panel, color, lambda p: np.ones(len(p)), .86)
        surface.tint(panel, 0x182D41, lambda p: surface.noise(p,.67,7), .34)
        surface.tint(panel, 0xA57B57, dock, .46)
        surface.tint(panel, 0x1C2839, shade, .91)
        surface.tint(panel, 0xAADCE7, lambda p: spill(p,375,49,111,171), .38)
        surface.tint(panel, 0x84BEBC, lambda p: spill(p,995,93,191,132), .35)
        surface.tint(panel, 0xF5AD6A, lambda p: spill(p,754,461,128,95), .27)
        surface.tint(panel, 0x99BCBD, lambda p: spill(p,277,578,143,92), .36)
        surface.tint(panel, 0x8B99A7, lambda p: spill(p,812,902,109,91), .41)
        surface.tint(panel, 0x1B2837, lambda p: -p[:,2]/.029, .93)

    def lid(mat, x, y, w, d, top, cut=.02):
        return k.plate(rect(w, d, cut), .09+top, at=(x, y, -.09), edge=.009, finish=mat)

    # Paired louvres close over a solid, walkable pressure plate.
    for x, y, turn in ((124,178,90),(1212,246,90),(410,944,0),(964,992,0)):
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            lid('iron', 0, 0, 2.1, 1.65, .012, .38)
            lid('pad', 0, 0, 1.92, 1.49, .024, .30)
            for s in (-1, 1):
                lid('ember', s*.83, 0, .09, 1.04, .036)
                lid('dark', 0, s*.55, 1.57, .15, .043)
                for i in range(5):
                    lid('hull', s*(.102+i*.144), 0, .1, 1.06, .038)
            lid('iron', 0, 0, .097, 1.26, .05)

    k.finishes.update({
        'access': ('paint', 0x60727B, 0x8F9D9F),
        'rubbed': ('soft', 0x465667, 0x738590),
        'slot': ('soft', 0x243341, 0x334555),
        'track': ('paint', 0x56646B, 0x899496),
    })

    def cover(x, y, w, length, turn, mat, drain=False):
        # A strip of raised floor can be lifted one panel at a time. Two
        # hand slots face the aisle. A return grate occupies the outside edge.
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            w, l = w/32, length/32
            lid('slot' if drain else 'tread', 0, 0, w, l, .013, .065)
            surface_plate = lid(mat, 0, 0, w-.08, l-.08, .032, .073)
            if not drain:
                surface.subdivide(surface_plate, .34)
                surface.tint(surface_plate, 0x283646, lambda p: surface.noise(p,.55,13), .33)
                # A dull, scuffed centre between the protected edges of the service run.
                surface.tint(surface_plate, 0x839092,
                             lambda p, half=l*.39: np.clip(1-abs(p[:,1]/half),0,1)**1.4, .18)
            if drain:
                lid('pad', 0, .5*l-.39, w-.49, .49, .047, .07)
                for i in range(3):
                    lid('dark', 0, .5*l-.24-.15*i, w-.39, .061, .061)
            for sign in (-1,1):
                a, b = sign*(.5*w-.46), -.5*l+.34
                lid('dark', a, b, .48, .24, .047, .055)
                lid('slot', a, b, .37, .13, .059)
                lid('iron', a, b, .11, .16, .071)

    # Replaceable cold-aisle deck. The west bank shares two long intake
    # channels. They end at the well coping, leaving its entire width open.
    for left, right in ((178,227),(327,376)):
        for y, end in ((363,444),(444,521),(652,736),(736,819)):
            cover((left+right)/2,(y+end)/2,end-y,right-left,90 if left==178 else -90,'rubbed',True)
    for x,turn in ((728,90),(892,-90)):
        for y in (759,845):
            cover(x,y,86,54,turn,'access',True)
    for x in (668,772,876):
        cover(x,930,104,72,180,'rubbed',True)
    for x in (198,287,535):
        cover(x,934,89,70,180,'rubbed',True)

    # The transfer aisle leads into the cooler north lock. Outside its
    # return grates the centre of the fight stays on the steel deck.
    for x, w in ((213,102),(533,94),(627,94),(721,94),(815,94)):
        cover(x,134,w,40,0,'rubbed',True)
    cover(375,60,172,76,0,'access')
    cover(375,134,148,55,180,'track')
    for x, end in ((603,818),(818,971),(971,1102),(1102,1309)):
        cover((x+end)/2,562,end-x,126,180 if x in (818,1102) else 0,'track')
    for y in (490,634):
        for x, end in ((594,818),(818,1102),(1102,1311)):
            with k.placed(at=((x+end)/64,-y/32,0)):
                w = (end-x)/32
                lid('slot', 0, 0, w, .46, .014, .04)
                lid('iron', 0, 0, w-.12, .09, .029)
                for side in (-1,1):
                    lid('slate', side*(w/2-.23), 0, .19, .39, .041)
    for x, turn in ((578,90),(982,-90)):
        cover(x,413,116,44,turn,'rubbed',True)

    # A dim service light under the south cabinet picks out the return.
    with k.placed(at=(810/32,-878/32,0)):
        lid('dark', 0, .08, 1.96, .29, .22, .04)
        lid('halogen', 0, -.095, 1.14, .15, .175, .025)

    # Low, open drain combs on the north side of the drawers.
    for x, y in ((277,392),(277,648),(810,730)):
        with k.placed(at=(x/32,-(y+12)/32,.09)):
            lid('pad', 0, 0, 2.68, .47, .014, .08)
            for i in range(-8,9):
                lid('iron', i*.149, 0, .074, .5, .033)
