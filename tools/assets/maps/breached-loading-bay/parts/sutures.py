"""One pressure gasket, then a second seal drawn tight over it."""

from kit.shapes import _catmull, _tube, outline, rect


def build(k):
    def point(x, y, z):
        return ((928+x)/32, -y/32, z/32)

    def fibre(finish, path, n=8):
        # Section and centreline vary together. Ends run under the skin.
        knots = _catmull([(*point(x, y, z), r/32) for x, y, z, r in path],
                         2 if n == 6 else 3)
        k.add(_tube(knots[:, :3], knots[:, 3], n), finish,
              group='graft' if finish == 'pulse' else
                    'resin' if finish in ('skin','resin') else 'static', wear=.06)

    # Rolled lips of the load-bearing rubber sit below the pearl flange.
    k.plate(rect(165/32, 19/32, 4/32), 77/32, at=point(0, 301, -6),
            edge=1.5/32, finish='pad')
    for y in (295, 307):
        k.plate(rect(162/32, 4/32, 1/32), 8/32, at=point(0, y, 68),
                edge=1/32, finish='rubber')

    # A glossy meniscus swells in the gaps and necks down under each loop.
    line = []
    for i in range(-5, 6):
        x = i * 11
        if i > -5:
            line.append((x-5.5, 301 + .85*(-1)**i, 73.5, 3.78))
        line.append((x, 301, 72.2, 2.71))
    fibre('skin', line, 10)
    for i, lean in enumerate((2.3, -1.3, 3.6, 1.8, -3.2, 1.3, -2.6, -1.8, 3.1)):
        x = (i-4)*11
        start, end = 284+(i*7 % 5), 316+(i*3 % 5)
        # The strand pulls up a broad adhesive foot, with a web thinning
        # into two tails on the unloaded side. The outer rim is dark sap.
        for anchor,y,z,s in ((x-lean,start,79,-1), (x+lean,end,81,1)):
            spread=1.18 if i in (0,3,7) else .83
            foot=[(-2,-6),(-4,-2),(-3,1),(-5,5),(-1,4),(1,8),
                  (2,4),(5,5),(3,1),(4,-2),(2,-5)]
            k.plate(outline([(u*spread/32,-v*s/32) for u,v in foot],r=.55/32),
                    2.62/32,at=point(anchor,y,z-1.6),edge=.75/32,
                    finish='resin',group='resin',wear=.08)
            fibre('skin',[(anchor-lean*s*.45,y-s*5,z-.8,1.3),
                          (anchor,y,z-.18,3.55),
                          (anchor+s*1.6,y+s*4,z-.14,1.7),
                          (anchor+s*2.7,y+s*7,z-1.6,.25)])
            if i in (0,3,5,7):
                fibre('wet',[(anchor-3,y-s*2,z+.5,.16),
                             (anchor-2,y,z+2,.65),
                             (anchor-3,y+s*3,z+1,.17)],6)
                fibre('skin',[(anchor+1,y,z+1,1.7),(anchor+2,y+s*5,z+.7,.8),
                              (anchor+6,y+s*8,z+.19,.46),
                              (anchor+9,y+s*9,z-.4,.16)],6)
        twist = .8*(-1)**i
        peak = 84.9 if i in (1,5,8) else 82.4
        fibre('resin', [(x-lean-1, start-2, 77, .97), (x-lean, start+1, 80, 2.45),
                        (x-lean*.7+twist, 293, 82.4, 1.65), (x, 301, peak, 1.53),
                        (x+lean*.84-twist, 309, 83, 1.56), (x+lean, end-1, 82, 2.45),
                        (x+lean+1, end+2, 80, .72)], 10)
        fibre('wet', [(x-lean*.7+twist-.8, 293, 83, .25), (x-.7, 300, peak+1.49, .81),
                      (x+lean*.4-.7, 304, peak+.65, .18)], 6)
        fibre('pulse', [(x+lean*.4-.3, 305, peak+.7, .16),
                        (x+lean*.77-twist-.3, 309, 84.62, .84),
                        (x+lean*.89-.5, 313, 83.7, .14)], 6)

    # Turn the seam down the two cheeks, stitching it to the inner collar.
    for s in (-1, 1):
        def thread(finish, path):
            fibre(finish, [(x*s, y, z, r) for x, y, z, r in path])

        thread('skin', [(52,301,72.7,3), (62,302,75,4), (65,311,81,3.8),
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

    # The two drying outer roots disappear into the docking rails.
    for x, dx, length in ((-21,-9,45), (17,12,56)):
        fibre('resin', [(x,330,13,1.4), (x+dx*.33,342,11.6,2.6), (x-dx*.18,367,11.8,2.3),
                        (x+1,375,15,2.5), (x+2,381,13.3,2.3), (x+3,385,3,2.2),
                        (x+dx*.32,393,1.12,1.8), (x+dx*.8,380+length*.72,.54,1.04),
                        (x+dx,380+length,.12,.19)])
    # The middle one has forked and found both tracks. Leave the space
    # directly above the marine's helmet clear from the entrance camera.
    fibre('resin', [(0,330,13,1.4), (0,342,11.6,2.6), (0,367,11.8,2.3),
                    (1,375,15,2.5), (2,381,13.3,2.3), (3,385,3,2.2),
                    (1,393,1.12,1.94), (2,402,1.18,1.7), (9,411,.78,1.35),
                    (22,412,.57,1.05), (29,420,.82,.62), (29.4,424,.45,.21)])
    fibre('skin', [(1,393,1,1.3), (-7,404,.84,1.2), (-10,413,.62,1.01),
                   (-20,417,.43,.85), (-29,423,.32,.55), (-30,428,.36,.21)])

    fibre('skin', [(-24,394,1,1.1), (-32,398,.55,.95), (-41,398,.3,.64), (-46,402,0,.12)])
    fibre('resin', [(25,418,.82,.8), (31,420,.38,.72), (36,427,.3,.45), (42,429,0,.11)])
    fibre('skin', [(9,411,.79,.87), (15,417,.63,.66), (15,423,.12,.17)])

    # Tension webs run from the wetted bed onto the pressed feet. The
    # centre is starting to unzip, exposing a thread of violet resin.
    for j in range(8):
        x=-44+11*j
        y=289+j%3
        fibre('skin',[(x-1,y,78,1.3),(x+3,y+1,80.8,1.65),
                      (x+7,y+6,78,.68),(x+10,y+13,73,.37)],6)
        fibre('resin',[(x,306,74,.48),(x+3,312,82.5,.75),
                       (x+8,315,81.4,.86),(x+12,322+j%3,80,.48)],6)
    for s in (-1,1):
        fibre('skin',[(s*62,380,36,1.2),(s*67,381,18,1.6),(s*67,381,7,1.35),
                      (s*70,385,1.1,1.6),(s*75,400,1.3,1.2),(s*74,414,.65,.3)])
        fibre('resin',[(s*69,386,1.3,1.1),(s*54,383,1,1.2),
                       (s*45,383,1.3,1.7),(s*30,387,.9,1.2),
                       (s*29,413,1.3,1.4),(s*30,439,.74,.46)])
        fibre('wet',[(s*67,380,15,.13),(s*68,382,7,.62),
                     (s*71,387,1.94,.37),(s*73,395,1.35,.15)],6)
        for y in (397,405,416):
            fibre('skin',[(s*23,y-5,.05,.31),(s*28,y,1.95,.93),
                          (s*31,y+1,2.1,.88),(s*37,y+6,.09,.19)],6)
