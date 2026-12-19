"""Float the azimuth table on three different runs of deck plate."""

from math import cos, sin, pi, radians
import numpy as np
from kit import surface
from kit.shapes import rect

# Plate seams follow the sill, the elbow at the drive and the long aft keel.
PLATES = [
    [(24,426),(104,346),(502,346),(563,514),(430,514),(390,475),(130,475),(79,526),(24,526)],
    [(24,526),(79,526),(130,475),(390,475),(430,514),(563,514),(568,528),
     (740,496),(800,332),(800,250),(979,250),(979,581),(760,656),(612,656),(575,693),
     (180,693),(132,645),(24,645)],
    [(24,645),(132,645),(180,693),(575,693),(612,656),(760,656),(706,808),
     (252,808),(211,849),(24,849)],
    [(24,849),(211,849),(252,808),(706,808),(706,910),(650,972),(472,972),
     (472,1036),(248,1036),(248,956),(118,956),(24,862)],
    [(800,250),(800,156),(916,40),(1116,40),(1116,242),(1108,250)],
    [(979,250),(1108,250),(1068,290),(1068,360),(1122,414),(1136,482),(1136,656),
     (1120,724),(1052,792),(915,792),(915,760),(760,656),(979,581)],
    [(760,656),(915,760),(915,792),(1052,792),(1052,884),(1114,964),(1114,984),
     (784,984),(784,910),(706,910),(706,808)],
    [(784,984),(1114,984),(1114,1120),(884,1120),(784,1020)],
]


def shade(p):
    x, y = p[:,0]*32, -p[:,1]*32
    # Diffuse occlusion extending out from the receiver skid, returns and windows.
    def contact(x0, y0, w, h, reach):
        return np.maximum(0, 1-np.hypot(np.maximum(abs(x-x0)-w, 0), np.maximum(abs(y-y0)-h, 0))/reach)**1.55
    return np.maximum.reduce([
        contact(338,578,76,62,38), contact(300,342,212,7,90),
        contact(620,454,86,44,55), contact(790,220,10,135,75),
        contact(998,36,112,8,90), contact(1129,544,10,147,85),
        contact(30,668,6,237,80), contact(943,1120,178,4,91),
        contact(360,1025,129,9,65), contact(1065,823,12,79,66)])


def panel(k, points, color, z, thickness, size=.5):
    p = k.plate([(x/32, -y/32) for x, y in points], thickness, r=0, edge=.027,
                at=(0, 0, z-thickness), finish='deck', wear=.22)
    surface.subdivide(p, size, above=z-.001)
    surface.tint(p, color, lambda v: np.ones(len(v)), .9)
    surface.tint(p, 0x263344, lambda v: surface.noise(v, .73, 42), .29)
    surface.tint(p, 0x192737, shade, .87)
    surface.tint(p, 0x111F2A, lambda v: (z-v[:,2])/.025, .9)
    return p


def table(k):
    # The outer castings stop at the two panes. Break a sector at the actual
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

    panel(k, [rim(152, i*pi/36) for i in range(72)], 0x778389, .012, .145, .43)
    corner = np.arctan2(-68, -164) % (2*pi)
    for i in range(12):
        angles = [(6*i+j)*pi/36 for j in range(7)]
        outer = sorted(angles+([corner] if angles[0] < corner < angles[-1] else []))
        points = [rim(228, a) for a in outer]+[rim(152, a) for a in reversed(angles)]
        p = panel(k, points, (0x687D85, 0x677987, 0x637581)[i % 3], .012, .128)
        surface.tint(p, 0x344551, lambda v: np.clip((np.hypot(v[:,0]*32-904, v[:,1]*32+564)-214)/14, 0, 1), .65)

    # Recessed lifting dogs are paired across joints, with no objective paint.
    for angle in (0, 30, 60, 90, 120, 150, 180, 270, 300, 330):
        x,y = rim(202, radians(angle))
        with k.placed(at=(x/32, -y/32, 0), turn=-angle):
            for side in (-1, 1):
                k.plate(rect(.45,.115,.045), .082, at=(0,.155*side,-.06),
                        edge=.012, finish='tread', wear=.15)


def build(k):
    for i, plate in enumerate(PLATES):
        panel(k, plate, [0x40525D,0x596670,0x506273,0x52555E,0x415763,
                         0x3B515E,0x4C515B,0x434956][i], -.011, .56)
    table(k)

    def skin(w, d, x, y, z, finish, corner=.04):
        k.plate(rect(w, d, corner), .09+z, at=(x, y, -.09), edge=.012, finish=finish, wear=.28)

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

    # Access covers actually lead from the receiver to the elbow, and into
    # the drive from the north and the lift from the south.
    for x, y, angle, count, length, face in [
            (353,799,90,4,69,'tread'),(554,577,0,3,81,'slate'),
            (866,245,0,2,63,'slate'),
            (139,593,0,3,62,'tread')]:
        with k.placed(at=(x/32,-y/32,0),turn=angle):
            skin(count*length/32+.08,1.21,0,0,-.004,'iron')
            for i in range(count):
                a, w = (i-(count-1)/2)*length/32, length/32
                skin(w-.012,1.12,a,0,.002,'dark',.06)
                skin(w-.095,1.02,a,0,.014,face,.074)
                for side in (-1,1):
                    skin(.16,.045,a-w*.31,side*.39,.024,'rubber',.012)


    # Paired guide grooves distinguish the long haul from the elbow. Both
    # terminate at the lift sill and carry bright stock only at the stops.
    for sign in (-1,1):
        for j in range(4):
            with k.placed(at=(994/32+sign*1.615,-(828+j*70)/32,0)):
                skin(.329,2.175,0,0,.002,'tread')
                skin(.123,2.12,0,0,.015,'iron')
                if j == 0:
                    skin(.32,.23,0,.96,.027,'slate')
