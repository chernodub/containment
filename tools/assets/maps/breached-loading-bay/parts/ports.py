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

            # The outer saddle is on the other side of two laminated panes.
            # Only the knuckle, rib ends and the short hydraulic link show.
            for y in (213,235,255):
                slab('iron', -side*25,y,18,24,7,18)
                slab('liner',-side*20,y,32,14,4,7)
            slab('seal',-side*20,240,26,15,30,12,2)
            slab('steel',-side*17,233,35,6,36,6)
            slab('dark',-side*15,244,36,9,13,9)
            # Deep jambs return to the crown, concealing the cut through
            # the pressure hull both left and right of the visiting pod.
            slab('rib',-side*56,228,-23,34,89,93,3)
            slab('hull',-side*59,237,53,24,78,20,2)
            slab('iron',-side*59,241,65,11,63,12,2)
            slab('hull',0,213,83,93,64,28,2)
            slab('rib',0,206,97,77,43,17,1)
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
                ring('iron', 70, 91, 61, 82, -12, 14, .8)
                ring('dark', 65, 87, 60, 80, -15, 11, .65)
                slab('pane',0,0,-12,64,84,5,.6)
                slab('pane',0,0,-5,65,87,5,.6)
                # Pin lights are recessed behind the glass, in the dark
                # opening between the rib ends and the distant field.
                for x,y,size in ((-6,-30,1.26),(3,16,.91),(7,-4,.56),(1,-13,.67),
                                 (-3,33,.52),(10,22,.58),(5,30,.79)):
                    k.plate(circle(size/32,n=7),1.2/32,edge=0,
                            at=p(x*side, y*side, -22),finish='star',group='stars')
                # Faint streaks in the laminate catch light from the sill.
                for x,y,w in [(-15,-27,9),(-24,-15,3),(18,26,5)]:
                    with k.placed(at=p(x,y,-1),turn=-34):
                        slab('glint',0,0,-2,w,38,4,.4)
                for x in (-38,38):
                    slab('slate',x,0,8,11,39,6,1)
                    slab('steel',x,2,12,3,28,3,.6)
                slab('dark',0,-49,7,54,9,8,1)
                slab('sky',0,-46,11,40,4,5,.5)
                for s in (-1, 1):
                    for row in (-40, 0, 40):
                        k.plate(circle(2.3/32, n=6), 4/32, edge=.5/32,
                                at=p(s * 39, row, 8.5), finish='iron')
                for x, y, length in ((-31, -24, 16), (31, 29, 11)):
                    slab('glassblue', x, y, .5, 2, length, 3, .4)

                # The lamp is set into the pressure rim, above its sill.
                slab('dark', 0, 50, 7, 28, 10, 5.5, 1.5)
                slab('halogen', 0, 50, 10, 22, 3.5, 4, .45)
                for x in (-28,28):
                    slab('seal',x,49,8,9,12,5,1)
