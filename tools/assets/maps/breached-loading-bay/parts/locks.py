"""Freight couplings. Local -X leads out of the bay, +Y is north."""

from kit.shapes import circle, rect


def build(k):
    with k.placed(at=(28/32, -311/32, 0)):
        _lock(k, 111/32, True)
    with k.placed(at=(1484/32, -312/32, 0)), k.mirrored():
        _lock(k, 118/32, False)


def _lock(k, span, sliding):
    # Flush square butt joint, with the splice entirely below the walking plane.
    length = 9
    k.plate(rect(length, 2*span, 0), .24, at=(-length/2, 0, -.24),
            finish='slate' if sliding else 'tread', edge=0)
    k.plate(rect(.32, 2*span-.18, 0), .14, at=(-.04, 0, -.32), finish='hull')
    with k.placed(at=(-.21, 0, 0)):
        _corridor(k, span, sliding)
        for s, name in ((1, 'door-left'), (-1, 'door-right')):
            _pocket(k, s, span, sliding)
            _bank(k, s, sliding)
            if sliding:
                k.pivot(name, (-.54, s*.8, 0))
            _leaf(k, s, name if sliding else 'static')

        if sliding:
            k.pivot('door-lamp', (.14, 1.94, 2.14))
            k.plate(rect(.12, .48, .035), .18, at=(.14, 1.94, 2.05),
                    finish='signal', edge=.023, group='door-lamp')


def _bank(k, s, sliding):
    # A recessed sill continues past each pair of leaves.
    for x in (-7.16,-3.15):
        k.plate(rect(.17, 2.18, 0),.12,at=(x,s*1.10,-.104),finish='dark',edge=0)
    # Two raised lips leave a recessed channel for the cable bundle.
    k.plate(rect(7.62, 1.23, 0), .46, at=(-4.96, s*2.83, -.09),
            finish='pad', edge=0)
    for y, width, height, finish in ((2.35, .29, .64, 'liner' if sliding else 'tread'),
                                     (3.29, .28, .84, 'hull')):
        k.plate(rect(7.54, width, 0), height, at=(-4.98, s*y, .28),
                finish=finish, edge=0)
    for y, finish in ((2.64, 'glassblue'), (2.84, 'iron'), (3.04, 'marine' if sliding else 'brass')):
        k.plate(circle(.078, n=6), 7.35, at=(-8.66, s*y, .59), turn=(0, 90, 0), edge=0, finish=finish)
    for x in (-8.57, -6.18, -3.79, -1.4):
        k.plate(rect(.32, .84, 0), .52, at=(x, s*2.82, .29),
                finish='slate', edge=0)


def _pocket(k, s, span, sliding):
    # Only the roof spans the track. Parked tips stop at 3.27.
    def shell(mat, x, start, end, bottom, top, depth, bevel=.025):
        k.plate(rect(depth, end-start, 0), top-bottom,
                at=(x, s*(start+end)/2, bottom), finish=mat, edge=bevel)

    # Set the front skin clear of the hooked shoes at X = -.185.
    shell('hull', -.025, 1.56, span, -.085, 2.34, .25)
    shell('dark', -.98, 1.56, span-.04, -.07, 2.36, .26)
    shell('rubber', -.54, 3.32, span-.05, -.13, 2.33, .88)
    shell('slate', -.55, 1.57, span-.08, 2.27, 2.48, 1.08, .045)
    shell('cold', -.535, 1.61, 2.26, 2.43, 2.57, 1.13, .032)
    shell('steel', .08, 1.59, 1.73, -.04, 2.46, .14)
    shell('slate', .09, 1.78, 2.48, .12, 1.89 if s > 0 else .97, .115)
    shell('iron', -.55, 2.42, 3.25, 2.41, 2.53, .68)
    # A motor and the visible end of each toothed rack face the bay.
    shell('marine',.108,2.52,3.19,.25,1.71,.16)
    shell('dark',.158,2.58,3.13,.48,1.49,.12)
    for z in (.61,.96,1.31):
        shell('iron',.204,2.63,3.08,z,z+.104,.112)
    shell('saffron',.104,2.41,3.29,1.73,1.92,.166)
    if sliding:
        shell('dark',.10,1.78,2.4,.42,.76,.14)
        shell('halogen',.15,1.847,2.34,.52,.62,.109,.016)
        shell('iron',.138,1.77,2.414,.643,.78,.159)
    if s > 0:
        if sliding:
            shell('pad', .075, 1.63, 2.25, 1.96, 2.29, .16)
        shell('dark', -.21, 1.565, 2.22, 2.51, 2.65, .43)
        shell('halogen' if sliding else 'sodium', -.014, 1.62, 2.16,
              2.56, 2.70, .15, .018)


def _leaf(k, s, group):
    def slab(mat, x, start, end, bottom, top, depth, bevel=.022):
        k.plate(rect(depth, end-start, 0), top-bottom,
                at=(x, s*(start+end)/2, bottom), finish=mat,
                edge=bevel, group=group)

    slab('hull', -.59, .014, 1.62, -.055, 2.07, .42)
    slab('rubber', -.368, .018, .15, -.03, 2.04, .1, .014)
    slab('cold', -.377, .18, 1.54, .16, 1.96, .18, .04)
    slab('slate', -.293, .36, 1.39, .39, 1.73, .1)
    slab('steel', -.32, .19, 1.52, 1.87, 2.09, .12)
    slab('cold', -.546, .21, 1.57, 2.01, 2.17, .57, .035)
    slab('iron', -.54, .43, 1.4, 2.13, 2.195, .26, .014)

    # Offset shoes hook over the centre seam on alternate levels. Their
    # noses run in front of the opposite gasket or above the opposite skin.
    for z in ((.22, 1.12) if s > 0 else (.67, 1.57)):
        slab('iron', -.246, -.062, .33, z, z+.32, .122)
    slab('steel', -.665 if s > 0 else -.409, -.064, .35,
         2.105, 2.225, .21)


def _corridor(k, span, sliding):
    light = 'halogen' if sliding else 'sodium'
    casing = 'marine' if sliding else 'saffron'

    def box(mat, x, y, z, length, width, height, cut=0):
        k.plate(rect(length, width, min(.04,cut)), height, at=(x, y, z),
                finish=mat, edge=min(.025,cut))

    # Recessed freight shutter beyond the two cable troughs.
    box('hull', -8.57, 0, -.12, .42, span*2, 2.45)
    box('rubber', -8.34, 0, .04, .18, 4.24, 2.15)
    for i in range(5):
        box('tread' if i < 2 else 'slate', -8.24, 0, .09+i*.4,
            .13, 3.78, .35)
    box('dark', -8.27, 0, 2.06, .62, 4.56, .38, .1)
    box(light, -8.02, 0, 2.15, .17, 1.56, .1)

    for s in (-1, 1):
        def side(mat, x, y, z, length, width, height, cut=0):
            box(mat, x, s*y, z, length, width, height, cut)

        # Aluminium wheel paths flank a replaceable rubber bed. One panel
        # on the north side has been changed with its runners still on.
        for i, (x, length) in enumerate(((-5.15, 3.72), (-2.23, 1.56))):
            patch = i and s > 0 and sliding
            side('deck' if patch else 'tread', x, 1.06, -.06, length, 2.06, .078, .12)
            side('iron', x, 1.21, -.04, length-.12, .38, .076)
            side('cold' if patch else 'deck', x+.08, 1.19, -.02, length-.38, .16, .07)
            for j in range(4 if i else 8):
                side('dark', x-length/2+.24+j*.45, .49, -.03, .12, .67, .063)

        # Cable tray terminates in a high return drive behind the jamb.
        side('hull', -1.67, 2.66, .32, .87, 1.49, 1.58, .12)
        side(casing, -1.65, 2.72, 1.73, .72, 1.13, .29, .09)
        side('dark', -1.63, 2.71, 1.99, .38, .83, .11)
        side('iron', -1.66, 2.27, .92, .37, .82, .58)
        side(light, -1.53, 1.92, .48, .24, .12, 1.12)
        side('dark', -1.52, 1.89, 1.54, .52, .26, .21)
        # Exposed piston between the insulated ram and its bearing block.
        side('dark', -.55, 2.84, 2.49, .49, .72, .19)
        side('steel', -.55, 2.53, 2.47, .19, .74, .15)
        side(casing, -.55, 3.09, 2.59, .54, .15, .16)
        side('signal' if sliding else 'sodium', -.55, 2.68, 2.63, .22, .09, .09)

        # High back rail and two shielded work lights above the bundle.
        side('hull', -4.95, 3.31, .76, 6.98, .27, .83)
        for x in (-6.18, -3.79):
            side('slate', x, 3.13, .68, .47, .55, 1.03)
            side('dark', x, 2.89, 1.34, 1.24, .48, .34, .09)
            side(light, x, 2.66, 1.39, .87, .15, .14)
            side('iron', x, 2.82, .77, .19, .81, .12)
