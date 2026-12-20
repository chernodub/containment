"""Freight lock. Local Y runs north from the wall face into the roller bay."""

from math import pi
from mathutils import Matrix

from kit.shapes import rect, round_bar
from kit import surface


def build(kit):
    with kit.placed(at=(766/32, -48/32, 0)):
        _bay(kit)
        _frame(kit)
        for side, name in ((-1, 'door-left'), (1, 'door-right')):
            kit.pivot(name, (side*.76, .4, 0))
            _leaf(kit, side, name)
        kit.pivot('door-lamp', (0, 0, 1.6))
        for side in (-1, 1):
            _face(kit, 'signal', side*1.9375, -.18, 1.6, .32, .145, .09,
                  group='door-lamp')


def _face(k, finish, x, y, z, width, height, depth, group='static', recesses=()):
    # Front coordinate y, with the thickness extending north into the carrier.
    with k.placed(at=(x, y+depth, z)):
        with k.placed(matrix=Matrix.Rotation(pi/2, 4, 'X')):
            k.plate(rect(width, height, min(.055, height*.24, width*.24)), depth,
                    finish=finish, edge=min(.018, depth*.25), group=group,
                    recesses=recesses)


def _frame(k):
    for s, end in ((-1, 116/32), (1, 131/32)):
        x = s*(end+1.5)/2
        w = end-1.5
        # Separate cheeks leave the moving relief and rear skin clear.
        for y, d, mat in ((0, .15, 'hull'), (.68, .35125, 'gunmetal')):
            _face(k, mat, x, y, 1.12, w, 2.36, d)
        _face(k, 'dark', s*(end+3.25)/2, .09, 1.08, end-3.25, 2.32, .66)
        _drive(k, s, end)
        _face(k, 'slate', s*(end+2.36)/2, -.045, 1.13, end-2.42, 2.35, .13)
        _face(k, 'pearl', s*1.94, -.075, 1.15, .81, 2.39, .17,
              recesses=[(rect(.42, .94, .08, y=-.35), .055, .035)])
        _face(k, 'gunmetal', s*1.94, -.115, .16, .86, .43, .14)
        _face(k, 'steel', s*1.58, -.12, 1.23, .105, 1.93, .12)
        _face(k, 'rubber', s*1.9375, -.135, 1.6, .475, .30, .11)
        _face(k, 'dark', s*1.9375, -.15, 1.80, .51, .115, .13)

        # Piston visible through the maintenance slot below the status lens.
        _face(k, 'pad', s*1.94, -.034, .835, .38, .84, .093)
        for mat, r, a, b in [('steel', .066, .48, 1.29), ('ochre', .111, .36, .81),
                             ('dark', .129, .75, .88)]:
            k.sweep(round_bar(r, n=10), [(s*1.94, -.024, a), (s*1.94, -.024, b)],
                    finish=mat)

    # Narrow overhead track leaves the loading bed visible past the open leaves.
    _face(k, 'hull', 0, .22, 2.285, 3.36, .21, .41)
    _face(k, 'steel', 0, .15, 2.33, 3.25, .16, .14)
    _face(k, 'dark', 0, -.055, 2.24, 1.42, .17, .32)
    _face(k, 'halogen', 0, -.088, 2.22, 1.18, .069, .081)


def _leaf(k, s, group):
    def panel(mat, x, y, z, w, h, d, recesses=()):
        _face(k, mat, s*x, y, z, w, h, d, group, recesses)

    panel('gunmetal', .80, .36, 1.04, 1.57, 2.22, .23)
    panel('steel', .835, .28, 1.09, 1.41, 2.02, .16, [
        (rect(.99, 1.02, .13, x=s*.03, y=.24), .066, .055),
        (rect(.83, .21, .06, y=-.56), .052, .025),
    ])
    # Floating shield over the recessed ram, with a round service plug.
    panel('pad', .865, .316, 1.33, .91, .94, .08)
    panel('armour', .865, .213, 1.33, .81, .84, .145)
    for mat, radius, front in [('gunmetal', .31, .196), ('steel', .234, .18),
                               ('ochre', .149, .162)]:
        k.sweep(round_bar(radius, n=12), [(s*.865, front, 1.33),
                (s*.865, front+.045, 1.33)], finish=mat, group=group)
    panel('hull', .856, .295, .53, .78, .16, .08)
    panel('brass', .856, .248, .53, .64, .071, .09)
    panel('slate', .306, .206, 1.1, .18, 1.59, .13)
    panel('rubber', .058, .295, 1.05, .095, 2.18, .14)
    if s < 0:
        panel('pad', 0, .46, 1.03, .14, 2.16, .16)
    # Alternating lock shoes stop short of the opposite moving leaf.
    for z in ((.46, 1.46) if s < 0 else (.96, 1.96)):
        panel('dark', .112, .227, z, .21, .32, .16)
    for z in (.19, 1.99):
        panel('dark', .86, .245, z, 1.36, .135, .12)
        panel('ochre', 1.29, .191, z, .36, .19, .145)
        panel('brass', 1.29, .17, z, .19, .072, .065)


def _bay(k):
    # Past the sill, leave the pedestrian side clear. A short set of rollers
    # on the right feeds the next load, out of the sliding leaves' envelope.
    k.plate(rect(3.32, 4.12, .04), .25, at=(0, 2.03, -.29), finish='slate')
    walk = k.plate(rect(1.67, 3.84, .04), .14, at=(-.602, 1.89, -.158), finish='deck')
    surface.subdivide(walk,.25,above=-.024)
    surface.tint(walk, 0xD69956, lambda p: (p[:,1]+1.14)*.72, .87)
    for s in (-1, 1):
        x=s*1.55
        _face(k, 'gunmetal', x, .74, .41, .18, 1.1, 3.23)
        _face(k, 'ochre', x, 1.06, .85, .21, .29, 1.21)
        k.plate(rect(.119,.71,.023),.069,at=(x,1.905,.961),finish='warm')
        # Recessed runway lamps and their protective uprights.
        _face(k, 'hull', x, 2.39, .65, .213, 1.53, 1.63)
        k.plate(rect(.13, 1.18, .025), .07, at=(x, 3.17, 1.39), finish='amber')
        for y in (2.53, 3.81):
            k.plate(rect(.26, .15, .023), 1.61, at=(x, y, -.07), finish='slate')

    # A lit receiving rack closes the far end behind the waiting loads.
    _face(k, 'hull', 0, 3.87, .78, 3.12, 1.77, .21)
    _face(k, 'dark', 0, 3.72, 1.54, 2.93, .26, .30)
    for x in (-.74, .74):
        _face(k, 'warm', x, 3.667, 1.51, 1.18, .131, .117)
        _face(k, 'ochre', x, 3.801, .93, 1.29, .83, .14)
        for z in (.72, .96, 1.2):
            _face(k, 'dark', x, 3.745, z, 1.07, .107, .11)
    for x in (.31,1.427):
        _face(k, 'dark', x, 1.31, .035, .12, .19, 2.58)
    for i in range(7):
        y = 1.47+i*.231
        k.sweep(round_bar(.104, n=12), [(.303, y, .031), (1.41, y, .031)],finish='steel')
    for x, y, w, h in ((-.62, 2.98, 1.31, .43), (.82, 2.735, .95, .5)):
        z = -.033 if x<0 else .109
        k.plate(rect(w, 1.04, .075), h, at=(x, y, z), finish='canvas', edge=.035)
        k.plate(rect(w+.05, 1.09, .055), .115, at=(x, y, z+h-.04),
                finish='canvas', edge=.024)
        lid = k.plate(rect(w-.19, .82, .09), .084, at=(x, y, z+h+.044),
                      finish='hide', edge=.017)
        surface.subdivide(lid, .16, above=z+h+.1)
        surface.tint(lid, 0xFFAC51, lambda p, center=y-48/32: (p[:,1]-center+.46)*.84, .71)
        k.plate(rect(.33, .18, .03), .053, at=(x, y-.21, z+h+.103), finish='dark')
        for s in (-1, 1):
            _face(k, 'brass', x+s*w*.31, y-.601, z+h-.105, .17, .14, .099)
            k.plate(rect(.095, 1.13, .018), h+.108,
                    at=(x+s*w*.31, y, z+.04), finish='ochre')


def _drive(k, s, end):
    # The spindle runs down into the pocket. Twin hydraulic lines disappear
    # beneath the outboard fairing, with the return visible below.
    x = s*(end+2.36)/2
    w = end-2.42
    _face(k, 'hull', x, -.071, 1.23, w-.16, 1.62, .095)
    _face(k, 'pearl', x, -.125, 1.68, w-.28, .56, .125)
    _face(k, 'gunmetal', x, -.136, .35, w-.14, .52, .14)
    for offset in (-.17, .17):
        u = x+offset
        k.sweep(round_bar(.061, n=8), [(u, -.088, .51), (u, -.088, 1.48)],
                finish='brass' if s*offset < 0 else 'steel')
    _face(k, 'slate', x, -.163, .93, .61, .145, .15)

    k.plate(rect(end-1.54, 1, .045), .083, at=(s*(end+1.5)/2, .51, 2.24),
            finish='hull', edge=.015)
    k.plate(rect(.53, .97, .08), .115, at=(s*(end-.31), .51, 2.305),
            finish='pearl', edge=.023)
    for y, mat in ((.33, 'ochre'), (.68, 'steel')):
        k.sweep(round_bar(.072, n=10), [(s*2.15, y, 2.344),
                (s*(end-.45), y, 2.344)], finish=mat)
    for radius, top, mat in ((.46, 2.363, 'slate'), (.385, 2.387, 'rubber'),
                             (.305, 2.403, 'brass'), (.211, 2.42, 'steel')):
        k.sweep(round_bar(radius, n=16), [(s*2.045, .51, top-.063),
                (s*2.045, .51, top)], finish=mat)
