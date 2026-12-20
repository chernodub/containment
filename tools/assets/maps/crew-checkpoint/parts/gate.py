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
        kit.plate(path, h, r=0, edge=0, at=(x,y,z), finish=material, group=group)
    return block


def _lock(kit):
    b = _blocks(kit)
    b("dark", .67, 0, -.26, 1.34, 7.375, .195)
    for x in (.38, .94):
        b("steel", x, 0, -.16, .08, 6.62, .15)
    b("slate", .66, 0, -.17, .45, 3.32, .125)
    for x in (.16, 1.16):
        b("dark", x, 0, -.155, .25, 3.25, .12)
        for i in range(-5, 6):
            b("steel", x, i*.265, -.06, .18, .115, .05, .025)

    # Leaf envelope x=.39..93, |y| <= 3.15 after 1.55 m travel.
    for s, name in ((1, "door-left"), (-1, "door-right")):
        kit.pivot(name, (.66, s*.8, 0))

        def leaf(mat, x, y, z, w, d, h, cut=0):
            b(mat, x, s*y, z, w, d, h, cut, name)

        leaf("rubber", .66, .8, -.03, .32, 1.6, 2.46)
        leaf("slate", .66, .88, .04, .42, 1.41, 2.46, .09)
        leaf("steel", .66, .105, .02, .46, .18, 2.55, .045)
        leaf("ochre", .66, .31, .09, .468, .16, 2.44, .04)
        leaf("hull", .66, .97, 2.47, .28, 1.02, .075, .07)
        leaf("steel", .66, .96, 2.53, .105, .85, .105)
        for y in (.63, 1.29):
            leaf("gunmetal", .66, y, 2.48, .36, .14, .16, .035)
        for x in (.46, .86):
            for z in (.23, 1.42):
                leaf("pearl", x, .95, z, .065, .91, .86, .025)

        # Rack and bronze sliding shoes travel under the fixed drive housing.
        leaf("ochre", .66, .96, 2.535, .19, .98, .08)
        for y in (.63, 1.29):
            leaf("brass", .66, y, 2.595, .26, .105, .07, .025)
        for x in (.45, .87):
            leaf("rubber", x, .94, 1.11, .069, 1.05, .35)
            leaf("ochre", x, .94, 1.18, .092, .86, .18)
            for y in (.63, 1.25):
                leaf("steel", x, y, 1.135, .12, .09, .27)
        leaf("armour", .66, .31, 2.51, .38, .11, .095, .03)

        # Both pocket cheeks stop exactly at the 1.5 m half-aperture.
        for x in (.19, 1.13):
            b("hull", x, s*2.62, -.12, .36, 2.12, 2.96)
            b("slate", x, s*2.88, .12, .375, 1.53, 2.84, .09)
            b("steel", x, s*1.735, .03, .38, .41, 3.03, .06)
        for x in (.19, 1.13):
            b("rubber", x, s*1.57, .31, .245, .1, 2.37)
            b("ochre", x, s*1.55, .49, .19, .085, 2.06)
            for z in (.6, 2.17):
                b("amber", x, s*1.53, z, .13, .06, .26)
        b("gunmetal", .66, s*3.43, -.14, 1.32, .50, 3.15)
        b("dark", .66, s*2.58, 2.72, 1.19, 2.13, .32, .1)
        b("pearl", .66, s*2.84, 2.98, 1.25, 1.54, .17, .18)
        b("rubber", .66, s*2.91, 3.11, .83, 1.03, .08, .09)
        _drive(kit, b, s)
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
    _issue(kit, b)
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


def _drive(kit, b, s):
    # Exposed reduction hub with a split guard and two armoured feeds.
    y = s*2.88
    for radius, z, h, finish in ((.46, 3.2, .14, "dark"), (.385, 3.28, .12, "ochre"),
                                 (.29, 3.34, .08, "rubber"), (.19, 3.38, .1, "steel"),
                                 (.105, 3.44, .09, "brass")):
        kit.drum(radius, h, n=16 if radius > .11 else 6, at=(.66, y, z), finish=finish)
    for x in (.17, 1.15):
        b("gunmetal", x, y, 3.09, .2, 1.23, .21, .055)
        b("steel", x, y, 3.26, .13, .61, .095, .04)
        for sign in (-1, 1):
            b("ochre", x, y+sign*.435, 3.25, .23, .16, .13, .035)
    for x in (.49, .83):
        kit.hose([(x, s*2., 3.16), (x, s*2.22, 3.36), (x, s*2.59, 3.26)],
                 .05, ends=False, n=8, finish="brass")
    for dy in (-.49, .49):
        b("hull", .66, y+dy, 3.115, .49, .135, .14, .04)
        b("amber", .66, y+dy, 3.225, .34, .07, .065)


def _issue(kit, b):
    # Rubber standing mat with a worn central field and captive edge battens.
    b("rubber", 3.86, 0, -.14, 4.77, 3.15, .076, .28)
    b("canvas", 3.86, 0, -.087, 4.39, 2.79, .05, .23)
    for s in (-1, 1):
        b("ochre", 3.86, s*1.47, -.09, 3.98, .095, .057)
        for i in range(9):
            b("dark", 2.18+i*.42, s*1.19, -.06, .28, .22, .048, .045)
    # Captive threshold comb, flush with the issue-side mat.
    for i in range(-5,6):
        b("dark", 1.94, i*.184, -.056, .346, .08, .036, .026)
        b("steel", 1.82, i*.184, -.043, .12, .067, .036, .024)

    # Issue counter. One open magazine tin beside a latched transport case.
    for x, w in ((2.34, 1.05), (3.66, 1.36)):
        b("rubber", x, -2.35, -.15, w+.08, 1.15, .19, .09)
        b("canvas", x, -2.35, -.01, w, 1.07, .72, .085)
        for dx in (-.32*w, .32*w):
            b("dark", x+dx, -2.35, .02, .115, 1.12, .65)
            b("brass", x+dx, -2.91, .44, .14, .08, .19)
        b("steel", x, -2.89, .28, .38, .09, .095)
    b("ochre", 3.66, -2.35, .66, 1.43, 1.15, .19, .09)
    b("canvas", 3.66, -2.35, .81, 1.19, .89, .1, .08)
    for x in (3.23, 4.09):
        b("dark", x, -2.35, .8, .13, 1.18, .16)
    b("rubber", 2.34, -2.35, .67, .91, .89, .1, .05)
    for i in range(4):
        x = 2.025+i*.21
        for y in (-2.55, -2.15):
            if i == 1 and y == -2.55:
                continue
            b("gunmetal", x, y, .73, .17, .34, .25, .035)
            b("brass", x, y, .95, .09, .26, .095, .035)

    for x in (2.24, 3.08, 6.7, 7.54):
        b("ochre", x, 2.44, 1.33, .71, .1, .29)
        b("rubber", x-.13, 2.39, 1.38, .31, .075, .19)
        b("amber", x-.13, 2.35, 1.43, .2, .05, .08)
        b("canvas", x, 2.45, .18, .63, .09, .39, .03)
        b("ochre", x, 2.88, 2.61, .66, .73, .085, .09)
    for i in range(4):
        x = 4.15+i*.48
        b("steel", x, 2.42, 1.04, .125, .19, .31)
        b("dark", x, 2.53, 1.83, .14, .18, .12)
        b("brass", x, 2.62, 2.16, .18, .21, .065)
