"""One pressure gasket, then a second seal drawn tight over it."""

from kit.shapes import _catmull, _tube, rect


def build(k):
    def point(x, y, z):
        return ((928+x)/32, -y/32, z/32)

    def fibre(finish, path, n=8):
        # Section and centreline vary together. Ends run under the skin.
        knots = _catmull([(*point(x, y, z), r/32) for x, y, z, r in path], 3)
        k.add(_tube(knots[:, :3], knots[:, 3], n), finish,
              group='graft' if finish == 'pulse' else 'static', wear=.06)

    # Rolled lips of the load-bearing rubber sit below the pearl flange.
    k.plate(rect(165/32, 19/32, 4/32), 83/32, at=point(0, 301, -6),
            edge=1.5/32, finish='pad')
    for y in (296, 306):
        k.plate(rect(162/32, 4/32, 1/32), 8/32, at=point(0, y, 71),
                edge=1/32, finish='rubber')

    # A glossy meniscus swells in the gaps and necks down under each loop.
    line = []
    for i in range(-5, 6):
        x = i * 11
        if i > -5:
            line.append((x-5.5, 301 + .85*(-1)**i, 79.4, 4.65))
        line.append((x, 301, 78.6, 3.15))
    fibre('skin', line, 10)
    for i, lean in enumerate((2.3, -1.3, 3.6, 1.8, -3.2, 1.3, -2.6, -1.8, 3.1)):
        x = (i-4)*11
        start, end = 284+(i*7 % 5), 316+(i*3 % 5)
        # Each pull leaves a narrow stretched foot under the turn.
        for anchor, y, z, s in ((x-lean,start,79,-1), (x+lean,end,81,1)):
            fibre('skin', [(anchor-lean*s*.45,y-s*5,z-.8,1.3),
                           (anchor,y,z-.25,3.55),
                           (anchor+s*1.6,y+s*4,z-.14,1.7),
                           (anchor+s*2.7,y+s*7,z-1.6,.25)])
        twist = .8*(-1)**i
        fibre('resin', [(x-lean-1, start-2, 77, .97), (x-lean, start+1, 80, 2.45),
                        (x-lean*.7+twist, 293, 82.4, 1.65), (x, 301, 83.8, 2.12),
                        (x+lean*.84-twist, 309, 83, 1.56), (x+lean, end-1, 82, 2.45),
                        (x+lean+1, end+2, 80, .72)], 10)
        fibre('wet', [(x-lean*.7+twist-.8, 293, 83, .25), (x-.7, 300, 85.94, .81),
                      (x+lean*.4-.7, 304, 84.9, .18)], 6)
        fibre('pulse', [(x+lean*.4-.3, 305, 84.6, .16),
                        (x+lean*.77-twist-.3, 309, 84.62, .84),
                        (x+lean*.89-.5, 313, 83.7, .14)], 6)

    # Turn the seam down the two cheeks, stitching it to the inner collar.
    for s in (-1, 1):
        def thread(finish, path):
            fibre(finish, [(x*s, y, z, r) for x, y, z, r in path])

        thread('skin', [(52,301,79,3), (62,302,80,4), (65,311,81,3.8),
                        (64,333,81.4,3.1), (65,356,81,3.9), (66,362,79,3.7),
                        (66,365,69,3.2), (64,376,68,3.5), (64,381,64,3.1),
                        (65,380,46,2.4), (63,380,30,1.9), (60,377,21,.55)])
        for j, y in enumerate((313, 328, 344, 357)):
            d = (-1)**j*2.7
            thread('resin', [(54,y-d,79,1.4), (56,y-d,81.5,1.95), (64,y,84.6,1.65),
                             (72,y+d,82,1.85), (75,y+d,79,1.5)])
            thread('wet', [(61,y,85,.42), (64,y,86.2,.65), (67,y+d*.6,85,.28)])
        for z in (59, 47, 36):
            thread('resin', [(57,378,z-3,1), (60,381,z-1,2.2),
                             (65,383,z,1.7), (71,380,z+2,1.7), (73,377,z+3,.7)])

    # Three drying roots have cleared the stop. One splits on the deck.
    for x, dx, length in ((-21,-9,45), (0,-2,77), (17,12,56)):
        fibre('resin', [(x,330,10,1.4), (x+dx*.33,342,6,2.6), (x-dx*.18,367,7.3,2.3),
                        (x+1,375,13,2.5), (x+2,381,12,2.3), (x+3,385,3,2.2),
                        (x+dx*.32,393,1.12,1.8), (x+dx*.8,380+length*.72,.54,1.04),
                        (x+dx,380+length,.12,.19)])
    fibre('skin', [(1,393,1,1.3), (-7,404,.84,1.2), (-10,416,.36,.78), (-19,426,0,.15)])

    fibre('skin', [(-24,394,1,1.1), (-32,398,.55,.95), (-41,398,.3,.64), (-46,402,0,.12)])
    fibre('resin', [(25,418,.82,.8), (31,420,.38,.72), (36,427,.3,.45), (42,429,0,.11)])
    fibre('skin', [(-1,425,.7,.74), (3,433,.45,.6), (8,436,.1,.24)])
