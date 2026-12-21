"""Glazed service trenches. Span, width and location in plan units."""

from kit.shapes import circle, outline, rect
from kit import surface
import numpy as np


def section(w, h, cut):
    x,y,c = w/64,h/64,cut/32
    return outline([(-x+c,-y),(x-c,-y),(x,-y+c),(x,y-c),
                    (x-c,y),(-x+c,y),(-x,y-c),(-x,-y+c)],0)


def window(k, x, y, angle, length, width, lines, bridge, bezel, saddles=()):
    # All lines pass through their end glands and the sill below.
    L = length/32
    with k.placed(at=(x/32,-y/32,0),turn=angle):
        def rim(w,h,z,name,cut=5,bore=None,lo=-.163,group='trim'):
            return k.plate(section(w,h,cut),z-lo,holes=[bore] if bore else [],
                           at=(0,0,lo),finish=name,edge=.009,group=group)
        rim(length+4,width+4,-.347,'night',lo=-.608)
        rim(length+3,width+3,-.041,'night',bore=section(length-8,width-8,4),lo=-.41,group='static')
        rim(length+10,width+10,.011,'ash',7,section(length-3,width-3,5))
        rim(length+6,width+6,.018,bezel,6,section(length-5,width-5,4))
        pane=rim(length-4,width-4,.006,'quartz',4,lo=-.057,group='glasswork')
        # A soft reflection in the laminated pane above the pipes.
        surface.subdivide(pane,.195,above=.002)
        def gleam(p):
            d=p[:,0]-x/32+.48*(p[:,1]+y/32)
            return np.maximum(0,1-abs(d+.62)*3.1)**2
        surface.tint(pane,0xf2ffff,gleam,.82)
        for offset, radius, finish in lines:
            v = offset/32
            z = -.258
            k.drum(radius,L,n=12,at=(0,v,z),turn=(0,90,0),finish=finish,
                   group='flux-0' if finish=='intake' else 'trim')
            for sign in (-1,1):
                for inset,w,dr,name in ((.22,.25,.041,'iron'),(.393,.118,.026,'brass'),
                                         (.536,.165,.014,'porcelain')):
                    k.drum(radius+dr,w,n=10,at=(sign*(L/2-inset),v,z),
                           turn=(0,90,0),finish=name,group='trim')
        if saddles:
            # Saddles below the glass bind the paired mains. The collars
            # compress the sleeve on either side of the removable bridges.
            for u in saddles:
                for v in (-.1875,.1875):
                    for dx,w,r,name in ((0,.264,.17,'dark'),(-.118,.07,.186,'brass'),
                                        (.118,.07,.186,'steel')):
                        k.drum(r,w,n=8,at=(u/32+dx,v,z),turn=(0,90,0),
                               finish=name,group='trim')
                k.plate(rect(.117,.879,.019),.084,at=(u/32,0,-.146),
                        finish='conductor',edge=.009,group='trim')
        for s in bridge:
            # One web carries the compression strip and its two catches.
            k.plate(rect(.36,(width-4)/32,.045),.421,at=(s/32,0,-.408),
                    finish='dark',edge=.012,group='trim')
            k.plate(rect(.23,(width-6)/32,.021),.103,at=(s/32,0,-.08),
                    finish='steel',edge=.008,group='trim')
            for sign in (-1,1):
                k.plate(rect(.103,.211,.018),.054,at=(s/32,sign*(width-10)/64,-.022),
                        finish='brass',group='trim')
    return section(length,width,5).moved(x/32,-y/32,angle)


def trunk(k, points, finish, cuts):
    k.plate(outline([(x/32,-y/32) for x,y in points],.06),.095,at=(0,0,-.09),holes=cuts,
            finish=finish,edge=.01,group='trim')


def passenger(k):
    # All three occupied decks remain live. Follow the three separate
    # insulated feeders under the instrument and out to the port manifold.
    lines = [(y,.136,'return') for y in (-18,0,18)]
    windows = [window(k,x,331,0,w,58,lines,posts,'satin')
               for x,w,posts in ((120,133,(-21,)),(334,104,(11,)))]
    trunk(k,[(38,296),(188,296),(201,281),(264,281),(276,296),(390,296),
             (441,331),(413,370),(303,370),(264,385),(201,385),(182,367),(33,367)],
          'liner',windows)
    yield from windows
    # The end collectors sweep into the first ceramic lid and through
    # the west gland. Each telltale shares a seat with its own heel.
    for sign,x in ((-1,45),(1,397)):
        with k.placed(at=(x/32,-331/32,0)):
            k.plate(section(16,65,4),.15,at=(0,0,-.127),finish='dark',group='trim')
            k.plate(section(12,61,3),.123,at=(0,0,-.094),finish='steel',group='trim')
            for i in (-1,0,1):
                y=i*18/32
                k.plate(rect(.286,.45,.045),.092,at=(0,y,-.057),finish='lens',group='trim')
                k.plate(rect(.13,.274,.021),.086,at=(0,y,-.045),finish='alive',group='trim')
        if sign>0:
            for i in (-1,0,1):
                y=331+i*18
                u,v=434-i*7,346+i*12
                for d,z,finish in ((6,.011,'indigo'),(3.5,.019,'brass'),(1.7,.026,'cold')):
                    k.plate(outline([(x/32,-(y-d)/32),(u/32,-(v-d)/32),
                                     (u/32,-(v+d)/32),(x/32,-(y+d)/32)],.019),z+.087,
                            at=(0,0,-.087),finish=finish,group='trim',edge=.005)
            # The coupler overlaps the three cut ends and the outer
            # rail but leaves the latch pockets inboard unobstructed.
            with k.placed(at=(429/32,-344/32,0),turn=-31):
                k.plate(section(10,44,3),.119,at=(0,0,-.086),finish='shell',group='trim')
                k.plate(section(6,39,2),.128,at=(0,0,-.088),finish='steel',group='trim')
    for x in (194,272):
        k.plate(section(13,66,4),.112,at=(x/32,-331/32,-.09),finish='shell',group='trim')
        for y in (313,331,349):
            k.plate(rect(.262,.419,.068),.109,at=(x/32,-y/32,-.08),
                    finish='steel',group='trim')
            k.plate(rect(.119,.287,.021),.103,at=(x/32,-y/32,-.066),
                    finish='brass',group='trim')


def knee(k,x,y,angle):
    with k.placed(at=(x/32,-y/32,0),turn=angle):
        for w,h,z,name in ((33,36,.028,'ash'),(28,32,.035,'lilac'),(19,24,.042,'shell')):
            k.plate(section(w,h,5),.127+z,at=(0,0,-.127),finish=name,group='trim')
        k.plate(circle(.224,n=12),.083,holes=[circle(.131,n=10)],at=(0,0,-.034),
                edge=.011,finish='steel',group='trim')
        k.plate(circle(.094,n=6),.084,at=(0,0,-.027),finish='brass',group='trim')


def transfer(k):
    for sign in (-1,1):
        y=432+65*sign
        lines = [(sign*6,.132,'intake'),(-sign*6,.111,'cold')]
        port = window(k,881,y,0,242,35,lines,(),'tile',saddles=(-87,-31,17,85))
        yield port
        points=[(702,31),(728,31),(769,40),(983,40),(1016,51),(1016,79),
                (997,90),(741,90),(700,57)]
        trunk(k,[(x,432+sign*d) for x,d in points],'shell',[port])
        for x,w in ((824,30),(925,42)):
            k.plate(section(w,39,6),.176,at=(x/32,-y/32,-.15),finish='lilac',edge=.014)
            k.plate(section(w-9,31,4),.098,at=(x/32,-y/32,-.065),finish='shell',group='trim')
            for u in (-1,1):
                k.plate(rect(.155,.86,.021),.084,at=((x+u*(w/2-9))/32,-y/32,-.044),
                        finish='steel',group='trim')
            k.plate(rect(.136,.51,.02),.09,at=(x/32,-y/32,-.049),finish='brass',group='trim')
        knee(k,744,432+sign*58,-sign*32)

    # The stub between the mains is a sight into the brass dog of the
    # east relay, at rest between the two shoes of its fork.
    port=window(k,802,432,0,121,42,[(-10,.098,'steel'),(10,.098,'steel')],(),'iron')
    yield port
    trunk(k,[(715,402),(863,402),(893,423),(893,441),(863,462),(715,462)],'ash',[port])
    with k.placed(at=(802/32,-13.5,0)):
        k.drum(.153,1.52,n=12,at=(-1.173,0,-.239),turn=(0,90,0),finish='brass',group='trim')
        k.drum(.124,1.35,n=12,at=(1.19,0,-.237),turn=(0,90,0),finish='intake',group='flux-1')
        k.plate(section(39,29,6),.316,holes=[circle(.255,n=16)],
                at=(0,0,-.412),finish='conductor',group='trim')
        k.drum(.197,.339,n=10,at=(0,0,-.247),finish='indigo',group='trim')
        k.drum(.137,.11,n=6,at=(0,0,-.121),finish='alloy',group='trim')
        for x in (-.78,.78):
            k.plate(rect(.21,.914,.046),.29,at=(x,0,-.367),finish='violet',group='trim')
            k.plate(rect(.118,.81,.032),.099,at=(x,0,-.162),finish='steel',group='trim')
        for x in (-1.71,1.71):
            k.plate(rect(.223,1.23,.035),.188,at=(x,0,-.162),finish='brass',group='trim')


def arrival(k):
    # Two independent returns. The split between the shoes follows the
    # different insertion angles at the southern end of the shield.
    for x,y,u,v in ((365,684,437,549),(495,695,554,609)):
        port=window(k,x,y,90,73,34,[(-6,.111,'cold'),(6,.12,'intake')],(),'tile')
        yield port
        nose = [(420,538),(445,559)] if x==365 else [(544,599),(561,618)]
        trunk(k,[(x-24,y+48),(x-24,625),*nose,(x+24,651),(x+24,y+48)],'race',[port])
        knee(k,x,635 if x==365 else 640,0)
        with k.placed(at=((x+u)/64,-(633+v)/64,0),turn=49 if x==365 else 27):
            k.plate(section(86 if x==365 else 56,32,6),.139,at=(0,0,-.124),
                    finish='ceramic',group='trim')
            k.plate(section(74 if x==365 else 43,21,4),.121,at=(0,0,-.1),
                    finish='iron',group='trim')
            for t in ((-.45,.45) if x==365 else (-.23,.23)):
                k.plate(rect(.205,.84,.019),.117,at=(t,0,-.088),finish='shell',group='trim')
                k.plate(rect(.127,.711,.018),.125,at=(t,0,-.089),finish='steel',group='trim')
