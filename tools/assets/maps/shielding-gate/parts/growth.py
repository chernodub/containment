"""The last Junction root tears through the shore supply on the dirty side."""

from math import cos, sin, tau

import numpy as np
from kit import surface
from kit.shapes import circle, rect, round_bar


CONTACTS = (-.11, .11)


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
    body=k.loft(rings,smooth=2,chamfer=.004,finish=color,group='static' if color in ('sap','warm') else 'membrane')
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

    shore(k)
    gallery(k)

    # The trunk rides over the parapet and forks around the ripped gland.
    cord(k,'heart',(1098,539,-1.23,.29),(1091,572,.45,.52),(1064,591,1.81,.49),
         (1053,617,2.77,.57),(1057,642,2.72,.47),(1076,662,2.14,.42),
         (1092,678,1.38,.36),(1108,684,.84,.285))
    cord(k,'rind',(1030,594,.24,.21),(1034,615,2.16,.39),(1042,630,2.73,.34),
         (1052,644,2.29,.33),(1057,654,1.23,.27),(1081,666,.54,.19),(1102,670,.36,.04))
    cord(k,'skin',(1101,584,.45,.12),(1108,608,1.51,.35),(1102,640,2.88,.37),(1097,661,3.015,.343),
         (1095,678,2.43,.34),(1074,671,1.55,.29),(1048,645,.87,.19),(1011,615,.26,.027))
    # A thin hot layer shows where the overlapping armour has lifted.
    cord(k,'cast',(1034,597,2.07,.064),(1040,617,2.89,.21),(1054,645,2.97,.18),
         (1071,664,2.293,.196),(1087,680,1.62,.12),(1097,685,1.32,.028))
    cord(k,'sap',(1039,617,2.92,.062),(1045,636,3.04,.094),
         (1056,650,2.864,.081),(1063,657,2.58,.027))
    for x,y,z in ((1052,615,2.88),(1058,637,2.83),
                                (1069,656,2.45),(1082,670,1.98),(1093,678,1.45)):
        cord(k,'rind',(x+5,y-17,z-.13,.089),(x+8,y-5,z+.205,.293),
             (x+5,y+5,z+.151,.236),(x-4,y+12,z-.113,.122),(x-12,y+10,z-.38,.025))
        cord(k,'resin',(x+13,y-8,z+.11,.026),(x+13,y+1,z+.216,.107),
             (x+9,y+8,z+.172,.122),(x-1,y+13,z-.13,.051))
    cord(k,'cast',(1103,622,2.061,.055),(1106,646,3.134,.151),(1104,663,3.19,.137),(1097,683,2.56,.127),
         (1080,668,1.65,.099),(1060,659,1.18,.025))
    cord(k,'sap',(1105,633,2.8,.044),(1109,651,3.183,.092),(1106,664,3.152,.095),(1101,680,2.616,.029))
    cord(k,'rind',(1068,655,1.21,.12),(1091,671,.69,.27),(1129,673,.26,.22),
         (1167,670,.13,.115),(1198,667,.04,.019))
    cord(k,'resin',(1090,677,.69,.071),(1112,679,.39,.11),(1133,676,.29,.085),
         (1164,671,.18,.018))
    # The plug hangs sideways in the fork. Nothing bridges the empty socket.
    with k.placed(at=(1106/32,-685/32,.887),turn=(0,114,-21)):
        for r,z,h,f in ((.282,0,.32,'deep'),(.309,.124,.088,'iron'),(.235,.19,.124,'ivory')):
            k.drum(r,h,at=(0,0,z),n=12,finish=f)
        for dx in CONTACTS:
            k.drum(.049,.198,n=8,at=(dx,0,.312),finish='brass')


def box(k, finish, x, y, z, w, d, h):
    k.plate(rect(w,d,0),h,at=(x,y,z),finish=finish)


def shore(k):
    with k.placed(at=(1049/32,-633/32,0),turn=-31.293):
        for z,finish in ((.42,'brass'),(.61,'iron')):
            k.drum(.076,3.54,at=(0,-.196,z),turn=(0,90,0),n=10,finish=finish)
        for x in (-1.52,-.65,1.46):
            box(k,'slate',x,-.154,.18,.137,.302,2.23)
            box(k,'iron',x,-.19,1.81,.192,.305,.14)
        box(k,'pad',-1.08,-.181,.87,.819,.24,1.06)
        for i in range(4):
            box(k,'jacket',-1.08,-.322,1+i*.214,.649,.135,.098)
        box(k,'deep',.52,-.135,.8,1.87,.174,1.16)

    with k.placed(at=(1155/32,-664/32,0)):
        box(k,'ash',0,-.162,.49,3.11,.211,1.69)
        box(k,'deep',.916,-.302,.648,1.06,.185,1.37)
        box(k,'pad',.916,-.392,.83,.814,.099,.96)
        for i in range(4):
            box(k,'slate',.916,-.455,.925+i*.209,.694,.116,.099)
        for x in (.31,1.51):
            box(k,'iron',x,-.207,.24,.122,.441,2.13)
        # Both collars clear the blind bores. From the ferrule face to the
        # seat is 178 mm, leaving 19 mm beyond the exposed 159 mm pins.
        with k.placed(at=(-.366,0,1.344),turn=(90,0,0)):
            k.drum(.473,.216,n=16,at=(0,0,.324),finish='iron')
            for r,back,front,f in ((.404,.359,.505,'ceramic'),(.332,.464,.579,'lens')):
                k.lathe([(.22,back),(r,back),(r,front),(.22,front)],sides=16,finish=f)
            k.plate(circle(.255,n=16),.186,at=(0,0,.418),finish='night',edge=.008,
                    recesses=[(circle(.058,x=dx,n=16),.166,0) for dx in CONTACTS])
            for dx in CONTACTS:
                k.lathe([(.056,.585),(.089,.585),(.089,.616),(.067,.616),(.056,.605)],
                        sides=16,at=(dx,0,0),r=.003,finish='brass')
        for z in (.808,1.848):
            k.sweep(round_bar(.063,n=8),[(.306,-.179,z),(.124,-.415,z),
                    (-.79,-.415,z),(-.98,-.272,z)],bend=.092,up=(0,1,0),finish='uv')
        with k.placed(at=(-.376,-.286,2.064),turn=(-45,0,14)):
            box(k,'sea',0,-.496,0,1.08,1.09,.098)
            box(k,'jacket',0,-.987,.074,1.026,.111,.08)
            box(k,'deep',0,-.529,.061,.799,.609,.085)
            for x in (-.4,.4):
                box(k,'steel',x,-.111,-.11,.126,.31,.277)


def gallery(k):
    # Saddle clamps on the two existing pipes. A bypass rises into the
    # outboard separator and drops back through the downstream sleeve.
    with k.placed(at=(1210/32,-782/32,0),turn=-90):
        for y,z,r in ((1.24,-1.34,.235),(2.07,-1.46,.298)):
            for x in (-2.72,-.49,.72,2.96):
                k.drum(r+.071,.164,at=(x,y,z),turn=(0,90,0),n=12,finish='iron')
            k.drum(r+.034,1.37,at=(-1.61,y,z),turn=(0,90,0),n=12,finish='deep')
            k.drum(r+.055,.244,at=(2.51,y,z),turn=(0,90,0),n=12,finish='ochre')
        box(k,'hull',0,4.59,-2.81,7.23,1.82,1.14)
        for x in (-2.79,0,2.79):
            box(k,'slate',x,4.43,-1.79,.29,2.12,.93)
        for x in (-1.41,1.41):
            box(k,'pad',x,4.57,-1.72,2.43,1.49,.26)
            for i in range(6):
                box(k,'slate',x-.946+i*.38,4.63,-1.49,.174,1.218,.145)
        k.sweep(round_bar(.131,n=10),[(-2.27,2.07,-1.44),(-2.27,2.07,-.67),
                (-2.27,3.19,-.67),(2.19,3.19,-.67),(2.19,2.07,-.67),
                (2.19,2.07,-1.46)],bend=.273,up=(1,0,0),finish='brass')
        for x in (-1.53,1.37):
            box(k,'dark',x,3.27,-1.36,.71,.768,.676)
            k.drum(.366,.93,at=(x,3.19,-.67),turn=(0,90,0),n=12,finish='sea')
            for offset in (-.43,.43):
                k.drum(.404,.093,at=(x+offset,3.19,-.67),turn=(0,90,0),n=12,finish='iron')
