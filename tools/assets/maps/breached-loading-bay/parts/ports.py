"""Pressure windows. The exterior field is far behind each angled pane."""

from kit.shapes import circle, outline, rect


def build(k):
    def p(x, y, z):
        return x / 32, -y / 32, z / 32

    def slab(finish, x, y, z, w, depth, h, bevel=1):
        k.plate(rect(w / 32, depth / 32, bevel / 32), h / 32,
                edge=bevel / 32, finish=finish, at=p(x, y, z))

    fields = (
        ((-19,-29,1.3), (6,-25,2.1), (-9,-14,1.2), (-16,7,3.8),
         (12,11,1.6), (-5,22,1), (10,30,1.5), (-23,30,1.1), (6,-38,1.4), (-2,-46,1.2)),
        ((-13,-29,2.2), (8,-15,1.5), (21,-12,3.8), (-9,6,1.6),
         (-3,25,2.9), (15,14,1), (22,30,1.4), (-24,18,1), (2,-36,1.3), (-21,-43,1.1)),
    )
    for side, field in zip((-1, 1), fields):
        with k.placed(at=p(928 + side * 148, 0, 0)):
            # An uninterrupted plane normal to the sightline. No horizon
            # or wall/floor corner can appear in the pressure window.
            with k.placed(at=p(0, 201, -32), turn=(36, 0, 0)):
                # The dark field returns to the frame on three sides.
                # All faces are unlit, including the edges in the cutaway.
                slab('void', 0, 7, -6, 91, 126, 7, .35)
                slab('void', 0, -55, -4, 90, 4, 122, .35)
                for s in (-1, 1):
                    slab('void', s*42, 4, -3, 4, 116, 84, .35)
                for x, y, size in field:
                    k.plate(circle(size/64, n=8), 3/32, edge=.13/32, at=p(x, y, 0),
                            finish='star' if size > 2 else 'halogen', group='stars')
                    if size > 3:
                        slab('halogen', x, y, -.2, .75, 7.5, 2.4, .18)

            # A rolled edge of the outer pod skin passes behind the jamb.
            def skin(path, bottom, height, finish):
                section = outline([((x - 148) * side / 32, -y / 32)
                                   for x, y in path], r=.5 / 32)
                k.plate(section, height / 32, edge=.5 / 32,
                        at=p(0, 0, bottom), finish=finish)

            skin([(74, 194), (94, 195), (119, 213), (130, 228),
                  (133, 243), (129, 255), (119, 265), (96, 275),
                  (86, 270), (99, 242), (74, 211)], -17, 47, 'enamel')
            skin([(118, 213), (131, 228), (134, 243), (130, 256),
                  (121, 264), (118, 262), (126, 253), (129, 243),
                  (126, 229), (114, 215)], 28, 4, 'cold')

            for s in (-1, 1):
                slab('hull', s*40, 261, -8, 12, 30, 118, 2)
                slab('steel', s*40, 261, 97, 9, 29, 15, 2)
            slab('slate', 0, 292, -8, 89, 23, 18, 2)
            slab('hull', 0, 252, 99, 89, 21, 17, 2)
            # Local +Y climbs the glass, +Z faces the player.
            with k.placed(at=p(0, 280, 64), turn=(66, 0, 0)):
                def ring(finish, w, h, aperture, length, base, thickness, edge):
                    k.plate(rect(w/32, h/32, 9/32), thickness/32,
                            holes=[rect(aperture/32, length/32, 6/32)],
                            edge=edge/32, at=p(0, 0, base), finish=finish)

                ring('cold', 89, 111, 70, 91, -6, 16, 1.4)
                ring('rubber', 75, 96, 65, 86, -7, 14, 1)
                slab('pane', 0, 0, -3, 70, 89, 5, .6)
                for s in (-1, 1):
                    for row in (-40, 0, 40):
                        k.plate(circle(2.3/32, n=6), 4/32, edge=.5/32,
                                at=p(s * 39, row, 8.5), finish='iron')
                for x, y, length in ((-31, -24, 16), (31, 29, 11)):
                    slab('glassblue', x, y, .5, 2, length, 3, .4)

                # The lamp is set into the pressure rim, above its sill.
                slab('dark', 0, 50, 7, 28, 10, 5.5, 1.5)
                slab('halogen', 0, 50, 10, 17, 2.5, 4, .45)
