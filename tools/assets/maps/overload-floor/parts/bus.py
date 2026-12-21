"""Laminated busways. All heights below are measured from the walking surface."""
from importlib import import_module
from math import hypot
from kit.shapes import circle, rect

blank = import_module('overload-floor.parts.stock').blank

path = import_module('overload-floor.parts.deck').path


def build(k):
    def bar(x, y, w, d, z, top, finish, c=0, group='trim'):
        a, b = w/2, d/2
        if c:
            loop = path([(x+u,y+v) for u,v in ((c-a,-b),(a-c,-b),(a,c-b),(a,b-c),
                                                (a-c,b),(c-a,b),(-a,b-c),(-a,c-b))])
        else:
            loop = rect(w/32,d/32,0,x/32,-y/32)
        k.add(blank(loop,top-z),at=(0,0,z),finish=finish,group=group)

    def stud(x, y, r, z, top, finish, n=8, group='trim'):
        k.plate(circle(r/32,n=n),top-z,at=(x/32,-y/32,z),edge=0,finish=finish,group=group)

    def pipe(points, r, finish, group='trim'):
        k.pipe([(x/32,-y/32,z) for x,y,z in points],r,n=8,bend=.24,
               ends=(None,None),finish=finish,group=group)

    def duct(points, scale=1, pilot=False):
        normals = []
        for (x,y),(a,b) in zip(points,points[1:]):
            length = hypot(a-x,b-y)
            normals.append(((y-b)/length,(a-x)/length))

        def strand(offset, z):
            result = []
            for i,(x,y) in enumerate(points):
                a,b = normals[max(0,i-1)]
                c,d = normals[min(i,len(normals)-1)]
                w = scale*offset/(1+a*c+b*d)
                result.append((x+(a+c)*w,y+(b+d)*w,z))
            return result

        for sign,finish in ((-1,'conductor'),(1,'copper')):
            pipe(strand(sign*8,-.348),.164*scale,finish)
            pipe(strand(sign*18,-.422),.064*scale,'steel')
        pipe(strand(0,-.285),.069*scale,'pilot' if pilot else 'hot','meter' if pilot else 'seam')

    def shoe(x,y,yaw,aged=False):
        with k.placed(at=(x/32,-y/32,0),turn=yaw):
            bar(0,0,50,16,-.58,-.32,'blued',3)
            bar(0,0,37,11,-.39,-.235,'warm' if aged else 'porcelain',2,'reflect')
            for side in (-1,1):
                pipe([(8*side,-7,-.348),(8*side,7,-.348)],.207,'steel' if aged else 'brass')
                bar(21*side,0,8,11,-.38,-.16,'oxide' if aged else 'dark',1)
                stud(21*side,0,2.4,-.23,-.111,'steel',6)

    def lid(x,y,yaw,length,colour):
        # Paired grips over a gap in the shunt cover. The centre slot
        # leaves the pilot visible where it goes into the carriage.
        with k.placed(at=(x/32,-y/32,0),turn=yaw):
            for side in (-1,1):
                bar(22*side,0,7,length,-.57,-.15,'dark',2)
                bar(14*side,0,20,length-3,-.24,-.125,colour,4,'reflect')
                bar(15*side,-2,9,length-20,-.18,-.103,'indigo',2)
                bar(15*side,-2,4,length-28,-.131,-.081,'iron',1)
                for t in (-1,1):
                    stud(20*side,t*(length/2-7),2.6,-.161,-.086,'steel',6)
                bar(0,side*(length/2-8),26,5,-.196,-.097,'brass' if colour=='violet' else 'steel')
            if colour in ('shell','slate'):
                bar(0,0,6,length-21,-.37,-.185,'pilot' if x<500 else 'hot',0,
                    'meter' if x<500 else 'seam')

    def turnout(x,y,yaw,main=False):
        # Different terminal hardware on the exposed tongue and the sheltered
        # return. The open ends of the contacts flank the actual hold.
        with k.placed(at=(x/32,-y/32,0),turn=yaw):
            r = 51 if main else 36
            for radius,top,tone in ((r,-.35,'hull'),(r-3,-.28,'iron'),(r-6,-.24,'night')):
                stud(0,0,radius,-.58,top,tone,12)
            if main:
                stud(0,0,31,-.34,-.178,'blued',10)
                stud(0,0,25,-.22,-.149,'indigo',10)
                for a in range(0,360,60):
                    with k.placed(turn=a):
                        bar(0,30,18,11,-.29,-.154,'ceramic',3,'reflect')
                        bar(0,29,10,8,-.18,-.124,'brass',1)
            else:
                bar(0,0,34,32,-.33,-.182,'liner' if yaw else 'oxide',6)
                bar(0,0,26,26,-.25,-.15,'smoke',5)
            for s in (-1,1):
                u = s*(r-10)
                if yaw:
                    for p in (-1,1):
                        pipe([(u+3*p,-16,-.264),(u+3*p,16,-.264)],.119,'satin','reflect')
                    bar(u,0,5,21,-.354,-.20,'hot',1,'seam')
                    bar(u,-3,14,7,-.224,-.115,'brass',2)
                else:
                    bar(u,0,15,32,-.384,-.201,'copper',4)
                    bar(u,0,10,28,-.254,-.164,'hot',2,'seam')
                    for p in (-1,1):
                        bar(u,p*11,15,6,-.24,-.117,'porcelain',1,'reflect')
                for t in (-1,1):
                    stud((r-12)*s,19*t,3,-.31,-.098,'steel',6)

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
    duct([(1012,59),(1012,230),(1040,270),(1040,360)])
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
    duct([(432,646),(432,768),(368,832),(368,942),(413,987)],.83,True)
    lid(432,702,0,57,'slate')
    lid(368,892,0,73,'shell')
    shoe(432,756,0,True)
    shoe(368,851,0)

    # Each breaker's copper strap crosses a deep mica separator. A stack
    # of mushroom insulators sits above it, bolted through the live pin.
    for x,y,turn,n in ((1012,217,0,4),(364,104,180,2)):
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            length=33*n+19
            bar(58,0,76,length,-.58,-.48,'indigo',6)
            bar(58,0,67,length-7,-.52,-.432,'night',5)
            pipe([(77,-length/2+6,-.354),(77,length/2-6,-.354)],.174,'copper')
            for i in range(n):
                v=(i-(n-1)/2)*33
                bar(45,v,71,13,-.45,-.293,'brass',2)
                bar(52,v,46,19,-.36,-.255,'blued',4)
                for radius,z,finish in ((14,-.229,'oxide' if i==1 else 'lilac'),
                                        (11,-.173,'warm' if i==1 else 'enamel'),
                                        (7,-.14,'brass'),(4,-.116,'dark')):
                    stud(53,v,radius,-.31,z,finish,12,'reflect' if radius==11 else 'trim')
                stud(53,v,2.5,-.17,-.084,'steel',6)
                bar(77,v,11,14,-.351,-.134,'iron',2)
                bar(77,v,7,9,-.185,-.103,'hot',1,'seam')

            # On the long bank the spare copper leaves are parked inside
            # their clips. The short bank carries the two spring returns.
            bar(119,0,49,length-5,-.565,-.399,'dark',5)
            bar(119,0,43,length-9,-.44,-.315,'oxide' if n==2 else 'seat',4)
            bar(120,0,34,length-18,-.35,-.293,'night',3)
            if n==4:
                for i in range(3):
                    a = 109+i*10
                    pipe([(a,-53,-.285),(a,53,-.285)],.118,'conductor' if i!=1 else 'copper')
                    for sign in (-1,1):
                        bar(a,sign*36,9,10,-.27,-.128,'porcelain',2,'reflect')
                bar(119,0,34,13,-.266,-.128,'blued',2)
                for a in (108,130):
                    stud(a,0,3,-.18,-.091,'steel',6)
            else:
                for a in (111,127):
                    pipe([(a,-24,-.24),(a,24,-.24)],.093,'copper')
                    for v in range(-12,13,6):
                        bar(a,v,12,3,-.35,-.129,'steel')
            for t in (-1,1):
                v=t*(length/2-18)
                bar(95,v,16,17,-.44,-.165,'iron',2)
                pipe([(95,v-11,-.229),(95,v+11,-.229)],.13,'brass')
                bar(120,v,31,6,-.315,-.114,'ceramic',1,'reflect')
                stud(133,v,2.6,-.19,-.086,'steel',6)

    # Short transfer blocks bridge the last tongue of solid flooring.
    # Each pipe turns up against the back of a porcelain wall contact.
    for x,y,end in ((364,43,65),(1012,69,89)):
        with k.placed(at=(x/32,-y/32,0)):
            length=end-y
            bar(0,length/2,47,length+4,-.54,.014,'dark',4)
            bar(0,length/2,39,length+1,-.076,.027,'blued',3)
            for s in (-1,1):
                u=8*s
                pipe([(u,-3,.29),(u,6,.29),(u,length-2,.09),(u,length+5,-.35)],
                     .132,'copper' if s>0 else 'conductor')
                bar(u,4,14,9,-.08,.327,'steel',2)
                bar(u,3,11,8,.274,.362,'ceramic',1,'reflect')
                bar(19*s,length-4,9,16,-.062,.078,'iron',2)
                stud(19*s,length-4,2.4,.02,.098,'steel',6)
            bar(0,length-3,32,5,.008,.213,'shell',1)
            bar(0,length-3,11,5,.166,.237,'brass')

    # Short glass bridges at the elbows divide the spans. Their feet
    # straddle the gasket, leaving the copper visible between them.
    for x,y,turn,half in ((403,796,-45,29),(440,147,-45,29),
                          (1019,455,-45,22),(874,420,-45,22),(964,575,0,29)):
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            bar(0,0,2*half,3,-.041,.032,'iron')
            for side in (-1,1):
                u=side*half
                bar(u,0,11,17,-.098,.041,'dark',2)
                bar(u,0,7,12,-.061,.055,'grate',2)
                stud(u,0,2.5,-.035,.069,'steel',6)

    # Flush endings of the two remaining runs. The split coupling at
    # the bore turns down into the receiver, the other carries Manual's
    # three violet sights through the western saddle to its bearing.
    with k.placed(at=(855/32,-439/32,0),turn=-45):
        bar(0,2,43,29,-.519,.023,'blued',5)
        for s in (-1,1):
            bar(9*s,0,12,30,-.382,.052,'iron',3)
            bar(9*s,1,7,23,-.062,.067,'brass',2)
        bar(0,4,42,8,-.081,.089,'shell',2)
        for u in (-15,15):
            stud(u,4,2.7,.04,.109,'steel',6)
    for y in (660,965):
        x=432 if y==660 else 390
        bar(x,y,45,19,-.545,.021,'blued',4)
        for s in (-1,1):
            bar(x+10*s,y,11,17,-.144,.044,'iron',3)
        bar(x,y,5,16,-.061,.048,'pilot',1,'meter')
    for u in (414,433,452):
        bar(u,653,12,4,.075,.194,'indigo',1)
        bar(u,655,7,2,.112,.156,'pilot',0,'meter')
