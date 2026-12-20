"""Freight hold shell. Local X follows the rim and positive Y points outboard."""

from math import atan2, degrees, hypot, tan
from kit.shapes import box_tube, rect, round_bar


RIM = [(32, 364), (128, 364), (128, 160), (176, 112), (176, 40),
       (1152, 40), (1296, 184), (1296, 812), (1160, 948), (982, 948),
       (982, 988), (746, 988), (746, 948), (718, 920), (344, 920),
       (128, 704), (128, 588), (32, 588)]


def _block(k, finish, x, y, bottom, top, w, d, edge=.025):
    if edge > .06:
        k.plate(rect(w,d,0),top-bottom,at=(x,y,bottom),finish=finish,edge=edge)
    else:
        z = (top+bottom)/2
        k.sweep(box_tube(d,top-bottom,0),[(x-w/2,y,z),(x+w/2,y,z)],
                finish=finish,chamfer=0)


def build(k):
    runs = list(zip(RIM, RIM[1:]))
    angles = [atan2(y-v, u-x) for (x, y), (u, v) in runs]
    for i, ((x, y), (u, v)) in enumerate(runs):
        if i == 10:
            continue
        length = hypot(u-x, v-y)/32
        a = angles[i]
        left = 0 if i in (0, 11) else tan((angles[i-1]-a)/2)
        right = 0 if i in (9, 16) else tan((a-angles[i+1])/2)
        with k.placed(at=(x/32, -y/32, 0), turn=degrees(a)):
            # Lap the mitres inside the wall, keeping the deck line exact.
            def course(mat, near, far, bottom, top):
                def span(y):
                    lap = min(.045, y*.3)
                    return (-left*y - (0 if i in (0, 11) else lap),
                            length + right*y + (0 if i in (9, 16) else lap))
                p, q = span(near)
                r, s = span(far)
                k.plate([(p, near), (q, near), (s, far), (r, far)],
                        top-bottom, r=0, edge=.018, at=(0, 0, bottom), finish=mat)

            step = .032*(i % 2)
            if i in (4, 5):
                course('hull', 0, 1.12, -.08, .51+step)
                course('dark', .52, 1.04, .42, 4.52+step)
                course('hull', .09, 1.19, 4.22, 4.68+step)
                _gantry(k, i, length)
                continue

            height = (.63 if x == u else .31) + step
            course('hull', 0, .66, -.08, height)
            course('dark', .29, .96, -.71-step, height-.13)
            lo = max(.08, -left*1.1+.08)
            hi = length-max(.08, -right*1.1+.08)
            if i == 9:
                hi = .69
            if hi-lo > .4:
                _block(k, 'iron', (lo+hi)/2, .15, height-.06, height+.09,
                       hi-lo, .21)
            if i == 9:
                # The lens looks up and west over the roller bed.
                _block(k, 'pad', 1, .24, .52, .71, .48, .43)
                _block(k, 'sodium', 1.06, .12, .68, .76, .28, .18, .012)
            if length > 3.1:
                _margin(k, lo, hi, height)
            if i in (1, 6):
                with k.placed(at=((.856 if i==1 else length-1.34),0,0)):
                    _flood(k)
            if i in (0, 16):
                _buffers(k, length, i==0)
                _motor(k, length, i==0)


def _flood(k):
    _block(k,'dark',0,.42,.29,1.43,.67,.67,.064)
    _block(k,'slate',0,.37,1.27,1.97,1.34,.73,.079)
    for side in (-1,1):
        _block(k,'sodium',side*.267,.044,1.51,1.81,.427,.147)
    _block(k,'iron',0,.42,1.91,2.1,1.56,.84,.042)


def _buffers(k, length, north):
    # Double hydraulic buffers stop the lock from bearing the weight of
    # the next compartment. Pipes return through the lining on both sides.
    base = .26 if north else length-.26
    sense = 1 if north else -1
    _block(k,'hull',base+sense*1.12,1.71,-1.02,-.45,3.54,2.61)
    for x in (base,base+sense*2.39):
        _block(k,'dark',x,1.59,-.76,.14,.67,2.71,.067)
        _block(k,'slate',x,1.71,-.32,.34,.451,1.89,.062)
    for y in (1.36,2.21):
        for u,w,r,mat in ((.53,1.25,.285,'iron'),(1.63,1.26,.162,'steel'),
                          (1.12,.25,.325,'brass'),(1.93,.287,.241,'dark')):
            k.drum(r,w,turn=(0,90,0),n=10,
                   at=(base+sense*u,y,.11),finish=mat)
    _block(k,'iron',base+sense*1.29,2.785,-.47,.05,2.87,.265)


def _margin(k, lo, hi, h):
    # Twin longitudinal channels below the cut edge. Wide bent saddles wrap
    # their outer ends and carry the retaining jaw up over the sill.
    for y in (1.07, 1.53):
        _block(k, 'iron', (lo+hi)/2, y, -.53, -.23, hi-lo, .34)
        _block(k, 'dark', (lo+hi)/2, y, -.31, -.19, hi-lo-.12, .16, .014)
    count = max(2, round((hi-lo)/3.7)+1)
    for n in range(count):
        x = lo+.46+n*(hi-lo-.92)/(count-1)
        w = .84 if n in (0, count-1) else .58
        _block(k, 'dark', x, 1.32, -.81, -.4, w+.16, 1.54, .055)
        _block(k, 'hull', x, 1.73, -.57, .04, w, .46, .06)
        _block(k, 'hull', x, 1.06, -.26, .12, w-.12, 1.37, .045)
        _block(k, 'slate', x, .56, -.16, h+.11, w-.21, .53, .05)


def _gantry(k, i, length):
    if i == 4:
        # Plain backstop behind the story load. Two sealed freight ends
        # share a deep bay between the eastern crane supports.
        _block(k, 'hull', 3.11, .4, .36, 4.39, 6.32, .76)
        sockets = (7.4, 14.2, 19.4, 28.9)
        for x in (22.06, 26.24):
            for z, paint in ((.49, 'marine'), (2.35, 'slate')):
                _block(k, 'rubber', x, .42, z, z+1.81, 4.04, .43, .055)
                for side in (-1, 1):
                    door = x+side*.96
                    _block(k, paint, door, .24, z+.09, z+1.72, 1.86, .28, .05)
                    _block(k, 'iron', x+side*.27, .105, z+.15, z+1.66, .12, .15)
                _block(k, 'cold', x, .13, z+.71, z+1.02, .87, .21)
    else:
        sockets = (1.28, length-1.28)

    for x in sockets:
        for t in (-1,1):
            _block(k,'copper',x+t*.126,.032,1.11,3.283,.09,.116)
        _block(k,'steel',x,.043,2.036,2.174,.471,.182)
        _block(k, 'slate', x, .44, .31, 4.4, .85, .72, .07)
        _block(k, 'pad', x, .13, 1.26, 2.96, .54, .2, .045)
        _block(k, 'iron', x, .19, .45, 1.12, 1.14, .35, .065)
        _block(k, 'iron', x, .63, 4.46, 4.79, 1.32, .84, .055)
        _block(k, 'dark', x, .29, 3.22, 3.94, 1.72, .5, .065)
        for side in (-1, 1):
            _block(k, 'sodium', x+side*.37, .08, 3.43, 3.71, .6, .13)


def _motor(k, length, north):
    # Drives, return pipes and a maintenance jack on top of the lock cheeks.
    a = .26 if north else length-.26
    s = 1 if north else -1
    def bar(mat,x,y,z,w,d,h):
        k.sweep(box_tube(d,h,0),[(a+s*(x-w/2),y,z),(a+s*(x+w/2),y,z)],
                chamfer=0,finish=mat)
    for x in (0,2.39):
        bar('blue',x,1.634,.394,.509,2.322,.194)
        for y in (1.36,2.21):
            bar('iron',x,y,.498,.562,.319,.117)
            k.drum(.102,.102,n=6,at=(a+s*x,y,.568),finish='brass')
    for y in (.644,.896):
        k.sweep(round_bar(.081,n=7),[(a,y,.409),(a+s*.33,y,.656),
                (a+s*2.13,y,.656),(a+s*2.4,y,.396)],chamfer=0,finish='copper')
    for x in (.536,1.906):
        bar('iron',x,.761,.645,.128,.541,.204)
    bar('dark',1.214,.274,.406,1.91,.413,.264)
    bar('blue',1.217,.287,.556,1.987,.335,.164)
    bar('sodium',1.214,.097,.509,1.432,.142,.118)
    for t in (-1,1):
        bar('brass',1.214+t*.87,.289,.626,.176,.354,.194)
