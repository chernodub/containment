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
    panel(0, w-.16, .12, length-.13, .095, .19, 'pad', .09)
    if end != 'torn':
        panel(0, w-.21, .11, 1.92, .105, .365, 'slate', .10)
        for side in (-1, 1):
            panel(side*(w-.38)/2, (w-.65)/2, .28, 1.83, .32, .415, 'hull', .12)

    for s in (-1, 1):
        rail = s*(w-.18)
        panel(rail, .14, .09, length-.105, .07, .435, 'iron')
        panel(rail, .115, 1.79, length-.14, .37, 1.49, 'hull')
        panel(rail, .095, 1.815, length-.19, 1.45, 1.535, 'cold')
        # Socketed corner shoes, with a dark blind lifting pocket.
        for d, z in ((.215, .475), (length-.225, 1.57)):
            panel(s*(w-.22), .205, d-.195, d+.195, .082, z, 'slate', .075)
            panel(s*(w-.22), .105, d-.075, d+.075, z-.04, z+.018 if z > 1 else .50,
                  'rubber', .045)

    if end == 'open':
        # The roof is still carried by the rear bulkhead and both jambs.
        panel(0, w-.12, 1.765, 2.055, .115, 1.405, 'dark')
        panel(0, w-.24, 1.82, 2.105, .235, 1.28, 'rubber')
        edge = [(-2.2, 3.32), (-1.25, 3.10), (-.93, 3.24),
                (.42, 2.16), (.65, 2.69), (1.55, 3.06), (2.2, 3.38)]
        skin([(-2.2, 1.78), *edge, (2.2, 1.78)], 1.29, 1.445, 'slate')
        skin([(x, d+.035) for x, d in edge] + [(x, d-.13) for x, d in reversed(edge)], 1.25, 1.475, 'bone', .8)
        for s, depth in ((-1, 3.21), (1, 3.16)):
            panel(s*1.73, .14, 1.85, depth, 1.39, 1.52, 'hull')
            panel(s*1.73, .155, depth-.16, depth+.075, 1.21, 1.55, 'cold')
            rod(s*1.73, depth-.05, .86 if s < 0 else .69, .61, .061, 'steel')
        return

    if end == 'torn':
        # Torn inner liner. Leave the dark pan visible through the bite.
        edge = [(-2.19, .12), (-1.27, .38), (-1.04, .24),
                (.42, 1.59), (.67, .98), (1.58, .48), (2.19, .15)]
        skin(edge + [(2.19, 1.97), (-2.19, 1.97)], .155, .315, 'hull')
        skin([(x, d-.035) for x, d in edge] + [(x, d+.135) for x, d in reversed(edge)], .25, .385, 'bone', .8)
        for s, d in ((-1, .32), (1, .29)):
            panel(s*1.73, .14, d, 1.91, .21, .42, 'slate')
            panel(s*1.73, .155, d-.085, d+.16, .17, .465, 'cold')
            rod(s*1.73, d+.045, .37, .125, .065, 'steel')
        skin([(-.82, .33), (-.31, .48), (.25, 1.24), (-.34, .78)],
             .15, .225, 'resin')

    # Folded lid over the door box. The transverse load has a short return.
    front = length-.255
    panel(0, w-.13, 1.77, front, .12, 1.385, 'dark', .07)
    panel(0, w-.19, 1.795, front+.045, 1.33, 1.455, 'slate', .095)
    if end == 'torn':
        for s in (-1, 1):
            panel(s*1.73, .14, 1.84, front-.035, 1.40, 1.52, 'cold')
            panel(s*.79, .65, 2.01, front-.18, 1.415, 1.495, 'hull', .16)

    for s in (-1, 1):
        centre = s*(w-.36)/2
        panel(centre, (w-.5)/2, front-.095, front+.085, .17, 1.335, 'slate')
        panel(centre, (w-.82)/2, front+.05, front+.112, .36, 1.17, 'hull', .02)
        x = s*.34
        rod(x, front+.148, .155, 1.245, .055, 'steel')
        for z in (.235, 1.18):
            panel(x, .12, front+.025, front+.23, z, z+.115, 'iron')
        panel(s*.51, .245, front+.095, front+.215, .63, .735, 'red')
