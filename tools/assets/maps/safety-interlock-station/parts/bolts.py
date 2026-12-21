"""Exposed strongroom linkages. Plan and radii in map units, heights in metres."""
from math import cos, sin, tau

from kit.shapes import circle, rect, round_bar


def point(x, y, z):
    return x/32, -y/32, z


def bed(k, mat, x, y, w, d, bottom, top, radius=1.5):
    k.plate(rect(w/32, d/32, radius/32), top-bottom, at=point(x,y,bottom),
            finish=mat, r=0, edge=min(.014, (top-bottom)*.22), wear=.82)


def boss(k, mat, x, y, radius, bottom, top, n=12, bore=0):
    holes = [circle(bore/32, n=n)] if bore else []
    k.plate(circle(radius/32, n=n), top-bottom, holes=holes, r=0, edge=.01,
            at=point(x,y,bottom), finish=mat, wear=.84)


def shaft(k, mat, radius, a, b, z=1.18):
    k.sweep(round_bar(radius/32, n=12), [point(*a,z), point(*b,z)],
            finish=mat, chamfer=.012)


def spring(k, x, y, length, turns, radius, z, vertical=False):
    path = []
    for i in range(turns*12+1):
        angle = tau*i/12
        run, offset = length*i/(turns*12), radius*cos(angle)
        dx, dy = (offset, run) if vertical else (run, offset)
        path.append(point(x+dx, y+dy, z+radius*sin(angle)/32))
    k.sweep(round_bar(.029, n=6), path, chamfer=0, finish='brass',
            up=(0,1,0) if vertical else (1,0,0))


def crank(k, x, y, radius, angle, paint):
    # The eccentric wrist pin sits on one of the three webs.
    boss(k, 'pad', x,y,radius+.8, .99,1.065, 24)
    boss(k, 'iron', x,y,6, 1.03,1.245)
    boss(k, paint, x,y,radius, 1.119,1.239, 28, radius-3.4)
    for i in range(3):
        a = angle+i*tau/3
        shaft(k, paint, 1.76, (x,y),
              (x+(radius-1.6)*cos(a), y+(radius-1.6)*sin(a)), 1.183)
    boss(k, 'brass', x,y,5, 1.208,1.287)
    boss(k, 'dark', x,y,3.2, 1.26,1.334, 6)
    return x+(radius-4)*cos(angle), y+(radius-4)*sin(angle)


def link(k, wrist, slide):
    shaft(k, 'iron', 1.67, wrist,slide, 1.292)
    for p in (wrist,slide):
        boss(k, 'steel', *p,3.42, 1.15,1.342)
        boss(k, 'dark', *p,1.95, 1.307,1.365, 6)


def north(k):
    bed(k,'pad', 599,280,178,24, .99,1.052, 4)
    for y in (264,296):
        bed(k,'enamel', 600,y,183,5, .99,1.148)
    bed(k,'steel', 564,295,91,2, 1.12,1.166,.5)
    shaft(k,'steel', 2.45, (493,279),(600,279))
    for x in (501,536,583):
        bed(k,'jade', x,279,12,25, 1,1.253, 2)
        bed(k,'iron', x,279,8,18, 1.21,1.297)
        bed(k,'brass', x,279,6,10, 1.255,1.324)
    for x in (542,576):
        shaft(k,'copper', 4.65, (x-2,279),(x+2,279))
    spring(k,543,279,32,7,3.87,1.18)
    wrist = crank(k,621,280,15,-2.36,'ochre')
    link(k,wrist,(598,279))
    # Short slave ram bears on the opposite web.
    shaft(k,'steel', 2.2, (644,288),(664,288))
    link(k,(629,288),(645,288))
    bed(k,'jade', 674,286,34,18, 1,1.204, 3)
    shaft(k,'enamel', 5, (656,288),(690,288))
    shaft(k,'brass', 4.45, (653,288),(658,288))
    shaft(k,'iron', 5.53, (684,288),(689,288))
    k.pipe([point(645,269,1),point(645,269,1.15),point(678,269,1.15),
            point(678,287,1.15)], .052, bend=.14, ends=(None,None), finish='copper')


def east(k):
    bed(k,'jade', 935,448,57,234, .98,1.086, 4)
    bed(k,'pad', 935,440,44,201, 1.05,1.109, 5)
    bed(k,'enamel', 911,450,9,214, 1.04,1.174, 2)
    bed(k,'steel', 910,476,2,132, 1.145,1.192,.5)
    # Low union between the pump feed and the eccentric, below the cut.
    bed(k,'dark',934,312,51,13, .314,.443)
    shaft(k,'copper', 2.92, (959,307),(933,307), .481)
    shaft(k,'brass', 4.1, (932,307),(938,307), .481)
    shaft(k,'copper', 2.92, (935,305),(935,340), .468)
    wrist = crank(k,935,370,21,2.25,'oxblood')
    link(k,wrist,(935,410))
    shaft(k,'steel', 2.7, (935,408),(935,469))
    bed(k,'enamel', 935,421,31,11, 1.08,1.269, 2)
    shaft(k,'brass', 4.55, (935,417),(935,425))
    for x in (923,947):
        boss(k,'steel', x,421,2.8, 1.23,1.309, 6)
    # Twin tie rods and a hard return line around the pressure barrel.
    bed(k,'hull', 935,495,26,79, 1.07,1.172, 4)
    shaft(k,'enamel', 5.47, (935,458),(935,532))
    for x in (925,945):
        shaft(k,'iron', 1.55, (x,459),(x,532),1.206)
    for y in (461,528):
        bed(k,'iron', 935,y,30,10, 1.076,1.299, 2)
        bed(k,'brass', 935,y,15,7, 1.258,1.349)
    shaft(k,'rubber', 4.1, (935,448),(935,458))
    shaft(k,'brass', 4.86, (935,451),(935,457))
    shaft(k,'copper', 2.3, (944,527),(961,527))
    bed(k,'dark', 959,527,9,16, 1.04,1.278)
    boss(k,'brass', 959,527,3.4, 1.24,1.332, 6)
    k.pipe([point(935,528,1.193),point(935,549,1.193),point(955,549,1.193),
            point(955,462,1.193),point(944,462,1.193)], .055,
           bend=.23, ends=(None,None), finish='copper')
    for y in (483,507):
        bed(k,'slate', 955,y,9,5, 1.06,1.263, 1)


def receivers(k):
    for end, sign in ((301,-1),(536,1)):
        y = end+sign*7.5
        bed(k,'rubber', 474,y,22,6, 1.19,1.249, 1)
        for x in (468,480):
            boss(k,'steel', x,y,3.38, 1.213,1.299, 12,2.18)
        bed(k,'dark', 474,end+sign*21,17,14, 1.155,1.232, 2)
        boss(k,'copper', 474,end+sign*21,5.3, 1.21,1.287)
        boss(k,'iron', 474,end+sign*21,3.6, 1.25,1.342, 6)
    shaft(k,'steel', 2, (474,280),(497,279),1.236)
    # Oil caught in the heel channel behind the pressure gauge takeoff.
    bed(k,'pad', 474,589,18,43, 1.16,1.212, 3)
    bed(k,'ink', 471,595,9,24, 1.194,1.224, 3)
    shaft(k,'iron', 1.45, (474,561),(474,609),1.276)
    for y in (570,605):
        bed(k,'enamel', 474,y,21,7, 1.15,1.349)
    spring(k,474,572,31,6,2.04,1.269,True)


def build(k):
    north(k)
    east(k)
    receivers(k)
