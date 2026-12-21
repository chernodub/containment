"""A short through-girder span. Its sliding joints carry wheels to the lift."""

import numpy as np
from kit import surface
from kit.shapes import box_tube, rect


def p(x, y, z):
    return x/32, -y/32, z


def stock(k, finish, x, y, w, d, z, top, turn=0):
    k.plate(rect(w/32, d/32, 0), top-z, finish=finish, at=p(x,y,z), turn=turn)


def joint(k, x):
    # A full-depth, continuous backing shoe below the castellated sliding
    # plates. The dark spaces between the teeth are compressed packing.
    stock(k, 'pad', x, 628, 32, 178, -.12, .006)
    for side in (-1, 1):
        stock(k, 'iron', x+side*11, 628, 7, 170, -.062, .029)
        for i in range(7):
            y = 556 + 22*i + (11 if side > 0 else 0)
            stock(k, 'steel' if i in (2,4) else 'iron', x+side*2, y, 13, 9.5, -.05, .019)
        for y in (559, 697):
            stock(k, 'dark', x+side*11, y, 9, 29, -.07, .041)
            for dy in (-9, 9):
                k.drum(.076, .071, n=6, at=p(x+side*11, y+dy, .019), finish='brass')
        # A pair of short alignment strokes straddle the sliding seam.
        stock(k, 'ivory', x+side*12, 678, 10, 2.7, -.028, .041)


def girders(k):
    # Seat the rolled flanges and diagonal webs on the exposed face of
    # the upper shaft sleeve. The sleeve owns the continuous contact wall.
    for y, side, start, end in [(528,-1,496,823), (728,1,405,969)]:
        face = y + side * (.16 * 32)
        def bar(finish, x, depth, width, height, z, offset):
            k.plate(rect(width/32, depth/32, 0), height, finish=finish, group='lining',
                    at=p(x,face+side*offset,z), edge=.01)
        for z, finish in [(-.54,'slate'),(-1.77,'well')]:
            bar(finish, (start+end)/2, 10, end-start, .17, z, 2)
        bays = 4 if side < 0 else 7
        pitch = (end-start)/bays
        for i in range(bays+1):
            x = start+pitch*i
            bar('hull', x, 9, 8, 1.24, -1.67, 2.5)
            bar('iron', x, 10, 12, .23, -.65, 3.5)
            if i == bays:
                continue
            lo,hi = (-1.68,-.46) if i%2 else (-.46,-1.68)
            k.sweep(box_tube(.13, .16), [p(x,face+side*3,lo), p(x+pitch,face+side*3,hi)],
                    finish='slate', group='lining')


def build(k):
    girders(k)
    for x in (496, 832):
        joint(k, x)

    # Replaceable rub rails sit in sockets along both drop edges.
    for y,sign in ((542,1),(714,-1)):
        for a,b in ((513,661),(667,815)):
            stock(k,'dark',(a+b)/2,y,b-a,12,-.093,.008)
            stock(k,'burnish',(a+b)/2,y,b-a-5,6,-.05,.020)
            for x in (a+10,b-10):
                stock(k,'hull',x,y,13,16,-.062,.032)
                k.drum(.082, .07, at=p(x,y,.014), n=6, finish='steel')
        # Short backed work lights, outboard of the joint gauges.
        for x in (496,832):
            stock(k,'dark',x,y,28,8,-.08,.047)
            stock(k,'warm',x,y,17,3.8,.019,.059)
        for x in (537,640,688,791):
            stock(k,'iron',x,y+sign*25,22,4,-.062,.012,turn=sign*17)
    # Centre strap locks the two beds together. Packings above the deep
    # girder webs take the hammering at the ends of the splice.
    for y in (559,697):
        stock(k,'dark',664,y,22,26,-.12,.007)
        stock(k,'slate',664,y,19,22,-.09,.018)
        for x in (658,670):
            for dy in (-7,7):
                k.drum(.065,.065,n=6,at=p(x,y+dy,.012),finish='steel')

    # Two distinct operations on the rim. Removable sump inspection covers
    # sit on a common oil return, the lower one recently lifted and reseated.
    stock(k,'hull',109,593,80,197,-.138,.006)
    for y in (505,593,681):
        stock(k,'iron',109,y,75,7,-.053,.019)
    for x,y in ((109,549),(109,637)):
        with k.placed(at=p(x,y,0)):
            k.plate(rect(2.11,2.3,.28),.115,at=(0,0,-.1),finish='dark')
            k.plate(rect(1.97,2.16,.245),.074,at=(0,0,-.049),finish='slate')
            k.drum(.853,.117,at=(0,0,-.022),n=24,finish='dark')
            k.drum(.753,.112,at=(0,0,-.019),n=24,finish='sea' if y==549 else 'iron')
            k.drum(.642,.074,at=(0,0,.011),n=24,finish='grip')
            k.lathe([(.697, .021),(.739,.021),(.739,.051),(.697,.051)],
                    sides=15,arc=147,turn=42 if y==549 else 168,finish='brass',r=0)
            for sign in (-1,1):
                k.plate(rect(.32,.43,.033),.104,at=(sign*.84,0,-.044),finish='dark')
                k.drum(.105,.322,n=10,at=(sign*.872,0,.026),turn=(90,0,0),finish='iron')
            for side in (-1,1):
                k.plate(rect(.74,.162,.025),.092,at=(0,side*.235,-.030),finish='iron')
                k.plate(rect(.46,.081,.013),.061,at=(0,side*.235,.011),finish='pad')
                for dx in (-.81,.81):
                    k.drum(.084,.049,at=(dx,side*.90,.018),n=6,finish='brass')

    # Load-bearing caps run right up to the two galleries. The clamping
    # fingers at the edge catch the cover so it cannot drop into the well.
    for x in (560,646):
        stock(k,'dark',x,43,33,45,-.08,.007)
        for dx in (-8,8):
            stock(k,'slate',x+dx,44,13,39,-.06,.018)
            stock(k,'iron',x+dx,45,6,24,-.064,.029)
        stock(k,'iron',x,203,44,16,-.075,.012)
        for dx in (-15,15):
            stock(k,'dark',x+dx,207,9,15,-.037,.024)
            k.drum(.087,.054,at=p(x+dx,206,.01),n=6,finish='brass')

    # Bolted warm steel access panels over the headframe knees. One
    # casing has been replaced with naval blue cold stock from stores.
    for x,y,w,d in ((840,169,66,79),(955,169,65,79),(749,928,76,108),(852,928,76,108)):
        with k.placed(at=p(x,y,0)):
            k.plate(rect(w/32,d/32,.105),.098,at=(0,0,-.092),finish='dark')
            lid = k.plate(rect((w-6)/32,(d-6)/32,.082),.064,at=(0,0,-.047),
                          finish='burnish' if x in (840,852) else 'slate')
            surface.subdivide(lid,.16,above=.01)
            surface.tint(lid,0x151f26,lambda v: surface.noise(v,3.8,14),.54)
            surface.tint(lid,0xb7bdac,lambda v,x=x,y=y: np.maximum(
                0,1-abs(abs(32*v[:,0]-x)-13)/6)*np.maximum(0,1-abs(32*v[:,1]+y)/31),.53)
            for side in (-1,1):
                k.plate(rect(.72,.248,.041),.08,at=(0,side*(d-12)/64,-.052),finish='deep')
                k.drum(.053,.62,n=10,at=(0,side*(d-12)/64,.035),turn=(0,90,0),finish='steel')
            for dx in (-1,1):
                for dy in (-1,1):
                    k.drum(.074,.056,n=6,at=(dx*(w-17)/64,dy*(d-17)/64,.002),finish='steel')
                k.plate(rect(.24,(d-28)/32,.04),.084,at=(dx*.41,0,-.055),finish='dark')
                k.plate(rect(.119,(d-36)/32,.02),.059,at=(dx*.41,0,-.018),finish='iron')
