"""Twin wound relays on the east bus. Plan bounds in deck units, heights in metres."""
from kit.shapes import circle, outline, rect


def build(kit):
    def casting(finish, x, width, north, south, bottom, top, clip, edge=.018):
        a, b, c = width / 64, (south - north) / 64, clip / 32
        rim = outline([(-a+c, -b), (a-c, -b), (a, -b+c), (a, b-c),
                       (a-c, b), (-a+c, b), (-a, b-c), (-a, -b+c)], r=0)
        kit.plate(rim, top-bottom, edge=edge, finish=finish, group='static',
                  at=(x / 32, -(north + south) / 64, bottom))

    # Leave the rear two terraces low for actors passing behind the casing.
    casting('hull', 720, 76, 300, 456, -.03, .24, 3, .035)
    casting('slate', 720, 72, 313, 453, .19, .56, 5, .04)
    casting('hull', 720, 68, 318, 451, .52, .62, 4)
    casting('rubber', 720, 50, 337, 445, .59, .66, 3)

    # Blind end boxes swallow both runs. Raised cheek rails shade the trough.
    for north, south in ((333, 351), (431, 450)):
        casting('hull', 720, 66, north, south, .55, .97, 4, .035)
        casting('slate', 720, 61, north+1, south-1, .93, 1.02, 3)
    for x in (692, 748):
        casting('ash', x, 11, 347, 435, .57, .95, 2, .032)
        casting('tin', x, 6, 371, 411, .91, .988, 1)

    for x in (710, 730):
        kit.pipe([(x/32, -348/32, .797), (x/32, -434/32, .797)],
                 radius=.168, n=12, ends=(None, None), finish='porcelain', group='static')
        for north in (349, 428):
            casting('dark', x, 15, north, north+5, .61, .995, 1)

    # Each cross strap bites into a pair of steel shoes outside the insulator.
    for y in (363, 419):
        casting('indigo', 720, 48, y-8, y+8, .60, 1.015, 3)
        casting('ceramic', 720, 46, y-7, y+7, .978, 1.106, 3, .03)
        for x in (693, 747):
            casting('iron', x, 10, y-6, y+6, .89, 1.123, 2)
            casting('brass', x, 3, y-1.5, y+1.5, 1.10, 1.158, .65, .008)
        casting('iron', 720, 52, y-2, y+2, 1.065, 1.15, .8)

    # Copper windings and flanged ceramic ends. The ferrules bind the
    # armature in the centre of each coil to its own contact pair.
    for x in (710, 730):
        for y in (374, 408):
            kit.drum(.235, .168, n=14, at=(x/32,-y/32,.814), turn=(90,0,0), finish='violet')
            kit.drum(.217, .235, n=14, at=(x/32,-y/32,.814), turn=(90,0,0), finish='porcelain')
        for y in range(380,405,4):
            kit.drum(.208, .101, n=14, at=(x/32,-y/32,.817), turn=(90,0,0),
                     finish='brass' if y in (380,404) else 'copper')
        casting('dark', x, 5, 339, 356, .863, 1.048, 1)
        casting('conductor', x, 3, 340, 353, .978, 1.064, 1)

    # The east supply enters through two elbow glands below the rim.
    # Raised clips clamp the casting onto the four deck shoes.
    for i, y in enumerate((370,386)):
        casting('indigo', 753.7, 7.5, y-6, y+6, .133, .892, 2)
        casting('ceramic', 753, 9, y-4, y+4, .733, .922, 1)
        kit.pipe([(756/32,-y/32,-.15),(756/32,-y/32,.63),(752/32,-y/32,.758),
                  (746/32,-y/32,.758)], radius=.097, ends=(None,None), n=10,
                 finish='copper' if i else 'steel')
    for s in (-1,1):
        for y in (329,443):
            x = 720+31*s
            casting('iron',x,12,y-11,y+10,.09,.673,3)
            casting('ceramic',x,9,y-7,y+6,.58,.761,2)
            kit.drum(.10,.096,n=6,at=(x/32,-y/32,.753),finish='brass')

    # Two shielded contactors in the low north step, separated by a bus bar.
    casting('indigo',720,53,308,351,.19,.982,5)
    casting('ceramic',720,50,311,347,.81,1.055,5)
    casting('night',720,43,315,344,.967,1.073,4)
    for x in (710,730):
        casting('iron',x,11,316,342,1.011,1.115,2)
        for y in (321,337):
            kit.plate(circle(.192,n=12),.098,at=(x/32,-y/32,1.048),finish='steel')
            kit.plate(circle(.123,n=8),.079,at=(x/32,-y/32,1.098),finish='brass')
        casting('copper',x,5,320,339,1.127,1.197,1)
    casting('violet',720,4,314,345,1.039,1.228,1)
    for x in (698,742):
        casting('iron',x,5,316,342,1.002,1.291,1)
        casting('cold',x,3,321,337,1.24,1.309,.8)
    kit.plate(rect(1.34,.895,.074),.034,at=(720/32,-329/32,1.241),
              finish='quartz',group='sights',edge=.008)

    # The deep return grille is a shoe for the insulated tails.
    casting('dark',720,53,431,449,.951,1.044,3)
    for x in range(701,742,5):
        casting('tin',x,2.4,433,447,1.014,1.101,.55,.009)
