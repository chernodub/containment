"""Station structure. The boarding bay backs onto a sealed maintenance return."""

from math import atan2, degrees, hypot
from pathlib import Path
from runpy import run_path
from kit.shapes import rect, round_bar
from kit import surface

DECK = run_path(str(Path(__file__).with_name('deck.py')))
RIM = DECK['RIM']


def bar(k, finish, x, y, z, w, d, h, r=.02):
    # Long pressure panels and recessed ducts have square-cut seams.
    # Retain curved outlines on the larger end covers and the lamp.
    radius = r if (r >= .1 or finish == 'ice') else 0
    return k.plate(rect(w,d,radius), h, at=(x,y,z), finish=finish, wear=.54)


def flank(k, a, b, i):
    # Local +Y is the thickness of the skin, away from the playable surface.
    x,y = a
    dx,dy = b[0]-x,b[1]-y
    length = hypot(dx,dy)/32
    high = i in (0,1,2,7,8,9,11,12,13)
    height = 2.45 if high else (.83 if i in (6,14,15,27,28) else .43)
    # The upper ends butt into the front face of the gate pockets.
    with k.placed(at=((x+dx/2)/32,-(y+dy/2)/32,0), turn=degrees(atan2(-dy,dx))):
        run = length+.23
        delta = 0
        if i in (9,11):
            run -= 1.77
            delta = -.885 if i==9 else .885
        if i == 6:
            # First metre is lost in the root. Keep the rear bogie in front.
            delta,run = .29,run-.58
        # Small variations in rib height leave an independent cap over each weld.
        top = height + (i%3)*.035
        bar(k,'ash',delta,.30,-1.83,run,.55,top+1.77,.044)
        bar(k,'dark',delta,.40,-2.36,run-.14,.51,1.58)
        bar(k,'slate',delta,.265,top-.125,run-.195,.565,.165,.053)
        bar(k,'iron',delta,.20,top+.012,run-.32,.084,.052,.026)
        bar(k,'deep',delta,.04,-.11,run-.16,.125,.31)
        if i == 0:
            bar(k,'dark',0,-.045,1.96,1.23,.215,.34,.058)
            bar(k,'ice',0,-.148,2.04,.98,.061,.17,.041)
        if high:
            # The steel flanges have been levered apart by the tendons beneath.
            face = bar(k,'hull',delta,.044,.155,run-.22,.105,top-.32,.044)
            surface.grime(face, from_floor=.73, amount=.44)
            bar(k,'slate',delta,-.004,top-.41,run-.26,.105,.17)
            bar(k,'iron',delta,-.018,.36,run-.31,.074,.09)
        if i not in (9,11):
            with k.placed(at=(delta-run*.5+.132,.19,0)):
                bar(k,'ash',0,.49,-2.22,.41,1.14,top+1.95,.07)
                bar(k,'slate',0,.06,-.13,.21,.56,top+.25,.045)
                bar(k,'iron',0,.1,top+.06,.26,.45,.098,.048)
                bar(k,'hull',0,.74,-1.22,.49,.59,.56,.08)
        # Recessed pressure jacket visible over the low south and east cuts.
        if i not in (6,9,11):
            bar(k,'ash',0,1.81,-2.65,length+.44,2.52,1.25,.18)
            for off,z,r,f in ((1.38,-1.11,.26,'dark'),(2.07,-1.18,.34,'hull')):
                k.sweep(round_bar(r,n=10), [(-length*.5-.11,off,z),(length*.5+.20,off,z)],
                        finish=f, chamfer=0)
            bar(k,'ash',0,1.79,-1.56,.31,2.46,.82,.055)
            # Corners tuck into shared service boxes instead of hanging
            # free where the pressure jacket changes direction.
            bar(k,'ash',-length*.5,1.88,-1.68,1.32,1.83,1.04,.12)
            bar(k,'hull',-length*.5,1.87,-.71,1.12,1.61,.17,.086)


def workshop(k):
    # The cold cyan guides continue from the Workshop. The pressure seal has shut.
    with k.placed(at=(16/32,-447/32,0)):
        bar(k,'hull',-1.94,0,-.55,3.98,4.52,.47)
        bar(k,'jacket',-1.8,0,-.135,3.624,3.125,.123,.07)
        bar(k,'grip',-1.73,0,-.095,3.18,2.50,.095,.065)
        for side in (-1,1):
            bar(k,'deep',-1.84,side*1.72,-.34,3.94,.39,.87,.084)
            bar(k,'iron',-1.82,side*1.68,.46,3.89,.23,.17)
            bar(k,'ice',-1.45,side*1.595,.505,2.57,.108,.094)
            bar(k,'slate',-.14,side*1.85,-.37,.54,.66,1.48,.06)
            bar(k,'jacket',-.16,side*1.84,1.06,.47,.47,.128,.045)
            bar(k,'hull',-3.63,side*.82,-.21,.39,1.621,2.74,.085)
            bar(k,'slate',-3.42,side*.82,.20,.125,1.31,2.01,.08)
            bar(k,'deep',-3.355,side*.17,.05,.18,.18,2.38)
            bar(k,'iron',-3.27,side*.16,.49,.062,.28,.59)
            bar(k,'ash',-3.65,side*1.9,-1.15,.82,.77,3.85,.13)
            for x in (-3.03,-2.42,-1.81,-1.2,-.59):
                bar(k,'hull',x,side*2.15,-1.57,.29,.86,2.26,.084)
        bar(k,'slate',-3.63,0,2.4,.61,4.06,.31,.05)
        # Low boarding cheek immediately behind the pair of brake pistons.
        bar(k,'hull',5.635,.831,-.85,.14,3.14,.91,.036)
        bar(k,'steel',5.613,.893,.018,.13,2.99,.092,.03)
        bar(k,'hull',5.68,2.535,-1.11,.19,.54,1.52,.05)
        bar(k,'hull',5.68,-.58,-1.1,.19,.29,1.4,.04)


def service_return(k):
    # A closed lower cable gallery, visible beyond the car from the very
    # north of the boarding pocket. The high back isn't a second walkway.
    with k.placed(at=(296/32,-380/32,0), turn=18.43494882):
        bar(k,'ash',1.72,4.31,-2.88,12.41,5.04,1.63,.19)
        bar(k,'hull',2.63,2.21,-1.59,9.54,.49,1.76,.04)
        bar(k,'iron',2.63,2.09,.11,9.46,.176,.108)
        for y,z,r,finish in ((2.78,-.31,.27,'deep'),(3.59,-.57,.42,'hull'),(4.44,-.69,.31,'dark')):
            k.sweep(round_bar(r,n=12), [(-2.22,y,z),(6.85,y,z)],
                    finish=finish, chamfer=.042)
        for x in (-2.15,.41,4.71,6.83):
            bar(k,'ash',x,3.64,-1.38,.51,3.11,1.49,.065)
            bar(k,'slate',x,3.64,.077,.32,3.26,.116,.032)
        bar(k,'ash',1.8,5.78,-2.01,12.08,1.65,3.34)
        for i in range(5):
            x = -2.94+2.35*i
            bar(k,'dark',x,5.12,-.76,2.29,.49,1.81,.12)
            bar(k,'hull',x,5.61,1.22,2.31,1.38,.28,.071)
    # A deep outboard skin bounds the cutaway, interrupted by transverse webs.
    k.plate(rect(63,49,1,20,-14), .33, holes=[DECK['loop'](RIM)],
            at=(0,0,-3.04), finish='pad', group='lining')
    for x in (-8,-4.43,-.77,2.85,6.55,10.17,13.83,17.55):
        bar(k,'ash',x,-3.83,-2.89,3.53,7.97,1.45,.14)
        bar(k,'dark',x+.37,-4.78,-1.54,2.39,4.39,.38,.16)


def build(k):
    for i,(a,b) in enumerate(zip(RIM,RIM[1:]+RIM[:1])):
        if i in (3,4,5,10):
            continue
        if i==28:
            flank(k,a,(16,497),i)
            flank(k,(16,397),b,i)
        else:
            flank(k,a,b,i)
    # Fit the sloped wall ends against the front of the shielding pockets.
    for sign in (-1,1):
        x = (900+sign*104)/32
        bar(k,'hull',x,-46/32,-.81,1.58,.26,3.23,.071)
        bar(k,'iron',x,-46/32,2.34,1.59,.22,.164,.049)
    workshop(k)
    service_return(k)
