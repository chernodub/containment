"""Float the azimuth table on three different runs of deck plate."""

from importlib import import_module
from math import cos, sin, pi, radians
import numpy as np
from kit import surface
from kit.shapes import rect


def arc(radius, start, end):
    return [(904+radius*cos(a), 564+radius*sin(a))
            for a in np.linspace(radians(start), radians(end), round(abs(end-start)/5)+1)]


# The three plates surrounding the azimuth table stop on the same bored
# shoulder. This leaves real depth for the inspection bays below the deck.
# Plate seams follow the sill, the elbow at the drive and the long aft keel.
PLATES = [
    [(24,426),(104,346),(502,346),(563,514),(430,514),(390,475),(130,475),(79,526),(24,526)],
    [(24,526),(79,526),(130,475),(390,475),(430,514),(563,514),(568,528),
     (740,496),(800,332),(800,250),(979,250),*arc(170,-65,-215),(750,663),(612,656),(575,693),
     (180,693),(132,645),(24,645)],
    [(24,645),(132,645),(180,693),(575,693),(612,656),(750,663),(706,808),
     (252,808),(211,849),(24,849)],
    [(24,849),(211,849),(252,808),(706,808),(706,910),(650,972),(472,972),
     (472,1036),(248,1036),(248,956),(118,956),(24,862)],
    [(800,250),(800,156),(916,40),(1116,40),(1116,242),(1108,250)],
    [(979,250),(1108,250),(1068,290),(1068,360),(1122,414),(1136,482),(1136,656),
     (1120,724),(1052,792),(915,792),(915,760),*arc(170,80,-65)],
    [(750,663),*arc(170,145,80),(915,760),(915,792),(1052,792),(1052,884),(1114,964),(1114,984),
     (784,984),(784,910),(706,910),(706,808)],
    [(784,984),(1114,984),(1114,1120),(884,1120),(784,1020)],
]


def shade(p):
    x, y = p[:,0]*32, -p[:,1]*32
    # Diffuse occlusion extending out from the receiver skid, returns and windows.
    def contact(x0, y0, w, h, reach):
        return np.maximum(0, 1-np.hypot(np.maximum(abs(x-x0)-w, 0), np.maximum(abs(y-y0)-h, 0))/reach)**1.55
    return np.maximum.reduce([
        contact(338,578,76,62,38), contact(554,977,85,5,45),
        contact(141,958,104,4,50),contact(1118,150,9,119,53),
        contact(1075,325,7,43,50),contact(353,805,16,220,17),
        contact(377,577,285,14,18),contact(515,875,70,12,17), contact(300,342,212,7,90),
        contact(620,454,86,44,55), contact(790,220,10,135,75),
        contact(998,36,112,8,90), contact(1129,544,10,147,85),
        contact(30,668,6,237,80), contact(943,1120,178,4,91),
        contact(360,1025,129,9,65), contact(1065,823,12,79,66)])


def panel(k, points, color, z, thickness, size=.59, wells=()):
    p = k.plate([(x/32, -y/32) for x, y in points], thickness, r=0, edge=.027, recesses=wells,
                at=(0, 0, z-thickness), finish='deck', wear=.22, group='satin')
    surface.subdivide(p, size, above=z-.001)
    surface.tint(p, color, lambda v: np.ones(len(v)), .9)
    surface.tint(p, 0x202534, lambda v: surface.noise(v, .91, 42), .44)
    surface.tint(p, 0x192737, shade, .87)
    surface.tint(p, 0x111F2A, lambda v: (z-v[:,2])/.025, .9)
    # Boot scuffs at the two west service jaws, with a second smaller patch
    # where the last set of covers was lifted from beside the relay.
    def polish(v):
        x, y = v[:,0]*32, -v[:,1]*32
        d = np.minimum.reduce([np.hypot((x-a)/w,(y-b)/h)
                              for a,b,w,h in [(795,532,11,26),(824,637,17,13),
                                              (740,599,13,28),(316,846,18,35),
                                              (524,949,43,17),(854,212,29,17)]])
        return np.maximum(0, 1-d*.59)*surface.noise(v, 2.8, 8)
    surface.tint(p, 0xC4AD8F, polish, .32)
    return p


def table(k):
    # The outer castings stop at the glazing. Break a sector at the actual
    # window corner rather than interpolating a chord across open space.
    def rim(r, a):
        x, y = cos(a), sin(a)
        for ax, az, dx, dz in [(568,528,172,-32),(740,496,60,-164)]:
            det = x*dz-y*dx
            if abs(det) < 1e-6:
                continue
            t = ((ax-904)*dz-(az-564)*dx)/det
            if 0 < t < r and ax <= 904+t*x <= ax+dx:
                r = t
        return 904+r*x, 564+r*y

    k.finishes.update({
        'race': ('paint', 0xB47D48, 0xF5C47F),
        'bronze': ('paint', 0x785339, 0xDD9B5A),
        'inspection': ('glass', 0x234656, 0xA9E9F9),
        'pilot': ('glow', 0xD99B58),
        'roller': ('paint', 0x8B9396, 0xC8D6D9),
    })

    # The boot plates key into a broad centre panel. Two pairs of ears let
    # the middle lift without dismantling the surrounding inspection covers.
    seams = {}
    for sign in (-1, 1):
        ledge = [(904+sign*x,564+y) for x,y in [
            (104,-36),(96,-28),(96,28),(104,36),(104,54),(93,65)]]
        rim_half = arc(125,-40,40) if sign == 1 else arc(125,220,140)
        seam = [(x,1128-y) for x,y in reversed(ledge[4:])] + ledge
        panel(k, rim_half+seam[::-1], 0x485660, .007, .192)
        seams[sign] = seam
    panel(k, arc(125,40,140)+seams[-1][::-1]+arc(125,220,320)+seams[1],
          0x61676B, .009, .187, .26)

    corner = np.arctan2(-68, -164) % (2*pi)
    for i in range(12):
        angles = [(6*i+j)*pi/36 for j in range(7)]
        outer = sorted(angles+([corner] if angles[0] < corner < angles[-1] else []))
        points = [rim(228, a) for a in outer]+[rim(164, a) for a in reversed(angles)]
        p = panel(k, points, (0x526372,0x69757C,0x606970,0x596B74)[i%4], .006, .128)
        surface.tint(p, 0x273440, lambda v: np.clip((np.hypot(v[:,0]*32-904, v[:,1]*32+564)-208)/19,0,1), .75)

    with k.placed(at=(904/32,-564/32,0)):
        # Inverted stepped casting, slide bearing and oil pan. Radial
        # dimensions are in plan units to match the bored plates above.
        def ring(section, finish):
            k.lathe([(r/32,z) for r,z in section], sides=96, r=0, turn=-1.875, finish=finish)
        ring([(0,-.68),(175,-.68),(175,-.42),(0,-.42)], 'pad')
        ring([(0,-.5),(129,-.5),(129,-.025),(0,-.025)], 'rubber')
        ring([(124,-.18),(136,-.18),(136,-.085),(133,-.085),
              (133,-.002),(132,.016),(125,.016),(124,-.015)], 'bronze')
        ring([(125.5,-.06),(129,-.06),(129,.029),(125.5,.029)], 'race')
        ring([(133,-.46),(137,-.46),(137,-.057),(133,-.057)], 'iron')
        ring([(157,-.51),(171,-.51),(171,-.026),(164,-.026),
              (164,.015),(160,.015),(160,-.065),(157,-.065)], 'dark')
        ring([(159,-.13),(162,-.13),(162,.022),(159,.022)], 'race')
        ring([(136,-.45),(158,-.45),(158,-.385),(136,-.385)], 'bronze')

        def shoe(x, y, width, depth, top, finish, cut=.036, group='static'):
            a,b = width/2,depth/2
            k.plate([(-a,-b+cut),(-a+cut,-b),(a-cut,-b),(a,-b+cut),
                     (a,b-cut),(a-cut,b),(-a+cut,b),(-a,b-cut)],
                    .14+top, at=(x,y,-.14), edge=.01, r=0, finish=finish, group=group)

        for i in range(12):
            with k.placed(turn=i*30):
                # Alternating dovetailed bridges protect the bearing.
                end = 7 if i%3 else 13
                def sector(r, a):
                    return (r*cos(radians(a))/32, r*sin(radians(a))/32)
                outer = [sector(165,a) for a in np.linspace(-end,end,6)]
                inner = [sector(131,a) for a in np.linspace(end-2,2-end,6)]
                tab = [sector(152,end),sector(149,end-2)]
                edge = [(x,-y) for x,y in reversed(tab)]
                k.plate(outer+tab+inner+edge, .246, at=(0,0,-.213),
                        r=0, edge=.024, finish='slate' if i%3 else 'deck')
                shoe(4.62,0,.91,.425,.046,'dark',.095)
                shoe(4.62,0,.75,.235,.06,'iron',.088)
                for side in (-1,1):
                    k.lathe([(0,0),(.085,0),(.085,.075),(0,.075)], sides=6, r=0,
                            at=(4.62+side*.258,0,.004),finish='steel')
                if i not in (4,5):
                    shoe(5.83,0,.58,.41,.018,'tread',.077)
                    shoe(5.83,0,.47,.21,.03,'iron')
                    shoe(5.83,0,.325,.09,.04,'brass')
                # A covered roller cluster occupies the gap to the next pawl.
                port = k.lathe([(131/32,-.091),(161/32,-.091),(161/32,.004),(131/32,.004)],
                        sides=18, arc=26, turn=2, r=0, finish='inspection', group='ports')
                def reflection(v):
                    x,y = v[:,0]-904/32, v[:,1]+564/32
                    line = x+.39*y
                    highlight = np.exp(-((abs(line)-3.54)/.21)**2)
                    highlight += .65*np.exp(-((line+1.6)/.13)**2)
                    edge = np.clip((np.hypot(x,y)-4.58)*2.5, 0, 1)
                    return highlight + .42*edge*np.clip(.65+x*.16-y*.12, 0, 1)
                surface.tint(port, 0xDAF6FF, reflection)
                # The narrow glass bevel picks up the white interior lights.
                if i in (0,1,4,6,9,10):
                    k.lathe([(4.24,-.066),(4.29,-.066),(4.29,.013),(4.24,.013)],
                            sides=4, arc=10, turn=10, r=0, finish='cold')
                # Shouldered retaining lip and a warm service lamp in the
                # well. Keep the lamp itself behind the brass return.
                k.lathe([(4.9,-.092),(5.01,-.092),(5.01,.018),(4.9,.018)],
                        sides=6, arc=24, turn=3, r=0, finish='iron')
                if i in (0,3,5,8,10):
                    k.lathe([(4.835,-.19),(4.955,-.19),(4.955,-.117),(4.835,-.117)],
                            sides=3, arc=9, turn=11, r=0, finish='pilot')
                begin = 12 if i%3 == 0 else 7
                stop = 18 if i%3 == 2 else 23
                for a in np.linspace(begin,stop,round((stop-begin)/4)+1):
                    with k.placed(turn=a):
                        k.lathe([(0,0),(.092,0),(.13,.08),(.13,.58),(.092,.65),(0,.65)],
                                sides=10, r=0, at=(4.245,0,-.292),turn=(0,90,0),finish='roller' if i%4 else 'brass')
                        k.lathe([(0,0),(.095,0),(.095,.79),(0,.79)],sides=8,r=0,
                                at=(4.185,0,-.292),turn=(0,90,0),finish='brass')
                if i%3 == 0:
                    for side in (-1,1):
                        shoe(4.59,side*.655,.48,.225,.043,'rubber')
                        shoe(4.59,side*.655,.39,.137,.055,'live',.03,'reply')


def build(k):
    # Trenches lie completely within their respective floor plates.
    windows = import_module('transmission-chamber.parts.conduits').WINDOWS
    for i, plate in enumerate(PLATES):
        wells = [(rect(w/32,d/32,.072,x/32,-y/32),.39,.018)
                 for x,y,w,d in windows.get(i,[])]
        panel(k, plate, [0x40525D,0x596670,0x506273,0x52555E,0x415763,
                         0x3B515E,0x4C515B,0x434956][i], -.011, .56, wells=wells)
    table(k)

    def skin(w, d, x, y, z, finish, corner=.04):
        k.plate(rect(w, d, 0 if min(w,d)<.2 else corner), .09+z, at=(x, y, -.09), edge=.012, finish=finish, wear=.28)

    for x, y, turn in [(52,470,90),(52,816,90),(982,68,0),(994,1092,180)]:
        with k.placed(at=(x/32,-y/32,0), turn=turn):
            skin(2.26,1.77,0,0,.002,'iron',.28)
            skin(2.04,1.56,0,0,.014,'night',.23)
            for s in (-1,1):
                skin(.095,1.07,s*.882,0,.028,'ember')
                skin(2.98,.125,-.495,s*.705,.042,'slate')
                skin(2.84,.045,-.495,s*.705,.054,'iron',.016)
            # The grille has run back along its two guides. Keep the red
            # mouth and the support beneath it continuous at walking height.
            for i in range(8):
                skin(.105,1.39,-1.873+i*.194,0,.069,'steel')
            for x in (-1.895,-.497):
                skin(.085,1.46,x,0,.087,'cold')

    # Paired guide grooves distinguish the long haul from the elbow. Both
    # terminate at the lift sill and carry bright stock only at the stops.
    for sign in (-1,1):
        for j in range(4):
            with k.placed(at=(994/32+sign*1.615,-(828+j*70)/32,0)):
                skin(.329,2.175,0,0,.002,'tread')
                skin(.123,2.12,0,0,.015,'iron')
                if j == 0:
                    skin(.32,.23,0,.96,.027,'slate')
