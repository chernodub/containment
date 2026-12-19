"""Cutaway strongroom. Plan dimensions in game units, elevations in metres."""
from kit.shapes import rect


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
    slab(k, 'enamel', 511,261,901,299, .98,1.15, 3, .92)
    slab(k, 'steel', 523,295,884,298, 1.09,1.17, 1)
    for x in (549,829):
        slab(k, 'rubber', x,286,x+35,293, 1.11,1.18, 2)
        slab(k, 'live', x+3,288,x+32,291, 1.14,1.20, 1)
    # Broad exterior spine and a narrow inner rail on the long return.
    slab(k, 'jade', 903,262,965,298, .99,1.13, 4)
    slab(k, 'jade', 905,329,965,567, .97,1.14, 4)
    slab(k, 'enamel', 905,337,919,557, 1.09,1.17, 2)
    slab(k, 'steel', 907,344,910,550, 1.13,1.19, 1)
    slab(k, 'hull', 946,359,960,495, 1.10,1.16, 3)
    slab(k, 'iron', 950,367,956,487, 1.12,1.195, 2)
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


def saddles(k):
    # Each strip independently keys into the deck. Narrow exposed deck
    # joints separate the flanges, dark race beds and burnished running faces.
    for start,stop,finish,z in [
        (1,6,'iron',.014), (7,13,'slate',.012),
        (14,19,'dark',.013), (20,24,'steel',.020),
        (25,35,'iron',.015), (36,40,'steel',.020),
        (41,46,'dark',.013), (47,59,'slate',.012),
    ]:
        slab(k, finish, 444+start,309.5,444+stop,510.5, -.045,z, .55,.98)
        slab(k, finish, 555.5,625+start,756.5,625+stop, -.045,z, .55,.98)


def build(kit):
    walls(kit)
    leaves(kit)
    saddles(kit)
