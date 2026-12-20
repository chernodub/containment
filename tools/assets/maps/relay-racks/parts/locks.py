"""Transmission shutters and the recessed cargo lock. Local +Y points outboard."""

from kit.shapes import rect


def build(kit):
    kit.finishes['lockCyan'] = ('glow', 0x6CBCCD)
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
    if sliding:
        # The guide rails end at a second, unlit pressure seal.
        block('night', 0, 5.29, -.14, 4.12, .29, 3.04, 0)
        for side in (-1,1):
            block('hull', side*.88, 5.13, -.05, 1.68, .21, 2.77, .035)
            block('dark', side*.83, 5.01, .38, 1.37, .16, 1.92, 0)
            block('iron', side*.17, 4.95, .18, .16, .21, 2.38, 0)
            block('slate', side*1.82, 4.89, .74, .44, .68, 2.19, .035)
            block('steel', side*1.82, 4.69, 2.64, .48, .47, .12, 0)
            block('dark', side*1.94, 3.97, .94, .36, 1.64, .39, 0)
            k.pipe([(side*1.89,3.27,1.25),(side*1.89,3.54,1.61),
                    (side*1.89,4.76,1.61)], .083, bend=.14, n=8,
                   ends=(None,None), finish='iron')
        # A telescoping threshold with inset rollers on both sides. A second
        # ribbed track can be seen continuing beyond the open leaves.
        for start, end in ((.04,1.31),(1.96,3.55),(3.62,5.17)):
            block('slate', 0, (start+end)/2, -.09, 2*half-.08, end-start, .119, .018)
            for s in (-1,1):
                block('dark', s*1.33, (start+end)/2, -.06, .48, end-start-.06, .124, .016)
                for i in range(5):
                    a = start+(end-start)*(i+.5)/5
                    block('iron', s*1.33, a, .015, .35, .117, .095, .014)
                block('enamel', s*.98, (start+end)/2, -.04, .08, end-start-.16, .094, .013)
        for s in (-1,1):
            block('cold', s*1.18, -.03, -.09, .69, .29, .145, .016)
            block('iron', s*1.05, -.13, -.03, .4, .26, .109, .014)
            block('enamel', s*1.05, -.24, -.04, .26, .2, .14, .016)
            block('dark', s*1.98, 3.19, .39, .76, .39, 2.45)
            block('lockCyan', s*1.63, 3.13, .94, .13, .26, 1.49)
    else:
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
            block('iron', 0, .34+n*.433, -.06, 2.51, .19, .115, .014)
        for s in (-1,1):
            block('brass', s*1.39, .16, -.09, .56, .3, .19)
            block('dark', s*1.39, .58, -.05, .56, .83, .129)
            block('cold', s*1.4, .38, -.03, .42, .24, .148)
            block('sodium', s*1.4, .45, .046, .31, .14, .089, .014)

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
            # Square hydraulic blocks, polished piston rods and dog shoes
            # on the vertical tracks either side of the opening.
            for z in (.21,1.83):
                block('dark', x, -.36, z,.71,.56,.47,.045)
                block('iron', x, -.62, z+.05,.50,.23,.37,.025)
                block('brass', x, -.71, z+.12,.37,.12,.23,.012)
            for dx in (-.22,.22):
                k.lathe([(0,0),(.078,0),(.078,1.31),(0,1.31)],sides=8,r=0,
                        finish='steel',at=(x+dx,-.546,.585))
            # Pillars take the weight of the track. Diffusers spill down the
            # jambs and onto the threshold while the central latch shows state.
            block('rubber', x, -.29, .51, .49, .31, 1.71)
            block('lockCyan', x, -.45, .68, .21, .14, 1.34)
            for z in (.45,2.1):
                block('iron', x, -.27, z, .65, .56, .17)
            # The track runs behind the wall. A 1.78 m stroke parks the
            # outer edge at 3.60 m, short of the end stop at 3.65 m.
            block('hull', s*2.7, 1.02, -.09, 2.02, .38, 2.59)
            block('dark', s*2.7, 2.12, -.1, 2.04, .28, 2.61)
            block('rubber', s*3.76, 1.58, -.08, .22, .97, 2.56)
            block('slate', s*2.76, 1.56, 2.41, 2.21, 1.44, .24, .045)
            block('iron', s*2.77, 1.59, 2.59, 1.55, .72, .18, .04)
            block('enamel', s*2.16, 1.59, 2.71, .24, .8, .12)
            # Exposed ram and thrust collars above each sealed pocket.
            block('dark', s*2.83, 1.55, 2.72, 1.86, .49, .19, 0)
            for a,b,r,mat in ((1.96,3.61,.093,'steel'), (2.76,3.58,.168,'hull'),
                              (2.71,2.85,.19,'iron'), (3.44,3.56,.19,'iron')):
                k.pipe([(s*a,1.55,2.96),(s*b,1.55,2.96)], r, n=8,
                       ends=(None,None), finish=mat)
            block('slate', s*2.04, 1.55, 2.81, .21, .56, .34, .018)
            block('brass', s*2.04, 1.55, 3.09, .12, .4, .11, 0)
            k.pivot(name, (s*.91, 1.62, 0))
            block('hull', s*.926, 1.63, -.05, 1.77, .41, 2.31, .035, name)
            block('cold', s*.94, 1.43, .14, 1.53, .2, 1.99, .05, name)
            block('slate', s*.99, 1.34, .39, 1.16, .12, 1.49, .03, name)
            block('rubber', s*.082, 1.39, .01, .164, .23, 2.19, .018, name)
            block('iron', s*.92, 1.6, 2.19, 1.74, .55, .15, .03, name)
            block('dark', s*.37, 1.58, 2.29, .32, .38, .09, .015, name)
            # Clamp bars travel with the leaf, inside the 1.21–1.98 pocket.
            for z in (.48,1.62):
                block('dark', s*.92, 1.33, z, 1.42, .15, .19, 0, name)
                block('iron', s*.91, 1.29, z+.04, 1.18, .12, .085, 0, name)
                block('steel', s*.29, 1.32, z-.04, .18, .2, .27, 0, name)
            block('hull', s*.56, 1.315, .76, .33, .16, .76, .018, name)
            block('iron', s*.56, 1.28, .88, .16, .12, .51, 0, name)
            # The sliding leaves carry interleaved pressure dogs with
            # clearance inside the slot behind the jambs.
            for z in (.27,.95,1.80):
                block('dark',s*.43,1.337,z,.77,.15,.295,.02,name)
                block('brass',s*.164,1.283,z+.042,.21,.115,.19,.014,name)
                block('iron',s*.61,1.271,z+.041,.38,.102,.2,.014,name)
            block('hull', x, 3.68, -.1, .79, 3.14, 1.04)
            block('enamel', x, 3.7, .87, .62, 3.08, .16)
            block('lockCyan', s*(half-.02), 3.42, .69, .14, .62, .13)
        else:
            block('rubber', x, 2.1, -.09, .82, 2.71, top)
            block('dark', x, 2.12, top-.16, .86, 2.64, .19)
            for y in (1.24, 2.77):
                block('iron', s*(half+.23), y, -.06, .71, .32, top+.16, .04)

    if sliding:
        # Forks transfer the lintel load into the side columns.
        for s in (-1,1):
            block('slate', s*1.91, .04, 2.68, .42, .63, .34, .022)
            block('iron', s*1.91, .04, 2.93, .26, .71, .15, 0)
            block('iron', s*1.16, .04, 2.83, 1.29, .21, .13, 0)
            block('hull', s*.61, .04, 2.72, .19, .54, .31, .018)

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
