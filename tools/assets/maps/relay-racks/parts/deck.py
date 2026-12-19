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

    for i, plate in enumerate(PLATES):
        panel = k.plate([(x/32, -y/32) for x, y in plate], .48, at=(0, 0, -.48),
                        finish='deck', edge=.027, r=0, wear=.28)
        surface.subdivide(panel, .54, above=-.001)
        color = (0x4C606D, 0x526372, 0x4B5F70, 0x465A68)[i%4]
        if i in (9,10):
            color = 0x656D72
        surface.tint(panel, color, lambda p: np.ones(len(p)), .86)
        surface.tint(panel, 0x182D41, lambda p: surface.noise(p,.67,7), .34)
        surface.tint(panel, 0xA57B57, dock, .46)
        surface.tint(panel, 0x101A29, shade, .97)
        surface.tint(panel, 0x1B2837, lambda p: -p[:,2]/.029, .93)

    def lid(mat, x, y, w, d, top, cut=.02):
        k.plate(rect(w, d, cut), .09+top, at=(x, y, -.09), edge=.009, finish=mat)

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

    # The trapdoor fasteners sit in pairs at the ends of the supply panels.
    for x, y in ((207,370),(346,370),(207,821),(346,821),(579,377),(579,459),
                 (979,377),(979,459),(734,757),(888,757),(734,858),(888,858)):
        with k.placed(at=(x/32,-y/32,0)):
            lid('tread', 0, 0, .46, .71, .012, .09)
            lid('dark', 0, 0, .26, .48, .024, .08)
            lid('iron', 0, 0, .28, .12, .036)

    # Long anti-slip inserts fastened along the two joins of the cargo walkway.
    for y in (492, 630):
        for x, end in ((594, 814),(822, 1098),(1106, 1309)):
            with k.placed(at=((x+end)/64,-y/32,0)):
                w = (end-x)/32
                lid('tread', 0, 0, w, .29, .012, .09)
                lid('dark', 0, 0, w-.28, .072, .023)
                for side in (-1,1):
                    lid('iron', side*(w/2-.23), 0, .14, .23, .037)

    # Low, open drain combs on the north side of the drawers.
    for x, y in ((277,392),(277,648),(810,730)):
        with k.placed(at=(x/32,-(y+12)/32,.09)):
            lid('pad', 0, 0, 2.68, .47, .014, .08)
            for i in range(-8,9):
                lid('iron', i*.149, 0, .074, .5, .033)
