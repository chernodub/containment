"""Antistatic block floor, steel machinery beds and solid feed trays."""

import numpy as np
from kit import surface
from kit.shapes import rect

from armory.parts.hull import RIM

FEEDS = {1:(346,164,180), 7:(1156,334,90), 8:(656,658,0), 9:(960,782,0)}
FEET = [(380,366,144,82),(404,342,96,130),(878,252,76,212)]


def _contact(p):
    x, y = p[:,0]*32, -p[:,1]*32
    d = np.minimum.reduce([np.maximum(abs(x-a-w/2)-w/2,abs(y-b-h/2)-h/2)
                           for a,b,w,h in FEET])
    return np.clip((17-d)/20,0,1)**2


def _edge(p):
    # Darken the working edge, particularly under the two overhanging jambs.
    x,y = p[:,0]*32, -p[:,1]*32
    d = np.minimum.reduce([abs(x-174)+np.maximum(0,np.minimum(y-380,596-y)),
        1184-x,abs(y-686)+np.maximum(0,x-772),abs(y-136)+np.maximum(0,x-563),
        810-y,y-48,x-16])
    return np.clip((92-d)/92,0,1)**1.3


def _feed(k, kind):
    def pad(mat,x,y,w,d,h):
        k.plate(rect(w,d,.025),.28+h,at=(x,y,-.28),edge=.012,finish=mat)
    # A shallow steel tray catches bodies between the split teeth and side rails.
    pad('blued',0,0,2.61,1.47,-.064)
    for s in (-1,1):
        pad('gunmetal',s*1.119,0,.276,1.39,-.017)
        pad('steel',s*1.069,0,.072,.85,.002)
        pad('dark',0,s*.60,1.993,.18,-.045)
        pad('slate',0,s*.527,1.976,.18,-.023)
        for x in (-.68,0,.68):
            pad('ember',x,s*.275,.42,.089,-.051)
    if kind==9:  # Cargo hoist drum and the rollers beyond use the same end caps.
        for x in (-.84,-.64,.64,.84):
            k.drum(.092,1.11,turn=(90,0,0),at=(x,0,-.107),n=10,finish='steel')
    elif kind==7:  # Sheared vanes at the turn of the duct.
        for x in (-.86,-.625,.4,.635,.87):
            pad('slate',x,.13,.106,.756,-.037)
    else:
        for i in range(6):
            x = (i-2.5)*.321
            s = 1 if (i+kind)%2 else -1
            pad('gunmetal',x,s*.395,.269,.388,-.038)
            pad('steel',x,s*.35,.214,.087,-.018)


def _use(p):
    # Boots burnish a patch at each workstation and along the inside throw.
    x,y = p[:,0]*32, -p[:,1]*32
    return np.maximum.reduce([1-np.hypot((x-a)/w,(y-b)/d)
        for a,b,w,d in [(207,376,53,97),(295,503,185,69),(425,509,93,45),
                        (979,381,55,121),(839,342,58,136),(750,191,73,116),
                        (628,540,119,64),(1010,567,95,162)]])


def build(k):
    holes = []
    for i in FEEDS:
        x,y,r = FEEDS[i]
        w,d = (1.36,2.52) if r==90 else (2.52,1.36)
        holes.append(rect(w,d,.094,x/32,-y/32))
        with k.placed(at=(x/32,-y/32,0),turn=r):
            _feed(k,i)
    plate = k.plate([(x/32,-y/32) for x,y in RIM], .235, holes=holes,
                    r=0, edge=.006, at=(0,0,-.235), finish='deck', group='blocks')
    surface.subdivide(plate, .54, above=-.001)
    surface.tint(plate, 0x29373D, lambda p: surface.noise(p,.63,3), .61)
    surface.tint(plate, 0xAFAC97, lambda p: _use(p)*(.5+surface.noise(p,2,23)), .54)
    surface.tint(plate, 0x1B2A31, _edge, .67)
    surface.tint(plate, 0x172028, _contact, .84)
    surface.tint(plate, 0xE0A365, lambda p: 1-np.hypot(
        (p[:,0]*32-80)/125, (-p[:,1]*32-461)/166), .72)
    # The release hood catches the abandoned gauntlet. The other side of
    # the vault has a warm patch of bare steel at the compressed shoe.
    surface.tint(plate, 0xDCE6DA, lambda p: 1-np.hypot(
        (p[:,0]*32-189)/38, (-p[:,1]*32-341)/56), .77)
    surface.tint(plate, 0xA98C63, lambda p: 1-np.hypot(
        (p[:,0]*32-1170)/86, (-p[:,1]*32-401)/74), .64)
    _steelwork(k)


def _steelwork(k):
    # The steel is let into the blocks. Keep even the studs within 33 mm of the deck.
    def bed(x,y,w,d,r,finish='oiled'):
        p = k.plate(rect(w,d,r), .088, at=(x,y,-.078), edge=.012, finish=finish,
                    group='stock', wear=.83)
        surface.subdivide(p,.37,above=.001)
        surface.tint(p, 0x32281E, lambda q: surface.noise(q,1.12,12), .56)
        surface.tint(p, 0x161D24, _contact, .91)
        return p

    def inset(mat,x,y,w,d):
        k.plate(rect(w,d,0), .072, at=(x,y,-.052), edge=.007, finish=mat)

    with k.placed(at=(452/32,-407/32,0)):
        # Cast foundation interrupted by four removable bearing inspection keys.
        k.lathe([(0,-.09),(3.16,-.09),(3.16,.009),(0,.009)],
                sides=56, r=.007, finish='oiled', group='stock')
        for s in (-1,1):
            with k.placed(turn=90*s):
                for a in (-46,46):
                    with k.placed(turn=a):
                        k.plate(rect(.38,.76,.032),.068,at=(2.719,0,-.05),
                                edge=.01,finish='gunmetal')
                        for y in (-.24,.24):
                            k.drum(.067,.056,n=6,at=(2.72,y,.002),finish='steel')
                for i in range(-4,5):
                    with k.placed(turn=i*3.1):
                        inset('dark',2.633,0,.23,.061)
    with k.placed(at=(916/32,-358/32,0)):
        bed(0,0,3.54,7.62,.39)
        for s in (-1,1):
            inset('dark',s*1.35,0,.065,6.81)
            for y in (-3.38,-1.6,1.6,3.38):
                k.drum(.097,.066,n=6,at=(s*1.534,y,-.013),finish='steel')
            for i in range(13):
                inset('gunmetal',s*1.545,(i-6)*.173,.234,.078)
    with k.placed(at=(766/32,-48/32,0)):
        bed(0,-1.31,4.82,2.62,.21,'scuffed')
        for s in (-1,1):
            for i in range(9):
                inset('gunmetal',s*1.986,-.55-i*.198,.48,.081)
        for y in (-.18,-.422):
            inset('steel',0,y,3.47,.087)
    # Removable tread guards where operators stand against the charged walls.
    for x,y,turn in ((1097,339,90),(657,601,0),(251,631,0),(465,163,0)):
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            bed(0,0,3.27,1.39,.12,'scuffed')
            for s in (-1,1):
                inset('dark',s*1.405,0,.122,.52)
            for i in range(-5,6):
                inset('gunmetal',i*.201,0,.076,1.07)

    # The press and the lock have removable cast access panels over their
    # gearboxes. Pairs of fold-flat lifting handles lie in blackened sockets.
    for x,y,turn,w,d in ((915,509,0,3.54,1.51),(914,211,0,2.65,1.16),
                         (642,130,90,2.77,1.48),(1062,147,-45,2.92,1.18),
                         (1159,524,90,3.61,1.32),(391,662,0,3.87,1.25)):
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            bed(0,0,w,d,.112,'gunmetal')
            k.plate(rect(w-.138,d-.143,.084), .065, at=(0,0,-.05),
                    finish='alloy' if turn==0 else 'slate', group='stock',edge=.012,wear=1)
            for s in (-1,1):
                k.plate(rect(.195,.491,.049),.071,at=(s*(w/2-.322),0,-.05),
                        finish='rubber',edge=.008)
                k.plate(rect(.077,.445,.023),.057,at=(s*(w/2-.322),0,-.024),
                        finish='steel',edge=.011)
                for t in (-1,1):
                    k.drum(.049,.064,n=6,at=(s*(w/2-.204),t*(d/2-.197),-.005),
                           finish='dark')
