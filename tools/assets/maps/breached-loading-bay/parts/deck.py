"""Stepped joints between the bent freight apron and the outer pressure belt."""

from importlib import import_module
from math import atan2, degrees, hypot, tan

import numpy as np
from kit import surface
from kit.shapes import rect

RIM = [(28,200),(116,200),(116,106),(188,34),(348,34),(478,164),(626,260),
       (736,306),(824,306),(824,380),(1032,380),(1032,306),(1120,306),
       (1264,136),(1420,136),(1420,194),(1484,194),(1484,430),(1416,430),
       (1416,508),(1324,698),(1160,860),(948,954),(650,978),(444,920),
       (248,802),(116,616),(116,422),(28,422)]


def _shade(p):
    x, y = p[:,0]*32, -p[:,1]*32
    d = np.full_like(x, 100)
    for (a,b), (u,v) in zip(RIM, RIM[1:]):
        if a == u == 1484:
            continue
        dx, dy = u-a, v-b
        t = np.clip(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy), 0, 1)
        d = np.minimum(d, np.hypot(x-a-dx*t, y-b-dy*t))
    return np.clip(1-d/87, 0, 1)**1.85


def _shoes(p):
    x, y = p[:,0]*32, -p[:,1]*32
    return np.maximum.reduce([
        np.clip(1-np.hypot(np.maximum(abs(x-a)-w, 0),
                           np.maximum(abs(y-b)-h, 0))/29, 0, 1)**1.6
        for a,b,w,h in [(417,453,96,49),(994,631,65,41),(928,355,105,27)]])


def _spill(p):
    x, y = p[:,0]*32, -p[:,1]*32
    t = (1460-x)/405
    return np.maximum(0, 1-((t-.35)/.78)**2-((y-310-119*t)/(103+85*np.clip(t,0,1)))**2)


def build(k):
    # One uninterrupted load surface. Contact shade is baked here while
    # the material separates the individual pierced plates and wheel polish.
    quay=import_module('breached-loading-bay.parts.quay')
    deck = k.plate([(x/32,-y/32) for x,y in RIM], .24, at=(0,0,-.24),
                   r=0, edge=.012, wear=.37, finish='deck', group='apron',
                   recesses=list(quay.recesses()))
    surface.subdivide(deck, .76, above=-.001)
    surface.tint(deck,0x82919F,lambda p:surface.noise(p,.23,41),.8)
    surface.tint(deck, 0x23374A, lambda p: surface.noise(p,.86,5), .32)
    surface.tint(deck, 0xE2A35F, _spill, .38)
    surface.tint(deck, 0x162B40, _shade, .74)
    # Blue-white inspection lamps and crimson spill from shielded brakes.
    for x,y,c,r in [(269,58,0x88DAF4,142),(498,184,0xA73836,94),
                    (777,300,0x9CCDE6,123),(1074,303,0x97CEF1,109),
                    (162,558,0x78A5CB,105),(1289,171,0xFFB067,93)]:
        surface.tint(deck, c, lambda p,x=x,y=y,r=r:
                     (1-np.minimum(1,np.hypot(p[:,0]*32-x,p[:,1]*32+y)/r))**1.4, .79)
    surface.tint(deck, 0x101729, _shoes, .95)
    surface.tint(deck, 0x214052, lambda p:surface.noise(p,.48,45)**3,.72)
    surface.tint(deck, 0x14202D, lambda p: -p[:,2]/.034, .9)

    _rim(k)


def _rim(k):
    # Positive local Y points outboard. The doors, windows and coupling
    # close the remaining spans. Keep foreground faces below a running boot.
    runs = list(zip(RIM, RIM[1:]))
    angles = [atan2(y-v,u-x) for (x,y),(u,v) in runs]
    for i, ((x,y),(u,v)) in enumerate(runs):
        if 7 <= i <= 11 or i == 16:
            continue
        a, length = angles[i], hypot(u-x,v-y)/32
        left = 0 if i in (0,12,17) else tan((angles[i-1]-a)/2)
        right = 0 if i in (6,15,27) else tan((a-angles[i+1])/2)
        with k.placed(at=(x/32,-y/32,0), turn=degrees(a)):
            def course(finish, near, far, bottom, top):
                def ends(t):
                    lap = min(t*.35,.055)
                    return (-left*t - (lap if left else 0),
                            length + right*t + (lap if right else 0))
                p, q = ends(near)
                r, s = ends(far)
                k.plate([(p,near),(q,near),(s,far),(r,far)], top-bottom, r=0,
                        edge=.022, at=(0,0,bottom), finish=finish)

            step = .041*(i % 2)
            high = i < 16
            height = (2.92 if i in (6,12) else 2.44) if high else (.48 if x==u else .29)
            course('hull', 0, .74, -.51, .28+step)
            # The winding stations and restrained stores sit inside the hull.
            if i in (3,4,5,6,12):
                course('under', 1.16, 1.64, -.42, height-.04)
                course('hull', .46, 1.52, -.48, .23)
                course('rib', .50, 1.66, height-.24, height+.03)
                with k.placed(at=(length/2,0,0)):
                    with k.collect() as gear:
                        _station(k,i,length,height)
                    # Light caught by the high folds and top wraps remains
                    # visible in the shadow of the hood, even on Low.
                    for piece in gear:
                        if piece.finish in ('rubber','dark','pad','steel','sodium','signal','halogen'):
                            continue
                        x0=(x+u)/64
                        y0=-(y+v)/64
                        surface.tint(piece,0xF5A046 if i==12 else 0xFFA062 if i==5 else 0xA1D8FB,
                                     lambda p, x0=x0,y0=y0:np.clip(
                                         1-np.hypot(p[:,0]-x0,p[:,1]-y0)/1.9,0,1)
                                         *np.clip(p[:,2]-.65,0,1),.42)
                continue
            course('dark', .32, .91, -.42, height-.08+step)
            course('slate' if high else 'iron', .075,.58,height-.17,height+.05+step)
            start, end = max(.08,.99*-left+.08), length-max(.08,.99*-right+.08)
            if end-start <= .55:
                continue
            with k.placed(at=((start+end)/2,0,0)):
                w = end-start
                if high:
                    _frame(k, i, w, height)
                else:
                    # Protected return conduit visible in the cutaway.
                    k.pipe([(-w/2,.686,height-.02),(w/2,.686,height-.02)],
                           radius=.09,n=8,ends=(None,None),finish='liner')
                    for s in (-1,1):
                        k.plate(rect(.17,.56,.035),.27,at=(s*(w/2-.06),.58,height-.18),
                                edge=.018,finish='hull')


def _frame(k, i, w, h):
    def block(mat,x,y,z,width,depth,height,r=.028):
        k.plate(rect(width,depth,r), height, at=(x,y,z), edge=r, finish=mat)

    # Stepped beam ends shoulder the vaulted wall into the belt. Twin
    # hydraulic lines run between the heads, returning behind the piers.
    for s in (-1,1):
        a = s*(w/2-.14)
        block('slate',a,.31,.16,.28,.58,h-.21)
        block('iron',a,.31,.19,.32,.61,.38)
        block('cold',a,.48,h-.21,.29,.85,.36)
    if w < 1:
        return
    block('hull',0,.315,.45,w-.37,.21,h-1.42)
    block('tread',0,.20,.63,w-.58,.12,h-1.85)
    for z, material in ((h-.49,'steel'),(h-.77,'liner')):
        k.pipe([(-w/2+.18,.53,z),(-w/2+.18,.18,z),(w/2-.18,.18,z),(w/2-.18,.53,z)],
               radius=.088,bend=.15,n=10,ends=(None,None),finish=material)
    for s in (-1,1):
        block('dark',s*(w/2-.34),.235,h-.85,.125,.32,.64)
    if w > 3.65:
        block('slate',0,.32,.18,.27,.54,h-.33)
        block('iron',0,.34,h-.34,.51,.61,.45)
        for s in (-1,1):
            block('hull',s*.365,.22,.21,.25,.37,.69)
    if i == 0:
        # Keep the light inside the jamb, above and aft of the lock timer.
        block('dark',0,.23,1.24,1.12,.43,.33)
        block('halogen',0,.048,1.32,.82,.16,.12,.02)
        block('iron',0,.187,1.39,1.13,.37,.155)
        block('enamel',0,.112,.44,1,.21,.65)
        for dx in (-.29,.29):
            block('steel',dx,.059,.67,.092,.13,.43)
        block('pad',0,.016,.59,.35,.08,.28,.016)
        block('sodium',0,-.013,.65,.128,.088,.106,.017)
    if i in (2,13):
        # The single red warning light sits inside a protective hood.
        x = w*.22
        block('rubber',x,.26,h-.09,1,.56,.21)
        block('iron',x,.45,h+.055,.94,.18,.195)
        block('signal' if i==2 else 'sodium',
              x,.18,h+.082,.71,.22,.095,.017)


def _station(k,i,w,h):
    def bar(f,x,y,z,l,d,t,b=0):
        k.plate(rect(l,d,0), t, at=(x,y,z), edge=b, finish=f)

    bar('iron',0,.32,.18,w,.53,.19,.035)
    for s in (-1,1):
        x=s*(w/2-.155)
        bar('hull',x,.73,.11,.34,1.48,h-.17,.04)
        bar('slate',x,.14,.24,.21,.27,h-.28,.032)
        bar('iron',x,.28,.13,.42,.55,.42)
        bar('cold',x,.33,h-.25,.36,.68,.37,.038)
    bar('slate',0,.52,h-.13,w-.28,.86,.21,.035)
    # A recessed wash light with its own pelmet over the winding drum.
    f = 'sodium' if i==12 else 'signal' if i==5 else 'halogen'
    bar('pad',0,.21,h-.23,1.28,.38,.28,.032)
    bar(f,0,.048,h-.16,1.02,.16,.093)
    bar('iron',0,.24,h-.094,1.35,.49,.18,.027)
    for x in (-.51,.51):
        bar('dark',x,.26,h-.028,.09,.49,.149,.022)
    bar('rib',0,1.05,h-.08,1.9,.68,.193,.026)
    for x in (-.64,0,.64):
        bar('iron',x,1.065,h+.045,.21,.45,.118,.023)
    if i in (3,6,12):
        # Split reel and pinned fairlead. The service line leaves the
        # lower wrap, feeds through the jaws and disappears below the sill.
        for x in (-.87,.87):
            bar('slate',x,.74,.29,.26,.93,1.26,.045)
            bar('seal',x,.48,1.08,.32,.68,.47,.045)
        def reel(f,x,r,l):
            k.drum(r,l,n=14,at=(x,.669,1.21),turn=(0,90,0),finish=f)
        reel('steel',0,.165,2.1)
        reel('pad',0,.467,1.28)
        for x in (-.66,.66):
            reel('iron',x,.612,.106)
        for j in range(9):
            reel('hose' if i==3 else 'liner' if i==6 else 'brass',
                 -.52+.13*j,.503,.105)
        bar('dark',0,.282,.59,1.56,.31,.23,.036)
        for x in (-.47,.47):
            bar('cold',x,.204,.54,.173,.35,.36,.021)
        k.pipe([(.39,.306,1.09),(.39,.072,.77),(.39,.074,.23)],.056,
               n=8,ends=(None,None),finish='hose' if i==3 else 'rubber')
        if i==3:
            for s in (-1,1):
                bar('marine',1.56*s,.69,.32,.84,.99,1.49,.045)
                bar('dark',1.56*s,.187,1.22,.57,.15,.46)
                bar('steel',1.56*s,.112,1.39,.31,.08,.094)
    else:
        # A low pallet with the deckhand's rigging cases still strapped in.
        bar('rubber',0,.66,.28,w-.58,1.08,.24)
        for j,x in enumerate((-.96,.61)):
            wide=1.32 if not j else 1.67
            case=('enamel','bone') if i==4 else ('slate','seal')
            for n in range(2 if i==4 or not j else 1):
                z=.48+.73*n
                bar(case[(j+n)%2],x,.67,z,wide,1.09,.68,.08)
                bar('iron',x,.67,z+.51,wide+.036,1.14,.11)
                bar('dark',x,.116,z+.19,.44,.071,.21)
                bar('steel',x,.06,z+.29,.32,.083,.061)
                for end in (-1,1):
                    bar('iron',x+end*(wide/2-.055),.16,z+.031,.14,.18,.18)
                    bar('cold',x+end*(wide/2-.055),.16,z+.459,.12,.18,.18)
            for dx in (-.32,.32):
                u=x+wide*dx
                bar('rubber',u,.10,.39,.11,.12,1.64)
                bar('brass',u,.082,.64,.164,.127,.218,.019)
                bar('iron',u,.34,1.955,.137,.62,.18)
        # Recessed floor of the locker takes the strap reels and switches.
        bar('dark',0,.16,.315,w-.62,.283,.146)
        for s in (-1,1):
            bar('steel',s*1.07,.15,.354,.24,.31,.16)
            bar('sodium' if i==5 else 'halogen',s*1.07,.026,.376,.14,.105,.068)
