"""One reporting circuit, a dormant terminal bank and a separate surveillance head."""

from kit.shapes import rect


def build(k):
    def pos(x, y, h):
        return x/32, -y/32, h

    def block(mat, x, y, h, width, depth, top, cut=.03, group='static'):
        k.plate(rect(width/32, depth/32, cut), top-h, edge=min(.018, (top-h)/4),
                at=pos(x,y,h), finish=mat, group=group)

    def wire(mat, radius, *points):
        k.pipe([pos(*p) for p in points], radius, bend=min(radius*1.6,.19),
               n=12, ends=(None,None), finish=mat)

    # A steel-framed, flush inspection raceway from the splice table to the
    # live drawers. The narrow reporting pair branches at the foot of the rack.
    k.finishes['trace'] = ('glow', 0x379F96)
    block('rubber', 944, 230, -.11, 24, 268, .012)
    for x in (934,954):
        block('iron', x, 229, -.05, 2.5, 264, .036)
    block('bus', 944, 230, -.06, 9, 266, .029)
    block('trace', 944, 230, -.025, 2.7, 264, .041)
    wire('bus', .128, (944,91,.38), (944,98,.38), (944,98,-.10))
    for y in (119,173,227,281,335):
        block('slate', 944, y, -.12, 24, 5, .065)
        block('steel', 944, y, .018, 13, 3, .083)

    block('dark', 572, 107, -.08, 744, 7, .014)
    block('trace', 572, 107, -.05, 744, 2.5, .029)
    for x in (226,313,436,534,650,784,870):
        block('iron', x, 107, -.04, 5, 9, .044)
    wire('enamel', .067, (200,108,-.05), (200,107,.08), (200,81,.08), (200,81,1.66))

    # The patch trays here have no lights of their own.
    for x in (171,229):
        block('dark', x, 78, .51, 24, 16, 2.83)
        for i in range(4):
            h = .68+i*.52
            block('slate', x, 85, h, 22, 7, h+.46)
            block('pad', x, 88, h+.09, 17, 4, h+.36)
            block('iron', x, 90, h+.14, 11, 3, h+.22)
    block('rubber', 200, 77, 1.13, 28, 17, 2.44)
    block('enamel', 200, 86, 1.28, 22, 12, 2.3)
    block('steel', 200, 86, 2.21, 26, 19, 2.36)
    block('dark', 200, 90, 1.42, 18, 12, 2.15)
    block('live', 200, 95, 1.59, 12, 6, 2.03, .07, 'beacon')
    for x in (195,205):
        wire('iron', .04, (x,81,2.24), (x,81,2.88), (x+2,81,3.04))

    # Wall yoke and rotatable camera. The bearing is bolted into the bulkhead.
    block('iron', 743, 77, 2.1, 25, 16, 2.88)
    block('dark', 743, 89, 2.26, 10, 25, 2.54)
    k.lathe([(0,0),(.22,0),(.22,.31),(0,.31)], sides=12, finish='iron', at=pos(743,98,2.43))
    k.pivot('eye', pos(743,98,2.71))
    block('hull', 743, 102, 2.61, 24, 33, 3.28, .09, 'eye')
    block('cold', 743, 101, 3.12, 28, 36, 3.38, .11, 'eye')
    for r, y, depth, mat in ((.285,114,.25,'iron'),(.232,120,.16,'pad'),(.147,124,.085,'sodium')):
        k.lathe([(0,0),(r,0),(r,depth-.024),(r-.018,depth),(0,depth)],
                sides=16, at=pos(743,y,2.94), turn=(90,0,0), finish=mat, group='eye')
