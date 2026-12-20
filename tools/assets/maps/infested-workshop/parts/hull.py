"""Extractor ducts, pressure shell and the return pipes in the service trench."""

from math import atan2, degrees, tan
from kit.shapes import _tube, box_tube, circle, rect


# Walk clockwise from one side of the lift to the other, skipping the tram.
EDGE = [(492,70),(918,70),(992,144),(1028,144),(1092,144),(1148,144),
        (1256,252),(1256,452),(1280,452),(1280,690),(1188,690),(1188,732),
        (1188,796),(1188,806),(1084,910),(824,910),(824,860),(668,860),
        (668,990),(292,990),(228,990),(180,990),(78,888),(78,536),(234,536),
        (234,442),(32,442),(32,374),(32,310),(32,292),(106,218),(284,218),
        (284,70),(348,70)]
MOUTHS = {(32,374), (1028,144), (1188,732), (292,990)}


def slab(k, finish, x, y, w, d, z, top, radius=.025):
    k.plate(rect(w, d, radius), top-z, finish=finish, at=(x, y, z), wear=.42)


def extractor(k, height, west):
    # Deep, barred opening facing its walkable grille. The two raised ribs
    # are the crimped halves of a duct, with a seal running between them.
    throat = min(height, 1.65)
    slab(k, 'pad', 0,.95, 2.04,1.66, -.62,.035)
    slab(k, 'night', 0,1.04, 1.90,.32, -.08,throat)
    for x in (-.56, -.28, 0, .28, .56):
        slab(k, 'iron', x,.797, .088,.30, -.036,throat-.02)
    for side in (-1, 1):
        slab(k, 'slate', side*.90,.54, .23,1.08, -.56,throat+.055)
        slab(k, 'steel', side*.90,.135, .26,.168, .076,throat+.068)
    slab(k, 'deep', 0,.7, 2.09,1.10, throat-.07,throat+.085)
    slab(k, 'iron', 0,.25, 2.12,.22, throat-.15,throat+.106)
    # The return elbow disappears into the underside of the gallery.
    k.sweep(box_tube(1.48, .70, .149),
            [(0,.975,throat-.32), (0,2.1,throat-.32), (0,2.1,-3.18)],
            bend=.65, finish='hull')
    for y in (1.29,1.74):
        slab(k, 'dark', 0,y, 1.62,.12, throat-.71,throat+.079)
    if west:
        # Drawn taut over the joint and tied down either side of the horn.
        for along in (.23,.49,.79):
            m = [(-.93,along+.16,.44),(-.78,along,throat+.112),
                 (-.37,along-.08,throat+.14),(.30,along+.04,throat+.137),
                 (.88,along+.19,throat+.073),(.94,along+.25,.38)]
            k.add(_tube(m, [.09,.10,.063,.071,.11,.08], 9), finish='rind')


def edge(k, length, left, right, h, gallery):
    # Mitre the lip and lower courses separately, including the two
    # concave corners behind the extractor. Positive local Y is outboard.
    half = length/2
    def band(finish, a, b, low, top):
        k.plate([(-half-left*a,a),(half+right*a,a),
                 (half+right*b,b),(-half-left*b,b)], top-low, edge=.012, r=0,
                at=(0,0,low), finish=finish)
    band('dark', .00,.68, -.52,.14)
    band('hull', .075,.845, .08,h-.09)
    band('slate', .012,.73, h-.137,h)
    band('iron', .085,.17, h-.037,h+.031)
    if length < 1.7:
        return
    if h > 1.7:
        # Flush service leaves under a continuous shelf for the return manifold.
        count = max(1, round(length/3.15))
        pitch = (length-.72)/count
        for i in range(count):
            x = (i-(count-1)*.5)*pitch
            slab(k, 'slate', x, .087, pitch-.092, .127, .27, h-.57,.06)
            if i:
                slab(k, 'iron', x-pitch/2, .084, .132, .15, .12, h-.09)
        slab(k, 'dark', 0,.115, length-.47,.18, h-.63,h-.50)
        # Exposed copper edge where the umbilical was removed.
        k.sweep(box_tube(.11,.12,.028), [(-half+.34,.092,h-.37),(half-.34,.092,h-.37)],
                finish='brass')
    # Large glands carry the twin return lines across the service space.
    if length > 2.3 and gallery:
        for i, y in enumerate((1.06,1.68)):
            k.drum(.30 if not i else .24, length-.35, n=10, turn=(0,90,0),
                   at=(0,y,-.61-i*.24), finish='deep' if not i else 'dark')
        for side in (-1,1):
            slab(k, 'hull', (half-.27)*side,1.15,.42,1.94,-2.31,-.207,.08)
            slab(k, 'iron', (half-.27)*side,.98,.15,1.61,-.35,-.18)
    if length > 4:
        for i in range(1, round(length/3.1)):
            x = -half + i*length/round(length/3.1)
            slab(k, 'dark', x,.52,.34,.92,.07,h+.069,.063)
            slab(k, 'jacket', x,.37,.20,.64,h+.036,h+.118)


def build(k):
    # A recessed channel under the floor, divided into separate ducts.
    # Stay out of the open swarf drop even at the bottom of the view.
    k.plate(rect(68,56,0), .23, at=(20,-16,-5.24), finish='night', group='lining')
    points = [complex(x, -y)/32 for x, y in EDGE]
    sides = [b-a for a,b in zip(points, points[1:])]
    angles = [atan2(d.imag,d.real) for d in sides]
    cuts = [0]+[tan((a-b)/2) for a,b in zip(angles, angles[1:])]+[0]
    for i, d in enumerate(sides):
        start = EDGE[i]
        if start == (1280,452):
            continue
        p = points[i]+d*.5
        with k.placed(at=(p.real,p.imag,0), turn=degrees(angles[i])):
            if start in MOUTHS:
                h = .39 if d.real < 0 else 1.23 if start == (32,374) else .74 if not d.real else 1.72
                extractor(k,h,start == (32,374))
                continue
            h = .36 if d.real < 0 else .69 if not d.real else 1.37 if d.imag else 2.34
            if start in ((1256,452),(78,536)):
                h = .59 if start[0]==1256 else 1.51
            left = 0 if start == (1280,690) else cuts[i]
            right = .52 if EDGE[i+1] == (1280,452) else cuts[i+1]
            edge(k,abs(d),left,right,h,start not in ((78,536),(234,442),(234,536)))

    # A feeder manifold through the back wall. Resin has pinned the
    # severed return into the high plenum behind the lift.
    for y, z, radius in ((1.24, .69, .34), (1.88, 1.48, .27)):
        k.pipe([(16.46, -1.6, .99), (16.46, y, z), (27.50, y, z), (27.50,-1.62,1.02)],
               radius, n=12, bend=.91, ends=(None,None), finish='deep')
    for x in (16.46, 27.5):
        slab(k,'hull',x,-.73,1.14,1.61,-2.27,1.17,.14)
    for x in (18.6, 20.48, 23.82, 26.1):
        slab(k, 'slate', x, .48, .32,4.14,-3.28,1.86,.10)
    path=[(27.46,-1.66,1.55),(27.75,-1.15,1.73),(27.61,-.48,1.57),
          (27.16,.33,1.39),(26.87,.67,.67),(26.18,1.36,.63),
          (25.76,1.75,1.68),(25.21,1.92,1.55)]
    k.add(_tube(path, [.21,.27,.39,.33,.32,.28,.32,.14], 12),finish='rind')

    # The west crook exposes the two drums driving the extractor. The
    # pressure line is captured by the same bulkhead the cage passes through.
    for x,y in ((212,91),(157,164)):
        slab(k, 'pad', x/32, -y/32, 3.47, 2.14, -3.58,-1.34,.19)
        k.drum(.71, 2.86, .115, .142, n=14, at=(x/32,-y/32,-.876),
               turn=(0,90,0), finish='deep' if y==91 else 'dark')
        for side in (-1,1):
            slab(k,'hull', x/32+1.50*side, -y/32, .38, 1.93, -3.55,-.03,.095)
        k.drum(.246, (270-x)/32, n=10, at=((x+270)/64,-y/32,-.876),
               turn=(0,90,0), finish='iron')
    slab(k,'hull', 8.19,-3.04, 1.13, 1.98, -3.49,-.13,.14)
    slab(k,'hull', 7.79,-5.24, 1.59, 2.17, -3.49,-.13,.14)
    slab(k,'dark', 6.31,-15.25, 2.14, 2.89, -2.54,-.58,.22)
    slab(k,'hull', 2.5,-15.25, 1.14, 2.78, -3.2,-2.14,.11)
    for i in range(3):
        y = -14.46-i*.77
        k.pipe([(2.5,y,-2.61), (2.5,y,-.55), (5.75,y,-.55)], .282, n=10,
               bend=.48, ends=(None,None), finish='deep' if i==1 else 'iron')

    # The nest drew a membrane tight over the exhaust coupling, lacing it
    # through the original hanger. Everything here stays beyond the west lip.
    for i, (x, y) in enumerate(((1.12, -8.04), (.44, -8.62), (-.03, -9.19))):
        k.loft([(circle(r, x=x+dx, y=y+dy), z) for dx,dy,z,r in
                [(0,0,-1.80,.30),(.07,0,-.39,.59),(.11,-.04,.24,.46),
                 (.19,-.08,.72-i*.09,.21),(.18,-.15,.84-i*.09,.07)]],
               n=14, smooth=2,finish='rind')
    for j in (0,1):
        path = [(-.48,-10.77,.91),(-.58,-10.14,1.36),(-.38,-9.54,.96),
                (.07,-9.17,.54),(.47,-8.58,.67),(1.12,-8.03,.49),
                (1.73,-7.31,.32),(2.64,-6.38,.56),(3.98,-6.27,1.10)]
        k.add(_tube([(x+j*.185,y,z+j*.07) for x,y,z in path],
                    [.055,.11,.14,.21,.17,.205,.135,.10,.08],10),
              finish='skin' if j else 'rind')
