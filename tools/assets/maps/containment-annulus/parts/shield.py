"""Detachable shield and feed cassettes above the original power train."""

from math import cos, radians, sin
from kit.shapes import arc, circle, outline, rect

PORTS = (1, 4, 8, 13, 17, 20)


def centre(i):
    return 26.3 + i*14.6


def openings():
    for i in PORTS:
        t = radians(centre(i))
        yield rect(.79, .89, .095).moved(18+4.435*cos(t), -13.5+4.435*sin(t), centre(i))


def sector(inner, outer, a, b):
    steps = max(3, round((b-a)/4))
    return outline(arc(0,0,outer/32,a,b,steps)+arc(0,0,inner/32,b,a,steps), .018)


def clasp(k):
    # The studs stay on the inner rail. The spring and sliding brass
    # heel fit inside the blind pocket on the outside of each door.
    with k.prototype('keeper'):
        for s in (-1, 1):
            k.plate(rect(.184,.193,.022), .098, at=(4.005,s*.316,-.077),
                    finish='iron', edge=.008)
            k.drum(.042,.153,n=8,at=(3.969,s*.316,-.024),turn=(90,0,0),finish='steel')
        k.plate(rect(.25,.645,.059),.096,at=(4.958,0,-.116),finish='night')
        k.plate(rect(.13,.397,.035),.069,at=(4.958,-.048,-.054),finish='steel')
        k.plate(rect(.151,.123,.02),.08,at=(4.958,.171,-.052),finish='conductor')
        for y in (.053,-.012,-.077):
            k.plate(rect(.141,.032,0),.049,at=(4.958,y,-.028),edge=.005,finish='dark')


def build(k):
    clasp(k)
    with k.placed(at=(18,-13.5,0)):
        # Labyrinth seal. The gaps in the diffuser are the webs over
        # the four deep piers. Each one terminates in a compression shoe.
        for r,R,z,name in ((112.5,125,.006,'night'),(113,116,.017,'steel'),
                           (121,126,.015,'violet'),(165,171,.007,'shell'),
                           (168,170,.018,'steel')):
            k.plate(sector(r,R,21,339),.1+z,at=(0,0,-.1),finish=name,edge=.005,group='trim')
        for a,b in ((23,39),(51,84),(96,129),(141,176),(184,219),
                    (231,258),(282,309),(321,337)):
            k.plate(sector(117,120,a,b),.086,at=(0,0,-.069),finish='intake',group='flux-1')
        for a in range(45,360,90):
            with k.placed(turn=a):
                k.plate(rect(.77,.393,.07),.33,at=(3.579,0,-.319),finish='shell',group='trim')
                k.plate(rect(.624,.244,.04),.108,at=(3.571,0,-.087),finish='alloy',group='trim')
                k.plate(circle(.092,n=8),.065,at=(3.406,0,-.032),finish='brass',group='trim')
        for i in range(22):
            a = centre(i)
            with k.placed(turn=a):
                k.instance('keeper')
                port = i in PORTS
                aperture = [rect(.69,.78,.08,4.435,0)] if port else []
                # A continuous gasket projects on all four sides. The
                # clipped shoulder is narrowest where it clears the hinge.
                k.plate(sector(125,165,-7.3,7.3), .127, holes=aperture,
                        at=(0,0,-.12),edge=.006,finish='pad',group='trim')
                pocket = rect(.222,.597,.049,4.958,0)
                k.plate(sector(127,164,-6.84,6.84), .11,holes=[pocket,*aperture],
                        at=(0,0,-.096),edge=.01,wear=.27,group='trim',
                        finish='satin' if port else ('lilac' if i%3 else 'porcelain'))
                if port:
                    # Recessed twin pipes are visible through the true
                    # cut in both deck skins down to the web behind them.
                    k.plate(rect(.86,.95,.08),.416,holes=[rect(.637,.73,.081)],
                            at=(4.435,0,-.458),finish='indigo')
                    k.plate(rect(.86,.95,.08),.214,at=(4.435,0,-.513),finish='night',group='trim')
                    k.plate(rect(.732,.827,.085),.075,at=(4.435,0,-.064),
                            finish='quartz',group='glasswork')
                    for s in (-1,1):
                        x = 4.435+s*.144
                        k.drum(.094,.84,n=10,at=(x,0,-.208),turn=(90,0,0),
                               finish='intake' if s<0 else 'cold',group='flux-0' if s<0 else 'trim')
                        for y in (-.241,.241):
                            k.drum(.119,.078,n=10,at=(x,y,-.208),turn=(90,0,0),
                                   finish='brass' if s<0 else 'steel',group='trim')
                else:
                    land = [(4.13,-.379),(4.13,.379),(4.56,.433),
                            (4.758,.271),(4.758,-.271),(4.56,-.433)]
                    k.plate(outline(land,.055),.079,at=(0,0,-.058),edge=.031,
                            finish='ceramic' if i%3 else 'seat',group='trim')
        # Inboard intake shutters. Each pair is seated between the old
        # cross-straps, leaving the two eccentric forks fully exposed.
        for a,z in ((0,-.56),(90,-.64),(180,-.56)):
            for s in (-1,1):
                with k.placed(turn=a+13.5*s):
                    for r,R,lo,hi,name,group in (
                        (82,104,-.03,.132,'indigo','trim'),
                        (85,98,.07,.155,'violet','trim'),
                        (87,94,.12,.171,'intake','flux-1'),
                        (98,101,.072,.15,'steel','trim')):
                        k.plate(sector(r,R,-9.6,9.6),hi-lo,at=(0,0,z+lo),
                                finish=name,edge=.012,group=group)
                    for t in (-6,6):
                        with k.placed(turn=t):
                            k.plate(rect(.71,.102,.017),.136,at=(2.88,0,z+.065),
                                    finish='steel',group='trim')
