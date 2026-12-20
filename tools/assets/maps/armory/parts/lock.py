"""The inside throw has torn the dog out of the sliding armour."""

from kit.shapes import box_tube, rect, round_bar


def _point(x, y, z):
    return x/32, -y/32, z


def build(kit):
    # Plan bounds in layout units, elevations in metres.
    def block(mat, left, right, north, south, bottom, top, radius=1, edge=.018):
        kit.plate(rect((right-left)/32, (south-north)/32, radius/32),
                  top-bottom, at=_point((left+right)/2, (north+south)/2, bottom),
                  finish=mat, edge=edge, wear=.68)

    _sill(kit, block)
    _winch(kit, block)
    # The long spine disappears behind a split guide casting.
    block('hull', 130, 149, 145, 353, -.08, 2.64, 3, .06)
    block('gunmetal', 130, 174, 236, 273, -.06, 2.81, 3, .05)
    block('rubber', 133, 166, 269, 280, -.04, 2.75, 2)
    block('slate', 135, 161, 248, 360, .025, 2.69, 3, .055)
    block('dark', 138, 155, 244, 357, 2.63, 2.73, 2)
    block('steel', 142, 147, 240, 351, 2.68, 2.765)
    block('gunmetal', 130, 174, 267, 364, -.05, .24, 2, .04)

    # Broad clipped nose, with the strike plate sunk between its cheeks.
    outline = [(131, 346), (131, 361), (138, 370), (165, 370),
               (173, 361), (173, 346), (163, 339), (140, 339)]
    kit.plate([(x/32, -y/32) for x, y in outline], 2.89, at=(0, 0, -.04),
              r=.065, edge=.085, finish='pearl', wear=.64)
    block('gunmetal', 136, 168, 365, 372, .10, 2.56, 2, .04)
    block('slate', 138, 166, 369, 373, .77, 2.47, 1.5, .035)
    block('dark', 135, 169, 366, 374, .12, .72, 2, .035)

    # Low receiver with two open throats and a common backstop.
    block('hull', 130, 174, 596, 646, -.06, .16, 2)
    block('slate', 130, 174, 615, 646, .12, .64, 3, .045)
    block('dark', 134, 170, 619, 639, .60, .69, 2)
    for left, right in ((130, 139), (149, 155), (165, 174)):
        block('pearl', left, right, 596, 620, .11, .68, 1.5, .032)
    for x in (144, 160):
        block('steel', x-4, x+4, 371, 380, .23, .58, 1.2, .035)
        block('rubber', x-5.5, x+5.5, 597, 617, .13, .19)
        block('pad', x-5.3, x+5.3, 613, 617, .15, .60)


    # Exposed ram and torn clevis. The rod ends short of the rotated dog.
    block('hull', 158, 168, 270, 345, .17, 1.79, 2, .04)
    block('dark', 156, 169, 271, 296, 1.68, 2.20, 2, .04)
    block('steel', 159, 166, 294, 310, 1.87, 2.07)
    block('brass', 157, 168, 293, 298, 1.79, 2.15)
    for x in (159, 165):
        block('steel', x-1.6, x+1.6, 315, 324, 1.74, 2.04, .6)
    kit.sweep(box_tube(.13, .11), [_point(162, 321, 1.94),
              _point(162, 314, 2.12), _point(162, 311, 2.24)],
              bend=0, finish='ochre')
    kit.drum(.30, .32, n=12, at=_point(166, 324, 1.59),
             turn=(0, 90, 0), finish='dark')
    # The manual bar has been pulled over the inboard edge of the nose.
    kit.sweep(box_tube(.155, .172), [_point(169, 324, 1.59),
              _point(170, 335, 2.24), _point(168, 339, 2.976),
              _point(143, 354, 2.976)], bend=.161, finish='shoe')
    kit.drum(.115, .14, n=8, at=_point(171, 324, 1.59),
             turn=(0, 90, 0), finish='steel')
    kit.drum(.113, .4, n=10, at=_point(145, 353, 2.976),
             turn=(0, 90, 211), finish='rubber')
    block('dark', 157, 168, 343, 357, 2.785, 2.942, 1.6)
    # Under the clevis, a shielded lamp shines onto the release and the deck.
    block('gunmetal', 164, 174, 298, 316, 1.28, 1.56, 1.4)
    block('halogen', 171, 174, 300, 314, 1.22, 1.335, .7, .009)
    block('dark', 163, 173, 275, 295, 2.18, 2.566, 2)
    block('halogen', 165, 173.5, 292, 296, 2.315, 2.442, .5, .012)
    block('slate', 162, 174, 274, 295, 2.493, 2.632, 1.6)
    block('steel', 165, 174, 303, 311, 1.49, 1.635, .7)

    # Throw housing and its knurled grip stand proud of the crushed steel.
    block('pad',138,166,371,375,.87,2.38,1.3)
    for x in (143,161):
        block('steel',x-2,x+2,371,378,1.02,2.39,.75)
        block('ochre',x-3,x+3,372,379,1.26,1.78,1)
    block('dark',133,171,369,378,2.42,2.63,1.5)
    block('warm',137,166,376,379,2.448,2.561,.6,.01)
    block('russet',132,138,346,363,2.712,2.915,1)
    for y in (344,362):
        kit.drum(.074,.106,n=6,at=_point(152,y,2.872),finish='dark')
    # A flattened canvas gauntlet just outside the guide shoe.
    with kit.placed(at=_point(193, 344, 0), turn=-31):
        kit.plate(rect(.203, .204, .04), .057, at=(0, 0, -.012),
                  edge=.014, finish='hide', wear=1)
        kit.plate(rect(.217, .111, .022), .077, at=(0, -.116, -.01),
                  edge=.016, finish='dark')
        for i, length in enumerate((.122, .16, .145, .101)):
            kit.plate(rect(.044, length, .014), .042,
                      at=((i-1.5)*.047, .076+length/2, -.009),
                      edge=.009, finish='hide')
        kit.plate(rect(.063, .13, .023), .05, at=(-.106, .022, -.01),
                  turn=38, edge=.011, finish='hide')


def _sill(k,b):
    # The two sliding toes disappear into an oil-wet rack between steel cheeks.
    k.plate(rect(3.47,6.69,.105),.082,edge=.015,at=_point(74,488,-.072),
            finish='oiled',group='stock')
    b('gunmetal',128,177,379,597,-.068,.009,1,.008)
    for x in (144,160):
        b('rubber',x-4.1,x+4.1,373,602,-.052,.019,.7,.008)
        b('steel',x-6.2,x-3.5,373,602,-.035,.029,.6,.007)
        b('steel',x+3.5,x+6.2,373,602,-.035,.029,.6,.007)
        for start,end in ((383,423),(425,529),(531,591)):
            b('dark',x-.85,x+.85,start,end,-.022,.03,.35,.006)
    for n in range(25):
        y=385+n*8.5
        b('steel' if n<6 else 'slate',129,136,y,y+3.1,-.027,.023,.24,.006)
    for y in (410,566):
        b('hull',30,118,y-8,y+8,-.028,.02,1.1,.008)
        for i in range(12):
            x=34+i*7
            b('canvas',x,x+4.4,y-6,y+6,-.032,.03,.55,.009)
    for x in (27,119):
        b('dark',x-2,x+2,428,548,-.029,.021,.5,.006)
    # The long guide terminates at two opposed rubber buffers and a return worm.
    for x in (142,162):
        b('gunmetal',x-7,x+7,616,645,.58,.764,1)
        k.drum(.181,.109,n=12,at=_point(x,630,.801),finish='steel')
        k.drum(.108,.109,n=6,at=_point(x,630,.839),finish='dark')
        b('ochre',x-4,x+4,616,620,.43,.796,.61)
    for y in (599,608):
        b('brass',131,138,y,y+3,.562,.715,.5)


def _winch(k,b):
    # Exposed reduction gear, high-pressure lines and a split carrier frame.
    b('hull',92,135,174,348,-2.16,1.42,4,.058)
    b('slate',100,137,241,346,1.325,1.675,3,.035)
    b('dark',104,133,250,341,1.61,1.767,2)
    for x in (109,124):
        for mat,y,z,r,length in [('steel',287,1.921,.103,2.81),
                                 ('gunmetal',270,1.922,.181,1.37),
                                 ('ochre',287,1.929,.211,.178),
                                 ('steel',323,1.919,.177,.257)]:
            k.drum(r,length,n=10,at=_point(x,y,z),turn=(90,0,0),finish=mat)
        k.sweep(round_bar(.062,n=8),[_point(x,260,1.86),_point(x,238,1.91),
                _point(x,227,2.54),_point(143,227,2.54)],bend=.123,finish='brass')
    for y in (248,303,333):
        b('slate',98,135,y-3,y+3,1.53,2.064,1.4)
    b('gunmetal',89,139,292,347,-2.105,.13,2)
    with k.placed(at=_point(117,342,0)):
        k.drum(.719,.59,n=16,at=(0,0,1.822),finish='hull')
        k.drum(.591,.243,n=16,at=(0,0,2.151),finish='dark')
        for n in range(12):
            with k.placed(turn=n*30):
                k.plate(rect(.197,.136,0),.165,at=(.537,0,2.175),
                        edge=.013,finish='steel')
        k.drum(.477,.145,n=16,at=(0,0,2.291),finish='brass')
        k.drum(.318,.127,n=12,at=(0,0,2.358),finish='gunmetal')
        k.drum(.176,.125,n=6,at=(0,0,2.43),finish='steel')
    b('hull',126,164,203,239,2.38,2.794,2)
    for y in (249,268,298,327):
        b('slate',130,157,y-3,y+3,2.45,2.853,1.4)
        b('steel',138,148,y-2,y+2,2.806,2.902,.7)
    for x in (131,156):
        b('dark',x-2,x+2,223,343,2.524,2.713,.8)
    # A hooded task light is folded over the end of the release.
    k.sweep(round_bar(.082,n=8),[_point(152,274,2.51),_point(152,274,3.221),
            _point(166,284,3.221)],bend=.119,finish='steel')
    b('gunmetal',156,174,281,300,3.074,3.306,2)
    b('pearl',158,173,283,297,3.235,3.363,1)
    b('halogen',157,173,298,302,3.082,3.194,.8,.013)
