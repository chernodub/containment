"""Two severed ends of the same load and a sealed cross-street case."""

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
        k.plate(outline([(x, -d) for x, d in points], r=0), top - bottom,
                at=(0, 0, bottom), finish=finish, wear=wear)

    def panel(x, half, a, b, bottom, top, finish, c=.035):
        l, r = x - half, x + half
        skin([(l+c, a), (r-c, a), (r, a+c), (r, b-c),
              (r-c, b), (l+c, b), (l, b-c), (l, a+c)], bottom, top, finish)

    def rod(x, d, z, h, radius, finish):
        k.plate(circle(radius, n=8), h, at=(x, -d, z), finish=finish, wear=.6)

    panel(0, w-.045, .045, length-.045, -.04, .135, 'dark', .13)
    paint = 'slate' if end == 'sealed' else 'enamel'
    panel(0, w-.16, .12, length-.13, .095, .19, 'pad' if end=='sealed' else 'tread', .09)
    if end != 'torn':
        panel(0, w-.21, .11, 1.92, .105, .365, paint, .10)
        for side in (-1, 1):
            panel(side*(w-.38)/2, (w-.65)/2, .28, 1.83, .32, .415,
                  'hull' if end=='sealed' else 'liner', .12)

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
            a,b = (2.03,3.45) if north else (.07,1.65)
            panel(s*1.73,.124,a,b,.124,.227,'liner')
            panel(s*.88,.048,a,b,.166,.208,'cold',.02)

    if end == 'open':
        # The roof is still carried by the rear bulkhead and both jambs.
        panel(0, w-.12, 1.765, 2.055, .115, 1.405, 'dark')
        panel(0, w-.24, 1.82, 2.105, .235, 1.28, 'slate')
        for x in (-1.36,-.46,.46,1.36):
            panel(x,.35,2.06,2.23,.245,1.17,'liner',.066)
            panel(x,.065,2.15,2.274,.261,1.22,'cold')
        for s in (-1,1):
            panel(s*2.018,.12,2.04,3.34,.173,.69,'enamel')
            panel(s*2.05,.14,2.24,2.39,.38,1.34,'steel')
        edge = [(-2.2, 3.32), (-1.25, 3.10), (-.93, 3.24),
                (.42, 2.16), (.65, 2.69), (1.55, 3.06), (2.2, 3.38)]
        skin([(-2.2, 1.78), *edge, (2.2, 1.78)], 1.29, 1.445, 'enamel')
        skin([(x, d+.035) for x, d in edge] + [(x, d-.063) for x, d in reversed(edge)],
             1.25, 1.465, 'cold', .8)
        return

    if end == 'torn':
        # Torn inner liner. Leave the dark pan visible through the bite.
        edge = [(-2.19, .12), (-1.27, .38), (-1.04, .24),
                (.42, 1.59), (.67, .98), (1.58, .48), (2.19, .15)]
        skin(edge + [(2.19, 1.97), (-2.19, 1.97)], .155, .315, 'enamel')
        skin([(x, d-.035) for x, d in edge] + [(x, d+.067) for x, d in reversed(edge)],
             .25, .385, 'cold', .8)
        skin([(-.82, .33), (-.31, .48), (.25, 1.24), (-.34, .78)],
             .15, .225, 'resin')

    # Folded lid over the door box. The transverse load has a short return.
    front = length-.255
    panel(0, w-.13, 1.77, front, .12, 1.385, 'dark', .07)
    panel(0, w-.19, 1.795, front+.045, 1.33, 1.455, paint, .095)
    if end == 'torn':
        for s in (-1, 1):
            panel(s*1.73, .14, 1.84, front-.035, 1.40, 1.52, 'cold')
            panel(s*.79, .65, 2.01, front-.18, 1.415, 1.495, 'liner', .16)
    else:
        # Recessed flood on the southwest corner, aimed down crane street.
        panel(-2.72,.389,front-.04,front+.18,1.105,1.474,'dark')
        panel(-2.72,.304,front+.089,front+.208,1.23,1.406,'sodium')

    for s in (-1, 1):
        centre = s*(w-.36)/2
        panel(centre, (w-.5)/2, front-.095, front+.085, .17, 1.335, 'slate')
        panel(centre, (w-.82)/2, front+.05, front+.112, .36, 1.17,
              'hull' if end=='sealed' else paint, .02)
        x = s*.34
        rod(x, front+.148, .155, 1.245, .055, 'steel')
        for z in (.235, 1.18):
            panel(x, .12, front+.025, front+.23, z, z+.115, 'iron')
        panel(s*.51, .245, front+.095, front+.215, .63, .735, 'red')
