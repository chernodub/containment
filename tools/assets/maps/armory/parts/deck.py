"""Flanged deck sheets and recessed feeds. Coordinates are shared cut lines."""

import numpy as np
from kit import surface
from kit.shapes import rect

# Main plates run the width of the wall trap without false shot or movement lines.
PLATES = [
    [(16,380),(174,380),(174,596),(16,596)],
    [(174,236),(274,136),(474,136),(474,253),(412,315),(324,315),(259,380),(174,380)],
    [(474,136),(562,136),(650,48),(681,48),(681,198),(607,272),(607,333),
     (553,387),(474,308),(412,315),(474,253)],
    [(681,48),(854,48),(854,198),(681,198)],
    [(854,48),(1014,48),(1184,218),(1100,218),(1022,296),(963,296),(854,198)],
    [(174,380),(259,380),(324,315),(412,315),(474,308),(553,387),(553,479),
     (498,534),(325,534),(263,596),(174,596)],
    [(553,387),(607,333),(607,272),(681,198),(854,198),(963,296),
     (963,469),(864,568),(642,568),(553,479)],
    [(963,296),(1022,296),(1100,218),(1184,218),(1184,487),(1074,487),
     (1023,538),(963,478)],
    [(174,596),(263,596),(325,534),(498,534),(553,479),(642,568),(864,568),
     (780,652),(780,694),(772,686),(214,686),(174,646)],
    [(780,652),(864,568),(963,469),(963,478),(1023,538),(1074,487),(1184,487),
     (1184,646),(1020,810),(896,810),(780,694)],
]
FINISH = [0x526576,0x596D7C,0x637687,0x778992,0x526C7E,
          0x70818D,0x6B818E,0x5E7684,0x5F7685,0x677986]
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


def _polish(p):
    x, y = p[:,0]*32, -p[:,1]*32
    return np.maximum(0,1-np.hypot((x-280)/210,(y-471)/80)) * surface.noise(p, .74, 12)


def build(k):
    for i,field in enumerate(PLATES):
        holes = []
        if i in FEEDS:
            x,y,r = FEEDS[i]
            w,d = (1.36,2.52) if r==90 else (2.52,1.36)
            holes.append(rect(w,d,.094,x/32,-y/32))
            with k.placed(at=(x/32,-y/32,0),turn=r):
                _feed(k,i)
        plate = k.plate([(x/32,-y/32) for x,y in field], .235, holes=holes,
                        r=0, edge=.043, at=(0,0,-.235), finish='deck', wear=.41)
        surface.subdivide(plate, .69, above=-.001)
        surface.tint(plate, FINISH[i], lambda p: np.ones(len(p)), .86)
        surface.tint(plate, 0x193649, lambda p: surface.noise(p,.55,3), .267)
        surface.tint(plate, 0xB8BCC0, _polish, .61)
        surface.tint(plate, 0x203446, _edge, .48)
        if i in (0,1,5):
            surface.tint(plate, 0x91ABB6, lambda p: 1-np.hypot(
                (p[:,0]*32-178)/77, (-p[:,1]*32-315)/112), .69)
        surface.tint(plate, 0x101D2D, _contact, .85)
        surface.tint(plate, 0x1B2A38, lambda p: -p[:,2]/.045, .92)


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
