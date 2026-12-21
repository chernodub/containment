"""Recessed pressure controls and removable hatch baskets, in plan units."""
from kit.shapes import circle, outline, rect

POCKETS = [(3,1176,380,86,125),(5,553,868,132,64),(1,280,185,57,38)]


def opening(x, y, w, d):
    a,b=w/2,d/2
    c=min(w,d)*.13
    return outline([((x+u)/32,-(y+v)/32) for u,v in
                    ((-a+c,-b),(a-c,-b),(a,-b+c),(a,b-c),
                     (a-c,b),(-a+c,b),(-a,b-c),(-a,-b+c))],0)


def build(k):
    def pad(x,y,w,d,z,top,tone,corner=0,group='trim'):
        loop = opening(x,y,w,d) if corner else rect(w/32,d/32,0,x/32,-y/32)
        k.plate(loop,top-z,at=(0,0,z),edge=.009 if corner else 0,
                finish=tone,group=group,wear=.64)

    def pin(x,y,r,z,top,tone,n=8):
        k.plate(circle(r/32,n=n),top-z,at=(x/32,-y/32,z),edge=0,finish=tone,group='trim')

    def rod(x,y,u,v,z,r,tone):
        k.pipe([(x/32,-y/32,z),(u/32,-v/32,z)],r/32,n=8,ends=(None,None),
               finish=tone,group='trim')

    for i,x,y,w,d in POCKETS:
        with k.placed(at=(x/32,-y/32,0)):
            case=opening(0,0,w,d)
            k.plate(case.inset(-.045),.564,at=(0,0,-.55),holes=[case.inset(.173)],
                    finish='iron',edge=.014,wear=.8)
            k.plate(case.inset(.12),.504,at=(0,0,-.53),holes=[case.inset(.238)],
                    finish='pad',edge=0)
            k.plate(case.inset(.19),.268,at=(0,0,-.49),finish='smoke',edge=0)
            k.plate(case.inset(.145),.056,at=(0,0,-.059),finish='window',
                    group='load-glass',edge=0)
            for s in (-1,1):
                for t in (-1,1):
                    pin((w/2-5)*s,(d/2-5)*t,2.1,-.052,.031,'steel',6)

            # The wheel folds just below the pressure pane, and the rubber
            # bed carries its spindle even with the cover removed.
            with k.placed(at=(0,0,-.122)):
                if i==3:
                    # Folding handwheel, stored flat on the fork of the bleed valve.
                    # Long holes on each side clear its two lift handles.
                    pad(0,0,63,102,-.16,-.075,'liner',1)
                    pad(0,-12,56,70,-.14,-.058,'ash',1)
                    for s in (-1,1):
                        pad(30*s,-1,9,67,-.16,-.021,'satin',1,'reflect')
                        pad(30*s,3,6,40,-.044,-.009,'pad',1)
                        rod(30*s,-12,30*s,18,-.034,1.9,'brass')
                        pad(s*19,-45,15,12,-.14,-.015,'blued',1)
                        pin(s*19,-45,4,-.08,.007,'brass',6)
                    with k.placed(at=(0,12/32,0)):
                        pin(0,0,23,-.115,-.047,'night',16)
                        pin(0,0,11,-.086,-.024,'oxide',12)
                        for a in (21,141,261):
                            with k.placed(turn=a):
                                pad(11,0,20,5,-.081,.002,'steel')
                        k.lathe([(.543,-.055),(.68,-.055),(.707,.011),(.665,.052),
                                 (.582,.052),(.543,.009)],sides=24,finish='brass',r=0,group='trim')
                        pin(0,0,7,-.08,.028,'iron',10)
                        pin(0,0,4.4,-.018,.047,'satin',6)
                    pad(0,33,58,27,-.157,-.057,'blued',1)
                    rod(-27,32,27,32,-.129,4.7,'copper')
                    for u in (-21,-12,-3,6,15,24):
                        pad(u,33,5,21,-.145,-.013,'ceramic',1,'reflect')
                    for u in (-16,18):
                        pad(u,52,16,6,-.11,.019,'brass',1)
                elif i==5:
                    # Trip rack with the middle breaker drawn back on its keeper.
                    pad(0,0,115,46,-.14,-.08,'indigo',1)
                    for s in (-1,1):
                        rod(-57,15*s,57,15*s,-.133,4.8,'brass')
                        pad(53*s,0,8,39,-.142,.012,'iron',1)
                        pin(53*s,0,3,-.041,.034,'steel',6)
                    for u in (-33,0,33):
                        pad(u,0,26,44,-.13,-.034,'edge' if u else 'warm',1,'reflect')
                        pad(u,0,18,33,-.07,-.018,'pad',1)
                        pad(u,0,6,28,-.05,-.005,'iron')
                        v=8 if u else -8
                        rod(u-10,v,u+10,v,-.081,3.8,'copper' if u else 'steel')
                        pad(u,v,13,10,-.04,.049,'porcelain',1)
                else:
                    pad(0,0,46,26,-.168,-.035,'blued',1)
                    for s in (-1,1):
                        pad(s*16,0,8,24,-.12,.016,'brass',1)
                        pin(s*16,0,2.3,-.03,.038,'steel',6)
                    pad(0,0,19,21,-.088,-.015,'pad',1)
                    rod(0,-9,0,9,-.076,3.8,'satin')
