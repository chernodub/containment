"""Deck bus. Broad flat conductors bedded in mica, with lift-out inspection lids."""
from importlib import import_module
from math import hypot
from kit.shapes import circle, rect

path = import_module('overload-floor.parts.deck').path


def build(k):
    def plate(loop, top, finish, group='trim'):
        k.plate(loop,top+.051,at=(0,0,-.235),finish=finish,group=group,edge=0)

    def bar(x,y,w,d,h,colour,corner=0,group='trim'):
        plate(rect(w/32,d/32,corner/32,x/32,-y/32),h,colour,group)

    def pin(x,y,h):
        plate(circle(.094,x/32,-y/32,n=8),h-.013,'pad')
        plate(circle(.054,x/32,-y/32,n=6),h,'steel')

    def duct(points,scale=1):
        normals = []
        for (x,y),(a,b) in zip(points,points[1:]):
            length = hypot(a-x,b-y)
            normals.append(((y-b)/length,(a-x)/length))
        def strand(offset):
            result = []
            for i,(x,y) in enumerate(points):
                a,b = normals[max(0,i-1)]
                c,d = normals[min(i,len(normals)-1)]
                w = scale*offset/(1+a*c+b*d)
                result.append((x+(a+c)*w,y+(b+d)*w))
            return result
        # Thick outer casting, oxidised shoulders, a live copper pair and their separator.
        for start,end,z,tone in ((-24,24,.012,'hull'),(-21,21,.024,'iron'),
                                 (-19,19,.036,'graphite'),(-15,15,.048,'umber'),
                                 (-13,-3,.060,'copper'),(3,13,.060,'brass'),
                                 (-1,1,.060,'hot')):
            plate(path(strand(start)+strand(end)[::-1]),z,tone,'seam' if tone=='hot' else 'trim')

    def shoe(x,y,yaw,aged=False):
        with k.placed(at=(x/32,-y/32,0),turn=yaw):
            bar(0,0,50,16,.072,'blued',3)
            bar(0,0,37,11,.084,'warm' if aged else 'porcelain',2,'reflect')
            for side in (-1,1):
                bar(8*side,0,10,14,.096,'copper' if side<0 else 'brass',1)
                bar(21*side,0,8,11,.084,'oxide' if aged else 'dark',1)
                pin(21*side,0,.112)

    def lid(x,y,yaw,length,colour):
        with k.placed(at=(x/32,-y/32,0),turn=yaw):
            bar(0,0,51,length,.073,'dark',4)
            bar(0,0,47,length-3,.085,colour,4)
            bar(0,-1,36,length-12,.097,'race',4)
            bar(0,-2,31,length-16,.109,'apron',3)
            for s in (-1,1):
                for t in (-1,1):
                    pin(19*s,t*(length/2-7),.125)
            bar(0,length/2-12,16,5,.122,'pad',2)
            bar(0,length/2-11,13,2,.134,'steel')

    # A scarf in the bus changes its direction under each of the three turnouts.
    def turnout(x,y,yaw,main=False):
        with k.placed(at=(x/32,-y/32,0),turn=yaw):
            r = 51 if main else 36
            for radius,h,c in ((r,.075,'hull'),(r-3,.087,'iron'),(r-6,.099,'indigo'),
                               (r-10,.111,'edge'),(r-13,.123,'shell')):
                plate(circle(radius/32,n=12),h,c)
            # Inspection windows on the sides leave the contact and its HUD marker clear.
            for side in (-1,1):
                u = side*(r-10)
                bar(u,0,14,30,.135,'dark',3)
                bar(u,0,9,23,.147,'copper',2)
                bar(u,0,4,19,.159,'hot',1,'seam')
                for t in (-1,1):
                    pin((r-12)*side,19*t,.154)
            if main:
                for s in (-1,1):
                    bar(0,s*31,31,9,.135,'ceramic',3,'reflect')
                    bar(0,s*31,22,4,.147,'brass',1)

    # Clamp to both steel perimeter rails where a long pane needs support.
    # The upper brace crosses between two porcelain skirts, clear of their studs.
    def brace(a,b,y):
        k.plate(rect((b-a+4)/32,.131,0),.074,at=((a+b)/64,-y/32,-.05),
                finish='iron',group='trim',edge=.009)
        for x in (a,b):
            k.plate(rect(.34,.32,.044),.086,at=(x/32,-y/32,-.05),
                    finish='dark',group='trim',edge=.012)
            k.plate(circle(.092,n=6),.072,at=(x/32,-y/32,-.022),
                    finish='steel',group='trim',edge=.009)

    for a,b,y in ((980,1152.48,184),(1008,1158,290),(217,394,139),
                  (980,1041,106),(934,993,535),(402,462,724)):
        brace(a,b,y)
    with k.placed(at=(574/32,-127/32,0),turn=90):
        brace(-27,27,0)

    # Broad hold. One return tucks under the lip of the east shield pocket.
    duct([(1012,60),(1012,230),(1040,270),(1040,360)])
    duct([(1040,354),(1040,435),(964,511),(964,648)])
    duct([(1040,360),(934,360),(846,448)],.78)
    duct([(964,642),(1051,642)],.82)
    for x,y,a in ((1012,96,0),(1012,202,0),(1040,298,0),(1040,421,0),
                  (964,521,0),(964,593,0),(910,384,-45)):
        shoe(x,y,a,y<240 or x<914)
    lid(1012,146,0,53,'ceramic')
    lid(964,557,0,47,'slate')
    lid(967,360,90,68,'shell')
    lid(1002,473,-45,54,'race')
    turnout(1040,360,0,True)
    turnout(964,642,0)

    # The long return passes above the split and enters the back of the drive.
    duct([(364,35),(364,132),(360,178)])
    duct([(360,178),(412,178),(463,127),(603,127),(662,186),(662,215)])
    shoe(364,70,0,True)
    shoe(364,124,0)
    shoe(473,127,90,True)
    shoe(596,127,90)
    lid(524,127,90,71,'violet')
    lid(634,158,45,56,'oxide')
    turnout(360,178,90)

    # The western shoe draws power through a separate trench beside the transfer.
    duct([(432,646),(432,768),(368,832),(368,942),(413,987)],.68)
    lid(432,702,0,57,'slate')
    lid(368,892,0,73,'shell')
    shoe(432,756,0,True)
    shoe(368,851,0)

    # The opened access casing exposes the bus rejects along its length.
    # A replacement lid on the far bank has a different footprint and finish.
    for x,y,turn,n in ((1012,217,0,4),(364,104,180,2)):
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            length=33*n+19
            bar(58,0,76,length,.012,'grip',6)
            bar(58,0,67,length-7,.024,'blued',6)
            bar(58,0,57,length-15,.036,'pad',5)
            bar(76,0,8,length-11,.048,'copper',1)
            for i in range(n):
                v=(i-(n-1)/2)*33
                bar(45,v,71,13,.064,'brass',2)
                bar(52,v,46,19,.076,'indigo',4)
                for radius,z,finish in ((14,.088,'oxide' if i==1 else 'edge'),
                                        (11,.10,'warm' if i==1 else 'porcelain'),
                                        (7,.112,'brass'),(4,.124,'dark')):
                    plate(circle(radius/32,53/32,-v/32,12),z,finish,
                          'reflect' if finish in ('warm','porcelain') else 'trim')
                pin(53,v,.15)
                bar(77,v,6,9,.078,'hot',1,'seam')
            # Hinge on the outside, ribs on the underside of the folded lid.
            bar(119,0,49,length-5,.013,'dark',5)
            bar(119,0,43,length-9,.027,'oxide' if n==2 else 'seat',4)
            bar(120,0,31,length-19,.041,'shell',3)
            for t in (-1,1):
                v=t*(length/2-18)
                bar(95,v,16,17,.053,'iron',2)
                bar(95,v,6,22,.066,'brass',1)
                bar(120,v,31,6,.053,'edge',1)
                pin(133,v,.08)
            bar(133,0,5,21,.054,'grip',2)
