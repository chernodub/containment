"""Recovery gas rack, bedside regulators and walking rail braces."""

from kit.shapes import rect, round_bar


def block(kit, x, y, z, w, d, h, finish):
    kit.plate(rect(w, d, min(.045, w / 4, d / 4)), h, at=(x, y, z),
              finish=finish, edge=.009, wear=.4)


def pipe(kit, path, r, finish, bend=0):
    kit.sweep(round_bar(r, n=8), path, bend, finish=finish, chamfer=0, wear=0)


def rack(kit):
    # A common shoe and two steel bands hold the bottles against the south return.
    block(kit, 40.89, -19.65, -.016, 1.18, .72, .181, "dark")
    block(kit, 40.89, -19.94, .10, 1.12, .17, 1.03, "petrol")
    for x, finish in ((40.62, "petrol"), (41.16, "cream")):
        with kit.placed(at=(x, -19.62, 0)):
            kit.lathe([(0, .13), (.19, .13), (.223, .21), (.223, 1.10),
                       (.21, 1.18), (.17, 1.24), (.085, 1.29), (.085, 1.34),
                       (0, 1.34)], 16, finish=finish, wear=.35)
            for z in (.36, .96):
                kit.lathe([(0, z), (.235, z), (.235, z + .085), (0, z + .085)],
                          16, finish="steel", wear=.7)
                block(kit, 0, -.22, z + .01, .20, .22, .065, "dark")
            pipe(kit, [(0, 0, 1.31), (0, 0, 1.55)], .065, "steel")
            kit.lathe([(0, 1.51), (.12, 1.51), (.12, 1.575), (.07, 1.575),
                       (.055, 1.55), (0, 1.55)], 12, finish="dark")
    pipe(kit, [(40.62, -19.62, 1.41), (41.46, -19.62, 1.41),
               (41.46, -19.62, .68),
               (41.46, -11.86, .68)], .047, "steel", .11)


def build(kit):
    rack(kit)
    with kit.prototype("bedside-regulator"):
        block(kit, 41.43, 0, .46, .32, .42, .53, "petrol")
        block(kit, 41.34, 0, .87, .43, .39, .16, "cream")
        # Recessed pressure dial and the knurled flow valve below it.
        for r, z, h, finish in ((.15, 1.015, .062, "dark"), (.12, 1.06, .029, "tape")):
            kit.lathe([(0, 0), (r, 0), (r, h), (0, h)], 14,
                      at=(41.32, 0, z), finish=finish)
        pipe(kit, [(41.33, -.015, 1.09), (41.25, .055, 1.09)], .014, "petrol")
        pipe(kit, [(41.30, 0, .70), (41.14, 0, .70)], .092, "steel")
        pipe(kit, [(41.16, 0, .70), (41.08, 0, .70)], .068, "rubber")

    # South arm of each recliner, allowing for the third chair's nine-degree yaw.
    for i, y in enumerate((-12.60, -14.58, -16.56, -18.54)):
        outlet = y - .61
        kit.instance("bedside-regulator", at=(0, outlet, 0))
        x, arm = (40.77, y - .50) if i == 2 else (40.90, y - .45)
        block(kit, x, arm, .53, .15, .16, .14, "petrol")
        pipe(kit, [(41.11, outlet, .70), (40.94, outlet, .67),
                   (40.69, outlet - .09, .32), (x - .37, outlet - .08, .27),
                   (x - .35, arm - .12, .51), (x - .17, arm - .09, .60),
                   (x, arm, .60)], .034, "hose", .095)

    # Wall sockets at the end posts of the outer walking bar.
    for y in (-28.64, -33.0):
        block(kit, 39.96, y, .30, .14, .44, .64, "petrol")
        pipe(kit, [(39.94, y, .43), (39.63, y, .79)], .05, "steel")
        pipe(kit, [(39.94, y, .79), (39.63, y, .79)], .065, "cream")
