"""East pressure lock and recessed armoury. Local +Y is north."""


def build(kit):
    with kit.placed(at=(1264/32, -528/32, 0)):
        _lock(kit)
        _receiving(kit)


def _blocks(kit):
    def block(material, x, y, z, w, d, h, cut=0, group="static"):
        a, b = w/2, d/2
        path = [(-a,-b), (a,-b), (a,b), (-a,b)]
        if cut:
            path = [(-a+cut,-b), (a-cut,-b), (a,-b+cut), (a,b-cut),
                    (a-cut,b), (-a+cut,b), (-a,b-cut), (-a,-b+cut)]
        kit.plate(path, h, r=0, at=(x,y,z), finish=material, group=group)
    return block


def _lock(kit):
    b = _blocks(kit)
    b("dark", .67, 0, -.26, 1.34, 7.375, .25)
    for x in (.38, .94):
        b("steel", x, 0, -.08, .08, 6.62, .087)

    # Leaf envelope x=.426..894, |y| <= 3.15 after 1.55 m travel.
    for s, name in ((1, "door-left"), (-1, "door-right")):
        kit.pivot(name, (.66, s*.8, 0))

        def leaf(mat, x, y, z, w, d, h, cut=0):
            b(mat, x, s*y, z, w, d, h, cut, name)

        leaf("rubber", .66, .8, -.03, .32, 1.6, 2.46)
        leaf("slate", .66, .88, .04, .42, 1.41, 2.46, .09)
        leaf("steel", .66, .105, .02, .46, .18, 2.55, .045)
        leaf("ochre", .66, .31, .09, .468, .16, 2.44, .04)
        leaf("hull", .66, .97, 2.47, .28, 1.02, .09, .07)
        leaf("steel", .66, .96, 2.53, .105, .85, .06)
        for y in (.63, 1.29):
            leaf("gunmetal", .66, y, 2.48, .36, .14, .16, .035)
        for x in (.46, .86):
            for z in (.23, 1.42):
                leaf("pearl", x, .95, z, .065, .91, .86, .025)

        # Both pocket cheeks stop exactly at the 1.5 m half-aperture.
        for x in (.19, 1.13):
            b("hull", x, s*2.59, -.12, .36, 2.18, 2.96)
            b("slate", x, s*2.88, .12, .375, 1.53, 2.84, .09)
            b("steel", x, s*1.72, .03, .38, .44, 3.03, .06)
        b("gunmetal", .66, s*3.43, -.14, 1.32, .50, 3.15)
        b("dark", .66, s*2.58, 2.72, 1.19, 2.13, .32, .1)
        b("pearl", .66, s*2.84, 2.98, 1.25, 1.54, .17, .18)
        b("rubber", .66, s*2.91, 3.11, .83, 1.03, .08, .09)
        for i in range(6):
            b("dark", .66, s*(2.54+i*.145), 3.16, .71, .074, .09)
        b("armour", .66, s*1.81, 2.91, 1.31, .62, .34, .12)
        b("rubber", .66, s*1.81, 3.21, 1.04, .42, .11, .09)
        if s == 1:
            kit.pivot("door-lamp", (.66, 1.81, 3.32))
            b("signal", .66, 1.81, 3.29, .87, .27, .11, .06, "door-lamp")
        else:
            for x in (.36, .66, .96):
                b("brass", x, -1.81, 3.29, .19, .29, .09, .045)


def _receiving(kit):
    b = _blocks(kit)
    b("rubber", 5.12, 0, -.67, 7.6, 7.375, .49)
    for i in range(5):
        for j in range(4):
            b("gunmetal", 2.08+1.5*i, (j-1.5)*1.83, -.23, 1.47, 1.8, .13, .085)
    b("hull", 5.12, 3.49, -.25, 7.6, .39, 3.16)
    b("hull", 8.67, 0, -.29, .49, 7.37, 2.62)
    b("gunmetal", 5.1, -3.49, -.26, 7.6, .39, .87)
    for x in (1.62, 3.69, 6.06, 8.22):
        b("slate", x, 3.16, -.26, .32, .69, 3.29, .08)
        b("steel", x, 2.84, .13, .17, .12, 2.48)
        b("dark", x, -3.41, -.21, .44, .55, 1.02, .08)

    # Paired vented lockers flanking the open long-gun rack.
    for x in (2.24, 3.08, 6.7, 7.54):
        b("dark", x, 2.98, -.19, .82, .93, 2.59, .06)
        b("slate", x, 2.53, .03, .74, .17, 2.21, .05)
        b("rubber", x+.2, 2.44, .79, .15, .08, .49)
        b("brass", x+.2, 2.39, .88, .065, .07, .3)
        for z in (1.78, 1.91, 2.04):
            b("hull", x, 2.45, z, .51, .08, .067)
    b("rubber", 4.875, 3.15, -.2, 2.16, .57, 2.65)
    b("steel", 4.875, 2.63, .01, 2.17, .61, .22)
    for i in range(4):
        x = 4.15+i*.48
        b("dark", x, 2.58, .2, .16, .38, .49, .04)
        b("steel", x, 2.62, .62, .095, .14, 1.59)
        b("gunmetal", x, 2.62, .72, .21, .43, .69, .045)
        b("canvas", x, 2.4, .82, .14, .27, .29)
        b("ochre", x, 2.61, 1.36, .17, .29, .39, .04)
        b("dark", x, 2.62, 2.02, .15, .18, .24)
    b("steel", 4.875, 2.47, 1.47, 2.16, .11, .09)
    for x in (2.66, 4.875, 7.12):
        b("gunmetal", x, 2.9, 2.37, 1.8, 1.05, .28, .09)
        b("amber", x, 2.37, 2.41, 1.43, .13, .12)
    for y in (-2.47, 0, 2.47):
        b("dark", 8.39, y, -.21, .51, .31, 2.72, .07)
    for y in (-1.24, 1.24):
        b("slate", 8.07, y, -.19, 1.04, 1.96, .93, .12)
        b("dark", 8.07, y, .69, 1.12, 2.04, .15, .12)
        for dy in (-.64, .64):
            b("steel", 8.07, y+dy, .8, 1.08, .11, .09)
        b("amber", 8.42, y, 2.25, .16, 1.56, .13)
