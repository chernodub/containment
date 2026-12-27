"""Loading shoes, drains, approach steel and the service deck below the cut."""

from kit.shapes import rect


SHOES = [(897,553,90,1),(897,705,90,0),(1101,585,90,1),(1101,669,90,0),
         (292,317,0,0),(522,317,0,1),(283,522,0,1),(524,536,0,0),
         (227,162,0,0),(321,162,0,0),(718,392,0,1),(1159,389,0,0),
         (615,760,0,0),(718,760,0,0)]
DRAINS = [(776,322,76,0),(1078,323,78,0),(685,304,74,-22),
          (1197,257,116,49),(252,96,112,0),(427,175,103,-45),
          (145,574,72,90),(348,729,132,-31),(1170,756,110,43),
          (329,565,87,0),(487,565,87,0),(983,711,138,0),
          (652,429,86,-26),(1266,552,94,38)]


def recesses():
    for x,y,a,_ in SHOES:
        yield rect(1.33,.63,.074).moved(x/32,-y/32,a),.114,.012
    for x,y,w,a in DRAINS:
        yield rect((w-1)/32,14/32,0).moved(x/32,-y/32,a),.106,.013
    for x in (858,998):
        yield rect(40/32,130/32,0).moved(x/32,-448/32),.072,.009
    for x in (93,1419):
        for y in (270,352):
            yield rect(123/32,30/32,0).moved(x/32,-y/32),.087,.01


def build(k):
    def p(x,y,z):
        return x/32,-y/32,z/32

    def stock(f,x,y,z,w,d,h,b=0,group='static'):
        size=rect(w/32,d/32,0)
        if b:
            k.plate(size,h/32,at=p(x,y,z),finish=f,group=group,edge=b/32)
        else:
            # Square stock needs no extra samples along the long wear edge.
            k.sweep(size,[p(x,y,z),p(x,y,z+h)],up=(0,1,0),chamfer=0,finish=f,group=group)

    def skin(f,x,y,w,d,top):
        stock(f,x,y,-4.2,w,d,top+4.2,.26)

    # Each chock or kingpin has one block of wear steel around it. The
    # receiver is empty, with both dogs still down in the slide.
    for x,y,angle,engaged in SHOES:
        with k.placed(at=p(x,y,0),turn=angle):
            k.plate(rect(1.37,.68,.092),.143,at=(0,0,-.132),edge=.012,
                    holes=[rect(.865,.355,.085)],finish='iron')
            # Pinned sides stop the locking shoe lifting under tension.
            skin('pad',0,0,33,15,-2.36)
            skin('tread',6,0,7,9,-1.59)
            skin('iron',6,0,3,9,-.92)
            for s in (-1,1):
                skin('dark',s*17,0,3.8,14,.68)
            if engaged:
                skin('seal',0,0,15,12,.06)
                skin('steel',0,0,8,7,.52)
            else:
                skin('slate',-7,0,5,13,-.54)

    # Longitudinal beds register the lowered transfer shoes. Grooved middle
    # pads and the scuppers meet the sill, leaving the central seal visible.
    for s in (-1,1):
        x=928+s*70
        skin('dark',x,448,40,130,-1.62)
        for j in range(3):
            y=405+j*43
            skin('slate' if j!=1 else 'tread',x,y,38,41,-.49)
            for d in (-1,1):
                skin('steel' if j==0 else 'iron',x+d*13,y-14,6,7,.75)
                skin('dark',x+d*13,y-14,3,3,1.11)
            for dx in (-13,13):
                skin('iron',x+dx,y,3,36,.37)
            for dy in (-13,-4,5,14):
                skin('dark',x,y+dy,17,3,-.08)
        skin('iron',928+30*s,415,6,70,.49)
        skin('dark',928+30*s,415,2,68,.86)
    for x,y,w,a in DRAINS:
        with k.placed(at=p(x,y,0),turn=a):
            skin('pad',0,0,w,14,-2.05)
            for s in (-1,1):
                skin('iron',0,s*7,w+3,2.6,.37)
            for j in range(3,w-1,6):
                stock('slate' if j%5 else 'iron',j-w/2,0,-2.56,2.95,12.8,2.29,.34)
            for s in (-1,1):
                skin('dark',s*(w*.5-.8),0,3,11.3,.52)

    # Short replaceable wheel plates in the two pressure doors.
    for x in (93,1419):
        for s in (-1,1):
            y=311+s*41
            skin('dark',x,y,123,30,-1.91)
            for j in (-1,0,1):
                xx=x+j*41
                skin('slate',xx,y,39,28,-.48)
                for dx in (-12,-4,4,12):
                    skin('iron',xx+dx,y,4,22,.39)

    # A continuous ribbed inner hull below the cut. The cabling and
    # windlass are outboard of the coaming, beyond the playable deck.
    def back(f,x,y,z,w,d,h,b=0):
        stock(f,x,y,z,w,d,h,b,'outboard')
    back('under',768,500,-75,2080,1540,19)
    for x,y,w,d in [(20,62,165,251),(24,649,163,440),(302,893,464,48),
                    (537,74,158,138),(668,158,127,178),(1180,85,110,136),
                    (1484,104,121,161),(1463,677,76,478)]:
        back('rib',x,y,-61,w,d,31)
        back('under',x,y,-38,w-12,d-16,13)
        for a in (-1,1):
            back('hull',x+a*(w*.5-7),y,-35,7,d-13,24)
    # Drive trunks under the cutaway on the return side. Each line is
    # gripped by the shoes at both ends and led up into the lock.
    for x,y,length,angle in [(58,554,261,90),(135,757,305,-54),
                            (480,111,203,-37),(655,244,154,-24),
                            (1231,110,190,49),(1434,735,367,62)]:
        with k.placed(at=p(x,y,0),turn=angle):
            back('under',0,0,-59,length,78,46)
            for n in range(3):
                k.drum((8-n)/32,length/32,n=8,turn=(0,90,0),
                       at=p(0,-21+n*19,-10),finish=('hull','dark','rib')[n],group='outboard')
            for u in (-length/2+9,0,length/2-9):
                back('rib',u,0,-27,15,71,35,2)
                back('hull',u,0,1,6,63,10)

    # The west cable drum feeds the emergency return. Spliced into the
    # outer web, the windlass sits below the walking side of the coaming.
    back('slate',57,543,-19,68,95,24,3)
    back('dark',57,543,1,55,78,8,2)
    for y in (510,576):
        back('rib',56,y,4,50,12,25,2)
        back('iron',56,y,23,26,13,9,2)
    def roller(y,r,d,f):
        k.drum(r/32,d/32,n=16,turn=(90,0,0),at=p(56,y,21),
               group='outboard',finish=f)
    roller(543,7,78,'iron')
    roller(543,14,54,'pad')
    for y in (517,569):
        roller(y,19,4,'slate')
    for y in range(522,567,5):
        roller(y,15,3.8,'seal')
    back('marine',60,490,-12,43,32,31,3)
    back('hull',60,490,14,35,22,10,2)
    back('iron',60,490,21,24,9,6)
    back('rib',58,455,-13,56,35,28,2)
    back('slate',62,455,9,44,26,12,2)
    back('dark',72,455,17,14,24,8)
    back('signal',77,455,22,5,16,5)
    for y in (522,556):
        back('dark',90,y,7,21,30,16,2)
        back('halogen',98,y,17,6,20,5)
        back('iron',87,y,20,15,33,6,1)
    k.hose([p(*v) for v in [(54,550,34),(68,551,36),(79,541,23),(85,530,13)]],
           radius=.069,n=7,ends=False,finish='brass',group='outboard')

    # The east windlass sits one level lower. Its two hawsers wind in
    # opposite directions. The loaded end disappears under the torn fairlead.
    back('rib',1539,577,-63,162,362,26,4)
    back('under',1543,579,-42,122,321,11,3)
    for x in (1499,1577):
        back('hull',x,566,-40,24,370,23)
        back('iron',x,563,-22,7,358,5.5)
    for y in (433,522,617,706):
        back('rib',1540,y,-42,122,15,37,2)
        back('slate',1540,y,-10,49,12,10,3)
        back('dark',1540,y,-2,31,9,6,2)
    for y,lead in ((477,-1),(661,1)):
        k.drum(22/32,74/32,flange=4/32,flange_width=5/32,turn=(90,0,0),
               group='outboard',finish='dark',at=p(1540,y,-10),n=18)
        for i in range(-4,5):
            k.drum(23.5/32,5.45/32,n=14,at=p(1540,y+6.6*i,-10),
                   turn=(90,0,0),finish='iron' if lead < 0 else 'seal',group='outboard')
        # A sheave turns the tail down into the hold. Mount it between
        # two cheeks, with a bright hub visible below the edge of the deck.
        guide = y+lead*24
        back('rib',1470,guide,-62,86,52,21,3)
        back('pad',1458,guide,-46,53,39,9,3)
        for side in (-1,1):
            back('marine',1460,guide+side*12,-42,33,7,43,3)
            k.drum(5/32,8/32,turn=(90,0,0),n=10,
                   at=p(1460,guide+side*14,-12),finish='steel',group='outboard')
        k.drum(12/32,20/32,flange=2/32,flange_width=4/32,turn=(90,0,0),
               group='outboard',finish='saffron',at=p(1460,guide,-12),n=14)
        k.hose([p(1535,y,10),p(1512,y+lead*6,9),p(1480,guide,5),
                p(1460,guide,2),p(1450,guide,-2),p(1446,guide,-12),
                p(1446,guide,-43)],radius=.095,n=8,
               ends=False,finish='dark',group='outboard')
    back('marine',1540,569,-32,58,87,42,5)
    back('hull',1540,573,5,45,63,9,2)
    for y in (551,566,581,596):
        back('iron',1540,y,11,38,5,6)
    for y in (403,740):
        back('hull',1553,y,-52,180,28,47)
        for x in (1484,1622):
            back('dark',x,y,-10,19,44,18,3)
            back('seal',x,y,4,11,29,6)
