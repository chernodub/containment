"""Cutaway strongroom. Plan dimensions in game units, elevations in metres."""
from kit.shapes import circle, rect


def slab(k, finish, left, north, right, south, foot, crown, radius=1.5, wear=.65):
    k.plate(rect((right-left)/32, (south-north)/32, radius/32), crown-foot,
            at=((left+right)/64, -(north+south)/64, foot),
            finish=finish, wear=wear, r=0, edge=min(.018, (crown-foot)*.2, radius/64))


def walls(k):
    # Single casting across both elbows, including the eight-unit sill.
    plan = [(444,234), (444,310), (504,310), (504,302),
            (902,302), (902,570), (968,570), (968,234)]
    k.plate([(x/32, -y/32) for x,y in plan], .41, at=(0,0,-.12),
            finish='hull', r=.035, edge=.018)
    slab(k, 'hull', 444,510,556,702, -.12,.29, 3)
    for x,y,u,v in [(444,234,968,302), (902,302,968,570), (444,510,556,702)]:
        slab(k, 'iron', x+1,y+1,u-1,v-1, .23,.32, 2, .92)
        slab(k, 'jade', x+1.12,y+26,u-1.12,v-1, .27,.96, 3)
        slab(k, 'dark', x+2,y+26.5,u-2,v-2, .90,1.025, 2)
    # Interior lining and continuous rubbed hand edge below the cap.
    slab(k, 'slate', 510,296,898,301.8, .39,.84, 1)
    slab(k, 'steel', 508,296,900,301.5, .81,.88, 1)
    # Keep the witness mount above its steel trunk. Openings either side
    # expose the boltwork and the archive carrier.
    slab(k, 'enamel', 694,261,741,299, .98,1.15, 3, .92)
    slab(k, 'steel', 697,295,738,298, 1.09,1.17, 1)
    slab(k, 'jade', 903,262,965,298, .99,1.13, 4)
    # Recessed tie straps across the low rear ledges.
    for x,y,w in [(532,238,126), (760,238,180), (909,307,51), (506,514,43)]:
        slab(k, 'slate', x,y,x+w,y+14, .30,.35, 2)


def leaves(k):
    # Split west lock. Its two exposed noses step down at the cut plane.
    slab(k, 'jade', 447,262,509,299, .97,1.12, 3)
    slab(k, 'jade', 447,537,553,699, .97,1.125, 4)
    for end, sign, length in [(301,-1,40), (536,1,77)]:
        def west(mat, x, u, a, b, z, top):
            y,v = sorted((end+sign*a, end+sign*b))
            slab(k, mat, x,y,u,v, z,top, 1)
        west('rubber', 458,490, 0,length, .91,1.14)
        west('iron', 462,486, 1,length-1, .96,1.17)
        west('steel', 468,480, 2,length-3, 1.11,1.195)
        west('brass', 460,488, 4,11, 1.08,1.22)
        for x in (451,489):
            west('dark', x,x+8, 2,21, .94,1.16)
            west('brass', x+1,x+7, 6,14, 1.11,1.19)
    slab(k, 'dark', 458,300,490,309, .24,.335, 1)
    slab(k, 'steel', 463,300,485,308, .28,.35, 1)
    slab(k, 'dark', 458,511,490,537, .24,.335, 1)
    slab(k, 'steel', 463,512,485,538, .30,.35, 1)
    # South telescoping stack parked crosswise in the heel. The polished
    # tongues terminate against two bronze dogs on the recorder jamb.
    slab(k, 'rubber', 449,637,554,673, .94,1.145, 2)
    for x,y in [(455,641), (470,657)]:
        slab(k, 'iron', x,y,555.6,y+12, .87,1.175, 2)
        slab(k, 'steel', x+5,y+3,554,y+9, 1.13,1.20, 1)
        slab(k, 'brass', 542,y-1,550,y+13, 1.10,1.225, 1)
    for y in (628,674):
        slab(k, 'dark', 525,y,554,y+8, .96,1.165, 1)
        slab(k, 'steel', 530,y+2,550,y+6, 1.11,1.19, 1)
    slab(k, 'hull', 756,626,764,684, .32,1.04, 1)
    for y in (641,657):
        slab(k, 'brass', 756.5,y,763.5,y+12, .97,1.09, 1)
        slab(k, 'pad', 757.5,y+2,762.5,y+10, 1.05,1.11, 1)


def saddle(k, pressure):
    # Local +X runs with the door leaf. Both entrances have an actual
    # cut in the floor. Edge castings reach down to the continuous hull.
    def bar(mat, x, y, w, d, z, top, r=.014):
        k.plate(rect(w,d,r), top-z, finish=mat, at=(x,y,z), edge=.011, wear=.91)

    bar('rubber', 0, 0, 6.32, 1.923, -.458, -.128)
    bar('iron', 0, 0, 6.28, .276, -.194, -.003)
    for s in (-1,1):
        # The narrow shadow between the guide and the brass seal is
        # kept clear of the polished slides all the way into the socket.
        bar('dark', 0, s*.367, 6.29, .455, -.195, -.065)
        bar('steel', 0, s*.25, 6.304, .14, -.14, .018)
        bar('brass', 0, s*.416, 6.301, .047, -.086, -.009)
        for start,end in ((-3.13,-1.796),(-1.789,1.601),(1.608,3.13)):
            bar('slate', (start+end)/2, s*.737, end-start, .454, -.213, .004, .031)
        for x in (-2.85,-1.997,-1.55,1.394,1.805,2.85):
            k.plate(circle(.066,n=6), .072, at=(x,s*.774,-.054), finish='iron')
        for x in (-2.712,2.712):
            bar('jade', x, s*.54, .633, .181, -.108, .012)
            bar('copper', x, s*.485, .263, .114, -.082, .021)
        # Teeth of the return rack disappear under a central wear shoe.
        for side in (-1,1):
            for i in range(7):
                bar('iron', side*(1.569+i*.138), s*.354, .073, .125, -.092, -.014, 0)
    if pressure:
        # The gauge line crosses in its own protected race to the press.
        bar('pad', 0, 0, 6.282, .174, -.114, .006)
        k.drum(.049, 6.41, n=10, at=(0,0,-.032), turn=(0,90,0), finish='copper')
        for x in (-2.923,-1.847,1.658,2.923):
            bar('brass', x, 0, .138, .233, -.054, .021)


def heel(k):
    # Brass lip around each deep slot and removable tongue carriers.
    for y in (647,663):
        slab(k, 'pad', 547,y-7,555,y+7, .17,1.078, 1)
        slab(k, 'copper', 549,y-5,555.7,y+5, .225,.994, 1)
        slab(k, 'dark', 550,y-3,556,y+3, .285,.947, .6)
        for x in (480,530):
            slab(k, 'jade', x-5,y-7,x+5,y+7, 1.115,1.247, 1)
            k.drum(.083,.106,n=6,finish='brass',at=(x/32,-y/32,1.262))
    # The same copper capillary can be followed from the lower gauge down
    # the end casting, through the saddle and back up the record jamb.
    k.pipe([(524/32,-633/32,1.373),(524/32,-638/32,1.373),
            (550/32,-638/32,1.373),(550/32,-655/32,1.373),
            (554/32,-655/32,1.373),(554/32,-655/32,-.035),
            (558/32,-655/32,-.035)], .053, n=10, bend=.07,
           ends=(None,None), finish='copper')
    k.pipe([(754/32,-655/32,-.036),(758/32,-655/32,-.036),
            (758/32,-655/32,1.197),(758/32,-674/32,1.197),
            (763/32,-674/32,1.197),(763/32,-674/32,.755),
            (767/32,-674/32,.755)], .054, n=10, bend=.079,
           ends=(None,None), finish='copper')
    for x,y,z in [(535,638,1.373),(550,652,1.373),(758,670,1.197)]:
        slab(k, 'iron', x-3,y-3,x+3,y+3, .937,z+.036, 1)
        k.drum(.086,.09,n=8,finish='brass',at=(x/32,-y/32,z+.029))
    # The telescoping stop is serviced from the south face.
    slab(k, 'hull', 451,675,519,696, 1.07,1.171, 3)
    slab(k, 'rubber', 456,678,514,692, 1.13,1.198, 2)
    for x,r,length,mat in [(484,.074,1.77,'steel'),(470,.141,.784,'enamel'),
                            (480,.158,.15,'brass'),(510,.158,.215,'iron')]:
        k.drum(r,length,n=14,finish=mat,turn=(0,90,0),at=(x/32,-685/32,1.228))
    for x in (455,514):
        slab(k, 'iron', x-4,676,x+4,696, 1.102,1.33, 2)
    for x in (464,541):
        slab(k, 'dark', x-8,696,x+8,701, .16,1.04, 1)
        slab(k, 'enamel', x-5,698,x+5,702, .21,1.083, 1)


def build(kit):
    walls(kit)
    leaves(kit)
    heel(kit)
    with kit.placed(at=(656/32,-655/32,0)):
        saddle(kit, True)
    with kit.placed(at=(474/32,-410/32,0), turn=90):
        saddle(kit, False)
