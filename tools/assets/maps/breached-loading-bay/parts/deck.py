"""Stepped joints between the bent freight apron and the outer pressure belt."""

from math import atan2, degrees, hypot, tan

import numpy as np
from kit import surface
from kit.shapes import rect

# The inner apron is laid in the direction of the turn. Stagger its joints
# where the two turning paths separate, leaving the firing line unobstructed.
SHEETS = [
    [(28,200),(116,200),(207,200),(281,274),(281,422),(28,422)],
    [(116,200),(116,106),(188,34),(348,34),(478,164),(379,263),(270,263),(207,200)],
    [(270,263),(379,263),(478,164),(626,260),(563,386),(512,437),(281,437),(281,274)],
    [(116,422),(281,422),(281,437),(401,437),(401,558),(258,701),(116,616)],
    [(258,701),(401,558),(520,558),(604,642),(480,798),(444,920),(248,802),(116,616)],
    [(401,437),(512,437),(563,386),(698,521),(698,604),(604,642),(520,558),(401,558)],
    [(563,386),(626,260),(736,306),(824,306),(824,380),(870,426),(776,521),(698,521)],
    [(870,426),(824,380),(1032,380),(1137,485),(1041,565),(820,565),(776,521)],
    [(698,521),(776,521),(820,565),(820,722),(754,788),(664,788),(604,642),(698,604)],
    [(444,920),(480,798),(604,642),(664,788),(754,788),(799,833),(799,966),(650,978)],
    [(799,833),(754,788),(820,722),(1019,722),(1080,783),(948,954),(799,966)],
    [(820,565),(1041,565),(1105,629),(1019,722),(820,722)],
    [(948,954),(1080,783),(1019,722),(1105,629),(1191,629),(1242,779),(1160,860)],
    [(1041,565),(1137,485),(1240,485),(1295,430),(1416,430),(1416,508),(1324,698),
     (1242,779),(1191,629),(1105,629)],
    [(1032,380),(1032,306),(1120,306),(1264,136),(1302,218),(1194,326),(1194,485),(1137,485)],
    [(1194,326),(1302,218),(1264,136),(1420,136),(1420,194),(1484,194),(1484,430),
     (1295,430),(1240,485),(1194,485)],
]
TINTS = [0x6B8194,0x596D80,0x657889,0x607583,0x596A7A,0x647787,
         0x697C90,0x768A99,0x687D8B,0x566D80,0x5C7080,0x627586,
         0x536879,0x61737D,0x667782,0x776F65]
RIM = [(28,200),(116,200),(116,106),(188,34),(348,34),(478,164),(626,260),
       (736,306),(824,306),(824,380),(1032,380),(1032,306),(1120,306),
       (1264,136),(1420,136),(1420,194),(1484,194),(1484,430),(1416,430),
       (1416,508),(1324,698),(1160,860),(948,954),(650,978),(444,920),
       (248,802),(116,616),(116,422),(28,422)]


def _shade(p):
    x, y = p[:,0]*32, -p[:,1]*32
    d = np.full_like(x, 100)
    for (a,b), (u,v) in zip(RIM, RIM[1:]):
        if a == u == 1484:
            continue
        dx, dy = u-a, v-b
        t = np.clip(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy), 0, 1)
        d = np.minimum(d, np.hypot(x-a-dx*t, y-b-dy*t))
    return np.clip(1-d/87, 0, 1)**1.85


def _shoes(p):
    x, y = p[:,0]*32, -p[:,1]*32
    return np.maximum.reduce([
        np.clip(1-np.hypot(np.maximum(abs(x-a)-w, 0),
                           np.maximum(abs(y-b)-h, 0))/29, 0, 1)**1.6
        for a,b,w,h in [(417,453,96,49),(994,631,65,41),(928,355,105,27)]])


def _spill(p):
    x, y = p[:,0]*32, -p[:,1]*32
    t = (1460-x)/405
    return np.maximum(0, 1-((t-.35)/.78)**2-((y-310-119*t)/(103+85*np.clip(t,0,1)))**2)


def _wear(p):
    x, y = p[:,0]*32, -p[:,1]*32
    turn = np.hypot(x-416, y-447)
    rub = np.maximum(0, 1-abs(turn-168)/18)*np.clip((421-x)/90, 0, 1)
    return rub*np.clip(surface.noise(p,.6,28)*2-.4,0,1)


def build(k):
    for sheet, color in zip(SHEETS, TINTS):
        deck = k.plate([(x/32,-y/32) for x,y in sheet], .24, at=(0,0,-.24),
                       r=0, edge=.024, wear=.37, finish='deck')
        surface.subdivide(deck, .53, above=-.001)
        surface.tint(deck, color, lambda p: np.ones(len(p)), .87)
        surface.tint(deck, 0x23374A, lambda p: surface.noise(p,.86,5), .32)
        surface.tint(deck, 0xFFC780, _spill, .57)
        surface.tint(deck, 0x162B40, _shade, .74)
        surface.tint(deck, 0x223447, _wear, .72)
        surface.tint(deck, 0x101729, _shoes, .95)
        surface.tint(deck, 0x14202D, lambda p: -p[:,2]/.034, .9)

    # Recessed tie-downs in pairs flank the two parked machines.
    for x,y,a in [(885,587,90),(885,670,90),(1087,581,90),(1087,664,90),
                  (308,368,0),(515,368,0),(308,524,0),(515,524,0)]:
        with k.placed(at=(x/32,-y/32,0), turn=a):
            k.plate(rect(.57,.31,.08),.09,at=(0,0,-.075),edge=.012,finish='tread')
            k.plate(rect(.43,.19,.075),.07,at=(0,0,-.04),edge=.012,finish='dark')
            k.plate(rect(.09,.25,.02),.09,at=(0,0,-.043),edge=.014,finish='iron')
    _rim(k)


def _rim(k):
    # Positive local Y points outboard. The doors, windows and coupling
    # close the remaining spans. Keep foreground faces below a running boot.
    runs = list(zip(RIM, RIM[1:]))
    angles = [atan2(y-v,u-x) for (x,y),(u,v) in runs]
    for i, ((x,y),(u,v)) in enumerate(runs):
        if 7 <= i <= 11 or i == 16:
            continue
        a, length = angles[i], hypot(u-x,v-y)/32
        left = 0 if i in (0,12,17) else tan((angles[i-1]-a)/2)
        right = 0 if i in (6,15,27) else tan((a-angles[i+1])/2)
        with k.placed(at=(x/32,-y/32,0), turn=degrees(a)):
            def course(finish, near, far, bottom, top):
                def ends(t):
                    lap = min(t*.35,.055)
                    return (-left*t - (lap if left else 0),
                            length + right*t + (lap if right else 0))
                p, q = ends(near)
                r, s = ends(far)
                k.plate([(p,near),(q,near),(s,far),(r,far)], top-bottom, r=0,
                        edge=.022, at=(0,0,bottom), finish=finish)

            step = .041*(i % 2)
            high = i < 16
            height = (2.92 if i in (6,12) else 2.44) if high else (.48 if x==u else .29)
            course('hull', 0, .74, -.51, .28+step)
            course('dark', .32, .91, -.42, height-.08+step)
            course('slate' if high else 'iron', .075,.58,height-.17,height+.05+step)
            start, end = max(.08,.99*-left+.08), length-max(.08,.99*-right+.08)
            if end-start <= .55:
                continue
            with k.placed(at=((start+end)/2,0,0)):
                w = end-start
                if high:
                    _frame(k, i, w, height)
                else:
                    # Protected return conduit visible in the cutaway.
                    k.pipe([(-w/2,.686,height-.02),(w/2,.686,height-.02)],
                           radius=.09,n=8,ends=(None,None),finish='liner')
                    for s in (-1,1):
                        k.plate(rect(.17,.56,.035),.27,at=(s*(w/2-.06),.58,height-.18),
                                edge=.018,finish='hull')


def _frame(k, i, w, h):
    def block(mat,x,y,z,width,depth,height,r=.028):
        k.plate(rect(width,depth,r), height, at=(x,y,z), edge=r, finish=mat)

    # Stepped beam ends shoulder the vaulted wall into the belt. Twin
    # hydraulic lines run between the heads, returning behind the piers.
    for s in (-1,1):
        a = s*(w/2-.14)
        block('slate',a,.31,.16,.28,.58,h-.21)
        block('iron',a,.31,.19,.32,.61,.38)
        block('cold',a,.48,h-.21,.29,.85,.36)
    if w < 1:
        return
    block('hull',0,.315,.45,w-.37,.21,h-1.42)
    block('tread',0,.20,.63,w-.58,.12,h-1.85)
    for z, material in ((h-.49,'steel'),(h-.77,'liner')):
        k.pipe([(-w/2+.18,.53,z),(-w/2+.18,.18,z),(w/2-.18,.18,z),(w/2-.18,.53,z)],
               radius=.088,bend=.15,n=10,ends=(None,None),finish=material)
    for s in (-1,1):
        block('dark',s*(w/2-.34),.235,h-.85,.125,.32,.64)
    if w > 3.65:
        block('slate',0,.32,.18,.27,.54,h-.33)
        block('iron',0,.34,h-.34,.51,.61,.45)
        for s in (-1,1):
            block('hull',s*.365,.22,.21,.25,.37,.69)
    if i in (3,5,12):
        # The single red warning light sits inside a protective hood.
        x = w*.22
        block('rubber',x,.26,h-.09,1,.56,.21)
        block('iron',x,.45,h+.055,.94,.18,.195)
        block('signal' if i==5 else 'sodium' if i==12 else 'halogen',
              x,.18,h+.082,.71,.22,.095,.017)
