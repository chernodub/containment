"""Spent reels in the vault cut. One empty fork, one reel off, new stock half freed."""

from kit.shapes import arc, circle, rect


def pad(k, mat, x, y, w, d, z, top, r=.02):
    k.plate(rect(w, d, r), top-z, finish=mat, at=(x, y, z), wear=.86)


def spool(k, coat, full=False):
    # A bronze axle drops into open forks. The ferrules stay with the
    # reel when the archivist lifts it out.
    def disc(mat, y, radius, length, n=16):
        k.plate(circle(radius, n=n), length, finish=mat, at=(0, y+length/2, 0),
                turn=(90, 0, 0), edge=.009)
    disc('dark', 0, .099, 1.33, 10)
    disc(coat, 0, .352 if full else .311, 1.04, 24)
    for s in (-1, 1):
        disc('ink', s*.507, .349, .061)
        disc('iron', s*.552, .379, .055, 20)
        disc('jade', s*.582, .32, .048)
        disc('brass', s*.611, .148, .06, 10)
    disc('steel', -.659, .074, .059, 6)
    if full:
        return
    disc('oxblood', .212, .325, .097)
    disc('cord', -.244, .327, .058)
    pad(k, 'brass', .062, .212, .147, .144, .27, .347)


def build(k):
    # The long shelf hangs from the lining, rear edge supported on the
    # tie straps. Five slots at a little more than one reel diameter.
    with k.placed(at=(744/32, -267/32, 0)):
        pad(k, 'jade', 2.44, 0, 4.99, 1.85, .89, 1.093, .115)
        pad(k, 'pad', 2.44, 0, 4.84, 1.65, 1.06, 1.135, .077)
        for s in (-1, 1):
            pad(k, 'iron', 2.45, s*.78, 4.944, .122, 1.063, 1.29)
        for i, coat in enumerate(('kraft', 'vellum', 'stock', None, 'kraft')):
            with k.placed(at=(.56+i*.94, 0, 1.53)):
                for s in (-1, 1):
                    pad(k, 'file', 0, s*.681, .74, .146, -.45, -.105, .055)
                    for x in (-.214,.214):
                        pad(k, 'brass', x, s*.68, .156, .114, -.23, .046)
                if coat:
                    spool(k, coat)
                else:
                    pad(k, 'rubber', 0, 0, .78, 1.14, -.424, -.355)
                    for y in (-.392, .392):
                        pad(k, 'copper', 0, y, .63, .099, -.39, -.323)
        # A loose reel and a wrapped replacement share the sorting tray.
        with k.placed(at=(5.99, 0, 0)):
            pad(k, 'dark', 0, 0, 2.022, 1.94, .94, 1.181, .101)
            pad(k, 'file', 0, 0, 1.968, 1.858, 1.13, 1.237, .068)
            for x in (-.93, .009, .93):
                pad(k, 'iron', x, 0, .077, 1.64, 1.206, 1.382)
            with k.placed(at=(-.468, -.077, 1.592), turn=-8):
                spool(k, 'vellum')
            with k.placed(at=(.435, .065, 1.594), turn=6):
                spool(k, 'paper', True)
                # The split sleeve curls off the new reel across the lip.
                k.plate(arc(0,0,.382,140,20,12)+[(.695,-.174),(.675,-.203)]
                        +arc(0,0,.341,20,140,12), .77,
                        at=(0,.37,0), turn=(90,0,0), r=0, finish='kraft')
                pad(k, 'cord', .004, .296, .32, .052, .32, .407)
                k.plate(circle(.097, n=9), .077, at=(.057,.296,.36), finish='oxblood')
