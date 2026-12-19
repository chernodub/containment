"""Freight couplings. Local -X leads out of the bay, +Y is north."""

from kit.shapes import rect


def build(k):
    with k.placed(at=(28/32, -311/32, 0)):
        _lock(k, 111/32, True)
    with k.placed(at=(1484/32, -312/32, 0)), k.mirrored():
        _lock(k, 118/32, False)


def _lock(k, span, sliding):
    # Flush square butt joint, with the splice entirely below the walking plane.
    length = 9
    k.plate(rect(length, 2*span), .24, at=(-length/2, 0, -.24),
            finish='slate' if sliding else 'tread', edge=0)
    k.plate(rect(.32, 2*span-.18), .14, at=(-.04, 0, -.32), finish='hull')
    with k.placed(at=(-.21, 0, 0)):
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
        k.plate(rect(.17,2.29,.02),.12,at=(x,s*1.145,-.104),finish='dark',edge=.012)
    # Two raised lips leave a recessed channel for the cable bundle.
    k.plate(rect(7.62, 1.23, .09), .46, at=(-4.96, s*2.83, -.09),
            finish='pad', edge=.035)
    for y, width, height, finish in ((2.35, .29, .64, 'liner' if sliding else 'tread'),
                                     (3.29, .28, .84, 'hull')):
        k.plate(rect(7.54, width, .06), height, at=(-4.98, s*y, .28),
                finish=finish, edge=.04)
    for y, finish in ((2.64, 'glassblue'), (2.84, 'iron'), (3.04, 'marine' if sliding else 'brass')):
        k.pipe([(-8.66, s*y, .59), (-1.31, s*y, .59)], radius=.078,
               ends=(None, None), n=10, finish=finish)
    for x in (-8.57, -6.18, -3.79, -1.4):
        k.plate(rect(.32, .84, .055), .52, at=(x, s*2.82, .29),
                finish='slate', edge=.035)


def _pocket(k, s, span, sliding):
    # Only the roof spans the track. Parked tips stop at 3.27.
    def shell(mat, x, start, end, bottom, top, depth, bevel=.025):
        k.plate(rect(depth, end-start, bevel*1.5), top-bottom,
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
    if s > 0:
        if sliding:
            shell('pad', .075, 1.63, 2.25, 1.96, 2.29, .16)
        shell('dark', -.21, 1.565, 2.22, 2.51, 2.65, .43)
        shell('halogen' if sliding else 'sodium', -.014, 1.62, 2.16,
              2.56, 2.70, .15, .018)


def _leaf(k, s, group):
    def slab(mat, x, start, end, bottom, top, depth, bevel=.022):
        k.plate(rect(depth, end-start, bevel*1.5), top-bottom,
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
