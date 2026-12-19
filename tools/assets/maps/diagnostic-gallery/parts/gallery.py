"""Stepped inspection floor and its pressure jacket. Coordinates in plan units."""
from math import atan2, degrees, hypot, sqrt
import numpy as np
from kit import surface
from kit.shapes import Face, Shape, rect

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
COLORS = [0x435467,0x8295A1,0x758D9B,0x657D8C,0x485A6B,
          0x445C69,0x748D96,0x455665,0x566D75,0x566876,0x6B8385,
          0x647880,0x576775,0x54636D,0x67737A,0x586371,0x415460,0x4B5F6A,0x465964]


def contact(v):
    x, y = v[:, 0]*32, -v[:, 1]*32
    def box(a, b, w, d, fall):
        return np.maximum(0, 1-np.hypot(np.maximum(abs(x-a)-w, 0), np.maximum(abs(y-b)-d, 0))/fall)**1.5
    shadows = [box(287,370,127,44,43), box(747,430,177,40,28), box(479,714,83,40,47)]
    for (a,b), (c,d) in zip(WALL, WALL[1:]+WALL[:1]):
        t = np.clip(((x-a)*(c-a)+(y-b)*(d-b))/((c-a)**2+(d-b)**2), 0, 1)
        shadows.append(np.maximum(0, 1-np.hypot(x-a-t*(c-a), y-b-t*(d-b))/52)**1.65)
    return np.maximum.reduce(shadows)


def floor(k):
    # A continuous secondary skin carries small bodies even at a plate joint.
    k.plate([(x/32, -y/32) for x,y in WALL], .38, at=(0,0,-.413), finish='dark', r=0, edge=.01)
    for outline, color in zip(PLATES, COLORS):
        deck = k.plate([(x/32,-y/32) for x,y in outline], .15, r=0, edge=.025,
                       at=(0,0,-.15), finish='deck', wear=.39)
        surface.subdivide(deck, .53, above=-.001)
        surface.tint(deck, color, lambda v: np.ones(len(v)), .94)
        surface.tint(deck, 0x2F4156, lambda v: surface.noise(v, .80, 11), .25)
        surface.tint(deck, 0x142337, contact, .82)
        surface.tint(deck, 0x192939, lambda v: -v[:, 2]/.022, .78)

    def inlay(x, y, w, d, mat, top=.018):
        k.plate(rect(w/32,d/32,.018), top+.058, at=(x/32,-y/32,-.058), finish=mat, edge=.007)

    # Paired guide channels for removing the blanking plates on the west lock.
    for sign in (-1, 1):
        for x in (88,216,348):
            inlay(x,514+sign*56,109,4,'tread')
            inlay(x,514+sign*50,88,1.8,'enamel')
        # Flush rail bottoms continue under the cell frame. Sliding shoes
        # are inset into the reinforced bed, away from the turn at either end.
        for x in (612,747,882):
            # Leave a gap for the two flush feeds below the regulator.
            if sign == 1 and x == 747:
                inlay(764,484,72,4,'iron')
            else:
                inlay(x,430+sign*54,106,4,'iron')
            for d in (-1, 1):
                if sign == 1 and x == 747 and d == -1:
                    continue
                inlay(x+43*d,430+sign*60,10,3,'tread')
        x = 810+114*sign
        inlay(x,146,3.8,129,'tread')
        inlay(x+7*sign,146,1.7,108,'enamel')
    # Covered twin pressure lines return to the pump through the service floor.
    # The two mitres sit on the bisectors of the 45 degree bends.
    for offset in (-5, 5):
        cut = offset*(sqrt(2)-1)
        path = [(539,705+offset),(615+cut,705+offset),
                (716+offset,604+cut),(716+offset,466)]
        k.sweep(rect(.105,.066,0), [(x/32,-y/32,-.016) for x,y in path],
                bend=.41+offset/32, finish='iron' if offset < 0 else 'enamel')
        with k.placed(at=((716+offset)/32,-471/32,.032), turn=(90,0,0)):
            k.drum(.102,.31,n=12,finish='dark')
            k.drum(.089,.12,n=8,at=(0,0,.158),finish='cold')

    for x, y in ((194,696),(491,220),(874,274),(1126,543),(790,734),(1020,852),(554,848)):
        for dy in (-1, 1):
            inlay(x,y+dy*3.1,18,3.6,'tread')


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
            slab('hull', 0,.27,-2.36,w+.46,.55,h+2.25)
            slab('dark', 0,.20,-.11,w+.15,.48,.32)
            slab('iron', 0,.27,h-.19,w+.13,.59,.19,.05)
            n = max(1,round(w/3.12))
            pitch = w/n
            for j in range(n):
                xx = (j+.5)*pitch-w*.5
                slab('slate',xx,.045,.155,pitch-.07,.165,h-.286,.056)
                slab('deck',xx,.255,h-.04,pitch-.06,.463,.077,.045)
                if h > 2 and i != 2:
                    slab('enamel',xx,-.042,1.48,pitch-.12,.063,.32,.022)
                    if j%2 == 0:
                        slab('pad',xx,-.038,2.1,pitch*.68,.105,.27,.034)
                        slab('cold',xx,-.085,2.14,pitch*.59,.072,.149,.02)
                if j > 0:
                    slab('dark',xx-pitch/2,.014,.078,.147,.26,h-.09,.02)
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
