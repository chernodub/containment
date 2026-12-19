"""Transmission shutters and the recessed cargo lock. Local +Y points outboard."""

from kit.shapes import rect


def build(kit):
    kit.finishes['lockCyan'] = ('glow', 0x327D83)
    with kit.placed(at=(375/32, -18/32, 0)):
        _lock(kit, 56/32, True)
    with kit.placed(at=(1316/32, -562/32, 0), turn=-90):
        _lock(kit, 58/32, False)


def _lock(k, half, sliding):
    def block(mat, x, y, z, width, depth, height, edge=.025, group='static'):
        k.plate(rect(width, depth, edge*1.5), height, at=(x, y, z),
                finish=mat, edge=edge, group=group, wear=.68 if sliding else .89)

    length = 5.25 if sliding else 3.6
    block('deck' if sliding else 'tread', 0, length/2, -.24, 2*half, length, .24, 0)
    block('hull', 0, 0, -.34, 2*half-.1, .32, .16)
    if not sliding:
        block('night', 0, 3.43, -.08, 3.85, .3, 2.64)
        block('pad', 0, 3.24, .04, 3.48, .19, 2.28)
        # Ribbed threshold and worn aprons sit on the same pair of guides
        # as the cargo walkway on the other side of the overhead bearing.
        for sign in (-1, 1):
            block('slate', sign*.81, 3.12, -.06, 1.58, .24, 2.55, .055)
            block('iron', sign*.13, 3.04, .08, .18, .24, 2.42)
            block('dark', sign*.78, 3.07, 2.35, 1.38, .52, .21)
            block('brass', sign*.67, 2.94, 2.42, .56, .22, .21)
            block('iron', sign*1.38, 1.51, -.06, .16, 3.07, .095)
            block('sodium', sign*1.26, 2.52, -.02, .08, .51, .041)
        for n in range(6):
            block('dark', 0, .34+n*.433, -.06, 2.51, .19, .095, .014)

    for s, name in ((-1, 'door-left'), (1, 'door-right')):
        # The near cargo jamb is cut down to expose the landing.
        top = 2.62 if sliding or s < 0 else .86
        x = s*(half+.34)
        block('hull', x, .36, -.12, .78, 1.04, top+.12, .05)
        block('slate', x, -.15, .08, .68, .28, top-.14, .045)
        block('iron', s*(half+.045), -.21, -.05, .18, .32, top+.08)
        block('cold' if sliding else 'brass', x, .22, top-.11, .75, .99, .19)
        block('dark', x, -.18, -.07, .81, .48, .41, .04)

        if sliding:
            # The track runs behind the wall. A 1.78 m stroke parks the
            # outer edge at 3.60 m, short of the end stop at 3.65 m.
            block('hull', s*2.7, 1.02, -.09, 2.02, .38, 2.59)
            block('dark', s*2.7, 2.12, -.1, 2.04, .28, 2.61)
            block('rubber', s*3.76, 1.58, -.08, .22, .97, 2.56)
            block('slate', s*2.76, 1.56, 2.41, 2.21, 1.44, .24, .045)
            block('iron', s*2.77, 1.59, 2.59, 1.55, .72, .18, .04)
            block('enamel', s*2.16, 1.59, 2.71, .24, .8, .12)
            k.pivot(name, (s*.91, 1.62, 0))
            block('hull', s*.915, 1.63, -.05, 1.81, .41, 2.31, .035, name)
            block('cold', s*.94, 1.43, .14, 1.53, .2, 1.99, .05, name)
            block('slate', s*.99, 1.34, .39, 1.16, .12, 1.49, .03, name)
            block('rubber', s*.086, 1.44, .01, .15, .23, 2.19, .018, name)
            block('iron', s*.92, 1.6, 2.19, 1.74, .55, .15, .03, name)
            block('dark', s*.37, 1.58, 2.29, .32, .38, .09, .015, name)
            block('hull', x, 3.68, -.1, .79, 3.14, 1.04)
            block('enamel', x, 3.7, .87, .62, 3.08, .16)
            block('lockCyan', s*(half-.02), 3.42, .69, .14, .62, .13)
        else:
            block('rubber', x, 2.1, -.09, .82, 2.71, top)
            block('dark', x, 2.12, top-.16, .86, 2.64, .19)
            for y in (1.24, 2.77):
                block('iron', s*(half+.23), y, -.06, .71, .32, top+.16, .04)

    # A narrow lintel carries one shielded practical above the clear opening.
    h = 2.85 if sliding else 2.4
    y = -6/32 if sliding else -5/32
    span = 2*half+.62 if sliding else half+.84
    block('dark', 0 if sliding else .53-span/2, .04, h-.25, span, .36, .29, .035)
    block('pad', 0, y+.05, h-.15, .95, .38, .26)
    if sliding:
        k.pivot('door-lamp', (0, y, h))
    block('live' if sliding else 'sodium', 0, y-.13, h-.055, .66, .23, .21,
          .018, 'door-lamp' if sliding else 'static')
