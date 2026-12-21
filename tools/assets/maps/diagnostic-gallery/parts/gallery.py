"""Stepped inspection floor and its pressure jacket. Coordinates in plan units."""
from math import atan2, degrees, hypot, sqrt, cos, sin, radians
import numpy as np
from kit import surface
from kit.shapes import Face, Shape, circle, rect

# The two lock spans are open in the wall jacket. The apron, test bed,
# instrument court and pump return each have their own run of plates.
WALL = [(24,414),(160,414),(160,326),(414,326),(414,186),(494,106),
        (680,106),(680,42),(940,42),(940,106),(1048,106),(1176,234),
        (1176,494),(1236,554),(1236,758),(1044,950),(780,950),
        (700,870),(624,870),(624,986),(306,986),(164,844),(164,620),(24,620)]

PLATES = [
    [(24,414),(160,414),(160,326),(414,326),(414,448),(24,448)],
    [(24,448),(150,448),(150,580),(24,580)],
    [(150,448),(282,448),(282,580),(150,580)],
    [(282,448),(414,448),(458,492),(458,580),(282,580)],
    [(24,580),(294,580),(294,740),(164,740),(164,620),(24,620)],
    [(414,186),(494,106),(680,106),(680,260),(414,260)],
    [(680,42),(940,42),(940,220),(680,220)],
    [(940,106),(1048,106),(1176,234),(1176,322),(976,322),(940,286)],
    [(680,220),(940,220),(940,286),(976,322),(976,358),(530,358),
     (530,300),(570,260),(680,260)],
    [(414,260),(570,260),(530,300),(530,526),(458,526),(458,492),(414,448)],
    [(530,358),(976,358),(976,502),(530,502)],
    [(530,502),(976,502),(976,624),(682,624),(624,566),(530,566)],
    [(976,322),(1176,322),(1176,494),(1236,554),(1236,624),(976,624)],
    [(294,580),(458,580),(458,526),(530,526),(530,566),(624,566),(682,624),
     (682,796),(294,796)],
    [(682,624),(976,624),(976,796),(682,796)],
    [(976,624),(1236,624),(1236,758),(1138,856),(976,856)],
    [(164,740),(294,740),(294,796),(460,796),(460,986),(306,986),(164,844)],
    [(460,796),(624,796),(624,986),(460,986)],
    [(624,796),(976,796),(976,856),(1138,856),(1044,950),(780,950),(700,870),(624,870)],
]
COLORS = [0x45535E,0x9CABA9,0xA1B2AF,0x91A59F,0x3E626A,
          0x427876,0xA1B4AD,0x417574,0x778987,0x4D6B70,0xA6B6A9,
          0x879995,0x3E676D,0x7D8989,0x657980,0x54737C,0x42545B,0x536869,0x405963]


def contact(v):
    x, y = v[:, 0]*32, -v[:, 1]*32
    def box(a, b, w, d, fall):
        return np.maximum(0, 1-np.hypot(np.maximum(abs(x-a)-w, 0), np.maximum(abs(y-b)-d, 0))/fall)**1.5
    shadows = [box(287,370,127,44,43), box(747,430,177,40,28), box(479,714,83,40,47)]
    for (a,b), (c,d) in zip(WALL, WALL[1:]+WALL[:1]):
        t = np.clip(((x-a)*(c-a)+(y-b)*(d-b))/((c-a)**2+(d-b)**2), 0, 1)
        shadows.append(np.maximum(0, 1-np.hypot(x-a-t*(c-a), y-b-t*(d-b))/52)**1.65)
    return np.maximum.reduce(shadows)


# Cut real inspection wells into the carrier plates. The straight parts
# of the two circuits can be read through replaceable load-bearing lenses.
WINDOWS = {
    11: [(716,553,84,34,90)],
    13: [(644,676,61,32,45)],
    12: [(1036,512,102,34,-45), (1178,552,48,32,45)],
}


def inspection(k, x, y, length, width, angle):
    w, d = length/32, width/32
    with k.placed(at=(x/32,-y/32,0), turn=angle):
        for lip, inset, h, finish in ((.085,.068,.011,'steel'),(.016,.11,.024,'rubber')):
            k.plate(rect(w+2*lip,d+2*lip,.112), .22+h,
                    holes=[rect(w-2*inset,d-2*inset,.082)], edge=.009,
                    at=(0,0,-.22), finish=finish)
        k.plate(rect(w-.16,d-.16,.075), .063, at=(0,0,-.058),
                finish='glass', group='inspection', edge=.008)
        for dx, width in ((-.23,.113),(-.035,.035)):
            k.plate([(dx-.18,-d*.5+.132),(dx-.18+width,-d*.5+.132),
                     (dx+.18+width,d*.5-.132),(dx+.18,d*.5-.132)],.022,
                    r=0, edge=0, at=(0,0,-.007), finish='glint', group='polish')
        k.plate(rect(w,d,.08), .127, at=(0,0,-.462), finish='night')
        for s in (-1,1):
            t = s*(w*.5-.36)
            k.plate(rect(.13,d,0), .188, at=(t,0,-.376), finish='slate', edge=0)
            for u in (-1,1):
                k.drum(.111,.134,n=10,at=(t,u*5/32,-.211),
                       turn=(0,90,0),finish='brass' if s==1 else 'iron')
            k.plate(rect(.36,.044,.018), .066, at=(s*(w*.5-.41),d*.5-.146,-.194),
                    finish='sleeper')
            k.plate(rect(.093,d-.12,0), .076, at=(s*(w*.5-.055),0,-.041),
                    finish='steel', edge=0)
    a = radians(angle)
    return [(x/32+u*cos(a)-v*sin(a), -y/32+u*sin(a)+v*cos(a))
            for u,v in rect(w,d,0).corners]


def services(k):
    # Narrow fitted covers are interrupted only at the four lenses.
    # Return and discharge share the same sealed trench at each bend.
    def cover(points):
        path = [(x/32,-y/32,-.044) for x,y in points]
        k.sweep(rect(.765,.105,0), path, bend=.55, finish='tread')
        k.sweep(rect(.64,.125,0), path, bend=.55, finish='deck', group='sheets')
    a,b,c = (half/sqrt(2) for half in (30.5,51,24))
    cover([(553,705),(615,705),(644-a,676+a)])
    cover([(644+a,676-a),(716,604),(716,595)])
    cover([(716,511),(716,470)])
    cover([(923,430),(954,430),(1036-b,512-b)])
    cover([(1036+b,512+b),(1102,578),(1152,578),(1178-c,552+c)])
    cover([(1178+c,552-c),(1206,524)])
    for x,y,turn in ((581,705,0),(685,635,45),(716,490,90),
                     (941,430,0),(1127,578,0)):
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            k.plate(rect(.092,.663,.02),.075,at=(0,0,-.045),edge=.006,finish='iron')
            for side in (-1,1):
                k.plate(rect(.149,.072,.016),.082,at=(0,side*.286,-.042),
                        edge=.006,finish='brass')
    for offset, finish in ((-5,'steel'),(5,'bus')):
        # The tube pitches match the two gland centres at both ends.
        cut = offset*(sqrt(2)-1)
        west = [(539,705+offset),(615+cut,705+offset),
                (716+offset,604+cut),(716+offset,466)]
        east = [(912,430+offset),(954-cut,430+offset),(1102-cut,578+offset),
                (1152+cut,578+offset),(1209+offset/sqrt(2),521+offset/sqrt(2))]
        for path in (west,east):
            points = [(a/32,-b/32,-.211) for a,b in path]
            k.pipe([(points[0][0],points[0][1],.036),*points,
                    (points[-1][0],points[-1][1],.061)], .086,
                   bend=.142,n=10,ends=(None,None),finish=finish)
        k.drum(.108,.264,n=10,at=((716+offset)/32,-471/32,.032),
               turn=(90,0,0),finish='dark')


def floor(k):
    k.plate([(x/32,-y/32) for x,y in WALL], .32, at=(0,0,-.70), finish='dark', r=0, edge=0)
    for i, (outline, color) in enumerate(zip(PLATES, COLORS)):
        holes = [inspection(k,*well) for well in WINDOWS.get(i,())]
        deck = k.plate([(x/32,-y/32) for x,y in outline], .41, r=0, edge=.024,
                       at=(0,0,-.41), finish='deck', wear=.39, holes=holes, group='sheets')
        surface.subdivide(deck, .43, above=-.001)
        surface.tint(deck, color, lambda v: np.ones(len(v)), .97)
        surface.tint(deck, 0x203F50, lambda v: surface.noise(v,.71,11)**2, .38)
        # Light spills and polished foot wells, strongest under the test jacks.
        for x,y,w,d,col in [(313,426,93,30,0x93E9EC), (395,720,47,45,0x9CB4AF),
                            (1177,538,62,54,0x98D9D5), (803,71,83,98,0xB4DADB)]:
            surface.tint(deck, col, lambda v,x=x,y=y,w=w,d=d:
                         (1-((32*v[:,0]-x)/w)**2-((32*v[:,1]+y)/d)**2), .58)
        surface.tint(deck, 0x142337, contact, .85)
        surface.tint(deck, 0x192939, lambda v: -v[:,2]/.022, .92)
    services(k)
    aprons(k)


def aprons(k):
    # Flush pressure plates, with a continuous resilient seal around
    # each machined insert. Both heel pans have been polished by boots.
    def insert(x,y,w,d,color,angle=0,grate=False):
        with k.placed(at=(x/32,-y/32,0),turn=angle):
            a,b = w/32,d/32
            k.plate(rect(a,b,.12),.073,at=(0,0,-.063),edge=.006,finish='slate' if grate else 'dark')
            if grate:
                count = round(a/.216)
                for i in range(count):
                    k.plate(rect(.09,b-.109,.021),.052,at=(a*((i+.5)/count-.5),0,-.031),
                            edge=.006,finish='dark')
            else:
                sheet = k.plate(rect(a-.135,b-.135,.08),.068,at=(0,0,-.048),
                                edge=.008,finish=color,group='sheets')
                surface.subdivide(sheet,.25,above=.015)
                surface.tint(sheet,0xAEC4BC,lambda p:
                             surface.noise(p,.86,39)**2, .28)
                for s in (-1,1):
                    k.plate(rect(.14,.43,.045),.068,at=(s*(a/2-.224),0,-.038),
                            edge=.006,finish='dark')
                    k.plate(rect(.069,.279,.018),.061,at=(s*(a/2-.224),0,-.019),
                            edge=.008,finish='iron')

    insert(285,430,221,28,'slate')
    insert(242,675,104,58,'enamel',90)
    insert(476,629,134,51,'slate')
    insert(480,774,183,16,None,grate=True)
    insert(553,883,92,139,'deck')
    insert(1081,696,151,108,'slate')
    insert(1148,429,77,14,None,90,True)
    # The terminal cover seats squarely before the breaker bank.
    insert(998,154,92,55,'slate')
    insert(567,215,93,55,'slate')
    insert(552,430,96,12,None,90,True)
    # A recessed decontamination drain with raised end shoes, separate
    # from the deep, red-lit extraction hatches.
    for x in (737,883):
        insert(x,194,103,10,None,grate=True)
    for x in (625,845):
        insert(x,484,96,12,None,grate=True)
    for x in (658,836):
        insert(x,375,148,10,None,grate=True)

    # A bronze bonding strip protects each end of the entry bridge.
    for y in (456,572):
        for x,w in ((90,111),(216,112),(351,119)):
            k.plate(rect(w/32,.135,.021),.069,at=(x/32,-y/32,-.058),finish='tread')
            for s in (-1,1):
                k.plate(rect(.33,.145,.022),.065,at=((x+s*(w/2-9))/32,-y/32,-.044),
                        finish='brass',edge=.006)


def grilles(k):
    # Closed load-bearing mesh over the four ducts. The walking surface
    # continues beneath every slot. No pit and no recessed collision plane.
    for x, y, turn in ((572,134,0),(1148,332,-90),(376,958,180),(982,922,180)):
        with k.placed(at=(x/32,-y/32,0), turn=turn):
            k.plate(rect(3.21,1.67,.17), .12, at=(0,0,-.102), finish='iron')
            k.plate(rect(2.94,1.48,.14), .079, at=(0,0,-.044), finish='pad', edge=.012)
            for i in range(-5, 6):
                k.plate(rect(.133,1.24,.04), .07, at=(i*.242,0,-.016), edge=.013, finish='tread')
            for s in (-1, 1):
                k.plate(rect(.126,1.27,.022), .09, at=(s*1.35,0,-.03), finish='dark')
                k.plate(rect(.082,.53,.025), .065, at=(s*1.35,0,.009), finish='ember')


def instruments(k, w, run):
    # All fittings sit behind the wall plane. Set the recess back into the
    # pressure jacket and carry the corner posts down to the cable chase.
    def face(x,z,a,h,col,front,depth=.14,r=.023):
        return k.plate(rect(a,h,r), depth, turn=(90,0,0), at=(x,front+depth,z),
                       edge=.009 if r else 0, finish=col)
    def dial(x,z,r,angle):
        with k.placed(at=(x,.129,z),turn=(90,0,0)):
            for radius,material,t in ((r,'steel',.12),(r*.85,'pad',.154),(r*.72,'pearl',.172)):
                k.plate(circle(radius,n=18),t,finish=material,edge=.008)
            k.plate(rect(.048,r*.77,.018),.072,at=(0,r*.18,.123),turn=angle,finish='hull')
            k.drum(.049,.056,n=8,at=(0,0,.196),finish='brass')

    face(0,1.37,w-.12,2.38,'night',.263,.24)
    for s in (-1,1):
        face(s*(w/2-.123),1.31,.195,2.48,'iron',-.057,.42)
        face(s*(w/2-.123),1.35,.116,1.78,'cold',-.088)
    face(0,2.35,w-.22,.29,'slate',-.042,.48)
    face(0,.348,w-.25,.29,'enamel',-.026,.37)
    face(0,2.31,min(1.59,w-.62),.095,'halogen' if run==12 else 'steel',-.076)
    if run==12:
        # Local instrument rack. Three sight columns sit beside the
        # pressure comparator on the 45 degree return of the east bay.
        face(-.438,1.37,1.19,1.84,'enamel',.074,.34,.102)
        face(-.438,1.61,.96,1.014,'shell',.025,.16,.12)
        dial(-.438,1.61,.401,-38)
        for x in (-.68,-.231):
            face(x,.823,.335,.415,'dark',.023)
            face(x,.845,.152,.227,'brass',-.037)
        for i,col in enumerate(('sleeper','bus','ochre')):
            x=.316+i*.296
            k.drum(.067,1.74,n=10,at=(x,.14,1.305),finish='iron')
            for z in (.663,1.977):
                k.drum(.119,.244,n=10,at=(x,.139,z),finish='brass')
                face(x,z,.238,.126,'dark',.15,.22)
            k.drum(.086,.46+i*.18,n=10,at=(x,.123,1.001+i*.09),finish=col)
        for x in (-5/32,5/32):
            k.pipe([(x,.14,-.27),(x,.14,.739)],.085,n=8,ends=(None,None),finish='steel')
    elif run in (0,10):
        # Paired stowed hoses on their reels in the entry and extraction bays.
        for x in (-w*.217,w*.217):
            with k.placed(at=(x,.311,1.401),turn=(90,0,0)):
                k.drum(.654,.218,.048,.053,22,at=(0,0,.117),finish='dark')
                for i in range(3):
                    r=.31+i*.141
                    k.lathe([(r-.07,.181),(r,.145),(r+.076,.218),
                             (r+.066,.295),(r,.336),(r-.07,.279)],
                            sides=24, r=0, finish='bus' if run==0 else 'slate')
                k.drum(.264,.317,n=12,at=(0,0,.212),finish='iron')
                k.drum(.128,.16,n=8,at=(0,0,.35),finish='brass')
            face(x-.615,.883,.167,.706,'rubber',-.019,.255)
            face(x-.615,.677,.23,.223,'cold',-.058)
    elif run in (5,9):
        # Sealed filter cartridges at probe exhaust, patch panel on the east jamb.
        n=5 if run==5 else 3
        pitch=(w-.45)/n
        for i in range(n):
            x=(i-(n-1)*.5)*pitch
            if run==5 and i<3:
                for z,rad,length,mat in ((1.342,.221,1.68,'cold'),(.811,.239,.205,'iron'),
                                         (1.946,.235,.284,'enamel'),(1.712,.243,.082,'brass')):
                    k.drum(rad,length,n=12,at=(x,.18,z),finish=mat)
                for z in (.56,2.15):
                    face(x,z,.62,.176,'slate',-.056,.41)
            else:
                face(x,1.325,pitch-.086,1.78,'enamel' if i%2 else 'slate',.075,.302,.06)
                face(x,1.454,pitch-.21,1.18,'hull',.017,.175)
                for z in (1.018,1.411,1.807):
                    face(x,z,pitch-.31,.245,'iron',-.026)
                    face(x-.105,z,.153,.144,'cold' if i%2 else 'brass',-.078)
                    face(x+.121,z,.11,.089,'live' if z==1.807 else 'pad',-.059)
                face(x,.647,pitch-.35,.083,'steel',.019)


def jacket(k):
    # Each run is built looking out from the deck. Near walls are cut down
    # to the lower chase so neither the boots nor the shot impact disappear.
    def slab(col, x, y, z, w, d, h, radius=0):
        if radius == 0 or z < -1:
            # Square-edged webs, deep headers and conduit trays never catch
            # hand wear. Keep these to one quad per side.
            verts = [(a*w/2,b*d/2,c) for c in (0,h)
                     for a,b in ((-1,-1),(1,-1),(1,1),(-1,1))]
            faces = [Face([[3,2,1,0]]), Face([[4,5,6,7]])]
            for i in range(4):
                j = (i+1)%4
                faces.append(Face([[i,j,j+4,i+4]]))
            k.add(Shape(verts, faces), finish=col, at=(x,y,z))
        else:
            k.plate(rect(w,d,min(.022,radius)), h, at=(x,y,z), edge=min(.025,h*.19), finish=col)
    for i, ((x,y),(xx,yy)) in enumerate(zip(WALL, WALL[1:]+WALL[:1])):
        if i in (7,23):
            continue
        dx, dy = xx-x, yy-y
        w = hypot(dx,dy)/32
        h = 2.67 if dx > 0 else (.86 if dx == 0 else .54)
        if i == 3:
            h = 1.55
        if i == 2:
            h = 2.73
        with k.placed(at=((x+xx)/64,-(y+yy)/64,0), turn=degrees(atan2(-dy,dx))):
            rack = i in (0,5,9,10,12)
            slab('hull', 0,.61 if rack else .27,-2.36,w+.46,.55,h+2.25)
            if rack:
                instruments(k,w,i)
            slab('dark', 0,.20,-.11,w+.15,.48,.32)
            slab('iron', 0,.27,h-.19,w+.13,.59,.19,.05)
            n = max(1,round(w/3.12))
            pitch = w/n
            for j in range(n):
                xx = (j+.5)*pitch-w*.5
                if not rack:
                    slab('slate',xx,.045,.155,pitch-.07,.165,h-.286,.056)
                slab('deck',xx,.255,h-.04,pitch-.06,.463,.077,.045)
                if h > 2 and i != 2 and not rack:
                    slab('enamel',xx,-.042,1.48,pitch-.12,.063,.32,.022)
                    if j%2 == 0:
                        slab('pad',xx,-.038,2.1,pitch*.68,.105,.27,.034)
                        slab('cold',xx,-.085,2.14,pitch*.59,.072,.149,.02)
                if j > 0 and not rack:
                    slab('dark',xx-pitch/2,.014,.078,.147,.26,h-.09,.02)
            if i in (13,20,21):
                # Demountable couplings on the large pump return mains.
                for side in (-1,1):
                    along = side*(w/2-.91)
                    k.drum(.495,.313,.048,.057,14,turn=(0,90,0),
                           at=(along,1.84,-1.62),finish='iron')
                    k.drum(.508,.103,n=12,turn=(0,90,0),
                           at=(along,1.84,-1.62),finish='enamel')
                    slab('dark',along,.269,h+.009,.55,.49,.078,.02)
                    slab('steel',along,.271,h+.061,.385,.24,.054,.024)
                if i==21:
                    # Wrench flats and visible inspection cap on the pump aisle side.
                    k.drum(.342,.51,n=12,at=(.21,1.84,-1.22),finish='iron')
                    k.drum(.417,.132,n=10,at=(.21,1.84,-.968),finish='brass')
                    k.drum(.291,.119,n=8,at=(.21,1.84,-.892),finish='dark')
                    slab('steel',.21,1.84,-.866,.375,.104,.09,.019)
            # The jacket is open at the cut plane. Visible trunks continue
            # around the corner below the play surface into recessed headers.
            if w > 2.6:
                slab('pad',0,1.96,-2.7,w+.14,3.12,.6)
                for off, radius, col in ((1.02,.29,'iron'),(1.84,.416,'slate'),(2.65,.18,'dark')):
                    k.lathe([(0,0),(radius,0),(radius,w-.22),(0,w-.22)], sides=10,
                            at=(-w/2+.11,off,-1.62), turn=(0,90,0), r=0, finish=col)
                for s in (-1, 1):
                    slab('hull',s*(w*.5-.19),1.85,-2.36,.41,2.95,1.38,.11)
                    slab('dark',s*(w*.5-.19),1.85,-1.12,.22,2.59,.23,.04)

    # Pump station and the plenum under the west return, seen over cut walls.
    for x,y,w,d in ((4.8,-25.1,5.9,10.7),(1.4,-9.6,6.65,5.7),
                    (38.3,-29.97,10.2,6.3),(25.9,-32.2,12.4,4.6)):
        slab('night',x,y,-3.93,w,d,.38)
        for t in (-1,0,1):
            slab('hull',x+w*.296*t,y,-3.72,w*.246,d-.65,.82,.16)
            slab('dark',x+w*.296*t,y,-3.08,w*.201,d-.9,.24,.14)


def build(kit):
    floor(kit)
    grilles(kit)
    jacket(kit)
