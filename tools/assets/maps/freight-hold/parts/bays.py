"""Stepped stowage beyond the coaming. Longitudinals carry the loaded shelves."""

from math import atan2, degrees, hypot
from kit import surface
from kit.shapes import box_tube, round_bar


def _stock(k, mat, x, y, z, w, d, h):
    # Straight lengths and pressed ribs have square ends, even in shadow.
    return k.sweep(box_tube(d,h,0), [(x-w/2,y,z),(x+w/2,y,z)], chamfer=0,
                   finish=mat, group='stowage')


def _rod(k, mat, a, b, r):
    k.sweep(round_bar(r,n=8), [a,b], chamfer=0, finish=mat, group='stowage')


def _bin(k, w, d, h, color, doors):
    b = lambda *a: _stock(k,*a)
    b('hull',0,0,h*.5,w-.08,d-.08,h)
    f = -d/2
    for s in (-1,1):
        b('iron',0,0,h*(s+1)/2,w,.15+d,.128)
        b(color,s*(w/2-.113),0,h*.5,.252,d+.232,h+.177)
        b('dark',s*(w/2-.113),f+.072,h+.085,.117,.204,.062)
    b(color,0,0,h+.053,w-.29,d-.16,.112)
    count = round(w/.42)
    for i in range(count):
        x = w*((i+.5)/count-.5)
        b(color,x,0,h+.112,.176,d-.25,.104)
        if not doors:
            b(color,x,f+.006,h/2,.207,.19,h-.14)
    if doors:
        for s in (-1,1):
            b(color,s*w*.231,f,h/2,w*.45,.156,h-.21)
            for x in (.12,.34):
                b('dark',s*w*x,f-.08,h*.51,.226,.083,h-.44)
                _rod(k,'iron',(s*w*x,f-.148,.12),(s*w*x,f-.148,h-.12),.054)
                for z in (.23,h-.23):
                    b('copper',s*w*x,f-.138,z,.196,.153,.104)
            b('steel',s*w*.198,f-.187,h*.429,w*.208,.081,.088)
    else:
        for s in (-1,1):
            b(color,s*(w/2-.051),0,h/2,.096,d-.22,h-.22)
        for t in (.26,.747):
            b('iron',0,f-.075,h*t,w-.16,.072,.097)


def _bundles(k, w, d):
    # Steel-staved timber cases below several rolls of weather cloth.
    b = lambda *a: _stock(k,*a)
    for i in range(2):
        x = (i-.5)*w/2
        b('patina',x,0,.43,w*.492,d,.92)
        for t in (-1,0,1):
            b('wood',x,-d*.51,.43+t*.238,w*.462,.133,.212)
        for t in (-1,1):
            b('iron',x+t*w*.144,-d*.5-.087,.453,.108,.073,.885)
            b('wood',x,t*(d/2-.099),.925,w*.486,.192,.116)
    for i in range(4 if d>1 else 1):
        y = (i-1.5)*(d-.18)/4 if d>1 else 0
        _rod(k,'canvas' if i in (0,3) else 'reed',(-w*.474,y,1.235),(w*.474,y,1.235),.283)
    for s in (-1,1):
        x = s*w*.207
        b('patina',x,-d/2-.092,.69,.15,.103,1.423)
        k.sweep(box_tube(.162,.091,0),[(x,-d/2-.092,1.34),(x,-d/2+.189,1.515),
                (x,d/2-.176,1.515),(x,d/2,1.29),(x,d/2,.08)],
                chamfer=0,finish='sling',group='stowage')
        b('brass',x,-d/2-.153,.748,.25,.096,.219)


def _frame(k, x, d, h):
    b = lambda *a: _stock(k,*a)
    b('hull',x,d/2,h/2,.34,d+.46,h)
    for y in (-.17,d+.19):
        b('iron',x,y,h/2,.532,.245,h+.137)
        b('slate',x,y,.218,.647,.383,.53)
    b('dark',x,d/2,h,.553,d+.68,.227)
    b('patina',x,.031,h+.119,.473,.64,.102)


def _rack(k, span, count, variation=0):
    """Origin on front sill at the lower hold floor, looking north."""
    pitch = span/count
    b = lambda *a: _stock(k,*a)
    b('hull',0,1.44,.056,span+.27,3.55,.29)
    b('iron',0,-.298,.162,span+.29,.178,.225)
    b('hull',0,3.21,1.8,span+.25,.372,3.65)
    for n in range(count+1):
        _frame(k,-span/2+pitch*n,2.95,3.44)
    for n in range(count):
        x = -span/2+pitch*(n+.5)
        kind = (n+variation)%4
        top = 1.77 if kind==1 else 2.08
        with k.placed(at=(x,1.366,.152)):
            _bin(k,pitch-.56,2.59,top-.369,('blue','slate','marine','red')[kind],True)
        b('dark',x,1.43,top,pitch-.22,3.39,.186)
        if kind==3:
            # Partial stack of nested, strapped roof joists.
            for j in range(5):
                y = .382+j*.48
                b('patina',x,y,top+.184,pitch-.784,.42,.297)
                b('wood',x,y,top+.37,pitch-.713,.387,.149)
            for s in (-1,1):
                u = x+s*pitch*.271
                b('iron',u,1.307,top+.462,.127,2.432,.089)
                b('iron',u,.138,top+.268,.127,.106,.483)
                b('copper',u,.238,top+.517,.207,.275,.081)
            continue
        with k.placed(at=(x,1.395,top+.035)):
            if kind==1:
                _bundles(k,pitch-.626,2.453)
            else:
                _bin(k,pitch-.578,2.61,1.237,'blue' if kind else 'marine',False)


def build(k):
    with k.collect() as pieces:
        # The next row sits half a deck below this one, between the webs.
        for a,b,n,variant in [((1329,149),(1329,837),5,1), ((1305,861),(1173,993),1,0),
                              ((1148,1003),(990,1003),1,1), ((713,981),(343,981),3,3),
                              ((312,965),(91,744),2,1), ((69,718),(69,617),1,0)]:
            x,y = a
            u,v = b
            with k.placed(at=((x+u)/64,-(y+v)/64,-3.56),turn=degrees(atan2(y-v,u-x))):
                _rack(k,hypot(u-x,v-y)/32,n,variant)
        # A stack across the head of the port chute and the school packing.
        with k.placed(at=(.65,-1.73,-2.19)):
            _rack(k,8.52,2,2)
        with k.placed(at=(-.2,-5.42,-1.23)):
            _rack(k,4.22,1,1)
        with k.placed(at=(2.18,-7.97,-3.03),turn=90):
            _rack(k,3.57,1,2)
        for x,y,z,w,d in [(.65,-.28,-2.19,8.52,3.54),(-.2,-3.96,-1.23,4.22,3.57),
                          (.72,-7.97,-3.03,3.43,3.57)]:
            _stock(k,'hull',x,y,(z-3.68)/2,w,d,3.73+z)
        # A pump jack behind the port chute.
        for x in (2.42,3.13):
            _stock(k,'dark',x,-3.85,-1.46,.67,3.78,4.32)
            _rod(k,'iron',(x,-3.85,.56),(x,-3.85,2.34),.309)
            for z in (.81,1.93):
                _rod(k,'copper',(x,-3.85,z),(x,-3.85,z+.138),.361)
        _stock(k,'blue',2.782,-3.85,2.312,1.61,.812,.325)
        _stock(k,'dark',2.782,-4.245,2.29,1.19,.132,.24)
        _stock(k,'sodium',2.782,-4.337,2.289,.838,.103,.119)
        # Lower plating closes the transfer voids between the mitred runs.
        for x,y,w,d in ((1.862,-15,11.44,42),(42,-15,12,42),
                        (21.5,-32,29.03,13),(21.5,-.4,29.23,3.54)):
            _stock(k,'rubber',x,y,-3.714 if w<20 else -3.733,w,d,.466)
        # Repeated ship frames behind the outer row. Carry the upper stringer
        # through the chamfer behind the two lamps on the starboard corner.
        for x in (44.82,46.56):
            _stock(k,'hull',x,-14,-2.116,.476,28.32,2.93)
            _stock(k,'iron',x,-14,-.663,.61,28.32,.161)
        for i in range(6):
            y = -1.02-4.81*i
            _stock(k,'slate',45.47,y,-1.784,3.11,.43,3.54)
            _stock(k,'dark',45.47,y,-.017,3.19,.67,.202)
        with k.placed(at=(39.234,-2.584,-3.54),turn=-45):
            _rack(k,6.51,2,0)
        # Sealed drum bay between the two diagonal lamp trusses.
        with k.placed(at=(38.569,-3.145,.431),turn=-45):
            _bin(k,2.818,.471,3.53,'blue',True)
        # Cargo doors and a tied timber stack recessed between the lamp posts.
        for x,w,kind in [(10.8,5.91,0),(16.8,4.39,1)]:
            with k.placed(at=(5.5+x,-.79,.435)):
                _bin(k,w,.486,1.717,'blue' if not kind else 'red',True)
                _stock(k,'slate',0,0,1.81,w+.29,.623,.18)
                with k.placed(at=(0,0,1.882)):
                    if kind:
                        _bin(k,w,.475,1.54,'slate',False)
                    else:
                        _bundles(k,w,.55)
        # The vertical cylinders drive a crosshead above two short rails.
        for x in (2.43,3.131):
            _stock(k,'blue',x,-3.931,.726,.481,3.435,.127)
            _stock(k,'iron',x,-4.756,.789,.201,1.231,.082)
            _stock(k,'copper',x,-5.216,.867,.324,.236,.127)
        # Hydraulic lines enter the cheek of the pump jack.
        for y in (4.72,5.16):
            _rod(k,'copper' if y<5 else 'iron',(1.7,-y,.36),(3.1,-y,.36),.171)
    # Bay-to-bay occlusion is baked into the lower cargo, including Low.
    for p in pieces:
        if p.finish not in ('sodium','garnet'):
            surface.tint(p,0x0B1825,lambda q: (.48-q[:,2])*.27,.78)
