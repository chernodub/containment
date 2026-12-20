"""Two severed ends of the same load and a sealed cross-street case."""

from kit import surface
from kit.shapes import circle, outline


def build(k):
    # Local x from centre, d south from the north edge. The first 1.75 m
    # is a low tray even where a casting or a broken rod caps the rail.
    for x, y, width, length, end in (
        (524, 284, 152, 112, 'open'),
        (524, 556, 152, 158, 'torn'),
        (1004, 214, 220, 82, 'sealed'),
    ):
        with k.placed(at=(x / 32, -y / 32, 0)):
            _case(k, width / 64, length / 32, end)


def _case(k, w, length, end):
    def skin(points, bottom, top, finish, wear=.35):
        part = k.plate(outline([(x,-d) for x,d in points],r=0),top-bottom,
                       at=(0,0,bottom),finish=finish,wear=wear)
        if finish=='blue':
            surface.tint(part,0x1B3442,lambda p: surface.noise(p,2,3),.52)
            surface.tint(part,0xBC996E,lambda p: surface.noise(p,3,7)**5,.37)

    def panel(x, half, a, b, bottom, top, finish, c=.035):
        l, r = x - half, x + half
        skin([(l+c, a), (r-c, a), (r, a+c), (r, b-c),
              (r-c, b), (l+c, b), (l, b-c), (l, a+c)], bottom, top, finish)

    def rod(x, d, z, h, radius, finish):
        k.plate(circle(radius, n=8), h, at=(x, -d, z), finish=finish, wear=.6)

    panel(0, w-.045, .045, length-.045, -.04, .135, 'dark', .13)
    paint = 'blue'
    panel(0, w-.16, .12, length-.13, .095, .19, 'pad' if end=='sealed' else 'tread', .09)

    def flute(x, a, left, right, z, direction=1):
        # Pressed crowns terminate on the rake of the cut. The bright
        # cross-section sits just proud of the folded skin.
        l, r = x-.138, x+.138
        skin([(l,a), (r,a), (r,right), (l,left)], z-.033, z+.076, paint)
        if left != right:
            lip = direction*.032
            skin([(l,left-2*lip), (r,right-2*lip), (r,right+lip),
                  (l,left+lip)], z-.045, z+.088, 'cold', .85)

    def ripped(edge, start, z, direction):
        def depth(x):
            for (l,a), (r,b) in zip(edge, edge[1:]):
                if l <= x <= r:
                    return a+(b-a)*(x-l)/(r-l)

        # A timber core exposed between the painted sheet and steel liner.
        for shift, bottom, top, finish in (
            (.108, -.171, -.103, 'liner'), (.075, -.121, -.035, 'wood'),
            (0, -.052, 0, paint),
        ):
            skin([(-2.16,start), *((x,d+direction*shift) for x,d in edge),
                  (2.16,start)], z+bottom, z+top, finish)
        skin([(x,d+direction*.026) for x,d in edge] +
             [(x,d-direction*.044) for x,d in reversed(edge)],
             z-.061, z+.019, 'cold', .85)
        for x in (-1.35, -.48, -.045, .415, 1.31):
            flute(x, start+direction*.019, depth(x-.138), depth(x+.138), z, direction)

    if end != 'torn':
        panel(0, w-.21, .11, 1.92, .105, .365, paint, .10)
        count = 7 if end == 'sealed' else 5
        for i in range(-count, count+1):
            flute(i*.407, .23, 1.82, 1.82, .365)
        panel(0, w-.28, .115, .265, .32, .47, 'steel')

    if end != 'sealed':
        # Fitted dunnage with empty round canister seats. The last two
        # capped tins are still clipped into the back of the rack.
        north = end == 'open'
        a,b = (2.18,3.43) if north else (.055,1.71)
        row = 3.065 if north else .414
        seats = [(-.43,row), (.43,row)]
        if north:
            seats += [(-1.29,row), (1.29,row), (-.43,2.485), (.43,2.485)]
        tray = k.plate(outline([(-1.902,-a),(1.902,-a),(1.902,-b),(-1.902,-b)],r=0),
                .104, holes=[circle(.252,x,-d,n=12) for x,d in seats],
                at=(0,0,.169), finish='wood', wear=.62)
        surface.subdivide(tray,.175,above=.266)
        surface.tint(tray,0x493227,lambda p: surface.noise(p,3,18),.58)
        for x,d in seats:
            rod(x,d,.168,.042,.239,'rubber')
            for side in (-1,1):
                panel(x+side*.248,.054,d-.06,d+.06,.243,.291,'brass',.012)
            if d != row:
                rod(x,d,.196,.24,.221,'canvas')
                rod(x,d,.408,.075,.233,'steel')
                rod(x,d,.46,.061,.137,'copper')

    for s in (-1, 1):
        rail = s*(w-.18)
        panel(rail, .14, .09, length-.105, .07, .435, 'iron')
        panel(rail, .115, 1.79, length-.14, .37, 1.49, paint)
        panel(rail, .095, 1.815, length-.19, 1.45, 1.535, 'cold')
        # Socketed corner shoes, with a dark blind lifting pocket.
        for d, z in ((.215, .475), (length-.225, 1.57)):
            panel(s*(w-.22), .205, d-.195, d+.195, .082, z, paint, .075)
            panel(s*(w-.22), .105, d-.075, d+.075, z-.04, z+.018 if z > 1 else .50,
                  'rubber', .045)

    if end != 'sealed':
        # The four long extrusions end in hollow sockets at both fractures.
        # Their flanges have been peeled back in opposite directions.
        north = end == 'open'
        for x, depth, bite in ((-1.73,3.21,.28),(-.88,3.13,.34),
                               (.89,2.77,.87),(1.73,3.16,.33)):
            a,b = (1.85,depth) if north else (bite,1.9)
            t = b if north else a
            z = 1.49 if north else .426
            panel(x,.102,a,b,z-.152,z,'liner')
            panel(x,.145,t-.106,t+.106,z-.196,z+.04,'bone')
            panel(x,.074,t-.063,t+.063,z-.028,z+.061,'dark',.023)
            if abs(x)>1:
                # Broken cam locks hang under the roof, with the other half
                # still gripped by the shallow tray on the south side.
                rod(x,t,.68 if north else .13,.71 if north else .29,.069,'steel')
                panel(x,.117,t-.109,t+.109,.76 if north else .27,
                      .89 if north else .363,'brass')
        for s in (-1,1):
            # Cam levers fold inwards against their keepers.
            d = 3.21 if north else .33
            z = .79 if north else .31
            panel(s*1.52,.244,d-.054,d+.062,z,z+.09,'copper')
            panel(s*1.34,.132,d-.087,d+.081,z-.022,z+.116,'red')

        # The keeper folds back into the rail. No loose latch or projecting
        # edge hangs over the transverse walk.
        d = length-.095 if end=='open' else .094
        panel(0,1.897,d-.054,d+.054,.112,.228,'iron')
        for side in (-1,1):
            panel(side*.88,.123,d-.066,d+.066,.173,.305,'copper')
    if end == 'open':
        # The roof is still carried by the rear bulkhead and both jambs.
        panel(0, w-.12, 1.765, 2.055, .115, 1.405, 'dark')
        panel(0, w-.24, 1.82, 2.105, .235, 1.28, 'slate')
        for x in (-1.36,-.46,.46,1.36):
            panel(x,.35,2.06,2.23,.245,1.17,'liner',.066)
            panel(x,.065,2.15,2.274,.261,1.22,'cold')
        for s in (-1,1):
            panel(s*2.018,.12,2.04,3.34,.173,.69,paint)
            panel(s*2.05,.14,2.24,2.39,.38,1.34,'steel')
        edge = [(-2.2, 3.32), (-1.25, 3.10), (-.93, 3.24),
                (.42, 2.16), (.65, 2.69), (1.55, 3.06), (2.2, 3.38)]
        ripped(edge, 1.78, 1.445, 1)
        return

    if end == 'torn':
        edge = [(-2.19, .12), (-1.27, .38), (-1.04, .24),
                (.42, 1.59), (.67, .98), (1.58, .48), (2.19, .15)]
        ripped(edge, 1.97, .402, -1)

    # Folded lid over the door box. The transverse load has a short return.
    front = length-.255
    panel(0, w-.13, 1.77, front, .12, 1.385, 'dark', .07)
    panel(0, w-.19, 1.795, front+.045, 1.33, 1.455, paint, .095)
    if end == 'torn':
        for s in (-1, 1):
            panel(s*1.73, .14, 1.84, front-.035, 1.40, 1.52, 'cold')
        for i in range(-3,4):
            flute(i*.436, 1.86, front-.085, front-.085, 1.455)
        panel(0, w-.29, 1.77, 1.912, 1.383, 1.547, 'steel')
    else:
        for x in (-2.01,-.72,.72,2.01):
            panel(x,.398,1.803,front-.082,1.421,1.512,'iron',.051)
            panel(x,.24,1.877,front-.155,1.464,1.555,'blue',.042)
        # Recessed flood on the southwest corner, aimed down crane street.
        panel(-2.72,.389,front-.04,front+.18,1.105,1.474,'dark')
        panel(-2.72,.304,front+.089,front+.208,1.23,1.406,'sodium')

    for s in (-1, 1):
        centre = s*(w-.36)/2
        panel(centre, (w-.5)/2, front-.095, front+.085, .17, 1.335, 'slate')
        panel(centre, (w-.82)/2, front+.05, front+.112, .36, 1.17,
              paint, .02)
        for offset in (-.26, 0, .26):
            panel(centre+offset*(w-.82), .082, front+.087, front+.172,
                  .399, 1.141, paint, .018)
        for z in (.295, 1.054):
            panel(s*(w-.475), .218, front+.065, front+.205, z, z+.136, 'steel')
        x = s*.34
        rod(x, front+.148, .155, 1.245, .055, 'steel')
        for z in (.235, 1.18):
            panel(x, .12, front+.025, front+.23, z, z+.115, 'iron')
        panel(s*.51, .245, front+.095, front+.215, .63, .735, 'red')
