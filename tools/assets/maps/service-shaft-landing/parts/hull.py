"""Landing coaming. Local X runs clockwise, positive Y is always outboard."""
from math import atan2, degrees, tan

from kit.shapes import outline, plate, rect


# Split the perimeter at the niche, two-metre duct mouths and pressure entry.
RIM = [(780, 16), (840, 16), (886, 62), (950, 62), (1014, 62),
       (1164, 62), (1276, 174), (1276, 324), (1288, 336), (1288, 388),
       (1288, 508), (1288, 780), (1288, 844), (1288, 912), (1156, 1044),
       (370, 1044), (306, 1044), (244, 1044), (20, 820), (20, 308),
       (92, 236), (92, 228), (92, 164), (92, 96), (172, 16), (510, 16)]
DUCTS = {(950, 62), (1288, 780), (370, 1044), (92, 228)}


def build(k):
    _maintenance(k)
    points = [complex(x, -y) / 32 for x, y in RIM]
    edges = [b - a for a, b in zip(points, points[1:])]
    angles = [atan2(d.imag, d.real) for d in edges]
    joints = [0] + [tan((a - b) / 2) for a, b in zip(angles, angles[1:])] + [0]
    for i, d in enumerate(edges):
        p = points[i] + d / 2
        with k.placed(at=(p.real, p.imag, 0), turn=degrees(angles[i])):
            if RIM[i] in DUCTS:
                _duct(k, 1.94 if d.real > 0 else .36 if d.real < 0 else .68)
            elif RIM[i] == (1288, 388):
                _entry(k)
            else:
                h = 2.64 if d.real > 0 and not d.imag else .64
                if d.real > 0 and d.imag and abs(d) > 2:
                    h = 1.48
                if d.real < 0:
                    h = .32
                _wall(k, abs(d), joints[i], joints[i + 1], h, RIM[i])


def _block(k, finish, x, y, width, depth, base, top, radius=0):
    k.add(plate(rect(width, depth, radius), top - base), finish,
          at=(x, y, base), wear=.34)


def _wall(k, length, left, right, h, start):
    # Mitre each course independently so the short doglegs stay closed.
    def course(finish, near, far, base, top):
        def ends(y):
            # Stop the west bevel before it reaches the brake duct jamb.
            # Continue both sides along the west wall's outward normal.
            if start == (20, 308) and y > .42:
                return -length / 2 - left * y, length / 2 + right * .42 - (y - .42)
            if start == (92, 236):
                return -length / 2 - left * min(y, .42), length / 2
            return -length / 2 - left * y, length / 2 + right * y

        a, b = ends(near)
        c, d = ends(far)
        loop = [(a, near), (b, near), (d, far), (c, far)]
        if near < .42 < far:
            if start == (20, 308):
                loop.insert(2, (ends(.42)[1], .42))
            elif start == (92, 236):
                loop.append((ends(.42)[0], .42))
        loop = outline(loop, r=0)
        k.add(plate(loop, top - base, edge=.012), finish, at=(0, 0, base), wear=.24)

    course('hull', 0, .76, -.50, .17)
    course('dark', .56, .96, -.46, h - .13)
    course('hull', .16, .69, .11, h - .07)
    course('slate', .04, .82, h - .12, h)
    if length < 1.5:
        return

    # Leave room for the inside mitres at both ends of a run.
    bays = max(1, round(length / 3.4))
    pitch = (length - .9) / bays
    for i in range(bays):
        x = (i - (bays - 1) / 2) * pitch
        if h > 2:
            _block(k, 'slate', x, .155, pitch - .21, .19, .13, 1.85, .045)
            _block(k, 'deep', x, .19, pitch - .25, .23, 1.94, 2.27)
        if pitch > 1.5:
            _block(k, 'iron', x, .51, pitch - .48, .19, h - .05, h + .035)
    for i in range(1, bays):
        x = (i - bays / 2) * pitch
        _block(k, 'dark', x, .44, .27, .85, .08, h + .09, .04)
        _block(k, 'iron', x, .38, .15, .76, h + .04, h + .14)


def _duct(k, h):
    # Open throat with a sunken grate. Cut the hood back on the low walls
    # so the aperture remains visible from the south.
    _block(k, 'night', 0, .63, 2, 1.26, -.5, -.11)
    _block(k, 'pad', 0, 1.12, 1.96, .31, -.19, h - .07)
    for i in range(-3, 4):
        _block(k, 'dark', i * .2, .56, .08, .93, -.16, -.045)
    for side in (-1, 1):
        _block(k, 'hull', side * .885, .61, .27, 1.18, -.23, h, .045)
        _block(k, 'steel', side * .88, .29, .14, .39, h - .06, h + .04)
    _block(k, 'sea', 0, .12, 1.61, .16, -.18, .025)
    _block(k, 'slate', 0, .99, 2.06, .55, h - .13, h + .065, .06)
    _block(k, 'rubber', 0, .83, 1.25, .32, h, h + .11)
    _block(k, 'ice', 0, .78, .96, .16, h + .07, h + .15)


def _entry(k):
    # Fixed leaves echo the outfall lock. Keep the low shoe at the deck
    # edge and carry the taller guides on the rear of the pressure case.
    _block(k, 'pad', 0, .69, 3.82, .64, -.5, 1.34)
    for side in (-1, 1):
        _block(k, 'deep', side * .94, .41, 1.85, .39, -.36, 1.39, .05)
        _block(k, 'sea', side * .95, .29, 1.64, .25, .13, 1.43, .06)
        _block(k, 'ivory', side * .17, .24, .21, .25, .06, 1.48)
        _block(k, 'iron', side * .96, .15, 1.36, .24, -.22, .29)
        for offset in (19, 46):
            _block(k, 'slate', side * offset / 32, .26, .125, .32, .24, 1.47)
        _block(k, 'dark', side * 1.88, .51, .33, .97, -.42, 1.59, .055)
        _block(k, 'steel', side * 1.88, .51, .22, .77, 1.53, 1.65)
        _block(k, 'ice', side * 1.88, .28, .14, .24, 1.61, 1.70)


def _maintenance(k):
    # The isolation bank sits just behind the north coaming. Each oil line
    # steps out of the wall into a union; one stop valve is locked at an angle.
    with k.placed(at=(405/32, -16/32, 0)):
        _block(k, 'pad', 0, .08, 4.12, .155, .21, 2.26, .08)
        for side in (-1,1):
            x = side*1.72
            _block(k, 'deep', x, .065, .54, .24, .26, 2.28, .065)
            _block(k, 'iron', x, .062, .37, .30, .64, 1.98, .04)
            for z in (.9,1.74):
                k.drum(.185,.39,n=12,at=(x,.046,z),turn=(90,0,0),finish='brass')
        for z,mat in ((.9,'copper'),(1.74,'iron')):
            k.drum(.113,3.54,n=12,at=(0,-.047,z),turn=(0,90,0),finish=mat)
            for x in (-1.13,.87):
                k.drum(.158,.36,n=8,at=(x,-.047,z),turn=(0,90,0),finish='dark')
        _block(k,'sea',-.24,.014,.85,.39,.56,2.14,.11)
        k.drum(.263,.34,at=(-.24,-.161,1.3),turn=(90,0,0),n=16,finish='brass')
        with k.placed(at=(-.24,-.329,1.3),turn=(90,26,0)):
            k.lathe([(.36,-.056),(.46,-.056),(.46,.065),(.36,.065)],
                    sides=20,finish='oxide')
            for angle in (0,90):
                k.plate(rect(.80,.089,0),.082,at=(0,0,-.042),turn=angle,finish='hot')
            k.drum(.122,.179,n=6,finish='steel')

    # Oil feed to the regulator. Return tubes climb out of the west service
    # channel, bend round the low wall and vanish into the takeoff at its foot.
    with k.placed(at=(20/32,-599/32,0)):
        _block(k,'well',-1.09,0,1.14,5.27,-1.69,-.45,.09)
        for x,r,mat in ((-1.38,.164,'copper'),(-.92,.109,'brass')):
            k.pipe([(x,-2.14,-.59),(x,-2.14,.16),(x,1.58,.16),
                    (x,2.16,.16),(-.18,2.16,.16)],r,bend=.32,ends=(None,None),n=12,finish=mat)
            for y in (-1.66,.08,1.48):
                k.drum(r+.044,.205,at=(x,y,.16),n=10,turn=(90,0,0),finish='iron')
        for y in (-1.66,.08,1.48):
            _block(k,'dark',-1.17,y,.99,.31,-.52,.083,.05)
        _block(k,'sea',-.42,-.45,.85,1.63,.37,.78,.09)
        _block(k,'rubber',-.42,-.45,.66,1.42,.74,.81,.065)
        for y in (-.81,-.12):
            k.drum(.244,.095,n=20,at=(-.42,y,.813),finish='steel')
            k.drum(.193,.071,n=18,at=(-.42,y,.848),finish='ivory')
            k.plate(rect(.061,.266,0),.045,at=(-.42,y,.858),
                    turn=39 if y<-.45 else -44,finish='oxide')
        _block(k,'dark',-.41,-1.92,.69,1.05,.42,.76,.038)
        _block(k,'warm',-.25,-1.92,.19,.88,.71,.82,.025)

    # Hinged access to the cable tensioner at the east shoulder of the head.
    with k.placed(at=(810/32,-16/32,0)):
        _block(k,'deep',0,.038,1.64,.18,.27,2.22,.065)
        _block(k,'dark',0,-.028,1.29,.21,.56,2.04,.05)
        for x in (-.44,.44):
            k.drum(.104,1.43,n=10,at=(x,-.093,1.29),finish='steel')
            k.drum(.155,.55,n=10,at=(x,-.108,1.05),finish='brass')
        _block(k,'sea',0,-.104,1.39,.31,1.49,1.79,.042)
        _block(k,'ivory',0,-.145,.72,.28,1.54,1.71,.025)

    # The east pressure collar still has its paired jack cylinders, the
    # wiper channel and the dog that takes the doors off their seals.
    with k.placed(at=(1288/32, -448/32, 0), turn=-90):
        for side in (-1,1):
            _block(k,'dark',side*.93,.65,1.76,.68,1.19,1.36,.068)
            k.drum(.161,1.45,n=14,at=(side*.96,.61,1.43),turn=(0,90,0),finish='iron')
            k.drum(.186,.76,n=16,at=(side*1.28,.61,1.43),turn=(0,90,0),finish='sea')
            for offset in (.92,1.61):
                k.drum(.196,.123,n=14,at=(side*offset,.61,1.43),turn=(0,90,0),finish='brass')
            _block(k,'dark',side*1.59,-.34,.33,.79,-.08,.021,.054)
            _block(k,'steel',side*1.59,-.34,.152,.65,-.05,.034,.024)
        _block(k,'dark',0,.49,.48,.74,1.05,1.55,.059)
        k.drum(.22,.15,n=12,at=(0,.48,1.54),finish='brass')
        k.drum(.147,.14,n=6,at=(0,.48,1.59),finish='dark')
        _block(k,'grip',0,-.116,3.04,.271,-.078,.009,.023)
        _block(k,'steel',0,-.21,2.91,.068,-.04,.021)
        for side in (-1,1):
            _block(k,'deep',side*1.87,.09,.24,.31,.33,1.43,.04)
            _block(k,'ice',side*1.87,.012,.074,.206,.46,1.34,.02)
