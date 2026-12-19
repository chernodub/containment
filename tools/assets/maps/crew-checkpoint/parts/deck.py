"""Checkpoint cladding. Field outlines share their cut coordinates in plan units."""
import numpy as np
from kit import surface
from kit.shapes import rect

# Local +Y points away from the wall.
SOCKETS = [(44, 426, -90), (1188, 358, 90), (304, 864, 0)]
FIELDS = [
    [(16,380),(168,228),(332,228),(332,408),(286,454),(286,508),(16,508)],
    [(332,228),(432,228),(560,100),(742,100),(742,304),(662,384),(514,384),
     (444,454),(286,454),(332,408)],
    [(742,304),(936,304),(936,152),(1092,152),(1216,276),(1216,410),
     (994,410),(934,470),(748,470),(662,384)],
    [(16,508),(286,508),(286,454),(444,454),(444,648),(386,706),(38,706),(16,684)],
    [(444,454),(514,384),(662,384),(748,470),(748,648),(444,648)],
    [(748,470),(934,470),(994,410),(1264,410),(1264,646),(1216,646),
     (1164,698),(798,698),(748,648)],
    [(38,706),(386,706),(490,810),(490,892),(224,892)],
    [(386,706),(444,648),(748,648),(798,698),(798,864),(740,922),(490,922),(490,810)],
    [(798,698),(1164,698),(1054,808),(854,808),(798,864)],
]
MOUNTS = [(490,642,154,50),(216,578,64,58),(280,542,64,58),
          (786,506,122,98),(958,152,112,44)]


def contact(p):
    x, y = p[:, 0]*32, -p[:, 1]*32
    distance = np.minimum.reduce([
        np.maximum(abs(x-a-w/2)-w/2, abs(y-b-h/2)-h/2) for a,b,w,h in MOUNTS
    ])
    return np.clip((16-distance)/22, 0, 1)


def build(kit):
    for i, field in enumerate(FIELDS):
        holes = []
        if i in (0, 2, 6):
            x, y, turn = SOCKETS[(0, 2, 6).index(i)]
            w, h = (1.42, 2.26) if turn else (2.26, 1.42)
            holes.append(rect(w, h, .12, x/32, -y/32))
            with kit.placed(at=(x/32, -y/32, 0), turn=turn):
                socket(kit)
        outline = [(x/32, -y/32) for x,y in field]
        sheet = kit.plate(outline, .16, holes=holes, edge=.002, at=(0,0,-.16),
                          finish="deck", wear=.52)
        surface.subdivide(sheet, size=.62, above=-.001)
        surface.tint(sheet, 0x384E60, lambda p: np.ones(len(p)), .065*(i%3))
        surface.tint(sheet, 0x243440, contact, .62)


def socket(kit):
    def pad(x, y, w, h, top, finish, radius=.025):
        kit.plate(rect(w,h,radius), .22+top, edge=.012, at=(x,y,-.22), finish=finish)

    pad(0,0,2.38,1.56,-.125,"rubber",.14)
    for side in (-1, 1):
        pad(side*1.04,0,.24,1.48,.026,"gunmetal",.08)
        pad(side*1.04,.04,.13,.86,.04,"steel")
        pad(0,side*.63,1.89,.23,.012,"dark")
        for j in range(4):
            x = (j-1.5)*.45
            reach = .41 if (j + (side < 0)) % 2 else .29
            pad(x,side*(.56-reach/2),.36,reach,.03,"slate",.06)
            pad(x,side*.465,.22,.11,.04,"dark")
    for x in (-.45,0,.45):
        pad(x,0,.28,.13,-.095,"ember")
