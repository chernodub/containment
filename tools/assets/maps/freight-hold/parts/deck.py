"""Loading apron, removable bridge and freight transfer gear. Z=0 is the traffic plane."""

import numpy as np
from kit import surface
from kit.shapes import box_tube, circle, outline, rect

# The intake continues into the lock behind the marine.
RIM = [(32,364),(128,364),(128,160),(176,112),(176,40),(1152,40),(1296,184),
       (1296,812),(1160,948),(982,948),(982,1150),(746,1150),(746,948),
       (718,920),(344,920),(128,704),(128,588),(32,588)]
FEEDS = [(156,236,90),(716,68,0),(1268,620,90),(496,892,0)]
FEET = [(176,40,198,72),(816,536,256,212),(448,284,152,112),
        (448,556,152,158),(804,240,220,82)]
# The pairs along the open street are the empty parking shoes for another load.
LASH = [(416,330,0),(416,678,0),(630,330,0),(630,678,0),(815,364,90),
        (1011,364,90),(779,554,0),(779,727,0),(1110,554,0),(1110,727,0),
        (817,859,90),(765,859,90),(221,149,90),(344,149,90),(207,299,90),
        (347,299,90),(207,648,90),(347,648,90),(498,97,90),(620,97,90),
        (457,784,90),(587,784,90),(950,156,90),(1090,156,90)]


def _contact(p):
    x, y = p[:,0]*32, -p[:,1]*32
    d = np.minimum.reduce([np.maximum(abs(x-a-w/2)-w/2,abs(y-b-h/2)-h/2)
                           for a,b,w,h in FEET])
    return np.clip((37-d)/37,0,1)**2


def _edge(p):
    x, y = p[:,0]*32, -p[:,1]*32
    d = np.minimum.reduce([y-40,1296-x,948-y+np.maximum(0,121-abs(x-864)),
                           x-128+np.maximum(0,112-abs(y-476)),
                           (x-y+576)*.71,(2108-x-y)*.71,(1112-x+y)*.71])
    return np.clip(1-d/94,0,1)**1.62


def _spill(p):
    # The throw of the angled sodium hoods, beyond their hot cores.
    x,y = p[:,0]*32, -p[:,1]*32
    def beam(a,b,u,v,half):
        length = np.hypot(u,v)
        t = ((x-a)*u+(y-b)*v)/length**2
        d = abs((x-a)*v-(y-b)*u)/length
        f = np.clip(.46+t,.36,1.27)
        return np.maximum(0,1-((t-.53)/.62)**2-(d/half/f)**2)**1.5
    return np.maximum.reduce([beam(131,337,241,141,132),beam(910,289,-216,257,156),
                              beam(429,29,79,238,153),beam(1089,40,128,265,154),
                              beam(988,988,-194,-154,116),beam(1291,769,-145,-99,135)])


def _grit(p):
    x,y = p[:,0]*32,-p[:,1]*32
    d = np.minimum.reduce([np.maximum(abs(x-a),abs(y-b)) for a,b,_ in LASH+FEEDS])
    return np.clip(1-(d-9)/25,0,1)*surface.noise(p,2,18)


def _tyres(deck):
    # The unladen tug came round the end of the load and braked to hitch
    # onto it. Only refine the two narrow bands which carry rubber.
    x, y = 1060+.514*32, 281+120
    gauge = .992*32
    path = [((x+r*np.sin(a))/32, -(y-r*np.cos(a))/32, 0)
            for r in (120-gauge, 120+gauge) for a in np.linspace(0, np.pi/2, 20)]
    surface.subdivide(deck, .109, near=path, radius=.43, above=-.001)

    def transfer(p):
        u, v = p[:,0]*32-x, p[:,1]*32+y
        r = np.hypot(u, v)
        d = np.abs(np.abs(r-120)-gauge)
        rubber = np.clip((7.1-d)/3.2, 0, 1)
        bend = np.clip((v-4)/94, 0, 1) * np.clip((u+2)/12, 0, 1)
        load = np.where(r < 120, .82, 1)
        return rubber*bend*load*(.23+surface.noise(p, 3.2, 14))

    surface.tint(deck, 0x120E17, transfer, .59)


def _flat(k, mat, x, y, w, d, z=.012, bevel=0):
    return k.sweep(box_tube(d,.12+z,0),[(x-w/2,y,(z-.12)/2),(x+w/2,y,(z-.12)/2)],
                   chamfer=bevel,finish=mat)


def build(k):
    holes = [rect(4.75,5,0,524/32,-476/32),rect(1.97,8.48,.085,924/32,-960/32)]
    for x,y,a in FEEDS:
        w,d = (1.38,1.96) if a else (1.96,1.38)
        holes.append(rect(w,d,.092,x/32,-y/32))
        with k.placed(at=(x/32,-y/32,0),turn=a):
            _throat(k)
            for s in (-1,1):
                _flat(k,'mill',s*1.14,0,.26,1.26)
                for i in (-1,0,1):
                    _flat(k,'iron',s*1.14,.28*i,.151,.12,.021)

    for x,y,a in LASH:
        holes.append(circle(.264,x/32,-y/32,n=10))
        with k.placed(at=(x/32,-y/32,0),turn=a):
            _well(k)

    # Rollers for the incoming settlement chassis and the two transverse
    # banks for changing direction at the turntable end of the street.
    with k.placed(at=(924/32,-960/32,0)):
        _rollers(k)
    for x,y,turn in [(152,436,90),(152,516,90),(715,339,0),(1178,688,0),
                     (471,147,90),(555,147,90)]:
        holes.append(rect(2.07,1.03,0,x/32,-y/32) if turn else rect(1.03,2.07,0,x/32,-y/32))
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            _transfer(k)
    deck = k.plate([(x/32,-y/32) for x,y in RIM],.29,holes=holes,
                   at=(0,0,-.29),r=0,edge=.013,wear=.71,finish='deck',group='apron')
    surface.subdivide(deck,.51,above=-.001)
    surface.tint(deck,0x24323D,lambda p: surface.noise(p,.72,3),.54)
    surface.tint(deck,0xA98C69,lambda p: surface.noise(p,.31,28)**2,.48)
    surface.tint(deck,0xF39436,_spill,.74)
    surface.tint(deck,0x443630,_grit,.93)
    _tyres(deck)
    surface.tint(deck,0x192539,_edge,.71)
    surface.tint(deck,0x0C1726,_contact,.93)
    surface.tint(deck,0x172636,lambda p: -p[:,2]/.043,.88)

    with k.placed(at=(524/32,-476/32,0)):
        _liner(k)
    _repairs(k)


def _drum(k,radius,length,n,**kwargs):
    # No extra chamfer rings inside the bearing or below the deck line.
    h = length/2
    k.lathe([(0,-h),(radius,-h),(radius,h),(0,h)],sides=n,r=0,**kwargs)


def _well(k):
    # Cut the sheet right through. A captive cross-pin seats below the lip.
    _drum(k,.30,.18,n=10,at=(0,0,-.205),finish='pad')
    k.plate(circle(.373,n=10),.112,holes=[circle(.235,n=10)],
            at=(0,0,-.101),edge=.012,wear=1,finish='iron')
    _drum(k,.069,.574,n=8,turn=(0,90,0),at=(0,0,-.071),finish='steel')
    for s in (-1,1):
        _flat(k,'copper',s*.239,0,.107,.166,.021)


def _transfer(k):
    k.plate(rect(1.12,2.16,0),.16,at=(0,0,-.37),finish='rubber')
    for s in (-1,1):
        k.plate(rect(.164,2.16,0),.27,at=(s*.471,0,-.262),finish='iron')
        _flat(k,'patina',0,s*.967,.839,.187,.014)
        _flat(k,'steel',0,s*.908,.58,.057,.021)
    for i in range(-2,3):
        _drum(k,.149,.86,n=10,turn=(0,90,0),at=(0,i*.352,-.148),
               finish='steel' if i in (-1,0,2) else 'iron')


def _repairs(k):
    # Wheel-bearing plates are keyed into the old threshold. Only the ends
    # of the paired joining dogs and the anti-slip rebates break the surface.
    def bed(x,y,w,d,mat):
        a,b = w/2,d/2
        p = k.plate(outline([(-a+.19,-b),(a-.19,-b),(a,-b+.19),(a,b-.19),
                    (a-.19,b),(-a+.19,b),(-a,b-.19),(-a,-b+.19)],0),
                    .134,at=(x,y,-.124),edge=.009,finish=mat,wear=.91,group='beds')
        surface.subdivide(p,.29,above=.004)
        surface.tint(p,0x252A2D,lambda v: surface.noise(v,1.58,37),.68)
        surface.tint(p,0x121C29,_contact,.84)
        for s in (-1,1):
            for t in (-1,1):
                _drum(k,.068,.095,n=6,at=(x+s*(a-.19),y+t*(b-.18),-.027),finish='steel')
    with k.placed(at=(1,-476/32,0)):
        for y,mat in ((-1.81,'mill'),(0,'patina'),(1.81,'mill')):
            bed(1.3,y,2.54,1.795,mat)
            for i in range(5):
                _flat(k,'iron',.31,y+(i-2)*.23,.346,.081,.021)
            for s in (-1,1):
                _flat(k,'dark',2.13,y+s*.47,.39,.093,.021)
        for s in (-1,1):
            _flat(k,'steel',1.33,s*.9,1.47,.077,.021)
    # Bearing strips. Captive keys on the accessible sides of the lift.
    for x,y,a,w in [(944,765,0,7.66),(944,519,0,7.66),(799,642,90,5.21),
                    (1089,642,90,5.21),(277,119,0,5.66),(914,333,0,6.65)]:
        with k.placed(at=(x/32,-y/32,0),turn=a):
            d = .66 if y in (119,333) else .91
            bed(0,0,w,d,'mill')
            for s in (-1,1):
                _flat(k,'iron',s*w*.235,0,w*.39,.091,.021)
                if d>.7 and (a or y<600):
                    for t in (-1,1):
                        _flat(k,'dark',s*(w*.5-.62),t*.206,.442,.152,.016)
                        _flat(k,'copper',s*(w*.5-.638),t*.206,.223,.118,.021)


def _liner(k):
    # This is the traversable remnant of the container's own floor. Slots
    # match the broken roof extrusions. Empty packing nests flank the walk.
    k.sweep(box_tube(5.04,.25,0),[(-2.39,0,-.205),(2.39,0,-.205)],chamfer=0,finish='rubber')
    for j in range(5):
        h = (j-2)*.992
        bed = k.plate(rect(4.73,.98,0),.126,at=(0,h,-.154),finish='liner' if j!=3 else 'mill',group='beds')
        surface.subdivide(bed,.26,above=-.035)
        surface.tint(bed,0x243849,_contact,.94)
        surface.tint(bed,0x595342,lambda p: surface.noise(p,1.63,42),.63)
    for s in (-1,1):
        # The eastern cheeks were unpinned and withdrawn through both rails.
        # The western hooks still have their full-length sliding ways.
        length = 5 if s<0 else 1.196
        for t in ((0,) if s<0 else (-1,1)):
            y = t*1.902
            _flat(k,'iron',s*1.73,y,.224,length,-.011)
            _flat(k,'steel',s*1.73,y,.069,length-.09,.004)
            _flat(k,'patina',s*.88,y,.095,length,-.014)
        # Recessed sockets face a twin gouge out through the cut broadside.
        _flat(k,'dark',-.477,s*.78,.883,.431,-.009)
        for t in (-1,1):
            _flat(k,'copper',-.515,s*.78+t*.175,.68,.069,.004)
            _drum(k,.052,.059,n=8,at=(-.747,s*.78+t*.17,-.015),finish='steel')
        _flat(k,'iron',-.777,s*.78,.097,.287,.013)
        for t in (-1,1):
            _flat(k,'dark',s*1.73,t*2.15,.297,.67,.013)
            _flat(k,'copper',s*1.73,t*2.22,.136,.342,.021)
            _flat(k,'rubber',s*.43,t*2.13,.53,.436,-.012)
            _flat(k,'steel',s*.43,t*2.27,.438,.116,.001)
            for y in (1.73,2.12):
                _flat(k,'steel',s*.88,t*y,.173,.129,.001)


def _throat(k):
    k.plate(rect(2.07,1.48),.17,at=(0,0,-.42),finish='pad')
    for s in (-1,1):
        k.plate(rect(1.92,.17,.033),.282,at=(0,s*.60,-.312),finish='slate')
        k.plate(rect(.291,1.14,.026),.27,at=(s*.838,0,-.3),finish='iron')
        k.plate(rect(.118,.84,.026),.207,at=(s*.702,0,-.31),finish='ember')
        for x in (-.48,0,.48):
            k.plate(rect(.316,.069),.114,at=(x,s*.519,-.189),finish='ember')
    for x in (-.47,-.155,.155,.47):
        _drum(k,.061,1.13,turn=(90,0,0),n=8,at=(x,0,-.135),finish='dark')


def _rollers(k):
    k.plate(rect(2.12,8.59),.221,at=(0,0,-.54),finish='pad')
    for s in (-1,1):
        k.plate(rect(.095,8.49),.387,at=(s*.95,0,-.38),finish='iron')
        k.plate(rect(.154,8.39),.325,at=(s*.827,0,-.39),finish='slate')
        # Seat the rounded ends beneath the apron at both rail corners.
        k.plate(rect(1.884,.30,.04),.352,at=(0,s*4.137,-.37),finish='hull')
    # A recessed toe guard fills the gaps between roller crowns. The lips
    # tuck under the two side rails and into both end stops.
    k.plate(rect(1.59,8.05),.087,at=(0,0,-.135),finish='dark',edge=.008)
    for n in range(18):
        y = (n-8.5)*.443
        _drum(k,.162,1.63,n=12,turn=(0,90,0),at=(0,y,-.149),finish='steel' if n%4 else 'iron')
        for s in (-1,1):
            _drum(k,.174,.135,n=10,turn=(0,90,0),at=(s*.714,y,-.167),finish='dark')

    for s in (-1,1):
        for i in range(-2,3):
            y = i*1.59
            _flat(k,'mill',s*1.148,y,.396,1.56,.012,.012)
            _flat(k,'copper',s*.875,y,.104,.68,.018)
            for t in (-1,1):
                _drum(k,.079,.065,n=6,at=(s*1.147,y+t*.48,-.012),finish='iron')
