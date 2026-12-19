"""Checkpoint cladding. Field outlines share their cut coordinates in plan units."""
import numpy as np
from kit import surface
from kit.shapes import circle, rect

# Local +Y points away from the wall.
SOCKETS = [(44, 426, -90), (1188, 358, 90), (304, 864, 0)]
FIELDS = [
    [(16,380),(168,228),(332,228),(332,408),(286,454),(286,508),(16,508)],
    [(332,228),(432,228),(560,100),(742,100),(742,304),(662,384),(514,384),
     (444,454),(286,454),(332,408)],
    [(742,304),(936,304),(936,152),(1092,152),(1216,276),(1216,410),
     (994,410),(934,470),(748,470),(662,384)],
    [(16,508),(286,508),(286,454),(444,454),(444,610),(386,706),(38,706),(16,684)],
    [(444,454),(514,384),(662,384),(748,470),(748,610),(444,610)],
    [(748,470),(934,470),(994,410),(1264,410),(1264,646),(1216,646),
     (1164,698),(798,698),(748,610)],
    [(38,706),(386,706),(490,810),(490,892),(224,892)],
    [(386,706),(444,610),(748,610),(798,698),(798,864),(740,922),(718,922),
     (718,822),(674,778),(554,778),(510,822),(510,922),(490,922),(490,810)],
    [(798,698),(1164,698),(1054,808),(854,808),(798,864)],
    [(510,922),(510,822),(554,778),(674,778),(718,822),(718,922),
     (686,922),(686,856),(668,838),(560,838),(542,856),(542,922)],
    [(542,922),(542,856),(560,838),(668,838),(686,856),(686,922)],
]
# Slate perimeter, pale inspection floor and a burnished intake apron.
TONES = [0x536A79, 0x6A7E86, 0x536C79, 0x596E7F, 0x788D94, 0x607583,
         0x516878, 0x718890, 0x4F6778, 0x818F92, 0x687981]
MOUNTS = [(490,642,154,50),(216,578,64,58),(280,542,64,58),
          (786,506,122,98),(958,152,112,44)]


def contact(p):
    x, y = p[:, 0]*32, -p[:, 1]*32
    distance = np.minimum.reduce([
        np.maximum(abs(x-a-w/2)-w/2, abs(y-b-h/2)-h/2) for a,b,w,h in MOUNTS
    ])
    return np.clip((16-distance)/22, 0, 1)


def wear(p):
    # The worn steel under the rollers catches the light.
    x, y = p[:, 0]*32, -p[:, 1]*32
    along = np.hypot((x-567)/124, (y-674)/73)
    return np.maximum(0, 1-along) * (.7 + .3*surface.noise(p, .85, 9))


def build(kit):
    with kit.prototype("checkpoint-socket"):
        socket(kit)
    with kit.prototype("roller-anchor"):
        anchor(kit)
    for i, field in enumerate(FIELDS):
        holes = []
        if i in (0, 2, 6):
            x, y, turn = SOCKETS[(0, 2, 6).index(i)]
            w, h = (1.42, 2.26) if turn else (2.26, 1.42)
            holes.append(rect(w, h, .12, x/32, -y/32))
            kit.instance("checkpoint-socket", at=(x/32, -y/32, 0), turn=turn)
        if i == 7:
            for x in (508.44, 625.56):
                for y in (648, 686):
                    holes.append(rect(.98, .76, .13, x/32, -y/32))
                    kit.instance("roller-anchor", at=(x/32, -y/32, 0))
        outline = [(x/32, -y/32) for x,y in field]
        sheet = kit.plate(outline, .16, holes=holes, edge=.055, r=0, at=(0,0,-.16),
                          finish="steel" if i >= 9 else "deck", wear=.78)
        surface.subdivide(sheet, size=.76 if i == 7 else 1.15, above=-.001)
        surface.tint(sheet, TONES[i], lambda p: np.ones(len(p)), .61)
        surface.tint(sheet, 0x273940, lambda p: surface.noise(p, .43, 3), .13)
        surface.tint(sheet, 0xBCC5C0, wear, .54)
        surface.tint(sheet, 0x243440, contact, .45)
        surface.tint(sheet, 0x223342, lambda p: -p[:, 2]/.055, .92)


def anchor(kit):
    # Flush flange with two captive bolt heads in counterbores.
    bores = [circle(.087, x, 0, n=8) for x in (-.31, .31)]
    kit.plate(rect(.98,.76,.13), .19, holes=bores, edge=.025,
              at=(0,0,-.19), finish="steel", wear=.9)
    kit.plate(rect(1.05,.83,.14), .16, edge=.02, at=(0,0,-.24), finish="rubber")
    for x in (-.31, .31):
        kit.plate(circle(.065, n=6), .101, edge=.012, at=(x,0,-.11), finish="dark")


def socket(kit):
    def pad(x, y, w, h, top, finish, radius=.025):
        kit.plate(rect(w,h,radius), .22+top, edge=.012, at=(x,y,-.22), finish=finish)

    pad(0,0,2.38,1.56,-.125,"rubber",.14)
    for side in (-1, 1):
        pad(side*1.04,0,.24,1.48,-.016,"gunmetal",.08)
        pad(side*1.04,.04,.13,.86,0,"steel")
        pad(0,side*.63,1.89,.23,-.032,"dark")
        for j in range(4):
            x = (j-1.5)*.45
            reach = .41 if (j + (side < 0)) % 2 else .29
            pad(x,side*(.56-reach/2),.36,reach,-.015,"slate",.06)
            pad(x,side*.465,.22,.11,0,"dark")
    for x in (-.45,0,.45):
        pad(x,0,.28,.13,-.095,"ember")
