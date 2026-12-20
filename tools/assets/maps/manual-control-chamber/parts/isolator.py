"""Blind east bus enclosure. Plan bounds in deck units, heights in metres."""
from kit.shapes import outline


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
        casting('slate', x, 11, 347, 435, .57, .95, 2, .032)
        casting('cold', x, 5, 371, 411, .91, .988, 1)

    for x in (710, 730):
        kit.pipe([(x/32, -348/32, .797), (x/32, -434/32, .797)],
                 radius=.168, n=12, ends=(None, None), finish='violet', group='static')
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
