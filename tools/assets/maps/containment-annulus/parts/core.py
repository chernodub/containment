"""Reactor shared profile. The two eccentric conductors ride opposed forks."""

from kit.shapes import arc, circle, outline, rect


def segment(k, inner, outer, start, end, bottom, top, finish, group='static'):
    n = max(4, round((end-start)/6))
    rim = arc(0, 0, outer, start, end, n) + arc(0, 0, inner, end, start, n)
    k.plate(outline(rim, .022), top-bottom, at=(0, 0, bottom),
            edge=min(.025, (top-bottom)*.24), finish=finish, group=group)


def spindle(k):
    # The load path continues below the service opening down to the raft.
    k.lathe([(0, -13.96), (1.55, -13.96), (1.55, -8.1), (1.14, -7.5),
             (1.14, -5.41), (.74, -5.05), (0, -5.05)], finish='ash', sides=28)
    k.lathe([(.42, -5.43), (1, -5.43), (1, -5.12), (.67, -4.78),
             (.67, -4.12), (.42, -4.12)], finish='steel', sides=32)
    k.plate(circle(.455), 5.12, at=(0, 0, -5.28), finish='indigo', edge=.045)
    # Continuous light behind a small number of longitudinal ceramic mullions.
    for i, (z1, z2) in enumerate([(-4.22, -2.37), (-2.32, -1.02), (-.94, -.20)]):
        k.lathe([(.4, z1), (.478, z1), (.478, z2), (.4, z2)],
                sides=32, finish='uv', group=f'flux-{i}')
    for angle in range(0, 360, 60):
        with k.placed(turn=angle):
            k.plate(rect(.13, .082, .012), 4.12, at=(.46, 0, -4.31), finish='violet')
    # Three broad keyways lock the crown onto the live column.
    k.lathe([(0, -.32), (.52, -.32), (.52, -.185), (.43, -.113), (0, -.113)],
            sides=36, finish='ceramic')
    k.plate(circle(.38), .088, finish='plasma', at=(0, 0, -.148), group='flux-2')
    for a in range(30, 360, 120):
        with k.placed(turn=a):
            k.plate(rect(.37, .125, .04), .145, at=(.33, 0, -.18), finish='steel')
    k.plate(circle(.18, n=6), .106, at=(0, 0, -.13), finish='lamp', group='flux-2')


def conductor(k, side, height):
    # The round bore remains on axis. The wide lobe terminates in a brass dog.
    shift = side * .45
    def rim(radius, bore, lo, hi, finish):
        k.plate(circle(radius, shift, 0, 42), hi-lo, holes=[circle(bore, n=32)],
                at=(0, 0, lo), finish=finish, edge=min(.034, (hi-lo)*.27), wear=.34)

    with k.placed(at=(0, 0, height)):
        rim(1.09, .43, -.24, .19, 'indigo')
        rim(1.14, .46, -.26, -.096, 'pad')
        rim(1.14, .44, .005, .217, 'enamel')
        with k.placed(at=(shift, 0, 0)):
            segment(k, 1.068, 1.139, 193, 347, -.112, .035, 'beam',
                    'flux-2' if side < 0 else 'flux-1')
            # The inset follows the eccentric outside edge until the bore.
            a = 180 if side < 0 else 0
            segment(k, .813, .952, a-80, a+80, .163, .25, 'violet')
            segment(k, .842, .917, a-73, a+73, .223, .268, 'brass')
        with k.placed(turn=180 if side < 0 else 0):
            k.plate(rect(.69, .50, .097), .53, at=(1.34, 0, -.235), finish='conductor')
            k.plate(rect(.38, .32, .045), .099, at=(1.32, 0, .262), finish='dark')
            k.plate(circle(.114, n=8), .12, at=(1.32, 0, .32), finish='steel')
            # Two arms on a common yoke run into a full-depth bearing in the shield.
            k.plate(rect(.58, 1.28, .10), .61, at=(2.51, 0, -.41), finish='shell')
            for sign in (-1, 1):
                y = sign*.295
                k.plate(rect(1.27, .216, .048), .34, at=(1.9, y, -.207), finish='steel')
                k.plate(rect(.78, .116, .023), .105, at=(1.96, y, .085), finish='violet')
                k.plate(rect(.29, .32, .046), .424, at=(2.3, y, -.234), finish='ceramic')
            k.plate(rect(.97, .175, .03), .155, at=(2.055, 0, -.149), finish='brass')


def shielding(k):
    # There is no missing sector. On the near side the armour steps down
    # beneath the rim around the aperture into the lower service gallery.
    k.lathe([(2.81, -10.2), (3.61, -10.2), (3.61, -.49), (3.32, -.49),
             (3.20, -.75), (3.20, -3.2), (2.81, -3.56)], sides=64, finish='ash')
    for i in range(4):
        a = i * 90
        top = (-.56, -.64, -.56, -2.9)[i]
        with k.placed(turn=a):
            segment(k, 2.64, 3.49, -42, 42, -8.32, top-.14, 'indigo')
            segment(k, 2.59, 3.43, -39, 39, top-3.5, top-.07, 'shell')
            segment(k, 2.51, 3.45, -38, 38, top-.42, top, 'violet')
            segment(k, 2.60, 3.32, -34, 34, top-.12, top+.095, 'ceramic')
            segment(k, 2.49, 2.65, -33, 33, top-.66, top-.16, 'dark')
            segment(k, 2.458, 2.53, -29, 29, top-.5, top-.30, 'uv', 'flux-1')
            for turn in (-27, 0, 27):
                with k.placed(turn=turn):
                    k.plate(rect(1.02, .24, .035), .32,
                            at=(3.02, 0, top-.16), finish='iron')
                    k.plate(rect(.69, .132, .02), .115,
                            at=(3.04, 0, top+.11), finish='steel')
        with k.placed(turn=a+45):
            k.plate(rect(.68, .69, .08), 6.72, at=(3.1, 0, -7.08), finish='dark')
            k.plate(rect(.53, .46, .06), .32, at=(3.07, 0, -.57), finish='edge')
            k.plate(rect(.35, .29, .035), .18, at=(3.07, 0, -.364), finish='steel')
    # Under the dropped southern shield two shoes meet at a recessed
    # inspection hatch. Keep the socket in view under the two forks.
    segment(k, 2.08, 3.33, 232, 308, -5.4, -1.04, 'dark')
    segment(k, 2.12, 2.98, 256, 284, -1.26, -.86, 'iron')
    segment(k, 2.23, 2.88, 258, 282, -.97, -.79, 'ash')
    segment(k, 2.32, 2.56, 263, 277, -.84, -.73, 'brass')
    for a,b in ((231,257), (283,309)):
        segment(k, 2.10, 3.39, a, b, -1.46, -.58, 'shell')
        segment(k, 2.16, 3.13, a+1, b-1, -.65, -.49, 'steel')
        segment(k, 2.25, 2.83, a+2, b-2, -.56, -.41, 'edge')
        segment(k, 2.32, 2.426, a+4, b-4, -.49, -.37, 'beam', 'flux-0')
    for sign in (-1, 1):
        with k.placed(turn=270+sign*29):
            k.plate(rect(.9, .51, .08), 2.61, at=(3.08, 0, -3.56), finish='shell')


def build(k):
    with k.placed(at=(576/32, -432/32, 0)):
        k.plate(circle(3.84, n=48), .60, at=(0, 0, -14.4), finish='night')
        shielding(k)
        with k.placed(at=(0, 1, 0)):
            spindle(k)
            conductor(k, -1, -.932)
            conductor(k, 1, -2.265)
