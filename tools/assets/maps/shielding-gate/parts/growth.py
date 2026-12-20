"""The last, desiccated ends of the Junction root, arrested at the south casing."""

from math import cos, sin, tau

import numpy as np
from kit import surface


def cord(k, color, *stations):
    # The section flattens where the cord has pulled tight against a face.
    path=np.array(stations,float)
    path[:,:2]*=[1/32,-1/32]
    rings=[]
    for i,((x,y,z,r),axis) in enumerate(zip(path,np.gradient(path[:,:3],axis=0))):
        axis/=np.linalg.norm(axis)
        if i==0:
            up=np.eye(3)[np.argmin(abs(axis))]
        up-=axis*np.dot(up,axis)
        up/=np.linalg.norm(up)
        side=np.cross(axis,up)
        ring=[]
        for j in range(10):
            t=tau*j/10
            width=r*(1+.11*cos(3*t+i*.33)+.052*sin(5*t))
            ring.append((x,y,z)+width*(cos(t)*side+.74*sin(t)*up))
        rings.append(ring)
    body=k.loft(rings,smooth=2,chamfer=.004,finish=color)
    surface.tint(body,0x331c35,lambda p:surface.noise(p,2,37),.42)
    surface.tint(body,0xe68c76,lambda p:np.maximum(0,surface.noise(p,4,73)-.48),.43)


def build(k):
    # A severed bundle disappears into the occupied side of the pressure lock.
    cord(k,'heart',(320,1051,-1.2,.35),(352,1038,-.25,.84),(387,1018,.41,.76),
         (422,992,.42,.52),(462,974,.3,.38),(492,952,.13,.09))
    cord(k,'skin',(322,1048,-.89,.12),(352,1024,.28,.3),(378,1012,.84,.28),
         (399,1012,.89,.23),(425,991,.649,.18),(472,966,.12,.038))
    cord(k,'rind',(341,1021,-.28,.19),(369,1000,.19,.31),(388,999,.45,.24),
         (405,1008,.84,.23),(413,1028,.16,.13),(418,1040,-.7,.04))
    for x,z in ((371,.78),(383,.91),(396,.93)):
        cord(k,'bone',(x-12,1014,z-.51,.064),(x-6,1011,z-.15,.106),
             (x,1016,z,.094),(x+3,1024,z-.17,.04))
    cord(k,'rind',(609,956,.04,.05),(635,972,.36,.25),(664,997,.53,.44),
         (708,1029,.04,.45),(738,1076,-.93,.19))
    cord(k,'skin',(619,950,.02,.026),(644,971,.493,.104),(665,995,.82,.133),
         (687,1015,.58,.081),(719,1037,-.34,.04))

    # Rooted in the exposed cable return, never in the wheel or screw paths.
    cord(k,'heart',(130,562,-1.52,.38),(178,571,-.55,.61),(198,594,1.21,.69),
         (234,601,1.48,.57),(260,609,1.28,.271),(290,625,1.01,.082))
    cord(k,'skin',(125,567,-1.37,.1),(174,594,.24,.25),(194,610,1.52,.34),
         (220,607,1.85,.236),(245,598,1.62,.12),(264,595,1.23,.041))
    cord(k,'rind',(165,554,-.76,.14),(208,565,.68,.39),(219,594,1.86,.24),
         (243,615,1.55,.21),(259,619,.93,.12),(260,616,.25,.04))
    cord(k,'bone',(195,607,1.56,.045),(207,613,1.802,.097),
         (228,608,1.927,.066),(251,608,1.431,.038))

    # Slender, dried tips on the south face. Leave the luminous ceramic clear.
    cord(k,'heart',(1078,621,1.41,.2),(1046,627,2.14,.36),(1021,610,1.82,.33),
         (1003,598,1.21,.272),(975,600,.73,.154),(946,598,.425,.046))
    cord(k,'rind',(1065,633,2.2,.094),(1041,625,2.421,.187),(1014,611,1.82,.193),
         (994,603,1.51,.132),(971,599,1.18,.081),(962,597,.81,.031))
    cord(k,'skin',(1038,620,2.14,.109),(1012,609,1.611,.132),
         (1004,603,1.03,.099),(992,600,.734,.052),(974,596,.625,.025))
