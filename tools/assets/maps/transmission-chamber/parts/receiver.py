"""The last watch left the bypass open, its wrench still on the spindle."""

from kit.shapes import rect


def build(kit):
    kit.finishes.update({
        'jacket': ('paint', 0xE4A840, 0xFFDA78),
        'porcelain': ('paint', 0xD9CFB7, 0xFFF4D9),
        'grip': ('paint', 0xA7442C, 0xED8860),
        'honey': ('glow', 0xC58139),
    })

    def slab(finish, x, y, bottom, top, width, depth, corner, edge):
        kit.plate(rect(width / 32, depth / 32, corner), top - bottom,
                  at=(x / 32, -y / 32, bottom), edge=edge, finish=finish, wear=.32)

    slab('rubber', 338, 578, -.075, .085, 152, 124, .19, .035)
    slab('dark', 338, 591, .04, .34, 150, 96, .18, .056)
    slab('slate', 338, 591, .29, .43, 149, 94, .16, .046)
    slab('pad', 338, 601, .38, .49, 146, 72, .15, .035)

    # Extrude north/up profiles east along the common shaft axis.
    frame = ((0, 0, 1, 0), (1, 0, 0, -601 / 32),
             (0, 1, 0, 0), (0, 0, 0, 1))
    with kit.placed(matrix=frame):
        def casting(finish, west, east, profile, radius, bevel):
            kit.plate([((601 - y) / 32, z) for y, z in profile],
                      (east - west) / 32, r=radius, edge=bevel,
                      at=(0, 0, west / 32), finish=finish, wear=.38)

        casting('hull', 265, 327, [(633, .41), (568, .41), (568, 1.65),
                                   (599, 1.65), (633, .59)], .09, .052)
        casting('porcelain', 266, 326, [(631, .63), (566, .63), (566, 1.98),
                                         (596, 1.98), (631, .88625)], .14, .065)
        casting('slate', 384, 412, [(635, .39), (567, .39), (567, 1.71),
                                     (580, 2.19), (622, 2.19), (635, 1.71)], .14, .072)

        def barrel(finish, start, end, radius, bevel):
            kit.lathe([(0, 0), (radius - bevel, 0), (radius, bevel),
                       (radius, (end - start) / 32 - bevel),
                       (radius - bevel, (end - start) / 32), (0, (end - start) / 32)],
                      at=(0, 1.18, start / 32), sides=48, r=0, finish=finish)

        barrel('jacket', 325, 385, .91, .04)
        for start, end in [(323, 334), (376, 387)]:
            barrel('rubber', start, end, .967, .034)
        for start in (325, 380):
            barrel('steel', start, start + 5, 1.055, .036)
        barrel('dark', 367, 375, .938, .02)
        barrel('steel', 368.5, 373.5, .968, .025)
        barrel('iron', 410, 413, .79, .038)

    # The broad cheek slopes one metre down per metre south. Local +Z
    # points out of the cheek, +Y runs uphill toward the crown.
    with kit.placed(at=(295 / 32, -613 / 32, 1.44875), turn=(45, 0, 0)):
        def disc(finish, x, y, radius, low, high, sides=32):
            kit.lathe([(0, 0), (radius, 0), (radius, high - low), (0, high - low)],
                      sides=sides, r=.014, at=(x, y, low), finish=finish)

        disc('dark', -.23, .16, .43, -.09, .056)
        disc('brass', -.23, .16, .345, .031, .105)
        disc('pad', -.23, .16, .28, .078, .132)
        # Split jaw around the hex. The two flats and the exposed nut
        # stay visible through the mouth at the uphill end.
        with kit.placed(at=(-.23, .16, 0), turn=38):
            disc('steel', 0, 0, .181, .092, .30, 6)
            kit.lathe([(.165, .11), (.253, .11), (.253, .267), (.165, .267)],
                      sides=32, arc=278, turn=131, r=.019, finish='iron')
            kit.plate(rect(.145, .86, .055), .108, at=(0, -.58, .132),
                      finish='steel', edge=.027, wear=.72)
            kit.plate(rect(.238, .57, .086), .173, at=(0, -.89, .106),
                      finish='grip', edge=.041, wear=.48)
            disc('steel', 0, -1.03, .053, .25, .297, 8)
            # Keeper pin through the joint locks the captive jaw to the collar.
            disc('brass', 0, -.208, .054, .081, .293, 12)

        disc('dark', .55, .28, .181, -.06, .063)
        kit.lathe([(.111, .032), (.156, .032), (.156, .115), (.111, .115)],
                  sides=32, r=.012, at=(.55, .28, 0), finish='steel')
        kit.lathe([(0, 0), (.126, 0), (.126, .052), (0, .052)],
                  sides=32, r=.009, at=(.55, .28, .037), finish='live', group='reply')

    # The task lamp throws light down the slope without covering the ratchet.
    slab('dark', 268, 579, .46, 1.84, 9, 15, .08, .036)
    kit.pipe([(268/32,-579/32,1.72),(268/32,-579/32,2.43),
              (269/32,-592/32,2.43),(286/32,-592/32,2.43)],
             .071, ends=(None,None), n=12, finish='iron')
    slab('slate', 294, 590, 2.31, 2.53, 30, 10, .095, .046)
    slab('dark', 294, 591, 2.275, 2.35, 27, 8, .06, .025)
    slab('honey', 294, 594, 2.24, 2.358, 24, 6, .043, .019)

    # Insulated ridges along the socket flank and recessed clamp screws.
    for y in (579, 601, 623):
        slab('rubber', 398, y, 2.14, 2.215, 15, 3.2, .033, .012)
    for x in (272,319):
        for y in (573,589):
            kit.lathe([(0,0),(.07,0),(.07,.073),(0,.073)],sides=6,r=.007,
                      at=(x/32,-y/32,1.94),finish='iron')
