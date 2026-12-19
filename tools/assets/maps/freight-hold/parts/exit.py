"""West freight lock. Local X points into the room, Y north along the track."""

from kit.shapes import rect


def build(k):
    with k.placed(at=(1, -476/32, 0)):
        # Square edge at the deck joint. The buried backing laps under the room.
        k.plate(rect(9, 8), .24, at=(-4.5, 0, -.24), finish='dark')
        k.plate(rect(.32, 6.96), .14, at=(-.04, 0, -.32), finish='hull')
        for s, group in ((1, 'door-left'), (-1, 'door-right')):
            _dock(k, s)
            _pocket(k, s)
            k.pivot(group, (-.54, s*.8, 0))
            _leaf(k, s, group)

        k.pivot('door-lamp', (.085, 1.94, 2.14))
        k.plate(rect(.12, .48, .035), .18, at=(.085, 1.94, 2.05),
                finish='signal', edge=.023, group='door-lamp')


def _dock(k, s):
    # Low loading banks recede into the adjoining hold.
    k.plate(rect(8.12, 1.48, .12), .69, at=(-4.92, s*3.13, -.09),
            finish='pad', edge=.045)
    for x in (-1.83, -4.49, -7.15):
        k.plate(rect(2.42, 1.29, .16), .73, at=(x, s*3.16, .51),
                finish='hull', edge=.06)
        k.plate(rect(.85, .27, .05), .32, at=(x, s*2.41, .44),
                finish='iron', edge=.035)
        k.plate(rect(.57, .13, .03), .12, at=(x, s*2.28, .68),
                finish='sodium', edge=.018)


def _pocket(k, s):
    # Cheeks stop at +/-1.56. The end plug starts at 3.32, past the
    # fully parked leaf (1.62 + 1.65). Only the roof spans the track.
    def shell(mat, x, start, end, bottom, top, depth, bevel=.025):
        k.plate(rect(depth, end-start, bevel*1.5), top-bottom,
                at=(x, s*(start+end)/2, bottom), finish=mat, edge=bevel)

    shell('hull', -.095, 1.56, 3.57, -.085, 2.34, .25)
    shell('dark', -.98, 1.56, 3.56, -.07, 2.36, .26)
    shell('rubber', -.54, 3.32, 3.55, -.1, 2.33, .77)
    shell('slate', -.55, 1.57, 3.54, 2.27, 2.48, 1.08, .045)
    shell('cold', -.535, 1.61, 2.26, 2.43, 2.57, 1.13, .032)
    shell('steel', .014, 1.59, 1.73, -.04, 2.46, .14)
    shell('slate', .012, 1.78, 2.48, .12, 1.89, .115)
    shell('iron', -.55, 2.42, 3.25, 2.41, 2.53, .68)
    if s > 0:
        shell('pad', .035, 1.63, 2.25, 1.96, 2.29, .16)
        # White task light on the inner lip of the north housing.
        shell('dark', -.21, 1.565, 2.22, 2.51, 2.65, .43)
        shell('halogen', -.014, 1.62, 2.16, 2.56, 2.68, .15, .018)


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
